import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { lerEstadoRobo } from '@/lib/olx/armazem';
import { parearExtensao } from '@/lib/olx/contas';
import { decidirPonte } from '@/lib/olx/ponte';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * A extensão entra pelo painel, sem a senha de novo (lib/olx/ponte.ts). Quem chama é o ponte.js da extensão, que roda
 * dentro da página /olx: o pedido sai com o cookie de sessão do painel e a origem do próprio site, e a resposta (o
 * código) fica no mundo isolado da extensão, fora do alcance do código da página.
 */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const { eu, dono } = ctx;
    // O administrador olhando o painel de um cliente não pareia nada.
    if (dono.id !== eu.id) return NextResponse.json({ conectar: false, motivo: 'admin' }, { headers: SEM_CACHE });
    const decisao = decidirPonte(eu, await lerEstadoRobo(eu.id), Date.now());
    if (!decisao.conectar) return NextResponse.json(decisao, { headers: SEM_CACHE });
    const token = await parearExtensao(eu);
    return NextResponse.json({ conectar: true, token, nome: eu.nome }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
