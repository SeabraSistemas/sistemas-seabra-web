import { MAX_PAGINAS_RODADA, porRodada } from '@/lib/olx/busca-url';
import { emMonitoramento } from '@/lib/olx/funil';
import { cidadeParaMensagem, escolherTemplate, renderizar } from '@/lib/olx/mensagem';
import { foraDoExpediente, podeEnviar } from '@/lib/olx/ritmo';
import type { Config, EstadoRobo, Lead } from '@/lib/olx/tipos';

/**
 * O que a extensão do Chrome deve fazer AGORA. Toda a decisão (ritmo, tetos, janela de horário, o que está
 * vencido) fica aqui no servidor; a extensão só executa a tarefa na aba e devolve o resultado.
 */
export type Tarefa =
  | { tipo: 'nada'; motivo: string; proximaEmSeg: number }
  | { tipo: 'buscar'; buscaId: string; nome: string; urls: string[] }
  | { tipo: 'enviar'; leadId: string; titulo: string; chatUrl: string; anuncioUrl: string; texto: string; simular: boolean; exigirParticular: boolean }
  | { tipo: 'monitorar'; alvos: { leadId: string; titulo: string; mensagem: string | null; chatUrl: string }[] };

const MIN = 60_000;
const HORA = 60 * MIN;

/**
 * Conversas conferidas por rodada. Cada uma abre uma página do chat (uns 20 segundos): sem teto, um cliente com 300
 * mensagens enviadas na semana teria rodadas de quase duas horas, e o robô não buscaria nem enviaria mais nada.
 */
export const MAX_CHATS_RODADA = 15;

/**
 * De quanto em quanto tempo uma conversa merece uma olhada, pela idade do envio: quem responde, responde cedo.
 * Nas primeiras 6 horas, a cada rodada; até um dia, 4 vezes mais espaçado; até três dias, 12 vezes; depois, 24.
 */
export function intervaloDoChatMs(idadeMs: number, baseMin: number): number {
  const base = baseMin * MIN;
  if (idadeMs < 6 * HORA) return base;
  if (idadeMs < 24 * HORA) return base * 4;
  if (idadeMs < 72 * HORA) return base * 12;
  return base * 24;
}

/** As conversas que estão na vez de serem conferidas, as mais atrasadas primeiro, até o teto da rodada. */
export function chatsDaVez(leads: Lead[], agora: number, baseMin: number, teto = MAX_CHATS_RODADA): Lead[] {
  return emMonitoramento(leads)
    .filter((l) => l.real)
    .map((l) => {
      const enviado = l.enviadoEm ?? l.encontradoEm;
      return { l, atraso: (agora - (l.ultimaVerificacaoEm ?? enviado)) / intervaloDoChatMs(agora - enviado, baseMin) };
    })
    .filter((x) => x.atraso >= 1)
    .sort((a, b) => b.atraso - a.atraso)
    .slice(0, teto)
    .map((x) => x.l);
}

/** Busca lida há menos que isso não é refeita pelo "Buscar agora": a extensão pode estar no meio dela. */
export const BUSCAR_AGORA_MIN_MS = 2 * MIN;

/** "Buscar agora": tira a última leitura das buscas ativas, e a próxima conversa da extensão já busca. */
export function buscasParaAgora(cfg: Config, ultimaBuscaEm: Record<string, number>, agora: number): { ultimaBuscaEm: Record<string, number>; liberadas: string[] } {
  const liberadas = cfg.buscas.filter((b) => b.ativa && agora - (ultimaBuscaEm[b.id] ?? 0) >= BUSCAR_AGORA_MIN_MS).map((b) => b.id);
  return { ultimaBuscaEm: Object.fromEntries(Object.entries(ultimaBuscaEm).filter(([b]) => !liberadas.includes(b))), liberadas };
}

function paginaN(url: string, n: number): string {
  if (n === 1) return url;
  const u = new URL(url);
  u.searchParams.set('o', String(n));
  return u.toString();
}

export function proximaTarefa(cfg: Config, leads: Lead[], estado: EstadoRobo, agora: number, sorteio: () => number = Math.random): Tarefa {
  if (cfg.inicio.concluidoEm == null) return { tipo: 'nada', motivo: 'configuração inicial ainda não terminou no painel', proximaEmSeg: 60 };
  if (cfg.pausado) return { tipo: 'nada', motivo: 'pausado no painel', proximaEmSeg: 60 };
  if (agora < estado.pausadoAte) return { tipo: 'nada', motivo: 'pausa automática depois de bloqueio/verificação da OLX', proximaEmSeg: 300 };
  // Horário de gente: fora dele o robô não busca, não envia e não olha o chat.
  const fora = foraDoExpediente(agora, cfg.ritmo);
  if (fora) return { tipo: 'nada', motivo: fora, proximaEmSeg: 600 };

  // 1) Envio: o que mais importa, e o que mais é limitado pelo ritmo. No ensaio o robô só mapeia: busca e filtra, e
  // os anúncios aprovados ficam na fila, prontos, sem ninguém abrir o chat, até o cliente ligar o envio no painel.
  const fila = leads.filter((l) => l.status === 'fila').sort((a, b) => a.encontradoEm - b.encontradoEm);
  let motivoSemEnvio: string | null = null;
  if (fila.length > 0 && cfg.modoSimulado) motivoSemEnvio = `ensaio: ${fila.length} ${fila.length === 1 ? 'anúncio pronto' : 'anúncios prontos'} para enviar`;
  else if (fila.length > 0) {
    const d = podeEnviar(agora, cfg.ritmo, estado.envios, estado.proximoEnvioApos);
    if (d.ok) {
      const lead = fila[0];
      const busca = cfg.buscas.find((b) => b.id === lead.buscaId);
      const tpl = escolherTemplate(busca?.mensagens ?? [], cfg.mensagensPadrao, sorteio);
      if (tpl) {
        return {
          tipo: 'enviar',
          leadId: lead.id,
          titulo: lead.titulo,
          chatUrl: `https://chat.olx.com.br/?list-id=${lead.id}`,
          anuncioUrl: lead.url,
          // {cidade} é só a cidade: o card traz "Joinville, Centro" e o bairro na mensagem soa robótico.
          texto: renderizar(tpl, { titulo: lead.titulo, cidade: cidadeParaMensagem(lead.cidade), preco: lead.preco, agora }, sorteio),
          // A extensão ainda sabe só digitar sem enviar (o ensaio antigo); o servidor não pede mais isso.
          simular: false,
          exigirParticular: busca?.regras.apenasParticular === true,
        };
      }
      motivoSemEnvio = 'sem mensagem configurada';
    } else motivoSemEnvio = d.motivo;
  }

  // 2) Olhar o chat dos enviados de verdade, de tempos em tempos: só os que estão na vez, até o teto da rodada.
  const alvos = agora - estado.ultimoMonitorEm >= cfg.monitoramento.verificarACadaMin * MIN ? chatsDaVez(leads, agora, cfg.monitoramento.verificarACadaMin) : [];
  if (alvos.length > 0) {
    return { tipo: 'monitorar', alvos: alvos.map((l) => ({ leadId: l.id, titulo: l.titulo, mensagem: l.mensagem, chatUrl: `https://chat.olx.com.br/?list-id=${l.id}` })) };
  }

  // 3) Reler a busca mais atrasada.
  const vencidas = cfg.buscas
    .filter((b) => b.ativa)
    .map((b) => ({ b, ultima: estado.ultimaBuscaEm[b.id] ?? 0 }))
    .filter((x) => agora - x.ultima >= cfg.monitoramento.buscarACadaMin * MIN)
    .sort((a, b) => a.ultima - b.ultima);
  if (vencidas.length > 0) {
    const { b } = vencidas[0];
    // Um endereço por lugar (município ou estado). Cabem 12 páginas por rodada: com mais lugares do que isso,
    // cada rodada pega a vez seguinte deles (giroBusca), e assim todos são lidos. Dentro da rodada, a página 1
    // de todos vem antes da 2 — as mais recentes primeiro.
    const bases = b.urls?.length ? b.urls : [b.url];
    const cabem = porRodada(b.maxPaginas);
    const giro = estado.giroBusca?.[b.id] ?? 0;
    const vez = bases.length <= cabem ? bases : Array.from({ length: cabem }, (_, k) => bases[(giro * cabem + k) % bases.length]);
    const urls: string[] = [];
    for (let p = 1; p <= b.maxPaginas; p++) for (const base of vez) urls.push(paginaN(base, p));
    return { tipo: 'buscar', buscaId: b.id, nome: b.nome, urls: urls.slice(0, MAX_PAGINAS_RODADA) };
  }

  return { tipo: 'nada', motivo: motivoSemEnvio ?? (fila.length === 0 ? 'nada a fazer' : 'aguardando'), proximaEmSeg: 60 };
}
