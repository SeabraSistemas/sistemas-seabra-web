/**
 * Diagnóstico de uma conta do /olx: tudo que precisa estar certo para o robô trabalhar, a partir do que o
 * painel já sabe (a extensão conta a cada minuto a versão, o login da OLX, os erros e as leituras). Função
 * pura, a mesma no painel (Assistente), no relato de bug, na lista do admin e na vigia que avisa no Telegram.
 */
import { VERSAO_ATUAL_EXTENSAO, VERSAO_MINIMA_EXTENSAO, versaoMenor } from '@/lib/olx/extensao';
import { variaveisDesconhecidas } from '@/lib/olx/mensagem';
import { foraDoExpediente } from '@/lib/olx/ritmo';
import { FALHAS_ENVIO_SEGUIDAS, TELAS_INICIO, type Config, type EstadoRobo } from '@/lib/olx/tipos';

export type Nivel = 'ok' | 'aviso' | 'erro';
/** Onde o painel leva para resolver: uma aba, a configuração guiada ou a própria OLX. */
export type Destino = 'Resultados' | 'O que buscar' | 'Mensagem e horários' | 'Extensão' | 'Minha conta' | 'configuracao' | 'olx';

export interface ItemDiagnostico {
  id: string;
  nivel: Nivel;
  titulo: string;
  detalhe: string | null;
  /** O que fazer, numa frase. Só quando não está ok. */
  fazer: string | null;
  ir: Destino | null;
}

export interface EntradaDiagnostico {
  papel: 'cliente' | 'admin';
  assinaturaValida: boolean;
  extensaoPareada: boolean;
  telegram: { disponivel: boolean; ligado: boolean };
  config: Config;
  estado: EstadoRobo;
  agora: number;
}

/** A extensão fala com o painel a cada minuto, até fora do horário: mais que isto calada, o Chrome fechou. */
export const SINAL_MAX_MIN = 5;
/** A vigia só avisa o administrador depois disto sem sinal, para um Chrome reiniciando não virar aviso. */
export const VIGIA_SEM_SINAL_MIN = 30;

const BRT_MS = 3 * 3_600_000;
const MIN = 60_000;

const inicioDoDia = (ms: number) => {
  const d = new Date(ms - BRT_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + BRT_MS;
};
const hora = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });

/** "agora", "há 12 min", "há 3 h", "há 2 dias". */
export function haQuanto(ms: number, agora: number): string {
  const m = Math.max(0, Math.round((agora - ms) / MIN));
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `há ${h} h`;
  return `há ${Math.round(h / 24)} dias`;
}

const item = (id: string, nivel: Nivel, titulo: string, detalhe: string | null = null, fazer: string | null = null, ir: Destino | null = null): ItemDiagnostico => ({ id, nivel, titulo, detalhe, fazer, ir });

export function diagnosticar(e: EntradaDiagnostico): ItemDiagnostico[] {
  const { config: c, estado: s, agora } = e;
  const r: ItemDiagnostico[] = [];

  // Conta
  r.push(e.assinaturaValida ? item('assinatura', 'ok', 'Assinatura em dia') : item('assinatura', 'erro', 'Assinatura vencida', null, 'Fale comigo para renovar.'));
  if (e.papel === 'cliente') {
    r.push(
      c.inicio.concluidoEm != null
        ? item('configuracao', 'ok', 'Configuração inicial feita')
        : item('configuracao', 'erro', 'Configuração inicial não terminou', `parou na tela ${c.inicio.passo + 1} de ${TELAS_INICIO}`, 'Termine a configuração: o robô espera por ela.', 'configuracao'),
    );
  }

  // Extensão
  if (!e.extensaoPareada) {
    r.push(item('extensao', 'erro', 'Extensão não conectada nesta conta', null, 'Instale a extensão e recarregue o painel no mesmo Chrome.', 'Extensão'));
  } else {
    const v = s.extensaoVersao;
    if (v && versaoMenor(v, VERSAO_MINIMA_EXTENSAO)) r.push(item('versao', 'erro', `Extensão ${v} não trabalha mais`, null, `Baixe a ${VERSAO_ATUAL_EXTENSAO} na aba Extensão.`, 'Extensão'));
    else if (v && versaoMenor(v, VERSAO_ATUAL_EXTENSAO)) r.push(item('versao', 'aviso', `Extensão ${v} desatualizada`, `a atual é a ${VERSAO_ATUAL_EXTENSAO}`, 'Baixe a versão nova na aba Extensão.', 'Extensão'));
    else if (v) r.push(item('versao', 'ok', `Extensão na versão atual (${v})`));

    const vista = s.extensaoVistaEm;
    if (vista == null) r.push(item('sinal', 'erro', 'A extensão nunca deu sinal', null, 'Abra o Chrome onde ela está instalada.', 'Extensão'));
    else if (agora - vista <= SINAL_MAX_MIN * MIN) r.push(item('sinal', 'ok', 'Extensão dando sinal', haQuanto(vista, agora)));
    else r.push(item('sinal', 'erro', `Extensão sem sinal ${haQuanto(vista, agora)}`, null, 'Abra o Chrome onde ela está instalada e deixe o computador ligado.', 'Extensão'));
  }

  // OLX
  if (s.sessao === 'ok') r.push(item('olx', 'ok', 'OLX logada'));
  else if (s.sessao === 'expirada') r.push(item('olx', 'erro', 'OLX deslogada', null, 'Entre de novo na OLX no Chrome da extensão.', 'olx'));
  else if (s.sessao === 'verificacao') r.push(item('olx', 'erro', 'A OLX pediu verificação', null, 'Abra a OLX nesse Chrome e resolva por lá.', 'olx'));
  else r.push(item('olx', 'aviso', 'Login da OLX ainda não conferido', 'o robô confere na próxima busca'));

  // Pausa e horário
  if (s.pausadoAte > agora) r.push(item('pausa', 'erro', `Pausa automática até ${hora(s.pausadoAte)}`, s.ultimoErro, 'Confira a OLX no Chrome e depois toque em Retomar o robô.', 'olx'));
  else if (c.pausado) r.push(item('pausa', 'aviso', 'Robô pausado', null, 'Toque em Retomar o robô no alto do painel.'));
  else r.push(item('pausa', 'ok', 'Robô sem pausa'));

  if (c.ritmo.diasSemana.length === 0) r.push(item('horario', 'erro', 'Nenhum dia de trabalho marcado', null, 'Marque os dias em Mensagem e horários.', 'Mensagem e horários'));
  else {
    const fora = foraDoExpediente(agora, c.ritmo);
    r.push(item('horario', 'ok', fora ? 'Descansando agora' : 'Dentro do horário de trabalho', fora));
  }

  // Buscas
  const ativas = c.buscas.filter((b) => b.ativa);
  if (ativas.length === 0) r.push(item('buscas', 'erro', 'Nenhuma busca ligada', null, 'Ligue ou crie uma busca em O que buscar.', 'O que buscar'));
  else {
    const lidas = ativas.map((b) => s.leituras[b.id]).filter((l) => l != null);
    const ultima = Math.max(0, ...ativas.map((b) => s.ultimaBuscaEm[b.id] ?? 0));
    const anuncios = lidas.reduce((t, l) => t + l.lidos, 0);
    const nome = `${ativas.length} busca${ativas.length > 1 ? 's' : ''} ligada${ativas.length > 1 ? 's' : ''}`;
    if (ultima === 0) r.push(item('buscas', 'aviso', `${nome}, nenhuma rodou ainda`, null, 'Toque em Buscar agora, em Resultados.', 'Resultados'));
    else {
      const atrasada = foraDoExpediente(agora, c.ritmo) == null && !c.pausado && agora - ultima > 3 * c.monitoramento.buscarACadaMin * MIN;
      const detalhe = `última leitura ${haQuanto(ultima, agora)}${lidas.length ? ` · ${anuncios} anúncios lidos` : ''}`;
      r.push(atrasada ? item('buscas', 'aviso', `${nome}, mas paradas`, detalhe, 'Confira se a extensão está dando sinal.', 'Extensão') : item('buscas', 'ok', nome, detalhe));
    }
  }

  // Mensagem
  const textos = [...c.mensagensPadrao, ...ativas.flatMap((b) => b.mensagens)].filter((t) => t.trim());
  if (textos.length === 0) r.push(item('mensagem', 'erro', 'Sem mensagem para enviar', null, 'Escreva a mensagem em Mensagem e horários.', 'Mensagem e horários'));
  else if (textos.some((t) => variaveisDesconhecidas(t).length > 0)) r.push(item('mensagem', 'erro', 'A mensagem tem uma variável que não existe', null, 'Corrija em Mensagem e horários.', 'Mensagem e horários'));
  else {
    const n = c.mensagensPadrao.filter((t) => t.trim()).length;
    r.push(item('mensagem', 'ok', 'Mensagem pronta', n ? `${n} ${n === 1 ? 'variação' : 'variações'}` : 'só a das buscas'));
  }

  // Envio
  const hoje = s.envios.filter((x) => x >= inicioDoDia(agora)).length;
  if (c.modoSimulado) r.push(item('envio', 'aviso', 'Em ensaio: só mapeia, não envia', null, 'Confira o que ele achou e ligue o envio em Mensagem e horários.', 'Mensagem e horários'));
  else if (c.ritmo.maxPorDia <= 0) r.push(item('envio', 'erro', 'Limite de envios por dia em zero', null, 'Ajuste em Mensagem e horários.', 'Mensagem e horários'));
  else if ((s.falhasEnvio?.seguidas ?? 0) >= FALHAS_ENVIO_SEGUIDAS) r.push(item('envio', 'erro', `Os últimos ${s.falhasEnvio?.seguidas} envios falharam`, s.falhasEnvio?.motivo.slice(0, 300) ?? null, 'O robô tenta de novo de hora em hora. Me mande um relato com o print.'));
  else r.push(item('envio', 'ok', 'Enviando de verdade', `hoje ${hoje} de ${c.ritmo.maxPorDia}${hoje >= c.ritmo.maxPorDia ? ' (limite do dia atingido)' : ''}`));

  if (s.ultimoErro && !(s.pausadoAte > agora)) r.push(item('erro', 'aviso', 'Último erro do robô', s.ultimoErro.slice(0, 300), 'Se continuar, me mande um relato com o print.'));

  if (e.telegram.disponivel) {
    r.push(e.telegram.ligado ? item('telegram', 'ok', 'Avisos no Telegram ligados') : item('telegram', 'aviso', 'Avisos no Telegram desligados', null, 'Ligue em Minha conta para saber na hora quem respondeu.', 'Minha conta'));
  }
  return r;
}

const PESO: Record<Nivel, number> = { ok: 0, aviso: 1, erro: 2 };

/** O pior nível e os títulos do que não está ok, erros primeiro. */
export function resumirDiagnostico(itens: ItemDiagnostico[]): { nivel: Nivel; problemas: string[] } {
  const ruins = itens.filter((i) => i.nivel !== 'ok').sort((a, b) => PESO[b.nivel] - PESO[a.nivel]);
  return { nivel: ruins[0]?.nivel ?? 'ok', problemas: ruins.map((i) => i.titulo) };
}

/** Uma linha para o relato de bug: "Tudo certo" ou "OLX deslogada; Em ensaio: só mapeia, não envia". */
export function textoDiagnostico(itens: ItemDiagnostico[]): string {
  const { problemas } = resumirDiagnostico(itens);
  return problemas.length ? problemas.join('; ') : 'Tudo certo';
}

/**
 * O que a vigia avisa ao administrador: só problemas que param o robô, só no horário de trabalho do cliente
 * e só em conta que deveria estar trabalhando (em dia, configurada, sem pausa manual). Devolve id → título, ou
 * null quando a conta não precisava estar trabalhando agora (aí a vigia não avisa nem dá como resolvido).
 */
export function problemasDaVigia(e: EntradaDiagnostico): Record<string, string> | null {
  const { config: c, estado: s, agora } = e;
  if (!e.assinaturaValida || c.pausado || foraDoExpediente(agora, c.ritmo) != null) return null;
  if (e.papel === 'cliente' && c.inicio.concluidoEm == null) return null;
  if (!c.buscas.some((b) => b.ativa)) return null;
  const fora: Record<string, string> = {};
  for (const i of diagnosticar(e)) {
    if (i.nivel !== 'erro') continue;
    if (i.id === 'sinal' && s.extensaoVistaEm != null && agora - s.extensaoVistaEm < VIGIA_SEM_SINAL_MIN * MIN) continue;
    if (['extensao', 'versao', 'sinal', 'olx', 'pausa'].includes(i.id) || (i.id === 'envio' && (s.falhasEnvio?.seguidas ?? 0) >= FALHAS_ENVIO_SEGUIDAS)) fora[i.id] = i.titulo;
  }
  return fora;
}
