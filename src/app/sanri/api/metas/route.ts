import { NextResponse } from 'next/server';
import { hojeBrasilia } from '@/lib/sanri/avisos';
import { sessaoApi } from '@/lib/sanri/sessao';
import { validarLancamento } from '@/lib/sanri/metas-acompanhamento';
import { excluirLancamento, lancar } from '@/lib/sanri/metas-acompanhamento-queries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Lança uma nota, laudo ou contagem: { metaId, data, valor?, numerador?, denominador?, nota? }. */
export async function POST(request: Request) {
  const email = await sessaoApi();
  if (!email) return NextResponse.json({ erro: 'sem sessão' }, { status: 401 });

  const c = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const l = validarLancamento(c, hojeBrasilia());
  if (typeof l === 'string') return NextResponse.json({ erro: l }, { status: 400 });

  const r = await lancar(l, email);
  if (!r.ok) return NextResponse.json({ erro: r.erro }, { status: r.status });
  return NextResponse.json(r, { status: 201 });
}

/** Exclui um lançamento: { id }. */
export async function DELETE(request: Request) {
  const email = await sessaoApi();
  if (!email) return NextResponse.json({ erro: 'sem sessão' }, { status: 401 });

  const c = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof c.id === 'number' ? c.id : Number(c.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ erro: 'lançamento inválido' }, { status: 400 });

  const r = await excluirLancamento(id);
  if (!r.ok) return NextResponse.json({ erro: r.erro }, { status: r.status });
  return NextResponse.json(r);
}
