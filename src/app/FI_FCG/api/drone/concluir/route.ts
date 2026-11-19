import { NextResponse } from 'next/server';
import { sessaoApi } from '@/lib/fi-fcg/sessao';
import { publicClient } from '@/lib/adm/supabase-admin';
import { BUCKET_DRONE } from '@/lib/fi-fcg/drone';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Confere no Storage que o arquivo chegou inteiro e só então marca o envio como ok. */
export async function POST(req: Request) {
  const email = await sessaoApi();
  if (!email) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 });
  const supa = publicClient();
  if (!supa) return NextResponse.json({ erro: 'Falta configurar o acesso ao banco.' }, { status: 503 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ erro: 'Pedido inválido.' }, { status: 400 });

  const { data: linha } = await supa.from('painel_drone_envio').select('caminho, tamanho_bytes').eq('id', id).maybeSingle();
  if (!linha) return NextResponse.json({ erro: 'Envio não encontrado.' }, { status: 404 });
  const pasta = linha.caminho.split('/').slice(0, -1).join('/');
  const arquivo = linha.caminho.split('/').pop() as string;
  const { data: achados } = await supa.storage.from(BUCKET_DRONE).list(pasta, { search: arquivo, limit: 5 });
  const obj = achados?.find((o) => o.name === arquivo);
  const tam = Number((obj?.metadata as { size?: number } | undefined)?.size ?? 0);
  if (!obj || tam !== Number(linha.tamanho_bytes)) return NextResponse.json({ erro: 'O arquivo não chegou inteiro. Mande de novo.' }, { status: 409 });
  await supa.from('painel_drone_envio').update({ status: 'ok' }).eq('id', id);
  return NextResponse.json({ ok: true });
}
