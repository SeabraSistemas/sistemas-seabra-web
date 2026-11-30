import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { atualizarLeads } from '@/lib/olx/armazem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Ação manual sobre um lead: marcar que respondeu, descartar, ou devolver para a fila. */
export async function PATCH(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const c = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (!c || typeof c.id !== 'string' || !['respondeu', 'descartado', 'fila'].includes(String(c.status))) {
    return NextResponse.json({ erro: 'pedido inválido' }, { status: 400 });
  }
  const status = c.status as 'respondeu' | 'descartado' | 'fila';
  const agora = Date.now();
  try {
    const achou = await atualizarLeads(ctx.dono.id, (leads) => {
      const i = leads.findIndex((l) => l.id === c.id);
      if (i < 0) return { leads, resultado: false };
      const l = leads[i];
      // "fila" só vale para quem NÃO foi enviado (erro/ignorado): reenviar para quem já recebeu seria repetir a mensagem.
      if (status === 'fila' && l.enviadoEm != null) return { leads, resultado: false };
      const novo = { ...l, status, motivo: status === 'descartado' ? 'descartado à mão' : status === 'respondeu' ? 'marcado à mão' : null, tentativas: status === 'fila' ? 0 : l.tentativas };
      if (status === 'respondeu') novo.respondeuEm = l.respondeuEm ?? agora;
      const copia = leads.slice();
      copia[i] = novo;
      return { leads: copia, resultado: true };
    });
    return NextResponse.json({ ok: achou }, { status: achou ? 200 : 404, headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
