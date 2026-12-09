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

/**
 * Espera `ms`. Com a janela do robô escondida (no Windows ela nasce atrás da janela em uso), o Chrome atrasa o relógio
 * da página: um disparo por segundo e, depois de cerca de um minuto, um por minuto (medido em 04/12/2026: a digitação
 * ia a 1 letra por segundo e parava na letra 54). O relógio da extensão não sofre esse atraso, então a espera é pedida
 * a ela; o da página fica de reserva (janela à vista, ou extensão recarregada no meio).
 */
function olxDorme(ms) {
  return new Promise((r) => {
    let feito = false;
    const fim = () => { if (!feito) { feito = true; r(); } };
    setTimeout(fim, ms);
    try { chrome.runtime.sendMessage({ dormir: ms }).then(fim, () => {}); } catch (e) {}
  });
}

/** Texto de um pedaço da página, um pedaço de texto por linha, na ordem da página. Não depende de a página estar
 * desenhada: com a janela escondida ou estreita o `innerText` pode vir vazio ou sem o que a OLX esconde. Pedaços
 * vizinhos do mesmo elemento ("Hoje" + ", " + "18:38") ficam na mesma linha. */
function olxTextoPorNos(raiz) {
  const linhas = [];
  let anterior = null;
  // Vizinhos: mesmo elemento e nenhum outro elemento entre os dois (o React separa os pedaços com comentários).
  const vizinhos = (a, b) => {
    if (!a || a.parentNode !== b.parentNode) return false;
    for (let x = a.nextSibling; x; x = x.nextSibling) {
      if (x === b) return true;
      if (x.nodeType === Node.ELEMENT_NODE) return false;
    }
    return false;
  };
  const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(n.parentElement?.tagName || '')) continue;
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (vizinhos(anterior, n)) linhas[linhas.length - 1] += (/^[,.;:!?]/.test(t) ? '' : ' ') + t;
    else linhas.push(t);
    anterior = n;
  }
  return linhas.join('\n');
}

/**
 * Bloqueio que continua na tela. A verificação automática da OLX ("Verificando se você é humano…") costuma passar
 * sozinha em alguns segundos, como passa para qualquer pessoa: o robô só espera, sem clicar nem preencher nada. Se em
 * 20 segundos ela ainda estiver lá (ou se for bloqueio declarado), devolve a frase e a extensão para e avisa.
 */
async function olxBloqueioFirme() {
  let b = olxDetectarBloqueio();
  for (let i = 0; b && !/blocked|unable to access/i.test(b) && i < 20; i++) { await olxDorme(1000); b = olxDetectarBloqueio(); }
  return b;
}

/** A caixa de mensagem do chat. A de sempre tem o rótulo "Responder <nome>"; se a OLX mudar o rótulo, vale a única
 * caixa de texto à vista na página (a do reCAPTCHA, escondida, não conta). */
function olxCaixaDoChat() {
  const padrao = document.querySelector('textarea[aria-label^="Responder"]');
  if (padrao) return padrao;
  const outras = [...document.querySelectorAll('textarea')].filter((x) => x.offsetParent !== null && !x.disabled && !x.readOnly && !/captcha/i.test(`${x.id} ${x.name} ${x.className}`));
  return outras.length === 1 ? outras[0] : null;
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
  const dorme = olxDorme;
  window.__olxCancelado = false;
  olxFaixa('Robô OLX: lendo a busca (supervisionado)');
  // A OLX testa layouts diferentes em cada Chrome (03/12/2026: no Chrome do primeiro cliente a lista vinha com
  // "Enviar mensagem" em cada card e sem o data-testid="adcard-link" de sempre; o robô lia 0). O card conhecido
  // continua sendo lido como antes; sem ele, o anúncio é achado pelo endereço (termina em -<número>).
  const ID = /-(\d{6,})(?:[/?#]|$)/;
  const daOlx = (a) => /(^|\.)olx\.com\.br$/.test(a.hostname) && ID.test(a.pathname + a.search);
  const padrao = () => [...document.querySelectorAll('a[data-testid="adcard-link"]')];
  const porEndereco = () => [...document.querySelectorAll('a[href]')].filter(daOlx);
  const esperarLista = async () => { for (let i = 0; i < 30 && padrao().length === 0 && porEndereco().length === 0 && !olxDetectarBloqueio(); i++) await dorme(500); };
  await esperarLista();
  const bloqueado = await olxBloqueioFirme();
  if (bloqueado) return { bloqueado };
  await esperarLista(); // se houve verificação e ela passou sozinha, a lista chega agora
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
    const visivel = cx.innerText || '';
    if (DATA.test(visivel)) return visivel;
    const porNos = olxTextoPorNos(cx);
    return DATA.test(porNos) || !visivel.trim() ? porNos : visivel;
  };
  // O título vai à parte: em layout que a OLX muda, a primeira linha do card pode ser um selo ("Destaque") e não o
  // título. Vale o `title` do link do anúncio; sem ele, o título do card (h2…); sem os dois, o servidor usa as linhas.
  const limpo = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const tituloDe = (a, cx) => {
    const id = idDe(a);
    const meus = [a, ...cx.querySelectorAll('a[href]')].filter((x) => idDe(x) === id);
    for (const x of meus) { const t = limpo(x.getAttribute('title')); if (t) return t.slice(0, 200); }
    const h = [...cx.querySelectorAll('h1, h2, h3, h4')].map((e) => limpo(e.textContent)).find((t) => t.length >= 3 && !/^R\$/.test(t));
    if (h) return h.slice(0, 200);
    for (const x of meus) { const t = limpo(x.getAttribute('aria-label')); if (t) return t.slice(0, 200); }
    return '';
  };
  const cards = links.map((a, i) => ({ url: a.href, texto: textoDoCard(caixas[i]), titulo: tituloDe(a, caixas[i]) }));
  // Nada achado: devolve uma descrição curta da página (sem dado de ninguém) para o diagnóstico.
  const vazia = cards.length === 0
    ? `0 anúncios | título: ${document.title.slice(0, 80)} | links: ${document.querySelectorAll('a[href]').length} | testids: ${[...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 12).join(',')} | texto: ${(document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 160)}`
    : null;
  return { cards, deslogado, expandiu: Boolean(marca), modo, vazia, escondida: document.visibilityState === 'hidden' };
}

/** Página do anúncio: é de loja? foi removido? */
async function olxLerAnuncio() {
  const dorme = olxDorme;
  window.__olxCancelado = false;
  olxFaixa('Robô OLX: conferindo o anúncio (supervisionado)');
  await dorme(2500 + Math.random() * 1500);
  const bloqueado = await olxBloqueioFirme();
  if (bloqueado) return { bloqueado };
  const t = document.body.innerText || olxTextoPorNos(document.body);
  // Quem diz se o vendedor é profissional é a própria OLX, num dado que vem no HTML do anúncio. Conferido em 20
  // anúncios em 04/12/2026: "professionalAd": true nos 10 de revenda e "" nos 10 de particular. Os rótulos de loja
  // na tela não apareciam em nenhuma das 10 revendas, e "concessionária" aparecia em 3 dos 10 particulares
  // ("Revisões feitas em concessionária"), que eram descartados à toa.
  const id = (location.pathname.match(/-(\d{6,})\/?$/) || [])[1];
  let peloDado = null;
  for (const s of document.querySelectorAll('script:not([src])')) {
    const c = s.textContent || '';
    if (!c.includes('"professionalAd"')) continue;
    const VALOR = '\\s*:\\s*(true|false|"[^"]*"|\\d+)';
    const m = (id && c.match(new RegExp(`"listId"\\s*:\\s*"?${id}"?\\s*,\\s*"professionalAd"${VALOR}`))) || c.match(new RegExp(`"professionalAd"${VALOR}`));
    if (m) { peloDado = /^(true|1|"(?:true|1)")$/i.test(m[1]); break; }
  }
  // Sem o dado (a OLX mudou a página), vale o que está escrito: o selo "PROFISSIONAL" no quadro do vendedor e os
  // rótulos de loja. "Loja verificada" sozinho pode ser selo de outro anúncio mostrado na mesma página: só vale se a
  // página não tiver o link "Acessar perfil do anunciante", que é o do vendedor particular.
  const peloTexto = /(^|\n)\s*profissional\s*(\n|$)/i.test(t) || /acessar perfil da loja|diferenciais da loja|valida[çc][ãa]o de cnpj|anunciante profissional/i.test(t) || (/loja verificada/i.test(t) && !/acessar perfil do anunciante/i.test(t));
  return {
    profissional: peloDado ?? peloTexto,
    comoSoube: peloDado == null ? 'texto' : 'dado',
    removido: /(n[ãa]o est[áa] mais dispon[íi]vel|foi removido|p[áa]gina n[ãa]o encontrada)/i.test(t.slice(0, 3000)) && !document.querySelector('button.olx-core-button--primary'),
  };
}

/**
 * Chat: digita no ritmo de uma pessoa e envia (ou só ensaia).
 *
 * Nunca escreve duas vezes para o mesmo anúncio: se a conversa já tem mensagem de "Você" (envio anterior que não
 * foi confirmado, ou o corretor já falou com o vendedor por conta própria), devolve `jaHavia` sem digitar.
 */
async function olxEscreverEnviar(texto, simular) {
  // O corpo fica numa função interna para devolver qualquer exceção como motivo.
  const interno = async () => {
  const dorme = olxDorme;
  const aleat = (a, b) => a + Math.random() * (b - a);
  window.__olxPasso = 'inicio';
  window.__olxCancelado = false;
  olxFaixa(simular ? 'Robô OLX: ENSAIO — digito mas não envio (supervisionado)' : 'Robô OLX: enviando mensagem (supervisionado)');

  let caixa = null;
  for (let i = 0; i < 40 && !caixa; i++) {
    if (olxDetectarBloqueio()) {
      const bloqueado = await olxBloqueioFirme();
      if (bloqueado) return { ok: false, bloqueado };
    }
    // aviso de novidades da primeira vez: "Próximo" / "Entendi" etc.
    for (const b of document.querySelectorAll('button')) {
      if (/^(próximo|entendi|começar|ok)$/i.test((b.textContent || '').trim())) { b.click(); await dorme(600); }
    }
    caixa = olxCaixaDoChat();
    if (!caixa) await dorme(500);
  }
  window.__olxPasso = 'caixa achada';
  if (!caixa) {
    // O que havia na página, curto e sem dado de ninguém, para eu entender de longe o layout que a OLX mostrou.
    const campos = [...document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]')].map((x) => x.getAttribute('aria-label') || x.getAttribute('placeholder') || x.tagName.toLowerCase()).slice(0, 4).join('; ');
    return { ok: false, motivo: `caixa de mensagem não encontrada (página "${document.title.slice(0, 40)}"; campos: ${campos || 'nenhum'})`.slice(0, 280) };
  }
  if (caixa.value && caixa.value.trim()) return { ok: false, motivo: 'a caixa já tinha texto; não mexi' };

  // Texto só da conversa aberta (sem a lista lateral). Não depende de a janela estar à vista.
  const conversa = () => {
    let raiz = olxCaixaDoChat() || caixa;
    while (raiz.parentElement && !raiz.parentElement.querySelector('input[placeholder^="Busque por produto"]')) raiz = raiz.parentElement;
    const visivel = raiz.innerText || '';
    return visivel.trim() ? visivel : olxTextoPorNos(raiz);
  };
  // Cada mensagem vem em três linhas: autor, hora, texto. As minhas têm "Você" como autor.
  const jaFalei = () => {
    const l = conversa().split('\n').map((x) => x.trim()).filter(Boolean);
    return l.some((x, i) => /^voc[êe]$/i.test(x) && /^\d{1,2}:\d{2}$/.test(l[i + 1] || ''));
  };
  const JA_HAVIA = { ok: false, jaHavia: true, motivo: 'a conversa já tinha mensagem sua; não escrevi de novo' };
  await dorme(aleat(1500, 2500)); // as mensagens antigas chegam um instante depois da caixa
  if (jaFalei()) return JA_HAVIA;

  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  const poe = (v) => { const c = olxCaixaDoChat() || caixa; setter.call(c, v); c.dispatchEvent(new Event('input', { bubbles: true })); };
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
  // Confirmado no teste de 30/11/2026: o botão de enviar é o que tem aria-label "Enviar mensagem", perto da caixa. Ele
  // toma o lugar do microfone um instante depois de haver texto: espera até 8 s por ele.
  const achar = () => {
    let area = olxCaixaDoChat() || caixa;
    for (let i = 0; i < 4 && area.parentElement; i++) area = area.parentElement;
    const candidatos = [...area.querySelectorAll('button')].filter((b) => !b.disabled && !/Remove audio preview|Opções de mídia/i.test(b.getAttribute('aria-label') || ''));
    return { area, candidatos, botao: candidatos.find((b) => /^enviar(?: mensagem)?$/i.test((b.getAttribute('aria-label') || '').trim())) || null };
  };
  let achado = achar();
  for (let i = 0; i < 16 && !achado.botao; i++) { await dorme(500); achado = achar(); }
  const { area, candidatos, botao } = achado;
  if (!botao) {
    poe('');
    const rotulos = candidatos.map((b) => b.getAttribute('aria-label') || (b.textContent || '').trim() || '(sem nome)').slice(0, 8).join('; ');
    return { ok: false, motivo: `botão de enviar não encontrado (botões perto da caixa: ${rotulos || 'nenhum'})`.slice(0, 280) };
  }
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
  // Última conferência antes de apertar: a digitação leva meio minuto e a conversa antiga já carregou inteira.
  if (jaFalei()) { poe(''); return JA_HAVIA; }
  if (window.__olxCancelado) { poe(''); return { ok: false, motivo: 'parado pelo corretor' }; }
  window.__olxPasso = 'cliquei';
  botao.click();
  // Saiu quando a mensagem aparece na conversa. A caixa esvazia junto; espera até 10 s pelas duas coisas.
  const trecho = texto.replace(/\s+/g, ' ').trim().slice(0, 30);
  let caixaLimpa = false;
  let aparece = false;
  for (let i = 0; i < 20 && !(caixaLimpa && aparece); i++) {
    await dorme(500);
    caixaLimpa = !((olxCaixaDoChat() || caixa).value || '').trim();
    aparece = caixaLimpa && conversa().replace(/\s+/g, ' ').includes(trecho);
  }
  window.__olxPasso = 'depois do clique';
  if (caixaLimpa && aparece) return { ok: true, simulado: false, botao: descricao, diagnostico };
  // Caixa vazia sem a mensagem à vista: o chat aceitou o texto. Conta como enviada (repetir arriscaria mandar em dobro).
  if (caixaLimpa) return { ok: true, simulado: false, naoConfirmado: true, motivo: 'enviei, mas não vi a mensagem aparecer no chat', botao: descricao, diagnostico };
  poe('');
  return { ok: false, motivo: 'a mensagem continuou na caixa depois de apertar enviar', botao: descricao, diagnostico };
  };
  try {
    return await interno();
  } catch (e) {
    return { ok: false, motivo: `exceção no script: ${String((e && e.message) || e).slice(0, 160)} (passo: ${window.__olxPasso || '?'})` };
  }
}

/**
 * Blocos de mensagens da conversa com o lado da tela, o mais novo primeiro (a ordem da página). A OLX desenha cada bloco
 * com o nome e o horário numa linha alinhada ("justify-end" à direita: saiu desta conta; "justify-start" à esquerda: o
 * vendedor) e as mensagens embaixo. O lado diz quem escreveu, seja qual for o nome em cima. Visto em 07/12/2026.
 */
function olxFalasDaConversa(raiz) {
  const classe = (el) => (el && el.getAttribute && el.getAttribute('class')) || '';
  const out = [];
  for (const hora of raiz.querySelectorAll('span')) {
    const h = (hora.textContent || '').trim();
    if (hora.children.length || !/^\d{1,2}:\d{2}$/.test(h)) continue;
    const linha = hora.parentElement;
    const bloco = linha && linha.parentElement;
    if (!bloco) continue;
    const l = classe(linha);
    const b = classe(bloco);
    const lado = /\bjustify-end\b/.test(l) && /\bitems-end\b/.test(b) ? 'eu' : /\bjustify-start\b/.test(l) && /\bitems-start\b/.test(b) ? 'outro' : '';
    if (!lado) continue;
    const autor = olxTextoPorNos(linha).split('\n').filter((x) => x.trim() !== h).join(' ').trim();
    const texto = [...bloco.children].filter((c) => c !== linha).map((c) => olxTextoPorNos(c)).join('\n').trim();
    out.push({ lado, autor: autor.slice(0, 80), hora: h, texto: texto.slice(0, 2000) });
    if (out.length >= 200) break;
  }
  return out;
}

/** Chat: texto só da conversa aberta (sem a lista lateral, que traria respostas de outras conversas). */
async function olxLerConversa() {
  const dorme = olxDorme;
  window.__olxCancelado = false;
  olxFaixa('Robô OLX: conferindo respostas (supervisionado)');
  let caixa = null;
  for (let i = 0; i < 24 && !caixa; i++) {
    if (olxDetectarBloqueio()) {
      const bloqueado = await olxBloqueioFirme();
      if (bloqueado) return { bloqueado };
    }
    caixa = olxCaixaDoChat();
    if (!caixa) await dorme(500);
  }
  if (!caixa) return { texto: '' };
  await dorme(1500 + Math.random() * 1500);
  let raiz = caixa;
  while (raiz.parentElement && !raiz.parentElement.querySelector('input[placeholder^="Busque por produto"]')) raiz = raiz.parentElement;
  const visivel = raiz.innerText || '';
  // Primeiro nome de quem está do outro lado ("Responder Maria"): o servidor só conta como resposta o que essa pessoa disse.
  const rotulo = caixa.getAttribute('aria-label') || '';
  const nome = /^Responder\s/i.test(rotulo) ? rotulo.replace(/^Responder\s*/i, '').trim().slice(0, 60) : '';
  return { texto: (visivel.trim() ? visivel : olxTextoPorNos(raiz)).slice(0, 20000), nome, falas: olxFalasDaConversa(raiz) };
}
