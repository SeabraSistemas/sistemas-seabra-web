import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { repo } from '@/lib/olx/armazem';
import { avisar, avisoTeste } from '@/lib/olx/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Avisos no Telegram do cliente: mandar um teste ou desligar. (Ligar é pelo link que o painel já mostra.) */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const c = (await request.json().catch(() => null)) as { acao?: unknown } | null;
  const { dono } = ctx;
  try {
    if (c?.acao === 'testar') {
      const r = await avisar(dono, avisoTeste(dono));
      return NextResponse.json(r.ok ? { ok: true } : { erro: r.erro }, { status: r.ok ? 200 : 400, headers: SEM_CACHE });
    }
    if (c?.acao === 'desligar') {
      await repo().definirTelegram(dono.id, null, null);
      return NextResponse.json({ ok: true }, { headers: SEM_CACHE });
    }
    return NextResponse.json({ erro: 'ação desconhecida' }, { status: 400, headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
