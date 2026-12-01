import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { atualizarEstado, lerConfig } from '@/lib/olx/armazem';
import { buscasParaAgora } from '@/lib/olx/tarefa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * "Buscar agora": as buscas ativas ficam vencidas e a extensão lê todas na próxima conversa com o painel (até
 * 1 minuto, com o Chrome aberto e dentro do horário), sem esperar o intervalo de releitura. Busca lida há menos
 * de 2 minutos fica como está: a extensão pode estar no meio dela.
 */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const id = ctx.dono.id;
    const cfg = await lerConfig(id);
    const agora = Date.now();
    let liberadas: string[] = [];
    await atualizarEstado(id, (e) => {
      const r = buscasParaAgora(cfg, e.ultimaBuscaEm, agora);
      liberadas = r.liberadas;
      return { ...e, ultimaBuscaEm: r.ultimaBuscaEm };
    });
    return NextResponse.json({ ok: true, buscas: liberadas.length, ativas: cfg.buscas.filter((b) => b.ativa).length }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
