import { timingSafeEqual } from 'node:crypto';
import { repo } from '@/lib/olx/armazem';
import { assinarComSegredo } from '@/lib/olx/sessao';
import type { Cliente } from '@/lib/olx/tipos';

/**
 * Avisos do /olx pelo Telegram: UM bot para todos os clientes.
 *
 *   ligar     o painel mostra um link t.me/<bot>?start=<código>. O código é assinado (HMAC do
 *             OLX_SESSION_SECRET) e vence em 2 horas; quem abre e toca em Começar liga aquele chat
 *             àquele cliente. Ninguém digita número nem token.
 *   avisar    vendedor respondeu, OLX bloqueou/pediu verificação, OLX saiu da conta. Mandado pelo servidor
 *             quando a extensão devolve o resultado.
 *   desligar  /parar no Telegram, botão no painel, ou o próprio cliente bloquear o bot.
 *
 * O token do bot é colado pelo administrador em /olx/admin e fica em olx_ajustes (só a service_role lê);
 * OLX_TELEGRAM_TOKEN no ambiente, se existir, tem precedência. O token nunca vai para o navegador nem para log.
 */

export interface Bot {
  token: string;
  usuario: string;
}

interface AjusteTelegram {
  token: string;
  usuario: string;
  configuradoEm: number;
}

type Botao = { text: string; url: string };

const VALIDADE_LINK_MS = 2 * 3_600_000;
export const FORMATO_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;

let cache: { em: number; bot: Bot | null } | null = null;

/** Para os testes (e depois de trocar o token). */
export function esquecerBot() {
  cache = null;
}

/** Chamada à API do Telegram. Nunca lança: falha de rede vira { ok: false }. */
async function chamar<T = unknown>(token: string, metodo: string, corpo: object): Promise<{ ok: boolean; result?: T; description?: string; error_code?: number }> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    return (await r.json()) as { ok: boolean; result?: T; description?: string; error_code?: number };
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.message : 'falha de rede' };
  }
}

/** O bot configurado (ou null). Guarda por 1 minuto para não ler o banco a cada aviso. */
export async function botConfigurado(agora = Date.now()): Promise<Bot | null> {
  if (cache && agora - cache.em < 60_000) return cache.bot;
  let bot: Bot | null = null;
  const doAmbiente = process.env.OLX_TELEGRAM_TOKEN?.trim();
  if (doAmbiente && FORMATO_TOKEN.test(doAmbiente)) {
    const eu = await chamar<{ username?: string }>(doAmbiente, 'getMe', {});
    if (eu.ok && eu.result?.username) bot = { token: doAmbiente, usuario: eu.result.username };
  } else {
    const a = await repo().lerAjuste<AjusteTelegram>('telegram');
    if (a?.token && a.usuario) bot = { token: a.token, usuario: a.usuario };
  }
  cache = { em: agora, bot };
  return bot;
}

/** Igual a botConfigurado, mas sem nunca derrubar quem chamou (o painel abre mesmo com o banco ou o Telegram fora). */
export async function botOuNada(): Promise<Bot | null> {
  try {
    return await botConfigurado();
  } catch (e) {
    console.warn('[olx] bot do Telegram indisponível:', e instanceof Error ? e.message : e);
    return null;
  }
}

// ── link de ligação ───────────────────────────────────────────────────────────────────────────────

const assinaturaLink = (id: string, exp: string) => assinarComSegredo(`tg.${id}.${exp}`)?.slice(0, 16) ?? null;

/** Código do /start: "<clienteId>-<vence em base36>-<assinatura>", só [A-Za-z0-9_-] e até 64 caracteres. */
export function codigoLigacao(clienteId: string, agora = Date.now()): string | null {
  const exp = Math.floor((agora + VALIDADE_LINK_MS) / 1000).toString(36);
  const sig = assinaturaLink(clienteId, exp);
  const codigo = sig ? `${clienteId}-${exp}-${sig}` : null;
  return codigo && /^[A-Za-z0-9_-]{1,64}$/.test(codigo) ? codigo : null;
}

export function lerCodigoLigacao(codigo: string, agora = Date.now()): string | null {
  const p = codigo.split('-');
  if (p.length < 3) return null;
  const sig = p.pop() as string;
  const exp = p.pop() as string;
  const id = p.join('-');
  const esperado = assinaturaLink(id, exp);
  if (!esperado || !iguais(sig, esperado)) return null;
  const vence = parseInt(exp, 36) * 1000;
  return Number.isFinite(vence) && agora <= vence ? id : null;
}

export function linkLigacao(bot: Pick<Bot, 'usuario'>, clienteId: string, agora = Date.now()): string | null {
  const c = codigoLigacao(clienteId, agora);
  return c ? `https://t.me/${bot.usuario}?start=${c}` : null;
}

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Segredo que o Telegram manda em cada chamada do webhook (X-Telegram-Bot-Api-Secret-Token). */
export const segredoWebhook = () => assinarComSegredo('olx-telegram-webhook')?.slice(0, 48) ?? null;

export function webhookAutentico(cabecalho: string | null): boolean {
  const s = segredoWebhook();
  return s != null && cabecalho != null && iguais(cabecalho, s);
}

// ── textos ────────────────────────────────────────────────────────────────────────────────────────

export const html = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dinheiro = (n: number | null) => (n == null ? null : `R$ ${n.toLocaleString('pt-BR')}`);
const rodape = (c: Pick<Cliente, 'nome'>) => `\n\n<i>Prospecção OLX · ${html(c.nome)}</i>`;

/** Só links https da OLX viram botão (o Telegram recusa a mensagem inteira se um botão tiver link ruim). */
function linkOlx(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'olx.com.br' || u.hostname.endsWith('.olx.com.br')) ? u.toString() : null;
  } catch {
    return null;
  }
}

export interface LeadAviso {
  leadId: string;
  titulo: string;
  url: string;
  preco: number | null;
  cidade: string;
  /** O que o vendedor escreveu (o robô leu no chat). */
  resposta?: string;
}

export function avisoResposta(c: Pick<Cliente, 'nome'>, l: LeadAviso): { texto: string; botoes: Botao[][] } {
  const linha2 = [dinheiro(l.preco), l.cidade.split(',')[0]?.trim()].filter(Boolean).join(' · ');
  const fala = l.resposta ? `\n\n“${html(l.resposta.slice(0, 300))}”` : '';
  const texto = `✅ <b>O vendedor respondeu</b>\n${html(l.titulo)}${linha2 ? `\n${html(linha2)}` : ''}${fala}\n\nAssuma a conversa no chat da OLX.${rodape(c)}`;
  const botoes: Botao[][] = [[{ text: 'Abrir a conversa', url: `https://chat.olx.com.br/?list-id=${encodeURIComponent(l.leadId)}` }]];
  const anuncio = linkOlx(l.url);
  if (anuncio) botoes.push([{ text: 'Ver o anúncio', url: anuncio }]);
  return { texto, botoes };
}

export const avisoBloqueio = (c: Pick<Cliente, 'nome'>, motivo: string) =>
  `⚠️ <b>O robô parou por 6 horas</b>\nA OLX bloqueou ou pediu verificação (${html(motivo.slice(0, 200))}).\n\nAbra a OLX no Chrome onde a extensão roda e resolva por lá. Eu nunca contorno bloqueio nem verificação.${rodape(c)}`;

export const avisoSaiuDaOlx = (c: Pick<Cliente, 'nome'>) =>
  `⚠️ <b>A OLX saiu da sua conta</b> no Chrome onde a extensão roda.\n\nEntre de novo na OLX nesse Chrome para o robô voltar a trabalhar.${rodape(c)}`;

/** Para o administrador: alguém relatou um bug ou sugeriu uma melhoria no painel. O botão só sai com link https. */
export function avisoRelato(
  quem: Pick<Cliente, 'nome' | 'email'>,
  texto: string,
  temImagem: boolean,
  aba: string | null,
  linkAdmin: string,
  tipo: 'bug' | 'melhoria' = 'bug',
): { texto: string; botoes: Botao[][] } {
  const corpo = texto ? html(texto.length > 600 ? `${texto.slice(0, 600)}…` : texto) : '<i>(sem texto, só o print)</i>';
  const extras = [temImagem ? 'com print' : 'sem print', aba ? `aba ${html(aba)}` : null].filter(Boolean).join(' · ');
  const titulo = tipo === 'melhoria' ? '💡 <b>Melhoria sugerida</b>' : '🐞 <b>Bug relatado</b>';
  const msg = `${titulo} por ${html(quem.nome)} (${html(quem.email)})\n\n${corpo}\n\n<i>${extras}</i>`;
  return { texto: msg, botoes: linkAdmin.startsWith('https://') ? [[{ text: 'Ver em /olx/admin', url: linkAdmin }]] : [] };
}

/** Para o cliente: escrevi um recado no painel dele (solto ou resposta a um relato). O botão só sai com link https. */
export function avisoRecado(c: Pick<Cliente, 'nome'>, texto: string, sobre: string | null, linkPainel: string): { texto: string; botoes: Botao[][] } {
  const corpo = html(texto.length > 1500 ? `${texto.slice(0, 1500)}…` : texto);
  const msg = `✉️ <b>Recado novo no painel</b>${sobre ? `\n<i>${html(sobre)}</i>` : ''}\n\n${corpo}${rodape(c)}`;
  return { texto: msg, botoes: linkPainel.startsWith('https://') ? [[{ text: 'Abrir o painel', url: linkPainel }]] : [] };
}

export const avisoTeste = (c: Pick<Cliente, 'nome'>) => `🔔 Teste: os avisos da Prospecção OLX estão chegando aqui.${rodape(c)}`;

const AJUDA =
  'Eu só mando os avisos da Prospecção OLX: vendedor que respondeu e qualquer parada do robô.\n\nPara ligar, entre no painel em sistemaseabra.com.br/olx, abra “Minha conta” e toque em “Ligar os avisos no Telegram”.\n\nPara desligar, mande /parar.';

// ── envio ─────────────────────────────────────────────────────────────────────────────────────────

async function mandar(bot: Bot, chatId: string, texto: string, botoes?: Botao[][]) {
  return chamar(bot.token, 'sendMessage', {
    chat_id: chatId,
    text: texto,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(botoes?.length ? { reply_markup: { inline_keyboard: botoes } } : {}),
  });
}

/**
 * Manda um aviso ao cliente, se ele ligou o Telegram. Nunca lança. Se o Telegram diz que o chat não existe
 * mais ou que o bot foi bloqueado, desliga o chat para não insistir.
 */
export async function avisar(c: Pick<Cliente, 'id' | 'telegramChatId'>, texto: string, botoes?: Botao[][]): Promise<{ ok: boolean; erro?: string }> {
  try {
    if (!c.telegramChatId) return { ok: false, erro: 'o Telegram não está ligado' };
    const bot = await botConfigurado();
    if (!bot) return { ok: false, erro: 'o bot do Telegram ainda não foi configurado' };
    const r = await mandar(bot, c.telegramChatId, texto, botoes);
    if (r.ok) return { ok: true };
    if (r.error_code === 403 || /chat not found|user is deactivated/i.test(r.description ?? '')) await repo().desligarChatTelegram(c.telegramChatId);
    return { ok: false, erro: r.description ?? 'o Telegram recusou' };
  } catch (e) {
    console.warn('[olx] aviso no Telegram falhou:', e instanceof Error ? e.message : e);
    return { ok: false, erro: 'falha ao avisar' };
  }
}

// ── webhook ───────────────────────────────────────────────────────────────────────────────────────

interface Atualizacao {
  message?: { text?: string; chat?: { id?: number | string; type?: string }; from?: { first_name?: string; last_name?: string; username?: string } };
}

/** O que alguém escreveu ao bot: /start <código> liga, /parar desliga, o resto recebe a ajuda. */
export async function processarAtualizacao(u: unknown, agora = Date.now()): Promise<void> {
  const msg = (u as Atualizacao | null)?.message;
  const chatId = msg?.chat?.id != null ? String(msg.chat.id) : null;
  if (!msg || !chatId || !/^-?\d{1,20}$/.test(chatId) || msg.chat?.type !== 'private') return;
  const bot = await botConfigurado(agora);
  if (!bot) return;
  const texto = String(msg.text ?? '').trim();
  const nome = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ').trim() || (msg.from?.username ? `@${msg.from.username}` : 'Telegram');

  const start = texto.match(/^\/start(?:@\w+)?(?:\s+(\S+))?/i);
  if (start?.[1]) {
    const id = lerCodigoLigacao(start[1], agora);
    const cliente = id ? await repo().clientePorId(id) : null;
    if (!cliente || (!cliente.ativo && cliente.papel !== 'admin')) {
      await mandar(bot, chatId, 'Esse link de ligação venceu ou não vale mais. Abra o painel de novo, vá em “Minha conta” e toque em “Ligar os avisos no Telegram”.');
      return;
    }
    await repo().definirTelegram(cliente.id, chatId, nome);
    await mandar(bot, chatId, `Pronto, ${html(nome.split(' ')[0])}. Os avisos da Prospecção OLX vão chegar aqui: vendedor que respondeu e qualquer parada do robô.\n\nPara desligar, mande /parar ou use o painel.${rodape(cliente)}`);
    return;
  }
  if (/^\/parar\b/i.test(texto)) {
    const n = await repo().desligarChatTelegram(chatId);
    await mandar(bot, chatId, n > 0 ? 'Desliguei os avisos neste chat. Para ligar de novo, use o botão no painel.' : 'Este chat não estava recebendo avisos.');
    return;
  }
  await mandar(bot, chatId, AJUDA);
}

// ── configuração (administrador) ──────────────────────────────────────────────────────────────────

/** Confere o token, aponta o webhook para este site e guarda o bot. */
export async function configurarBot(token: string, origem: string, agora = Date.now()): Promise<{ ok: true; usuario: string } | { ok: false; erro: string }> {
  if (!FORMATO_TOKEN.test(token)) return { ok: false, erro: 'isso não parece um token do BotFather (números, dois-pontos e letras)' };
  if (!origem.startsWith('https://')) return { ok: false, erro: 'o bot só liga no site publicado (https), não no localhost' };
  const segredo = segredoWebhook();
  if (!segredo) return { ok: false, erro: 'falta o OLX_SESSION_SECRET no servidor' };
  const eu = await chamar<{ username?: string; is_bot?: boolean }>(token, 'getMe', {});
  if (!eu.ok || !eu.result?.username) return { ok: false, erro: 'o Telegram não reconheceu esse token' };
  const hook = await chamar(token, 'setWebhook', { url: `${origem}/olx/api/telegram`, secret_token: segredo, allowed_updates: ['message'], drop_pending_updates: true });
  if (!hook.ok) return { ok: false, erro: `o Telegram recusou o webhook: ${hook.description ?? 'sem detalhe'}` };
  // Apresentação do bot (best effort: falhar aqui não impede nada).
  await chamar(token, 'setMyCommands', { commands: [{ command: 'parar', description: 'Desligar os avisos neste chat' }] });
  await chamar(token, 'setMyShortDescription', { short_description: 'Avisos da Prospecção OLX: vendedor que respondeu e paradas do robô.' });
  await chamar(token, 'setMyDescription', {
    description: 'Aqui chegam os avisos da Prospecção OLX do Sistema Seabra: vendedor que respondeu à mensagem e qualquer parada do robô. Para ligar, use o botão “Ligar os avisos no Telegram” no seu painel.',
  });
  await repo().gravarAjuste<AjusteTelegram>('telegram', { token, usuario: eu.result.username, configuradoEm: agora });
  esquecerBot();
  return { ok: true, usuario: eu.result.username };
}

/** Situação do bot para a tela do administrador (sem o token). */
export async function situacaoBot(): Promise<{ configurado: boolean; usuario: string | null; webhookOk: boolean; pendentes: number; ultimoErro: string | null }> {
  const bot = await botConfigurado();
  if (!bot) return { configurado: false, usuario: null, webhookOk: false, pendentes: 0, ultimoErro: null };
  const info = await chamar<{ url?: string; pending_update_count?: number; last_error_message?: string; last_error_date?: number }>(bot.token, 'getWebhookInfo', {});
  const r = info.result ?? {};
  const erroRecente = r.last_error_date != null && Date.now() / 1000 - r.last_error_date < 3600 ? (r.last_error_message ?? null) : null;
  return { configurado: true, usuario: bot.usuario, webhookOk: info.ok && Boolean(r.url?.endsWith('/olx/api/telegram')), pendentes: r.pending_update_count ?? 0, ultimoErro: erroRecente };
}
