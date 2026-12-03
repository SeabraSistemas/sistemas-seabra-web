import { after, NextResponse } from 'next/server';
import { clienteDaExtensao, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { registrarPresenca } from '@/lib/olx/aplicar';
import { lerConfig, lerEstadoRobo, lerLeads } from '@/lib/olx/armazem';
import { VERSAO_ATUAL_EXTENSAO, VERSAO_MINIMA_EXTENSAO, versaoMenor } from '@/lib/olx/extensao';
import { proximaTarefa, type Tarefa } from '@/lib/olx/tarefa';
import { assinaturaValida } from '@/lib/olx/tipos';
import { vigiar } from '@/lib/olx/vigia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A extensão pergunta "o que faço agora?". Ritmo, tetos e horário são decididos aqui, nunca na extensão. */
export async function GET(request: Request) {
  const cliente = await clienteDaExtensao(request);
  if (cliente instanceof NextResponse) return cliente;
  try {
    const agora = Date.now();
    const versao = (request.headers.get('x-olx-versao') ?? '').slice(0, 20) || null;
    await registrarPresenca(cliente.id, versao, agora);
    let tarefa: Tarefa;
    if (!assinaturaValida(cliente, agora)) tarefa = { tipo: 'nada', motivo: 'assinatura vencida ou conta bloqueada: fale com o Felipe', proximaEmSeg: 600 };
    else if (versao && versaoMenor(versao, VERSAO_MINIMA_EXTENSAO)) tarefa = { tipo: 'nada', motivo: `extensão ${versao} desatualizada: baixe a ${VERSAO_ATUAL_EXTENSAO} na aba Extensão do painel`, proximaEmSeg: 300 };
    else {
      const [cfg, leads, estado] = await Promise.all([lerConfig(cliente.id), lerLeads(cliente.id), lerEstadoRobo(cliente.id)]);
      tarefa = proximaTarefa(cfg, leads, estado, agora);
    }
    // A conversa das extensões é o relógio da vigia (de 5 em 5 min, depois de responder).
    const origem = new URL(request.url).origin;
    after(() => vigiar(origem));
    return NextResponse.json({ tarefa, agora, cliente: cliente.nome, versaoMinima: VERSAO_MINIMA_EXTENSAO, versaoAtual: VERSAO_ATUAL_EXTENSAO }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
