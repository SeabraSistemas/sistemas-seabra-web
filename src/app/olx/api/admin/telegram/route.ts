import { NextResponse } from 'next/server';
import { falha, SEM_CACHE, soAdmin } from '@/lib/olx/acesso';
import { configurarBot, situacaoBot } from '@/lib/olx/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Como está o bot de avisos (sem o token). */
export async function GET(request: Request) {
  const ctx = await soAdmin(request, false);
  if (ctx instanceof NextResponse) return ctx;
  try {
    return NextResponse.json(await situacaoBot(), { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}

/** O administrador cola o token do BotFather: confere, liga o webhook neste site e guarda. */
export async function POST(request: Request) {
  const ctx = await soAdmin(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const c = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof c?.token === 'string' ? c.token.trim() : '';
  try {
    const r = await configurarBot(token, new URL(request.url).origin);
    return NextResponse.json(r.ok ? { ok: true, usuario: r.usuario } : { erro: r.erro }, { status: r.ok ? 200 : 400, headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
