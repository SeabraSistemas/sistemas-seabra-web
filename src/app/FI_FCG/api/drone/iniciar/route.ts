import { NextResponse } from 'next/server';
import { sessaoApi } from '@/lib/fi-fcg/sessao';
import { publicClient } from '@/lib/adm/supabase-admin';
import { FAZENDAS, PRODUTOR_ID } from '@/lib/fi-fcg/meta/fazendas';
import { BUCKET_DRONE, caminhoDoEnvio, validarEnvio } from '@/lib/fi-fcg/drone';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Corpo {
  nome?: string;
  tipo?: string;
  tamanho?: number;
  propriedadeId?: number | null;
  dataVoo?: string | null;
  observacao?: string | null;
}

/** Reserva o lugar do arquivo e devolve um endereço de envio assinado: o arquivo vai direto do navegador ao Storage, sem passar pelo servidor (vídeo de drone passa de 4,5 MB). */
export async function POST(req: Request) {
  const email = await sessaoApi();
  if (!email) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 });
  const supa = publicClient();
  if (!supa) return NextResponse.json({ erro: 'Falta configurar o acesso ao banco.' }, { status: 503 });

  let c: Corpo;
  try {
    c = (await req.json()) as Corpo;
  } catch {
    return NextResponse.json({ erro: 'Pedido inválido.' }, { status: 400 });
  }
  const nome = String(c.nome ?? '').slice(0, 200);
  const v = validarEnvio(nome, String(c.tipo ?? ''), Number(c.tamanho));
  if (!v.ok) return NextResponse.json({ erro: v.erro }, { status: 400 });
  const prop = c.propriedadeId ?? null;
  if (prop != null && !FAZENDAS.some((f) => f.id === prop)) return NextResponse.json({ erro: 'Fazenda inválida.' }, { status: 400 });
  const dataVoo = c.dataVoo && /^\d{4}-\d{2}-\d{2}$/.test(c.dataVoo) ? c.dataVoo : null;
  const obs = c.observacao ? String(c.observacao).slice(0, 500) : null;

  const id = crypto.randomUUID();
  const caminho = caminhoDoEnvio(id, prop, nome);
  const { error: e1 } = await supa.from('painel_drone_envio').insert({
    id, produtor_id: PRODUTOR_ID, propriedade_id: prop, caminho, nome_original: nome, tipo: v.tipo,
    tamanho_bytes: Math.round(Number(c.tamanho)), data_voo: dataVoo, observacao: obs, enviado_por: email,
  });
  if (e1) return NextResponse.json({ erro: 'Não consegui registrar o envio.' }, { status: 500 });
  const { data, error } = await supa.storage.from(BUCKET_DRONE).createSignedUploadUrl(caminho);
  if (error || !data) return NextResponse.json({ erro: 'Não consegui abrir o envio.' }, { status: 500 });
  return NextResponse.json({ id, url: data.signedUrl });
}
