import { NextResponse } from 'next/server';
import { processarAtualizacao, webhookAutentico } from '@/lib/olx/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Webhook do bot de avisos. Só aceita chamada com o segredo combinado no setWebhook (ver telegram.ts).
 * Responde 200 mesmo quando algo falha por dentro: senão o Telegram repete a mesma mensagem sem parar.
 */
export async function POST(request: Request) {
  if (!webhookAutentico(request.headers.get('x-telegram-bot-api-secret-token'))) return new NextResponse(null, { status: 401 });
  const corpo = await request.json().catch(() => null);
  try {
    await processarAtualizacao(corpo);
  } catch (e) {
    console.error('[olx] webhook do Telegram:', e instanceof Error ? e.message : e);
  }
  return NextResponse.json({ ok: true });
}
