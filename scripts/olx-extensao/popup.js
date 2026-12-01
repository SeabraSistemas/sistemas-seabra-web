const $ = (id) => document.getElementById(id);
const SITE = 'https://www.sistemaseabra.com.br';
/** Instalada pela Chrome Web Store: sem a opção de trocar o endereço do painel. */
const DA_LOJA = 'update_url' in chrome.runtime.getManifest();
if (DA_LOJA) $('avancado').remove();

async function servidor() {
  if (DA_LOJA) return SITE;
  const { servidor: s } = await chrome.storage.local.get('servidor');
  return (s || SITE).replace(/\/$/, '');
}

async function carregar() {
  const c = await chrome.storage.local.get(['codigo', 'nome', 'ativo', 'status']);
  const conectada = Boolean(c.codigo);
  $('fora').classList.toggle('oculto', conectada);
  $('dentro').classList.toggle('oculto', !conectada);
  $('nome').textContent = c.nome || '';
  $('ativo').checked = c.ativo !== false;
  if ($('servidor')) $('servidor').value = await servidor();
  // Desconectada, o último status é velho (ex.: o 401 de quando o código deixou de valer) e só confunde.
  $('status').textContent = !conectada ? '' : c.status ? `${c.status.texto} (${new Date(c.status.em).toLocaleTimeString('pt-BR')})` : 'Sem atividade ainda.';
}

$('entrar').onclick = async () => {
  $('erro').textContent = '';
  $('entrar').disabled = true;
  try {
    const r = await fetch(`${await servidor()}/olx/api/ext/parear`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('email').value.trim(), senha: $('senha').value }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token) throw new Error(j.erro || `o site respondeu ${r.status}`);
    await chrome.storage.local.set({ codigo: j.token, nome: j.nome, ativo: true, frio: 0, semPonte: false, status: { texto: 'conectada; a primeira rodada sai em até 1 minuto', em: Date.now() } });
    $('senha').value = '';
    chrome.runtime.sendMessage({ rodarAgora: true });
  } catch (e) {
    $('erro').textContent = String(e.message || e);
  } finally {
    $('entrar').disabled = false;
    carregar();
  }
};

$('ativo').onchange = async () => {
  await chrome.storage.local.set({ ativo: $('ativo').checked, frio: 0 });
  carregar();
};

$('agora').onclick = async () => {
  await chrome.storage.local.set({ frio: 0 });
  await chrome.runtime.sendMessage({ rodarAgora: true });
  $('status').textContent = 'Pedi uma rodada agora.';
};

$('sair').onclick = async () => {
  // semPonte: depois de desconectar, abrir o painel não conecta de novo sozinho (só entrando pelo ícone).
  await chrome.storage.local.set({ codigo: '', nome: '', status: null, semPonte: true });
  carregar();
};

if ($('salvarServidor')) $('salvarServidor').onclick = async () => {
  const v = $('servidor').value.trim();
  await chrome.storage.local.set({ servidor: v || SITE, codigo: '', nome: '' });
  $('status').textContent = 'Endereço salvo. Entre de novo.';
  carregar();
};

carregar();
