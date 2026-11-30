import { NextResponse } from 'next/server';
import { mesmaOrigem } from '@/lib/adm/auth';
import { extrairIp } from '@/lib/adm/audit';
import { autenticar } from '@/lib/olx/contas';
import { FaltaConfigurar } from '@/lib/olx/armazem';
import { assinarSessao, OLX_COOKIE, opcoesCookie } from '@/lib/olx/sessao';

/**
 * Login do painel /olx (formulário: email, senha). A resposta só diz "não confere" e tem tempo mínimo fixo,
 * para não revelar quem é cliente. A trava de tentativas é a do próprio /olx (sessao.ts).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PISO_MS = 450;
const piso = async (inicio: number) => {
  const falta = PISO_MS - (Date.now() - inicio);
  if (falta > 0) await new Promise((r) => setTimeout(r, falta));
};

function paraLogin(origem: string, params: Record<string, string>) {
  const url = new URL('/olx/entrar', origem);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const r = NextResponse.redirect(url, 303);
  r.headers.set('Cache-Control', 'no-store');
  return r;
}

export async function POST(request: Request) {
  const inicio = Date.now();
  const url = new URL(request.url);
  if (!mesmaOrigem(request, url)) {
    await piso(inicio);
    return new NextResponse('Origem inválida.', { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  let email = '';
  let senha = '';
  try {
    const f = await request.formData();
    email = String(f.get('email') ?? '').slice(0, 254);
    senha = String(f.get('senha') ?? '').slice(0, 200);
  } catch {
    // corpo que não é formulário: cai no "não confere" abaixo, com o mesmo custo
  }
  try {
    const r = await autenticar(email, senha, extrairIp(request.headers));
    if (!r.ok) {
      await piso(inicio);
      return paraLogin(url.origin, r.motivo === 'bloqueado' ? { erro: 'bloqueado', espera: String(r.esperaSegundos) } : { erro: r.motivo });
    }
    const valor = assinarSessao(r.cliente);
    if (!valor) {
      console.error('[olx] OLX_SESSION_SECRET ausente ou curto demais');
      await piso(inicio);
      return paraLogin(url.origin, { erro: 'config' });
    }
    await piso(inicio);
    const resposta = NextResponse.redirect(new URL(r.cliente.papel === 'admin' ? '/olx/admin' : '/olx', url.origin), 303);
    resposta.headers.set('Cache-Control', 'no-store');
    resposta.cookies.set(OLX_COOKIE, valor, opcoesCookie());
    return resposta;
  } catch (e) {
    console.error('[olx] login falhou:', e instanceof Error ? e.message : e);
    await piso(inicio);
    return paraLogin(url.origin, { erro: e instanceof FaltaConfigurar ? 'config' : 'servidor' });
  }
}
