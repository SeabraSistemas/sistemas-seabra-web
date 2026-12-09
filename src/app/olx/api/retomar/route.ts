import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { atualizarEstado } from '@/lib/olx/armazem';
import { soltarPausa } from '@/lib/olx/pausa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** "Retomar o robô" com pausa automática: o cliente conferiu a OLX no navegador e manda o robô voltar já. */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const agora = Date.now();
    let soltou = false;
    await atualizarEstado(ctx.dono.id, (e) => {
      soltou = e.pausadoAte > agora;
      return soltou ? soltarPausa(e) : e;
    });
    return NextResponse.json({ ok: true, soltou }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
