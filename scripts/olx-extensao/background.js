/**
 * Service worker da extensão. A cada minuto pergunta ao site (/olx/api/ext/tarefa) o que fazer, abre uma
 * janela do Chrome sem tomar a tela de quem está usando o computador, executa a tarefa e devolve o
 * resultado. Ritmo, tetos e horário vêm do site.
 *
 * A extensão entra na conta sozinha quando o cliente abre o painel neste Chrome (ponte.js), ou pelo ícone, com o
 * e-mail e a senha do painel. O site devolve um código que fica só aqui (chrome.storage) e identifica o cliente em
 * cada chamada. A senha da OLX nunca passa pela extensão.
 *
 * Não esconde nada: janela visível, faixa azul "supervisionado" e botão Parar. Se a OLX bloquear ou pedir
 * verificação, a extensão avisa e o site pausa por 6 horas. Não há tentativa de contornar.
 */
importScripts('paginas.js');

const SITE = 'https://www.sistemaseabra.com.br';
const PADRAO = { servidor: SITE, codigo: '', ativo: true };
const VERSAO = chrome.runtime.getManifest().version;
/** Instalada pela Chrome Web Store: o Chrome atualiza sozinho e o endereço do painel é sempre o do site. */
const DA_LOJA = 'update_url' in chrome.runtime.getManifest();
let ocupado = false;

const cfg = async () => {
  const c = { ...PADRAO, ...(await chrome.storage.local.get(['servidor', 'codigo', 'ativo'])) };
  return DA_LOJA ? { ...c, servidor: SITE } : c;
};
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const aleat = (a, b) => a + Math.random() * (b - a);
const status = (s) => chrome.storage.local.set({ status: { texto: s, em: Date.now() } });

class Desconectada extends Error {}

async function api(caminho, opcoes = {}) {
  const c = await cfg();
  // Com prazo: uma conexão presa não pode deixar o robô parado para sempre.
  const r = await fetch(`${c.servidor.replace(/\/$/, '')}/olx/api/ext/${caminho}`, { ...opcoes, signal: AbortSignal.timeout(40_000), headers: { Authorization: `Bearer ${c.codigo}`, 'Content-Type': 'application/json', 'x-olx-versao': VERSAO } });
  if (r.status === 401) throw new Desconectada('desconectada');
  if (!r.ok) throw new Error(`o site respondeu ${r.status}`);
  return r.json();
}
const enviarResultado = (corpo) => api('resultado', { method: 'POST', body: JSON.stringify(corpo) });

function avisar(titulo, mensagem, fixo = false) {
  // No celular (Vivaldi no Android) a notificação pode não existir: o aviso fica só no painel.
  try {
    chrome.notifications?.create({ type: 'basic', iconUrl: 'icone-128.png', title: titulo, message: mensagem, requireInteraction: fixo, priority: 2 })?.catch?.(() => {});
  } catch {}
}

/**
 * Celular Android (Vivaldi): não há janela separada, e aba em segundo plano no Android fica congelada. Lá a tarefa
 * abre numa aba em primeiro plano, fechada no fim: o celular fica dedicado ao robô.
 */
const NO_CELULAR = /Android/i.test(navigator.userAgent) || typeof chrome.windows?.create !== 'function';

/**
 * Janela de trabalho: UMA por tarefa (busca, envio ou conferência do chat), aberta sem foco — não rouba o
 * teclado nem traz o Chrome para a frente de quem está trabalhando no computador — e fechada no fim da
 * tarefa. Cada página da tarefa abre nessa mesma janela. Continua sendo uma janela de verdade (não uma aba
 * escondida), com a faixa azul e o botão Parar à vista para quem quiser olhar. No celular, uma aba (NO_CELULAR).
 */
let janela = null; // { id, tabId, aba }

/** A janela aberta fica anotada na sessão do Chrome: se o Chrome encerrar a extensão no meio da tarefa, a próxima rodada fecha a que sobrou. */
const anotarJanela = () => (janela ? chrome.storage.session?.set({ janela }) : chrome.storage.session?.remove('janela'))?.catch(() => {});

/** Fecha a janela de trabalho que sobrou de uma tarefa interrompida. Só se ela ainda estiver numa página da OLX. */
async function fecharSobra() {
  if (janela) return;
  const { janela: sobra } = (await chrome.storage.session?.get('janela').catch(() => null)) ?? {};
  if (!sobra) return;
  await chrome.storage.session.remove('janela').catch(() => {});
  const t = await chrome.tabs.get(sobra.tabId).catch(() => null);
  if (!t || !/^https:\/\/([a-z0-9-]+\.)*olx\.com\.br\//.test(t.url || t.pendingUrl || '')) return;
  if (sobra.aba) await chrome.tabs.remove(sobra.tabId).catch(() => {});
  else await chrome.windows.remove(sobra.id).catch(() => {});
}

async function abrirJanela(url) {
  const w = NO_CELULAR ? null : await chrome.windows.create({ url, type: 'popup', width: 520, height: 820, focused: false }).catch(() => null);
  if (w?.tabs?.[0]) janela = { id: w.id, tabId: w.tabs[0].id, aba: false };
  else {
    const t = await chrome.tabs.create({ url, active: true });
    janela = { id: null, tabId: t.id, aba: true };
  }
  await anotarJanela();
  await new Promise((resolve, reject) => {
    const limite = setTimeout(() => { chrome.tabs.onUpdated.removeListener(ouvinte); reject(new Error('a página demorou para carregar')); }, 45000);
    const ouvinte = (id, info) => {
      if (id === janela?.tabId && info.status === 'complete') { clearTimeout(limite); chrome.tabs.onUpdated.removeListener(ouvinte); resolve(); }
    };
    chrome.tabs.onUpdated.addListener(ouvinte);
    chrome.tabs.get(janela.tabId).then((t) => { if (t.status === 'complete') ouvinte(janela.tabId, { status: 'complete' }); }).catch(() => {});
  });
}

/** Leva a aba da janela de trabalho para outro endereço e espera carregar (o ouvinte entra antes da navegação). */
function navegar(tabId, url) {
  return new Promise((resolve, reject) => {
    let carregando = false;
    const fim = (erro) => { clearTimeout(limite); chrome.tabs.onUpdated.removeListener(ouvinte); erro ? reject(erro) : resolve(); };
    const limite = setTimeout(() => fim(new Error('a página demorou para carregar')), 45000);
    const ouvinte = (id, info) => {
      if (id !== tabId) return;
      if (info.status === 'loading') carregando = true;
      if (info.status === 'complete' && carregando) fim();
    };
    chrome.tabs.onUpdated.addListener(ouvinte);
    chrome.tabs.update(tabId, { url }).catch((e) => fim(e));
  });
}

async function comJanela(url, trabalho) {
  // Se alguém fechou a janela no meio da tarefa, abre outra.
  if (janela && !(await chrome.tabs.get(janela.tabId).catch(() => null))) janela = null;
  if (!janela) await abrirJanela(url);
  else await navegar(janela.tabId, url);
  return trabalho(janela.tabId);
}

async function fecharJanela() {
  if (janela?.aba) await chrome.tabs.remove(janela.tabId).catch(() => {});
  else if (janela) await chrome.windows.remove(janela.id).catch(() => {});
  janela = null;
  await anotarJanela();
}

/** Espera a aba ficar "complete" e sem novas navegações por `quietoMs` (o chat da OLX redireciona depois de carregar). */
async function assentar(tabId, quietoMs = 2500) {
  let ultimaUrl = '';
  let desde = Date.now();
  for (let i = 0; i < 40; i++) {
    const t = await chrome.tabs.get(tabId).catch(() => null);
    if (!t) return;
    const chave = `${t.status}|${t.url}`;
    if (chave !== ultimaUrl) { ultimaUrl = chave; desde = Date.now(); }
    if (t.status === 'complete' && Date.now() - desde >= quietoMs) return;
    await dorme(500);
  }
}

/**
 * Prazo de cada função na página. Passou disso, a página travou (aba congelada pelo Chrome, relógio parado): a tarefa
 * acaba ali e a janela é fechada. Sem prazo, a extensão ficava esperando até o Chrome encerrá-la, com a janela aberta.
 */
const PRAZO_MS = { olxLerBusca: 90_000, olxLerAnuncio: 45_000, olxEscreverEnviar: 240_000, olxLerConversa: 60_000 };
class ForaDoPrazo extends Error {}
const noPrazo = (promessa, ms) => {
  let relogio;
  return Promise.race([promessa, new Promise((_, recusa) => { relogio = setTimeout(() => recusa(new ForaDoPrazo('fora do prazo')), ms); })]).finally(() => clearTimeout(relogio));
};

/** "Foto" da página (só leitura), para o diagnóstico de uma falha. */
async function fotoDaPagina(tabId) {
  try {
    const [p] = await noPrazo(chrome.scripting.executeScript({
      target: { tabId },
      func: () => ({
        titulo: document.title,
        url: location.href.slice(0, 100),
        estado: document.readyState,
        visivel: document.visibilityState,
        caixa: !!document.querySelector('textarea[aria-label^="Responder"]'),
        botoes: [...document.querySelectorAll('button[aria-label]')].map((x) => x.getAttribute('aria-label')).filter(Boolean).slice(0, 8),
        textareas: [...document.querySelectorAll('textarea')].map((x) => x.getAttribute('aria-label') || x.placeholder || '?').slice(0, 4),
        largura: innerWidth,
        passo: window.__olxPasso || null,
        texto: (document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 220),
      }),
    }), 5000);
    return p?.result ?? null;
  } catch (e) {
    return null;
  }
}

/**
 * Roda a função na página; se a página navegar no meio (resultado vazio ou erro), espera assentar e tenta de novo.
 * Estourou o prazo, não repete: a função ainda pode estar rodando naquela página.
 */
async function rodar(tabId, func, args = [], tentativas = 3) {
  let erro = '';
  let travou = false;
  const prazo = PRAZO_MS[func.name] ?? 90_000;
  for (let i = 0; i < tentativas; i++) {
    await assentar(tabId);
    try {
      // As funções de paginas.js se chamam entre si (olxFaixa, olxDetectarBloqueio…): injeta o arquivo inteiro antes,
      // porque o executeScript com `func` leva só aquela função para a página.
      await noPrazo(chrome.scripting.executeScript({ target: { tabId }, files: ['paginas.js'] }), 20_000);
      const [r] = await noPrazo(chrome.scripting.executeScript({ target: { tabId }, func, args }), prazo);
      if (r?.result !== undefined && r?.result !== null) return r.result;
      erro = r?.error ? `erro no script: ${JSON.stringify(r.error).slice(0, 220)}` : 'a página não devolveu resultado (navegou no meio?)';
    } catch (e) {
      if (e instanceof ForaDoPrazo) { erro = `a página não respondeu em ${Math.round(prazo / 1000)} s`; travou = true; break; }
      erro = String(e?.message || e).slice(0, 160);
    }
    await dorme(1500);
  }
  const t = await chrome.tabs.get(tabId).catch(() => null);
  const foto = await fotoDaPagina(tabId);
  return { ok: false, travou, passo: foto?.passo ?? null, motivo: `${erro} | url: ${(t?.url || '?').slice(0, 100)} | status: ${t?.status || '?'} | foto: ${foto ? JSON.stringify(foto) : 'sem resposta'}` };
}

async function bloqueio(motivo) {
  await enviarResultado({ tipo: 'alerta', motivo: `A OLX respondeu "${motivo}"` });
  avisar('Prospecção OLX parou', `A OLX bloqueou ou pediu verificação ("${motivo}"). Conferir no navegador antes de retomar.`, true);
  await status(`parado: ${motivo}`);
}

/** O endereço sem o número da página: as páginas 1, 2… do mesmo lugar têm a mesma base. */
function baseDaBusca(url) {
  try { const u = new URL(url); u.searchParams.delete('o'); return u.toString(); } catch (e) { return url; }
}

async function tarefaBuscar(t) {
  let total = 0;
  // Lugar cujos anúncios acabaram (a OLX passou a completar com outras cidades): as próximas páginas dele são só isso.
  const acabou = new Set();
  for (const url of t.urls) {
    if (acabou.has(baseDaBusca(url))) continue;
    const r = await comJanela(url, (id) => rodar(id, olxLerBusca));
    if (!r) throw new Error('não consegui ler a busca');
    if (r.bloqueado) return bloqueio(r.bloqueado);
    if (!Array.isArray(r.cards)) throw new Error(`não consegui ler a busca: ${String(r.motivo || 'sem detalhe').slice(0, 300)}`);
    if (r.deslogado) { await enviarResultado({ tipo: 'sessao', logado: false }); avisar('Prospecção OLX', 'Você não está logado na OLX neste Chrome.', true); }
    if (r.expandiu) acabou.add(baseDaBusca(url));
    const res = await enviarResultado({ tipo: 'buscar', buscaId: t.buscaId, cards: r.cards, url, modo: r.modo, escondida: r.escondida === true });
    total += r.cards.length;
    await status(r.vazia ? `busca "${t.nome}": ${r.vazia}` : `busca "${t.nome}": ${r.cards.length} cards${r.modo === 'endereco' ? ' (layout novo da OLX)' : ''}, ${res.novos ?? 0} novos, ${res.aFila ?? 0} na fila`);
    await dorme(aleat(6000, 15000));
  }
  return total;
}

async function tarefaEnviar(t) {
  if (t.exigirParticular) {
    const a = await comJanela(t.anuncioUrl, (id) => rodar(id, olxLerAnuncio));
    if (a?.bloqueado) return bloqueio(a.bloqueado);
    if (a?.removido) return enviarResultado({ tipo: 'enviar', leadId: t.leadId, ok: false, simulado: t.simular, motivo: 'anúncio removido', definitivo: true });
    if (a?.profissional) return enviarResultado({ tipo: 'enviar', leadId: t.leadId, ok: false, simulado: t.simular, motivo: 'vendedor profissional', definitivo: true });
    // Não deu para ler a página do anúncio: não escreve sem conferir. O anúncio volta para a fila e tenta de novo.
    if (!a || a.ok === false) {
      await status(`falhou: não consegui conferir o anúncio "${t.titulo.slice(0, 40)}"`);
      return enviarResultado({ tipo: 'enviar', leadId: t.leadId, ok: false, simulado: t.simular, motivo: `não consegui conferir o anúncio antes de escrever: ${String(a?.motivo || 'sem resposta da página').slice(0, 300)}` });
    }
    await dorme(aleat(3000, 8000));
  }
  const r = await comJanela(t.chatUrl, (id) => rodar(id, olxEscreverEnviar, [t.texto, t.simular], t.simular ? 3 : 1)); // envio real: nunca repete (evita mensagem em dobro)
  if (r?.bloqueado) return bloqueio(r.bloqueado);
  // A página travou depois de apertar enviar: a mensagem pode ter saído. Conta como enviada sem confirmação
  // (tentar de novo arriscaria mandar em dobro; a conferência do chat diz depois se houve resposta).
  const semConfirmar = !t.simular && (r?.naoConfirmado === true || (r?.travou === true && /^(cliquei|depois do clique)$/.test(r?.passo || '')));
  const ok = r?.ok === true || semConfirmar;
  await enviarResultado({ tipo: 'enviar', leadId: t.leadId, ok, simulado: t.simular, texto: t.texto, jaHavia: r?.jaHavia === true, naoConfirmado: semConfirmar, motivo: (semConfirmar && !r?.naoConfirmado ? 'apertei enviar e a página parou de responder' : r?.motivo) || (r ? '' : 'sem resposta da página') });
  await chrome.storage.local.set({ ultimoBotao: r?.botao || null });
  await status(ok ? (t.simular ? `ensaio: digitei "${t.titulo.slice(0, 40)}" sem enviar` : `enviado${semConfirmar ? ' (sem confirmar no chat)' : ''}: ${t.titulo.slice(0, 40)}`) : r?.jaHavia ? `já havia conversa: ${t.titulo.slice(0, 40)}` : `falhou: ${r?.motivo || 'sem detalhe'}`);
}

async function tarefaMonitorar(t) {
  const itens = [];
  for (const alvo of t.alvos) {
    const r = await comJanela(alvo.chatUrl, (id) => rodar(id, olxLerConversa));
    if (r?.bloqueado) return bloqueio(r.bloqueado);
    itens.push({ leadId: alvo.leadId, texto: r?.texto || '', nome: r?.nome || '', falas: Array.isArray(r?.falas) ? r.falas : [] });
    await dorme(aleat(5000, 12000));
  }
  const res = await enviarResultado({ tipo: 'monitorar', itens });
  for (const x of res.respondeu || []) avisar('Respondeu na OLX', `${x.titulo}${x.resposta ? `: “${String(x.resposta).slice(0, 120)}”` : ''} — assuma a conversa.`, true);
  await status(`chat: ${t.alvos.length} conferido(s), ${(res.respondeu || []).length} resposta(s)`);
}

/** Autoatualização: se o manifest.json em disco tem versão diferente da que está carregada, recarrega a extensão.
 * Assim eu mudo os arquivos e subo a versão no manifest; o corretor não precisa clicar em "recarregar". */
async function atualizarSePreciso() {
  if (DA_LOJA) return;
  try {
    const r = await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' });
    const emDisco = (await r.json()).version;
    if (emDisco && emDisco !== chrome.runtime.getManifest().version) chrome.runtime.reload();
  } catch { /* sem acesso ao disco: segue com a versão carregada */ }
}

/** Uma vez por dia, no máximo: avisa que há versão nova da extensão para baixar no painel. */
async function avisarVersao(minima, atual) {
  const menor = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
  if (DA_LOJA || !atual || !menor(VERSAO, atual)) return; // da loja, o Chrome atualiza sozinho
  const { avisoVersaoEm } = await chrome.storage.local.get('avisoVersaoEm');
  const urgente = Boolean(minima) && menor(VERSAO, minima);
  if (avisoVersaoEm && Date.now() - avisoVersaoEm < (urgente ? 3_600_000 : 86_400_000)) return;
  await chrome.storage.local.set({ avisoVersaoEm: Date.now() });
  avisar('Prospecção OLX: versão nova', `Baixe a versão ${atual} na aba Extensão do painel e carregue de novo no Chrome.`, urgente);
}

async function tick(forcar = false) {
  if (ocupado) return;
  await atualizarSePreciso();
  const c = await cfg();
  if (!c.codigo || (!c.ativo && !forcar)) return;
  const { frio } = await chrome.storage.local.get('frio');
  if (frio && Date.now() < frio) return;
  ocupado = true;
  try {
    await fecharSobra();
    const { tarefa, versaoMinima, versaoAtual } = await api('tarefa');
    await avisarVersao(versaoMinima, versaoAtual);
    if (tarefa.tipo === 'nada') { await status(`aguardando: ${tarefa.motivo}`); return; }
    await dorme(aleat(3000, 12000)); // não começa sempre no segundo exato do alarme
    if (tarefa.tipo === 'buscar') await tarefaBuscar(tarefa);
    else if (tarefa.tipo === 'enviar') await tarefaEnviar(tarefa);
    else if (tarefa.tipo === 'monitorar') await tarefaMonitorar(tarefa);
  } catch (e) {
    if (e instanceof Desconectada) {
      // Código recusado (pareou em outro Chrome, senha trocada pelo administrador, conta bloqueada): para e pede para entrar de novo.
      await chrome.storage.local.set({ codigo: '' });
      await status('desconectada: clique no ícone e entre de novo');
      avisar('Prospecção OLX desconectada', 'Clique no ícone da extensão e entre de novo com o e-mail e a senha do painel.', true);
    } else {
      await status(`erro: ${e.message}`);
      // O erro vai também para o painel (diagnóstico): de longe eu vejo o que parou sem pedir foto do ícone.
      await enviarResultado({ tipo: 'erro', motivo: String(e?.message || e).slice(0, 480) }).catch(() => {});
      await chrome.storage.local.set({ frio: Date.now() + 5 * 60_000 }); // depois de um erro, espera 5 min
    }
  } finally {
    await fecharJanela();
    ocupado = false;
  }
}

/** Páginas do painel onde a ponte (ponte.js) roda; o mesmo que content_scripts.matches no manifest. */
const PAINEL = chrome.runtime.getManifest().content_scripts?.[0]?.matches ?? [];

/** Quem acabou de instalar ou atualizar a extensão já pode estar com o painel aberto: leva a ponte para essas abas. */
async function ponteNasAbasAbertas() {
  const abas = await chrome.tabs.query({ url: PAINEL }).catch(() => []);
  for (const a of abas) chrome.scripting.executeScript({ target: { tabId: a.id }, files: ['ponte.js'] }).catch(() => {});
}

/** A ponte só fala com o service worker a partir de uma aba do painel (nunca de outra página). */
function daPonte(sender) {
  if (sender.id !== chrome.runtime.id || !sender.tab || !sender.url) return false;
  try {
    const u = new URL(sender.url);
    return PAINEL.some((p) => { const m = p.match(/^(https?):\/\/([^/]+)\//); return m && u.protocol === `${m[1]}:` && u.hostname === m[2]; });
  } catch { return false; }
}

async function parearPelaPonte(m, sender) {
  const { codigo } = await chrome.storage.local.get('codigo');
  if (codigo) return { ok: false }; // já entrou em alguma conta: trocar é pelo ícone
  const extra = DA_LOJA ? {} : { servidor: new URL(sender.url).origin };
  await chrome.storage.local.set({ ...extra, codigo: m.token, nome: m.nome, ativo: true, frio: 0, semPonte: false, status: { texto: 'conectada pelo painel; a primeira rodada sai em até 1 minuto', em: Date.now() } });
  avisar('Prospecção Seabra conectada', `Entrei na conta ${m.nome || 'do painel'}. O robô trabalha neste Chrome a partir de agora.`);
  tick(true);
  return { ok: true };
}

chrome.alarms.create('tick', { periodInMinutes: 1 });
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('tick', { periodInMinutes: 1 });
  ponteNasAbasAbertas();
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'tick') tick(); });
chrome.runtime.onMessage.addListener((m, sender, responder) => {
  // Espera pedida pela página do robô (paginas.js, olxDorme): o relógio daqui não atrasa com a janela escondida.
  if (typeof m?.dormir === 'number' && sender.id === chrome.runtime.id) {
    setTimeout(() => responder(true), Math.max(0, Math.min(m.dormir, 60_000)));
    return true;
  }
  if (m?.parar) chrome.storage.local.set({ ativo: false }).then(() => status('parado pelo corretor (botão Parar)'));
  if (m?.rodarAgora) tick(true);
  if (m?.ponte && daPonte(sender)) {
    const r = m.ponte === 'estado'
      ? chrome.storage.local.get(['codigo', 'semPonte']).then((c) => ({ conectada: Boolean(c.codigo), semPonte: Boolean(c.semPonte), versao: VERSAO }))
      : m.ponte === 'parear' && typeof m.token === 'string' && m.token.length >= 20 ? parearPelaPonte(m, sender) : Promise.resolve({ ok: false });
    r.then(responder, () => responder({ ok: false }));
    return true; // resposta assíncrona
  }
});

