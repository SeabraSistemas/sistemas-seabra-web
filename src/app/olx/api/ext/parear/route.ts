import { NextResponse } from 'next/server';
import { extrairIp } from '@/lib/adm/audit';
import { falha, SEM_CACHE } from '@/lib/olx/acesso';
import { autenticar, parearExtensao } from '@/lib/olx/contas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * A extensão entra com o MESMO e-mail e senha do painel e recebe o código dela. Parear de novo (outro Chrome,
 * reinstalação) troca o código e desliga o Chrome que estava pareado antes: um robô por conta.
 * Chamada pelo popup da extensão (origem chrome-extension://), por isso não confere a origem.
 */
export async function POST(request: Request) {
  const inicio = Date.now();
  const c = (await request.json().catch(() => null)) as { email?: unknown; senha?: unknown } | null;
  const email = typeof c?.email === 'string' ? c.email.slice(0, 254) : '';
  const senha = typeof c?.senha === 'string' ? c.senha.slice(0, 200) : '';
  try {
    const r = await autenticar(email, senha, extrairIp(request.headers));
    const falta = 450 - (Date.now() - inicio);
    if (falta > 0) await new Promise((res) => setTimeout(res, falta));
    if (!r.ok) {
      const msg = r.motivo === 'bloqueado' ? `Muitas tentativas. Tente de novo em ${Math.ceil(r.esperaSegundos / 60)} min.` : r.motivo === 'config' ? 'O serviço ainda não está configurado.' : 'E-mail ou senha não conferem.';
      return NextResponse.json({ erro: msg }, { status: r.motivo === 'bloqueado' ? 429 : 401, headers: SEM_CACHE });
    }
    const token = await parearExtensao(r.cliente);
    return NextResponse.json({ token, nome: r.cliente.nome }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
