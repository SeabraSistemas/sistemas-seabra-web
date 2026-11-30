import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { trocarSenha } from '@/lib/olx/contas';
import { assinarSessao, OLX_COOKIE, opcoesCookie } from '@/lib/olx/sessao';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** O próprio cliente troca a senha (a provisória que recebeu, por exemplo). Derruba as outras sessões. */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  if (ctx.dono.id !== ctx.eu.id) return NextResponse.json({ erro: 'só o próprio cliente troca a senha' }, { status: 403 });
  const c = (await request.json().catch(() => null)) as { atual?: unknown; nova?: unknown } | null;
  const atual = typeof c?.atual === 'string' ? c.atual : '';
  const nova = typeof c?.nova === 'string' ? c.nova : '';
  try {
    const r = await trocarSenha(ctx.eu, atual, nova);
    if (!r.ok) return NextResponse.json({ erro: r.erro }, { status: 400, headers: SEM_CACHE });
    const resposta = NextResponse.json({ ok: true }, { headers: SEM_CACHE });
    const valor = assinarSessao(r.cliente);
    if (valor) resposta.cookies.set(OLX_COOKIE, valor, opcoesCookie()); // esta sessão continua; as outras caem
    return resposta;
  } catch (e) {
    return falha(e);
  }
}
