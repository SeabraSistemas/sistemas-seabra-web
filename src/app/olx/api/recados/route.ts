import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { repo } from '@/lib/olx/armazem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** O cliente abriu os recados: o número no botão some. O admin olhando o painel dele não conta como lido. */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const { eu, dono } = ctx;
    const marcados = eu.id === dono.id ? await repo().marcarRecadosLidos(dono.id, Date.now()) : 0;
    return NextResponse.json({ ok: true, marcados }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
