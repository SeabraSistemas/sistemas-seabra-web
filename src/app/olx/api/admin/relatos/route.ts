import { NextResponse } from 'next/server';
import { falha, SEM_CACHE, soAdmin } from '@/lib/olx/acesso';
import { repo } from '@/lib/olx/armazem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Os relatos de problema (sem as imagens), ou a imagem de um só (?imagem=<id>). */
export async function GET(request: Request) {
  const ctx = await soAdmin(request, false);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const id = new URL(request.url).searchParams.get('imagem');
    if (id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ erro: 'pedido inválido' }, { status: 400, headers: SEM_CACHE });
      return NextResponse.json({ imagem: await repo().imagemRelato(id) }, { headers: SEM_CACHE });
    }
    const [relatos, clientes] = await Promise.all([repo().listarRelatos(200), repo().listarClientes()]);
    const nomes = new Map(clientes.map((c) => [c.id, { nome: c.nome, email: c.email }]));
    return NextResponse.json({ relatos: relatos.map((r) => ({ ...r, cliente: nomes.get(r.clienteId) ?? { nome: r.clienteId, email: '' } })) }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}

/** Marca um relato como resolvido (ou reabre). */
export async function PATCH(request: Request) {
  const ctx = await soAdmin(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const c = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (!c || typeof c.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(c.id) || (c.status !== 'novo' && c.status !== 'resolvido')) {
    return NextResponse.json({ erro: 'pedido inválido' }, { status: 400, headers: SEM_CACHE });
  }
  try {
    const ok = await repo().marcarRelato(c.id, c.status, Date.now());
    return NextResponse.json({ ok }, { status: ok ? 200 : 404, headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
