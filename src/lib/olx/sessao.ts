import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Sessão do /olx: cookie assinado (HMAC-SHA256) com segredo próprio (OLX_SESSION_SECRET, 32+ caracteres).
 * O valor leva o id do cliente e a "geração" dele: trocar a senha ou bloquear o cliente sobe a geração e
 * derruba todas as sessões abertas, sem lista de sessões no banco.
 *
 *   o1.<clienteId>.<geracao>.<expiraEm>.<assinatura>
 */
export const OLX_COOKIE = 'olx_sessao';
export const OLX_COOKIE_PATH = '/olx';
export const SESSAO_DIAS = 30;

function segredo(): string | null {
  const s = process.env.OLX_SESSION_SECRET;
  return s && s.length >= 32 ? s : null;
}

const assinar = (payload: string, chave: string) => createHmac('sha256', chave).update(payload).digest('hex');

/** HMAC (hex) de um texto com o segredo do /olx, para outros usos (link do Telegram, segredo do webhook). null sem segredo. */
export function assinarComSegredo(texto: string): string | null {
  const chave = segredo();
  return chave ? assinar(texto, chave) : null;
}

export function assinarSessao(c: { id: string; geracao: number }, agora = Date.now()): string | null {
  const chave = segredo();
  if (!chave || !/^[a-z0-9_-]{1,40}$/i.test(c.id)) return null;
  const payload = `o1.${c.id}.${c.geracao}.${agora + SESSAO_DIAS * 86_400_000}`;
  return `${payload}.${assinar(payload, chave)}`;
}

export function lerSessao(valor: string | null | undefined, agora = Date.now()): { id: string; geracao: number } | null {
  const chave = segredo();
  if (!chave || !valor) return null;
  const p = valor.split('.');
  if (p.length !== 5 || p[0] !== 'o1') return null;
  const payload = p.slice(0, 4).join('.');
  const a = Buffer.from(p[4], 'hex');
  const b = Buffer.from(assinar(payload, chave), 'hex');
  if (a.length === 0 || a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const geracao = Number(p[2]);
  const expira = Number(p[3]);
  if (!Number.isInteger(geracao) || !Number.isFinite(expira) || agora > expira) return null;
  return { id: p[1], geracao };
}

export function opcoesCookie() {
  // lax (e não strict): o cliente abre o painel por link no WhatsApp e precisa chegar já logado.
  // Escritas continuam protegidas pela origem e pelo cabeçalho x-olx (ver acesso.ts).
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: OLX_COOKIE_PATH, maxAge: SESSAO_DIAS * 86_400 };
}

/** Chave da trava de tentativas: HMAC do e-mail, para não guardar e-mail digitado por terceiros. */
export function chaveTentativa(email: string): string {
  const e = email.trim().toLowerCase();
  const chave = segredo() ?? 'sem-segredo';
  return `e:${createHmac('sha256', chave).update(e).digest('hex').slice(0, 32)}`;
}

export interface Bloqueio {
  bloqueado: boolean;
  esperaSegundos: number;
}

const JANELA_MS = 15 * 60_000;

/**
 * Trava de tentativas do /olx (própria: não divide balde com o /adm, para erro de cliente nunca trancar o
 * painel do Felipe). Conta as falhas dos últimos 15 minutos depois do último acerto: 5 no mesmo e-mail ou
 * 10 no mesmo IP fecham por 15 minutos a partir da última falha.
 */
export function avaliarBloqueio(tentativas: { em: number; ip: string | null; chave: string; sucesso: boolean }[], ip: string | null, chave: string, agora: number): Bloqueio {
  const balde = (lista: typeof tentativas, teto: number): number => {
    const recentes = lista.filter((t) => t.em > agora - JANELA_MS);
    const ultimoAcerto = recentes.reduce((m, t) => (t.sucesso && t.em > m ? t.em : m), 0);
    const falhas = recentes.filter((t) => !t.sucesso && t.em > ultimoAcerto);
    if (falhas.length < teto) return 0;
    const ultima = Math.max(...falhas.map((t) => t.em));
    return Math.max(0, ultima + JANELA_MS - agora);
  };
  const porChave = balde(tentativas.filter((t) => t.chave === chave), 5);
  const porIp = ip ? balde(tentativas.filter((t) => t.ip === ip), 10) : 0;
  const ms = Math.max(porChave, porIp);
  return { bloqueado: ms > 0, esperaSegundos: Math.ceil(ms / 1000) };
}
