import { atualizarEstado, atualizarLeads, lerConfig, lerEstadoRobo } from '@/lib/olx/armazem';
import { cidadesDaPagina } from '@/lib/olx/busca-url';
import { aplicarRegras, cidadeConfere } from '@/lib/olx/filtro';
import { expirarSemResposta } from '@/lib/olx/funil';
import { parseCard } from '@/lib/olx/leitura';
import { marcarPresenca } from '@/lib/olx/pausa';
import { acharResposta, type FalaDoChat } from '@/lib/olx/resposta';
import { podarEnvios, sortearIntervaloMs } from '@/lib/olx/ritmo';
import type { LeadAviso } from '@/lib/olx/telegram';
import { FALHAS_ENVIO_SEGUIDAS, type Lead, type LeituraBusca } from '@/lib/olx/tipos';

/** Aplica no funil e no estado de UM cliente o que a extensão dele trouxe de volta de uma tarefa. */

export async function registrarPresenca(clienteId: string, versao: string | null, agora = Date.now()) {
  await atualizarEstado(clienteId, (e) => marcarPresenca(e, versao, agora));
}

/** Intervalo entre duas páginas da mesma busca acima do qual começou outra rodada (as páginas vêm a segundos). */
const NOVA_RODADA_MS = 5 * 60_000;

/** Card da vitrine "Você pode gostar de…" que a OLX põe depois dos resultados: link curto www.olx.com.br/vi/<número>. */
export function ehSugestaoDaOlx(url: string): boolean {
  return /^https:\/\/www\.olx\.com\.br\/vi\/\d+(?:[/?#]|$)/.test(url);
}

/** Como veio um card que a leitura não entendeu: endereço sem parâmetros, tamanho e começo do texto (diagnóstico). */
export function amostraDeCard(url: string, texto: string): string {
  let onde = url.slice(0, 120);
  try {
    const u = new URL(url);
    onde = `${u.hostname}${u.pathname}`.slice(0, 120);
  } catch {}
  return `${onde} | ${texto.length} car. | ${texto.trim().replace(/\s*\n\s*/g, ' / ').slice(0, 80)}`;
}

/** Soma uma página ao placar da rodada (sem `antes`, a página abre uma rodada nova). */
export function somarLeitura(antes: LeituraBusca | undefined, pagina: Omit<LeituraBusca, 'em' | 'porPagina'>, agora: number): LeituraBusca {
  const b = antes ?? { em: agora, porPagina: [], lidos: 0, ilegiveis: 0, sugestoes: 0, foraDoLugar: 0, jaConhecidos: 0, novos: 0, prontos: 0 };
  return {
    em: agora,
    porPagina: [...b.porPagina, pagina.lidos].slice(-24),
    lidos: b.lidos + pagina.lidos,
    ilegiveis: b.ilegiveis + pagina.ilegiveis,
    sugestoes: (b.sugestoes ?? 0) + pagina.sugestoes,
    foraDoLugar: b.foraDoLugar + pagina.foraDoLugar,
    jaConhecidos: b.jaConhecidos + pagina.jaConhecidos,
    novos: b.novos + pagina.novos,
    prontos: b.prontos + pagina.prontos,
    amostrasIlegiveis: [...(b.amostrasIlegiveis ?? []), ...(pagina.amostrasIlegiveis ?? [])].slice(0, 3),
  };
}

/**
 * Cards lidos de UMA página de busca → leads novos (fila ou ignorado). `pagina` é o endereço lido (extensão
 * 0.2.2+): com ele, card de outra cidade que a OLX pôs para completar a página nem entra — fica livre para
 * entrar pela página do lugar dele. Sem ele (extensão antiga), vale o filtro de cidades da busca inteira.
 */
export async function aplicarBusca(clienteId: string, buscaId: string, cards: { url: string; texto: string; titulo?: string }[], agora = Date.now(), pagina: string | null = null) {
  const cfg = await lerConfig(clienteId);
  const busca = cfg.buscas.find((b) => b.id === buscaId);
  if (!busca) return { novos: 0, aFila: 0 };
  // Depois dos resultados a OLX mostra "Você pode gostar de…": anúncios de outros lugares e preços, com link curto
  // /vi/<número> (visto em 01/12/2026). Não são da busca: ficam de fora e não contam como card que não deu para ler.
  const todos = cards.slice(0, 200);
  const sugestoes = todos.filter((c) => ehSugestaoDaOlx(String(c.url))).length;
  const lidos = todos.filter((c) => !ehSugestaoDaOlx(String(c.url)));
  const lidosComCard = lidos.map((c) => ({ c, a: parseCard(String(c.url), String(c.texto).slice(0, 2000), agora, typeof c.titulo === 'string' ? c.titulo : null) }));
  const anuncios = lidosComCard.map((x) => x.a).filter((a) => a !== null);
  const amostrasIlegiveis = lidosComCard.filter((x) => x.a === null).slice(0, 3).map((x) => amostraDeCard(String(x.c.url), String(x.c.texto)));
  const doLugar = cidadesDaPagina(busca.montada, pagina);
  const regras = doLugar ? { ...busca.regras, cidades: [] } : busca.regras;
  let jaConhecidos = 0;
  let foraDoLugar = 0;
  const r = await atualizarLeads(
    clienteId,
    (leads) => {
      // a função pode rodar de novo (gravação condicional): a contagem recomeça junto
      jaConhecidos = 0;
      foraDoLugar = 0;
      const ids = new Set(leads.map((l) => l.id));
      const extra: Lead[] = [];
      let aFila = 0;
      for (const a of anuncios) {
        if (ids.has(a.id)) {
          jaConhecidos++;
          continue;
        }
        if (doLugar && !cidadeConfere(a.cidade, doLugar)) {
          foraDoLugar++;
          continue;
        }
        ids.add(a.id);
        const v = aplicarRegras(a, regras, agora, busca.montada);
        if (v.ok) aFila++;
        extra.push({ id: a.id, url: a.url, titulo: a.titulo, preco: a.preco, cidade: a.cidade, buscaId, status: v.ok ? 'fila' : 'ignorado', motivo: v.motivo, encontradoEm: agora, enviadoEm: null, respondeuEm: null, ultimaVerificacaoEm: null, mensagem: null, tentativas: 0, real: false });
      }
      return { leads: [...leads, ...extra], resultado: { novos: extra.length, aFila } };
    },
    agora,
  );
  const desta: Omit<LeituraBusca, 'em' | 'porPagina'> = { lidos: anuncios.length, ilegiveis: lidos.length - anuncios.length, sugestoes, foraDoLugar, jaConhecidos, novos: r.novos, prontos: r.aFila, amostrasIlegiveis };
  await atualizarEstado(clienteId, (e) => ({
    ...e,
    leituras: { ...e.leituras, [buscaId]: somarLeitura(agora - (e.ultimaBuscaEm[buscaId] ?? 0) > NOVA_RODADA_MS ? undefined : e.leituras[buscaId], desta, agora) },
    ultimaBuscaEm: { ...e.ultimaBuscaEm, [buscaId]: agora },
    // conta rodadas, não páginas: o rodízio de lugares (tarefa.ts) anda uma vez por rodada
    giroBusca: { ...e.giroBusca, [buscaId]: (e.giroBusca?.[buscaId] ?? 0) + (agora - (e.ultimaBuscaEm[buscaId] ?? 0) > NOVA_RODADA_MS ? 1 : 0) },
    ultimaExecucao: agora,
    ultimaAcao: 'buscar',
    extensaoVistaEm: agora,
    ultimoErro: null,
  }));
  return r;
}

export interface ResultadoEnvio {
  leadId: string;
  ok: boolean;
  /** Ensaio: digitou mas não apertou enviar. */
  simulado: boolean;
  texto?: string;
  motivo?: string;
  /** Não adianta tentar de novo (anúncio removido, vendedor profissional). */
  definitivo?: boolean;
  /** A conversa já tinha mensagem do cliente: a extensão não escreveu de novo (0.3.7+). */
  jaHavia?: boolean;
  /** Apertou enviar e a caixa esvaziou, mas a mensagem não foi vista no chat: conta como enviada, com a ressalva. */
  naoConfirmado?: boolean;
}

export async function aplicarEnvio(clienteId: string, r: ResultadoEnvio, agora = Date.now(), sorteio: () => number = Math.random) {
  const [cfg, antes] = await Promise.all([lerConfig(clienteId), lerEstadoRobo(clienteId)]);
  // Falha que não é do anúncio (caixa ou botão não achados, página que não respondeu). Removido, loja e conversa que
  // já existia são respostas certas do robô e não contam.
  const falhou = !r.ok && !r.definitivo && !r.jaHavia;
  const seguidas = falhou ? (antes.falhasEnvio?.seguidas ?? 0) + 1 : 0;
  // Da terceira falha seguida em diante o defeito é da página ou da extensão: o anúncio não gasta tentativa e fica na fila.
  const sistemico = seguidas >= FALHAS_ENVIO_SEGUIDAS;
  // A conversa já tinha mensagem do cliente. Se o robô já tentou este anúncio, foi ele quem mandou e não viu sair:
  // conta como enviado e passa a ser conferido. Se nunca tentou, o cliente falou por conta própria: sai da fila.
  let jaTinhaSaido = false;
  await atualizarLeads(
    clienteId,
    (leads) => ({
      leads: leads.map((l) => {
        // Mensagem que saiu de verdade fica registrada mesmo se o lead virou ignorado no meio do envio (regras
        // trocadas naquele minuto): senão ele voltaria para a fila numa releitura e o vendedor receberia duas vezes.
        const saiu = r.ok && !r.simulado && l.status === 'ignorado';
        if (l.id !== r.leadId || (l.status !== 'fila' && !saiu)) return l;
        if (r.ok) return { ...l, status: 'enviado' as const, enviadoEm: agora, mensagem: r.texto ?? null, real: !r.simulado, tentativas: l.tentativas + 1, motivo: r.simulado ? 'ensaio: não apertei enviar' : r.naoConfirmado ? (r.motivo || 'enviei, mas não vi a mensagem aparecer no chat') : null };
        if (r.jaHavia) {
          jaTinhaSaido = l.tentativas > 0;
          if (jaTinhaSaido) return { ...l, status: 'enviado' as const, enviadoEm: agora, mensagem: null, real: true, motivo: 'a mensagem de uma tentativa anterior já estava no chat' };
          return { ...l, status: 'descartado' as const, motivo: 'você já tinha conversa com este anúncio; não escrevi de novo' };
        }
        if (sistemico && !r.definitivo) return { ...l, motivo: r.motivo ?? 'falha ao enviar' };
        const falhas = l.tentativas + 1;
        const status = r.definitivo ? ('descartado' as const) : falhas >= 2 ? ('erro' as const) : ('fila' as const);
        return { ...l, status, motivo: r.motivo ?? 'falha ao enviar', tentativas: falhas };
      }),
      resultado: null,
    }),
    agora,
  );
  const saiuAgora = (r.ok && !r.simulado) || jaTinhaSaido;
  // O intervalo até o próximo envio conta também depois de um ensaio, para o ritmo ser o mesmo do envio de verdade.
  // Depois de uma falha, 2 minutos; com falhas seguidas, uma hora (o defeito não se resolve sozinho em minutos).
  const proximo = r.ok ? agora + sortearIntervaloMs(cfg.ritmo, sorteio) : agora + (sistemico ? 60 : 2) * 60_000;
  await atualizarEstado(clienteId, (e) => ({
    ...e,
    envios: saiuAgora ? podarEnvios([...e.envios, agora], agora) : e.envios,
    proximoEnvioApos: proximo,
    falhasEnvio: falhou ? { seguidas, motivo: (r.motivo ?? 'falha ao enviar').slice(0, 300), em: agora } : r.definitivo ? (e.falhasEnvio ?? null) : null,
    ultimaExecucao: agora,
    ultimaAcao: 'enviar',
    extensaoVistaEm: agora,
    ultimoErro: r.ok ? null : e.ultimoErro,
  }));
}

/** Texto de cada conversa lida → quem respondeu. Devolve os anúncios para o aviso ao corretor (extensão e Telegram). */
export async function aplicarMonitor(clienteId: string, itens: { leadId: string; texto: string; nome?: string; falas?: FalaDoChat[] }[], agora = Date.now()): Promise<{ respondeu: LeadAviso[]; expirados: number }> {
  const cfg = await lerConfig(clienteId);
  const porId = new Map(itens.map((i) => [i.leadId, String(i.texto).slice(0, 20_000)]));
  const nomes = new Map(itens.map((i) => [i.leadId, typeof i.nome === 'string' ? i.nome.slice(0, 60) : '']));
  const falas = new Map(itens.map((i) => [i.leadId, i.falas ?? null]));
  let respondeu: LeadAviso[] = [];
  const expirados = await atualizarLeads(
    clienteId,
    (leads) => {
      respondeu = []; // a função pode rodar de novo se houver conflito na gravação
      const depois = leads.map((l) => {
        if (l.status !== 'enviado' || !l.real || !porId.has(l.id)) return l;
        const resp = acharResposta(porId.get(l.id) as string, l.mensagem, nomes.get(l.id), falas.get(l.id));
        // Reconferida (a resposta antiga foi posta em dúvida): se ela se confirma, o corretor já foi avisado.
        if (resp && !l.reconferir) respondeu.push({ leadId: l.id, titulo: l.titulo, url: l.url, preco: l.preco, cidade: l.cidade, resposta: resp.texto });
        const { reconferir: _r, ...resto } = l;
        if (!resp) return { ...resto, ultimaVerificacaoEm: agora, ...(l.reconferir ? { respondeuEm: null, resposta: null } : {}) };
        return { ...resto, ultimaVerificacaoEm: agora, status: 'respondeu' as const, respondeuEm: l.respondeuEm ?? agora, motivo: null, resposta: resp };
      });
      const exp = expirarSemResposta(depois, agora, cfg.monitoramento.diasMonitorar);
      return { leads: exp.leads, resultado: exp.expirados };
    },
    agora,
  );
  await atualizarEstado(clienteId, (e) => ({ ...e, ultimoMonitorEm: agora, ultimaExecucao: agora, ultimaAcao: 'monitorar', extensaoVistaEm: agora }));
  return { respondeu, expirados };
}

/** OLX bloqueou ou pediu verificação: para por 6 h e deixa o aviso no painel. Nunca tenta contornar. */
export async function aplicarAlerta(clienteId: string, motivo: string, agora = Date.now()) {
  await atualizarEstado(clienteId, (e) => ({ ...e, pausadoAte: agora + 6 * 3_600_000, ultimoErro: `${motivo} — pausei por 6 horas. Confira no navegador antes de retomar.`, sessao: /verifica|captcha/i.test(motivo) ? 'verificacao' : e.sessao, ultimaExecucao: agora, extensaoVistaEm: agora }));
}

/** Erro que a extensão teve ao cumprir uma tarefa (página que não carregou, leitura que falhou): fica à vista no diagnóstico. */
export async function aplicarErro(clienteId: string, motivo: string, agora = Date.now()) {
  await atualizarEstado(clienteId, (e) => ({ ...e, ultimoErro: motivo.slice(0, 500), ultimaExecucao: agora, extensaoVistaEm: agora }));
}

/** Logado ou não na OLX. `caiu` = acabou de sair (para avisar uma vez só, e não a cada rodada). */
export async function aplicarSessao(clienteId: string, logado: boolean, agora = Date.now()): Promise<{ caiu: boolean }> {
  let caiu = false;
  await atualizarEstado(clienteId, (e) => {
    caiu = !logado && e.sessao !== 'expirada';
    return { ...e, sessao: logado ? 'ok' : 'expirada', extensaoVistaEm: agora, ...(logado ? {} : { ultimoErro: 'Você não está logado na OLX neste navegador.' }) };
  });
  return { caiu };
}
