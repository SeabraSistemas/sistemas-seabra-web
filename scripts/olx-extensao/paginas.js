/**
 * Funções que rodam DENTRO das páginas da OLX (injetadas por chrome.scripting.executeScript). Cada uma é
 * autocontida: não enxerga nada de fora, só a página. Nenhuma tenta esconder que é automação — se a OLX
 * bloqueia ou pede verificação, devolvem `bloqueado` e a extensão para.
 */

/** Texto que indica bloqueio/verificação. Devolve a frase ou null. */
function olxDetectarBloqueio() {
  const t = (document.body?.innerText || '').slice(0, 4000);
  const m = t.match(/Sorry, you have been blocked|you are unable to access|captcha|verifi(?:que|cando) (?:que|se) voc[êe] [ée] (?:um )?humano|confirme que voc[êe] [ée] humano|verifying you are human|checking your browser|confirme que voc[êe] n[ãa]o [ée] um rob[ôo]/i);
  if (m) return m[0];
  // Só conta verificação que aparece de verdade na tela. O reCAPTCHA invisível (size=invisible) e widgets escondidos
  // ou minúsculos rodam em muita página sem pedir nada a ninguém: contá-los parava o robô à toa (Chrome B, 01/12/2026).
  for (const f of document.querySelectorAll('iframe[src*="captcha"], iframe[src*="challenge"]')) {
    if (/[?&#]size=invisible/i.test(f.src)) continue;
    const r = f.getBoundingClientRect();
    const s = getComputedStyle(f);
    if (r.width < 100 || r.height < 50 || s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
    let origem = '';
    try { const u = new URL(f.src); origem = `${u.hostname}${u.pathname}`.slice(0, 80); } catch (e) {}
    return `captcha na página (${origem || 'iframe'}, ${Math.round(r.width)}x${Math.round(r.height)})`;
  }
  return null;
}

function olxFaixa(texto) {
  const faixa = document.createElement('div');
  faixa.id = '__olx_faixa';
  faixa.style.cssText = 'position:fixed;z-index:2147483647;left:0;right:0;top:0;padding:6px 12px;font:600 13px system-ui;color:#fff;background:#1d4ed8;display:flex;gap:12px;align-items:center';
  faixa.textContent = texto;
  const parar = document.createElement('button');
  parar.textContent = 'Parar';
  parar.style.cssText = 'margin-left:auto;padding:2px 10px;border-radius:6px;border:0;font-weight:600;cursor:pointer';
  parar.onclick = () => { window.__olxCancelado = true; try { chrome.runtime.sendMessage({ parar: true }); } catch (e) {} };
  faixa.appendChild(parar);
  document.getElementById('__olx_faixa')?.remove();
  document.documentElement.appendChild(faixa);
}

/** Busca: espera os cards, desce a página devagar e devolve o texto de cada um. */
async function olxLerBusca() {
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__olxCancelado = false;
  olxFaixa('Robô OLX: lendo a busca (supervisionado)');
  // A OLX testa layouts diferentes em cada Chrome (03/12/2026: no Chrome do primeiro cliente a lista vinha com
  // "Enviar mensagem" em cada card e sem o data-testid="adcard-link" de sempre; o robô lia 0). O card conhecido
  // continua sendo lido como antes; sem ele, o anúncio é achado pelo endereço (termina em -<número>).
  const ID = /-(\d{6,})(?:[/?#]|$)/;
  const daOlx = (a) => /(^|\.)olx\.com\.br$/.test(a.hostname) && ID.test(a.pathname + a.search);
  const padrao = () => [...document.querySelectorAll('a[data-testid="adcard-link"]')];
  const porEndereco = () => [...document.querySelectorAll('a[href]')].filter(daOlx);
  for (let i = 0; i < 30 && padrao().length === 0 && porEndereco().length === 0 && !olxDetectarBloqueio(); i++) await dorme(500);
  const bloqueado = olxDetectarBloqueio();
  if (bloqueado) return { bloqueado };
  const deslogado = [...(document.querySelector('header') || document.body).querySelectorAll('a,button')].some((e) => /^entrar$/i.test((e.textContent || '').trim()));
  for (let i = 0; i < 4 && !window.__olxCancelado; i++) { window.scrollBy(0, 700 + Math.random() * 400); await dorme(700 + Math.random() * 900); }
  // Com pouco anúncio no lugar, a OLX completa a página com outras cidades depois do título "Expandimos a
  // região da sua busca" (visto em 30/11/2026). Só vale o que vem antes dele.
  const marca = [...document.querySelectorAll('h2, h3')].find((e) => /^Expandimos a regi[aã]o/i.test((e.textContent || '').trim()));
  const antes = (a) => !marca || Boolean(marca.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING);
  const idDe = (a) => (a.pathname + a.search).match(ID)?.[1] ?? null;
  let links = padrao().filter(antes);
  let caixa = (a) => a.closest('section') || a.parentElement.parentElement || a;
  let modo = 'padrao';
  if (links.length === 0) {
    modo = 'endereco';
    // Um link por anúncio (o card costuma ter dois: foto e título).
    const vistos = new Set();
    links = porEndereco().filter(antes).filter((a) => { const id = idDe(a); if (!id || vistos.has(id)) return false; vistos.add(id); return true; });
    // O card é o maior pedaço em volta do link que não tem link de outro anúncio.
    caixa = (a) => {
      const id = idDe(a);
      let c = a;
      for (let p = a.parentElement; p && p !== document.body; p = p.parentElement) {
        const outro = [...p.querySelectorAll('a[href]')].some((x) => daOlx(x) && idDe(x) !== id);
        if (outro) break;
        c = p;
      }
      return c;
    };
  }
  // A OLX põe "content-visibility: auto" em cada card: longe da tela o card não é desenhado e o innerText vem vazio
  // (visto em 01/12/2026: 16 de 22 cards sem texto numa janela estreita). Mandar desenhar só muda o estilo do card
  // nesta página; o texto lido é o mesmo que aparece ao rolar até ele.
  const caixas = links.map((a) => caixa(a));
  for (const cx of caixas) {
    for (let p = cx, k = 0; p && k < 4; p = p.parentElement, k++) {
      if (getComputedStyle(p).contentVisibility === 'auto') p.style.contentVisibility = 'visible';
    }
    if (modo === 'endereco') for (const q of cx.querySelectorAll('*')) if (getComputedStyle(q).contentVisibility === 'auto') q.style.contentVisibility = 'visible';
  }
  // Janela estreita (abaixo de ~1200 px): a OLX esconde a cidade e a data do card (visto em 03/12/2026, a janela do
  // robô tem 520 px). O texto continua na página, só não aparece; aí ele vem de cada pedaço de texto do card, um por
  // linha, na ordem da página.
  const DATA = /(hoje|ontem|\d{1,2}\s+(?:de\s+)?[a-zç]{3}\.?),?\s+\d{1,2}:\d{2}/i;
  const textoDoCard = (cx) => {
    const visivel = cx.innerText;
    if (DATA.test(visivel)) return visivel;
    const linhas = [];
    const tw = document.createTreeWalker(cx, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.parentElement?.tagName || '')) continue;
      const t = n.nodeValue.replace(/\s+/g, ' ').trim();
      if (t) linhas.push(t);
    }
    return DATA.test(linhas.join('\n')) ? linhas.join('\n') : visivel;
  };
  const cards = links.map((a, i) => ({ url: a.href, texto: textoDoCard(caixas[i]) }));
  // Nada achado: devolve uma descrição curta da página (sem dado de ninguém) para o diagnóstico.
  const vazia = cards.length === 0
    ? `0 anúncios | título: ${document.title.slice(0, 80)} | links: ${document.querySelectorAll('a[href]').length} | testids: ${[...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 12).join(',')} | texto: ${(document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 160)}`
    : null;
  return { cards, deslogado, expandiu: Boolean(marca), modo, vazia };
}

/** Página do anúncio: é de loja? foi removido? */
async function olxLerAnuncio() {
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__olxCancelado = false;
  olxFaixa('Robô OLX: conferindo o anúncio (supervisionado)');
  await dorme(2500 + Math.random() * 1500);
  const bloqueado = olxDetectarBloqueio();
  if (bloqueado) return { bloqueado };
  const t = document.body.innerText;
  return {
    profissional: /loja verificada|acessar perfil da loja|anunciante profissional|concession[áa]ria|revenda/i.test(t),
    removido: /(n[ãa]o est[áa] mais dispon[íi]vel|foi removido|p[áa]gina n[ãa]o encontrada)/i.test(t.slice(0, 3000)) && !document.querySelector('button.olx-core-button--primary'),
  };
}

/** Chat: digita no ritmo de uma pessoa e envia (ou só ensaia). */
async function olxEscreverEnviar(texto, simular) {
  // Autocontida (o executeScript serializa só esta função): o corpo fica numa função interna para devolver qualquer exceção.
  const interno = async () => {
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  const aleat = (a, b) => a + Math.random() * (b - a);
  window.__olxPasso = 'inicio';
  window.__olxCancelado = false;
  olxFaixa(simular ? 'Robô OLX: ENSAIO — digito mas não envio (supervisionado)' : 'Robô OLX: enviando mensagem (supervisionado)');

  let caixa = null;
  for (let i = 0; i < 40 && !caixa; i++) {
    const bloqueado = olxDetectarBloqueio();
    if (bloqueado) return { ok: false, bloqueado };
    // aviso de novidades da primeira vez: "Próximo" / "Entendi" etc.
    for (const b of document.querySelectorAll('button')) {
      if (/^(próximo|entendi|começar|ok)$/i.test((b.textContent || '').trim())) { b.click(); await dorme(600); }
    }
    caixa = document.querySelector('textarea[aria-label^="Responder"]');
    if (!caixa) await dorme(500);
  }
  window.__olxPasso = 'caixa achada';
  if (!caixa) return { ok: false, motivo: 'caixa de mensagem não encontrada' };
  if (caixa.value && caixa.value.trim()) return { ok: false, motivo: 'a caixa já tinha texto; não mexi' };

  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  const poe = (v) => { setter.call(caixa, v); caixa.dispatchEvent(new Event('input', { bubbles: true })); };
  caixa.scrollIntoView({ block: 'center' });
  caixa.focus();
  await dorme(aleat(900, 2200));
  window.__olxPasso = 'digitando';
  let digitado = '';
  for (const ch of texto) {
    if (window.__olxCancelado) { poe(''); return { ok: false, motivo: 'parado pelo corretor' }; }
    digitado += ch;
    poe(digitado);
    await dorme(aleat(60, 170) + (digitado.length % 17 === 0 ? aleat(250, 700) : 0));
  }
  await dorme(aleat(1500, 3500));

  window.__olxPasso = 'procurando botão';
  // O botão de enviar não tem rótulo: é o último botão habilitado, sem rótulo de mídia, perto da caixa.
  let area = caixa;
  for (let i = 0; i < 4 && area.parentElement; i++) area = area.parentElement;
  const candidatos = [...area.querySelectorAll('button')].filter((b) => !b.disabled && !/Remove audio preview|Opções de mídia/i.test(b.getAttribute('aria-label') || ''));
  // Confirmado no teste de 30/11/2026: o botão de enviar é o primário com aria-label "Enviar mensagem". O último botão da barra não é ele.
  const botao = candidatos.find((b) => (b.getAttribute('aria-label') || '') === 'Enviar mensagem') || null;
  if (!botao) return { ok: false, motivo: 'botão de enviar não encontrado' };
  const descricao = (botao.getAttribute('aria-label') || '') + '|' + (botao.getAttribute('type') || '') + '|' + (botao.innerHTML || '').replace(/\s+/g, ' ').slice(0, 120);

  // Diagnóstico (só local): lista dos candidatos e o HTML da área da caixa, para calibrar a escolha do botão.
  const diagnostico = JSON.stringify({
    escolhido: descricao,
    candidatos: candidatos.map((b) => ({ aria: b.getAttribute('aria-label') || '', tipo: b.getAttribute('type') || '', html: (b.innerHTML || '').replace(/\s+/g, ' ').slice(0, 160) })),
    area: (area.outerHTML || '').replace(/\s+/g, ' ').slice(0, 8000),
  });

  if (simular) {
    botao.style.outline = '3px solid #dc2626';
    await dorme(4000);
    poe('');
    return { ok: true, simulado: true, botao: descricao, diagnostico };
  }
  botao.click();
  await dorme(2500);
  const caixaLimpa = !(caixa.value || '').trim();
  const aparece = document.body.innerText.includes(texto.slice(0, 30));
  if (caixaLimpa && aparece) return { ok: true, simulado: false, botao: descricao, diagnostico };
  return { ok: false, motivo: caixaLimpa ? 'não vi a mensagem no chat depois de enviar' : 'a mensagem continuou na caixa (o botão pode não ser o de enviar)', botao: descricao, diagnostico };
  };
  try {
    return await interno();
  } catch (e) {
    return { ok: false, motivo: `exceção no script: ${String((e && e.message) || e).slice(0, 160)} (passo: ${window.__olxPasso || '?'})` };
  }
}

/** Chat: texto só da conversa aberta (sem a lista lateral, que traria respostas de outras conversas). */
async function olxLerConversa() {
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__olxCancelado = false;
  olxFaixa('Robô OLX: conferindo respostas (supervisionado)');
  let caixa = null;
  for (let i = 0; i < 24 && !caixa; i++) {
    const bloqueado = olxDetectarBloqueio();
    if (bloqueado) return { bloqueado };
    caixa = document.querySelector('textarea[aria-label^="Responder"]');
    if (!caixa) await dorme(500);
  }
  if (!caixa) return { texto: '' };
  await dorme(1500 + Math.random() * 1500);
  let raiz = caixa;
  while (raiz.parentElement && !raiz.parentElement.querySelector('input[placeholder^="Busque por produto"]')) raiz = raiz.parentElement;
  return { texto: raiz.innerText.slice(0, 20000) };
}
