import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { atualizarEstado, atualizarLeads, gravarConfig } from '@/lib/olx/armazem';
import { buscasComRegrasNovas, esquecerIgnorados } from '@/lib/olx/funil';
import { normalizarConfig } from '@/lib/olx/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PUT(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const texto = await request.text();
  if (texto.length > 500_000) return NextResponse.json({ erro: 'grande demais' }, { status: 413 });
  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return NextResponse.json({ erro: 'json inválido' }, { status: 400 });
  }
  try {
    const id = ctx.dono.id;
    const nova = normalizarConfig(corpo);
    const antes = await gravarConfig(id, nova);
    // Saiu do ensaio: o que foi só digitado (sem enviar) volta para a fila, senão o envio real nunca chegaria neles.
    if (antes.modoSimulado && !nova.modoSimulado) {
      await atualizarLeads(id, (leads) => ({
        leads: leads.map((l) => (l.status === 'enviado' && !l.real ? { ...l, status: 'fila' as const, enviadoEm: null, mensagem: null, tentativas: 0, motivo: null } : l)),
        resultado: null,
      }));
    }
    // Mudou o que a busca exige: os anúncios que ela tinha ignorado são lidos de novo com as regras novas, e a busca
    // roda já na próxima rodada do robô (sem esperar o intervalo de releitura).
    const mudadas = buscasComRegrasNovas(antes, nova);
    if (mudadas.length > 0) {
      await atualizarLeads(id, (leads) => ({ leads: esquecerIgnorados(leads, mudadas).leads, resultado: null }));
      await atualizarEstado(id, (e) => ({ ...e, ultimaBuscaEm: Object.fromEntries(Object.entries(e.ultimaBuscaEm).filter(([b]) => !mudadas.includes(b))) }));
    }
    // Avisa o que a normalização mudou de forma relevante (busca que não é da OLX cai sem barulho).
    const pedidas = Array.isArray((corpo as { buscas?: unknown[] })?.buscas) ? (corpo as { buscas: unknown[] }).buscas.length : 0;
    return NextResponse.json({ config: nova, buscasDescartadas: Math.max(0, pedidas - nova.buscas.length) }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
