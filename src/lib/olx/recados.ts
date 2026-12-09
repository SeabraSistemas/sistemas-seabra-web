import { ROTULO_TIPO, type Relato } from '@/lib/olx/relatos';

/**
 * Recados do administrador para o cliente (tabela olx_recados, supabase/olx/olx_05_recados.sql): soltos, escritos
 * no card do cliente em /olx/admin, ou em resposta a um relato de "Bugs / melhorias". O cliente lê no mesmo botão
 * do painel, que mostra o número dos que ele ainda não abriu; se ele ligou o Telegram, o recado chega lá também.
 */

export interface Recado {
  id: string;
  clienteId: string;
  criadoEm: number;
  texto: string;
  relatoId: string | null;
  /** De qual relato é a resposta, já escrito para o cliente ler ("Seu bug de 02/12: …"). */
  sobre: string | null;
  lidoEm: number | null;
}

export type NovoRecado = Omit<Recado, 'id' | 'lidoEm'>;

export const MAX_TEXTO_RECADO = 4000;
/** O painel do cliente mostra só os mais recentes. */
export const RECADOS_NO_PAINEL = 30;

const UUID = /^[0-9a-f-]{36}$/i;

/** Confere o que o admin mandou. Nunca lança: devolve o recado limpo ou o motivo da recusa. */
export function lerRecado(v: unknown): { clienteId: string; texto: string; relatoId: string | null } | { erro: string } {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const clienteId = typeof o.clienteId === 'string' ? o.clienteId.trim() : '';
  const texto = (typeof o.texto === 'string' ? o.texto : '').replace(/\r\n?/g, '\n').trim();
  const relatoId = typeof o.relatoId === 'string' && o.relatoId ? o.relatoId : null;
  if (!clienteId) return { erro: 'Escolha o cliente.' };
  if (!texto) return { erro: 'Escreva o recado.' };
  if (texto.length > MAX_TEXTO_RECADO) return { erro: `O recado passou de ${MAX_TEXTO_RECADO} letras.` };
  if (relatoId && !UUID.test(relatoId)) return { erro: 'Relato inválido.' };
  return { clienteId, texto, relatoId };
}

const diaMes = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });

/** "Seu bug de 02/12: “O robô não liga…”" — o começo do relato que a resposta responde. */
export function sobreRelato(r: Pick<Relato, 'tipo' | 'criadoEm' | 'texto'>): string {
  const tipo = (ROTULO_TIPO[r.tipo] ?? ROTULO_TIPO.bug).toLowerCase();
  const inicio = r.texto.trim().replace(/\s+/g, ' ');
  const trecho = inicio.length > 120 ? `${inicio.slice(0, 120)}…` : inicio;
  return `${r.tipo === 'melhoria' ? 'Sua' : 'Seu'} ${tipo} de ${diaMes(r.criadoEm)}${trecho ? `: “${trecho}”` : ' (só o print)'}`;
}

export const naoLidos = (lista: readonly Pick<Recado, 'lidoEm'>[]) => lista.filter((r) => r.lidoEm == null).length;
