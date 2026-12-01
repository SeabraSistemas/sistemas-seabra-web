/**
 * Ponte com o painel. Roda nas páginas sistemaseabra.com.br/olx: se a extensão deste Chrome ainda não entrou em
 * conta nenhuma e o cliente está com o painel aberto, pede ao site o código da conta logada (o site confere a
 * sessão do painel; src/lib/olx/ponte.ts) e entrega ao service worker. Assim ninguém digita a senha de novo no
 * ícone da extensão.
 *
 * A resposta do site fica só aqui, no mundo isolado da extensão: o código da página não enxerga o código de acesso.
 * Depois de "Desconectar" no ícone, a ponte fica quieta até o cliente entrar de novo pelo ícone.
 */
(() => {
  if (window.__olxPonte) return; // injetada de novo (atualização da extensão com a aba aberta)
  window.__olxPonte = true;

  let tentando = false;
  let feito = false;
  let proximaEm = 0;

  async function tentar() {
    if (tentando || feito || Date.now() < proximaEm) return;
    // Só a tela do cliente: no admin, ou com ?c= (o administrador olhando um cliente), não.
    if (location.pathname.replace(/\/$/, '') !== '/olx' || new URLSearchParams(location.search).has('c')) return;
    tentando = true;
    try {
      const e = await chrome.runtime.sendMessage({ ponte: 'estado' });
      if (!e || e.conectada || e.semPonte) { feito = true; return; }
      const r = await fetch('/olx/api/ext/parear-painel', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-olx': '1' }, body: '{}' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { proximaEm = Date.now() + 60_000; return; } // sessão caiu ou site fora do ar: tenta de novo daqui a 1 min
      feito = true;
      if (j.conectar && j.token) await chrome.runtime.sendMessage({ ponte: 'parear', token: j.token, nome: j.nome || '' });
    } catch {
      proximaEm = Date.now() + 60_000; // extensão recarregada no meio ou rede fora: tenta de novo daqui a 1 min
    } finally {
      tentando = false;
    }
  }

  tentar();
  // O painel troca de tela sem recarregar a página (ex.: depois de entrar): confere o endereço de tempos em tempos.
  setInterval(tentar, 5000);
})();
