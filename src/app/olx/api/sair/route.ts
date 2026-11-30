import { NextResponse } from 'next/server';
import { mesmaOrigem } from '@/lib/adm/auth';
import { OLX_COOKIE, opcoesCookie } from '@/lib/olx/sessao';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (!mesmaOrigem(request, url)) return new NextResponse('Origem inválida.', { status: 403 });
  const r = NextResponse.redirect(new URL('/olx/entrar', url.origin), 303);
  r.headers.set('Cache-Control', 'no-store');
  r.cookies.set(OLX_COOKIE, '', { ...opcoesCookie(), maxAge: 0 });
  return r;
}
