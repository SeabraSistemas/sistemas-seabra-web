import { NextResponse } from 'next/server';
import { falha, SEM_CACHE, soAdmin } from '@/lib/olx/acesso';
import { repo } from '@/lib/olx/armazem';
import { lerRecado, sobreRelato } from '@/lib/olx/recados';
import { avisar, avisoRecado } from '@/lib/olx/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Os recados que mandei aos clientes, mais novos primeiro, com quando cada um foi lido. */
export async function GET(request: Request) {
  const ctx = await soAdmin(request, false);
  if (ctx instanceof NextResponse) return ctx;
  try {
    return NextResponse.json({ recados: await repo().listarRecados(null, 300) }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}

/** Manda um recado a um cliente (solto ou em resposta a um relato) e avisa no Telegram dele, se ligado. */
export async function POST(request: Request) {
  const ctx = await soAdmin(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const lido = lerRecado(await request.json().catch(() => null));
  if ('erro' in lido) return NextResponse.json({ erro: lido.erro }, { status: 400, headers: SEM_CACHE });
  try {
    const cliente = await repo().clientePorId(lido.clienteId);
    if (!cliente) return NextResponse.json({ erro: 'Cliente não encontrado.' }, { status: 404, headers: SEM_CACHE });
    let sobre: string | null = null;
    if (lido.relatoId) {
      const relato = (await repo().listarRelatos(500)).find((r) => r.id === lido.relatoId);
      if (!relato || relato.clienteId !== cliente.id) return NextResponse.json({ erro: 'Esse relato não é desse cliente.' }, { status: 400, headers: SEM_CACHE });
      sobre = sobreRelato(relato);
    }
    const agora = Date.now();
    const id = await repo().criarRecado({ clienteId: cliente.id, criadoEm: agora, texto: lido.texto, relatoId: lido.relatoId, sobre });
    let telegram = false;
    if (cliente.telegramChatId) {
      const { texto, botoes } = avisoRecado(cliente, lido.texto, sobre, `${new URL(request.url).origin}/olx`);
      telegram = (await avisar(cliente, texto, botoes)).ok;
    }
    return NextResponse.json({ ok: true, id, telegram }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
