import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { mesmaOrigem } from '@/lib/adm/auth';
import { FaltaConfigurar, repo } from '@/lib/olx/armazem';
import { clienteDoToken } from '@/lib/olx/contas';
import { lerSessao, OLX_COOKIE } from '@/lib/olx/sessao';
import type { Cliente } from '@/lib/olx/tipos';

/**
 * Portões do /olx, no site e no `npm run dev` igual (os dois usam o mesmo banco e o mesmo login).
 *
 *   painel     cookie de sessão (sessao.ts). O administrador pode abrir o painel de qualquer cliente com
 *              ?c=<id>; um cliente só enxerga o próprio.
 *   escrita    além da sessão, Origin do próprio site e o cabeçalho `x-olx: 1`, que um formulário de outro
 *              site não consegue mandar.
 *   extensão   Authorization: Bearer <código>, criado no pareamento; no banco só o sha256 dele.
 */
export const SEM_CACHE = { 'Cache-Control': 'no-store' };

const erro = (msg: string, status: number) => NextResponse.json({ erro: msg }, { status, headers: SEM_CACHE });

/** Quem está logado (ou null). Sessão de cliente bloqueado ou de geração velha não vale. */
export async function sessaoAtual(): Promise<Cliente | null> {
  const s = lerSessao((await cookies()).get(OLX_COOKIE)?.value);
  if (!s) return null;
  const c = await repo().clientePorId(s.id);
  if (!c || c.geracao !== s.geracao || (!c.ativo && c.papel !== 'admin')) return null;
  return c;
}

export interface Contexto {
  /** Quem está logado. */
  eu: Cliente;
  /** De quem são os dados (o próprio, ou o cliente que o administrador abriu). */
  dono: Cliente;
}

export async function contexto(request: Request, escrita: boolean): Promise<Contexto | NextResponse> {
  try {
    const url = new URL(request.url);
    if (escrita) {
      if (!mesmaOrigem(request, url)) return erro('origem não permitida', 403);
      if (request.headers.get('x-olx') !== '1') return erro('cabeçalho ausente', 403);
    }
    const eu = await sessaoAtual();
    if (!eu) return erro('entre de novo', 401);
    const c = url.searchParams.get('c');
    if (!c || c === eu.id) return { eu, dono: eu };
    if (eu.papel !== 'admin') return erro('não permitido', 403);
    const dono = await repo().clientePorId(c);
    return dono ? { eu, dono } : erro('cliente não encontrado', 404);
  } catch (e) {
    return falha(e);
  }
}

export async function soAdmin(request: Request, escrita: boolean): Promise<Contexto | NextResponse> {
  const ctx = await contexto(request, escrita);
  if (ctx instanceof NextResponse) return ctx;
  return ctx.eu.papel === 'admin' ? ctx : erro('só o administrador', 403);
}

/** Rotas da extensão: o código pareado identifica o cliente. */
export async function clienteDaExtensao(request: Request): Promise<Cliente | NextResponse> {
  try {
    const cab = request.headers.get('authorization');
    if (!cab?.startsWith('Bearer ')) return erro('não autorizado', 401);
    const c = await clienteDoToken(cab.slice(7).trim());
    return c ?? erro('extensão desconectada: entre de novo pelo ícone da extensão', 401);
  } catch (e) {
    return falha(e);
  }
}

export function falha(e: unknown): NextResponse {
  if (e instanceof FaltaConfigurar) return erro(e.message, 503);
  console.error('[olx]', e instanceof Error ? e.message : e);
  return erro('erro no servidor; tente de novo em instantes', 500);
}
