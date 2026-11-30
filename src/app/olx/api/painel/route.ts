import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { lerConfig, lerEstadoRobo, lerLeads } from '@/lib/olx/armazem';
import { resumo } from '@/lib/olx/funil';
import { assinaturaValida } from '@/lib/olx/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Tudo que a tela do cliente mostra, numa chamada só. */
export async function GET(request: Request) {
  const ctx = await contexto(request, false);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const { dono } = ctx;
    const agora = Date.now();
    const [config, estado, leads] = await Promise.all([lerConfig(dono.id), lerEstadoRobo(dono.id), lerLeads(dono.id)]);
    return NextResponse.json(
      {
        cliente: { id: dono.id, nome: dono.nome, email: dono.email, papel: dono.papel, ativoAte: dono.ativoAte, assinaturaValida: assinaturaValida(dono, agora), extensaoPareada: dono.extTokenHash != null },
        config,
        estado,
        leads: leads.sort((a, b) => b.encontradoEm - a.encontradoEm).slice(0, 600),
        resumo: resumo(leads),
        agora,
      },
      { headers: SEM_CACHE },
    );
  } catch (e) {
    return falha(e);
  }
}
