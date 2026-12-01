import type { Cliente, EstadoRobo } from '@/lib/olx/tipos';

/**
 * Entrada da extensão pelo painel (scripts/olx-extensao/ponte.js). Quando a extensão de um Chrome ainda não entrou
 * em conta nenhuma e o cliente abre o painel /olx nesse Chrome, a extensão pede ao site o código da conta logada,
 * sem a senha de novo. Este é o juízo do site sobre o pedido.
 *
 *   admin          não: o administrador entra pelo ícone da extensão (o Chrome de testes dele já está pareado).
 *   outro-chrome   não: outra extensão trabalhou nesta conta nos últimos minutos. Trocar de Chrome continua sendo
 *                  pelo ícone, de propósito, para dois Chromes com o painel aberto não ficarem tomando a conta um do outro.
 */
export type DecisaoPonte = { conectar: true } | { conectar: false; motivo: 'admin' | 'outro-chrome' };

/** Quanto tempo sem sinal para considerar que nenhuma outra extensão está trabalhando nesta conta. */
export const PONTE_OUTRA_ATIVA_MS = 5 * 60_000;

export function decidirPonte(eu: Pick<Cliente, 'papel' | 'extTokenHash'>, estado: Pick<EstadoRobo, 'extensaoVistaEm'>, agora: number): DecisaoPonte {
  if (eu.papel === 'admin') return { conectar: false, motivo: 'admin' };
  const outraAtiva = eu.extTokenHash != null && estado.extensaoVistaEm != null && agora - estado.extensaoVistaEm < PONTE_OUTRA_ATIVA_MS;
  return outraAtiva ? { conectar: false, motivo: 'outro-chrome' } : { conectar: true };
}
