import { HORA_HUMANA_FIM, HORA_HUMANA_INICIO, type Ritmo } from '@/lib/olx/tipos';

const BRT_MS = 3 * 3_600_000;
const HORA = 3_600_000;

/** Relógio de Brasília de um instante: campos UTC do Date devolvido = hora local. */
const local = (ms: number) => new Date(ms - BRT_MS);

/** Início (ms) do dia de Brasília que contém `ms`. */
function inicioDoDia(ms: number): number {
  const d = local(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + BRT_MS;
}

export interface Decisao {
  ok: boolean;
  motivo: string | null;
}

/** A janela do cliente, sempre dentro do horário de gente (7h–17h), mesmo que a configuração diga outra coisa. */
export function janela(r: Ritmo): { inicio: number; fim: number } {
  const inicio = Math.max(HORA_HUMANA_INICIO, Math.min(r.horaInicio, HORA_HUMANA_FIM - 1));
  const fim = Math.min(HORA_HUMANA_FIM, Math.max(r.horaFim, inicio + 1));
  return { inicio, fim };
}

/**
 * O robô pode trabalhar AGORA (buscar, enviar, olhar o chat)? null = pode; senão, o motivo. Fora dos dias
 * marcados ou fora da janela ele não faz nada, para a conta da OLX só se mexer em horário de gente.
 */
export function foraDoExpediente(agora: number, r: Ritmo): string | null {
  const l = local(agora);
  const { inicio, fim } = janela(r);
  if (!r.diasSemana.includes(l.getUTCDay())) return 'hoje não é dia de trabalho do robô';
  const h = l.getUTCHours() + l.getUTCMinutes() / 60;
  if (h < inicio || h >= fim) return `fora do horário de trabalho (${inicio}h às ${fim}h)`;
  return null;
}

/**
 * O robô pode enviar uma mensagem AGORA? Horário de trabalho, teto por dia, teto por hora e o intervalo
 * aleatório desde o último envio (`proximoEnvioApos`, sorteado quando o último saiu).
 */
export function podeEnviar(agora: number, r: Ritmo, envios: number[], proximoEnvioApos: number): Decisao {
  const fora = foraDoExpediente(agora, r);
  if (fora) return { ok: false, motivo: fora };
  const hoje = envios.filter((e) => e >= inicioDoDia(agora)).length;
  if (hoje >= r.maxPorDia) return { ok: false, motivo: `teto do dia (${r.maxPorDia}) atingido` };
  const naHora = envios.filter((e) => e > agora - HORA).length;
  if (naHora >= r.maxPorHora) return { ok: false, motivo: `teto da hora (${r.maxPorHora}) atingido` };
  if (agora < proximoEnvioApos) return { ok: false, motivo: 'aguardando o intervalo entre envios' };
  return { ok: true, motivo: null };
}

/** Intervalo aleatório até o próximo envio (ms), entre o mínimo e o máximo configurados. */
export function sortearIntervaloMs(r: Ritmo, sorteio: () => number = Math.random): number {
  const min = Math.max(0, Math.min(r.intervaloMinSeg, r.intervaloMaxSeg));
  const max = Math.max(r.intervaloMinSeg, r.intervaloMaxSeg);
  return Math.round((min + sorteio() * (max - min)) * 1000);
}

/** Pausa curta e irregular entre ações dentro da página (ms): 0,8 a 2,6 s. */
export function pausaHumanaMs(sorteio: () => number = Math.random): number {
  return Math.round(800 + sorteio() * 1800);
}

/** Digitação: milissegundos por tecla, 45–140. */
export function atrasoTeclaMs(sorteio: () => number = Math.random): number {
  return Math.round(45 + sorteio() * 95);
}

/** Só guarda os envios dos últimos 3 dias — o suficiente para os tetos. */
export function podarEnvios(envios: number[], agora: number): number[] {
  return envios.filter((e) => e > agora - 3 * 86_400_000);
}
