import { createHash, randomBytes, randomInt } from 'node:crypto';
import { gerarHash, verificarSenha } from '@/lib/adm/password';
import { repo } from '@/lib/olx/armazem';
import { avaliarBloqueio, chaveTentativa, type Bloqueio } from '@/lib/olx/sessao';
import { MIN_SENHA, type Cliente } from '@/lib/olx/tipos';

/**
 * Contas do serviço /olx. Dois tipos de gente entram:
 *
 *   administrador  o Felipe. E-mail OLX_ADMIN_EMAIL (padrão felipeseabracl@gmail.com) e a MESMA senha do /adm
 *                  (ADM_PASSWORD_HASH, ou OLX_ADMIN_PASSWORD_HASH se existir). Cria e controla os clientes, e
 *                  também tem o seu próprio funil (id "admin").
 *   cliente        o corretor que contratou. Senha própria (scrypt no banco), criada pelo administrador como
 *                  senha provisória e trocada pelo cliente no painel.
 *
 * A senha da OLX NÃO passa por aqui: quem entra na OLX é o próprio cliente, no Chrome dele, onde a extensão roda.
 */
export const ADMIN_ID = 'admin';
export const adminEmail = () => (process.env.OLX_ADMIN_EMAIL || 'felipeseabracl@gmail.com').trim().toLowerCase();
const hashAdmin = () => process.env.OLX_ADMIN_PASSWORD_HASH || process.env.ADM_PASSWORD_HASH || null;

export const emailValido = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e.trim());
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const novoIdCliente = () => `c_${randomBytes(6).toString('hex')}`;

/** Senha provisória legível ao telefone: 3 grupos de 4, sem letras que se confundem (0/O, 1/l/I). */
export function gerarSenhaProvisoria(): string {
  const alfabeto = 'abcdefghjkmnpqrstuvwxyz23456789';
  const grupo = () => Array.from({ length: 4 }, () => alfabeto[randomInt(alfabeto.length)]).join('');
  return `${grupo()}-${grupo()}-${grupo()}`;
}

export { MIN_SENHA };

/** A senha que alguém escolheu serve? (null = serve; senão, o motivo.) */
export function problemaSenha(senha: string): string | null {
  return senha.length < MIN_SENHA || senha.length > 200 ? `a senha precisa ter de ${MIN_SENHA} a 200 caracteres` : null;
}

async function garantirAdmin(agora: number): Promise<Cliente> {
  const r = repo();
  const atual = await r.clientePorId(ADMIN_ID);
  const admin: Cliente = atual
    ? { ...atual, email: adminEmail(), papel: 'admin', ativo: true }
    : { id: ADMIN_ID, email: adminEmail(), nome: 'Felipe (administrador)', papel: 'admin', ativo: true, ativoAte: null, senhaHash: null, geracao: 1, extTokenHash: null, notas: '', criadoEm: agora, ultimoLoginEm: null, telegramChatId: null, telegramNome: null };
  return admin;
}

export type ResultadoLogin = { ok: true; cliente: Cliente } | { ok: false; motivo: 'bloqueado'; esperaSegundos: number } | { ok: false; motivo: 'credenciais' | 'config' };

export async function verificarTrava(ip: string | null, email: string, agora = Date.now()): Promise<Bloqueio> {
  try {
    return avaliarBloqueio(await repo().tentativasDesde(agora - 30 * 60_000), ip, chaveTentativa(email), agora);
  } catch (e) {
    // Banco fora: libera (a senha continua valendo) em vez de trancar todos os clientes do lado de fora.
    console.warn('[olx] trava de tentativas indisponível:', e instanceof Error ? e.message : e);
    return { bloqueado: false, esperaSegundos: 0 };
  }
}

/** E-mail + senha → cliente. Usado pelo login do painel e pelo pareamento da extensão. */
export async function autenticar(emailBruto: string, senha: string, ip: string | null, agora = Date.now()): Promise<ResultadoLogin> {
  const email = emailBruto.trim().toLowerCase().slice(0, 254);
  const trava = await verificarTrava(ip, email, agora);
  if (trava.bloqueado) return { ok: false, motivo: 'bloqueado', esperaSegundos: trava.esperaSegundos };

  let cliente: Cliente | null = null;
  let confere = false;
  if (email === adminEmail()) {
    if (!hashAdmin()) return { ok: false, motivo: 'config' };
    confere = await verificarSenha(senha, hashAdmin());
    if (confere) cliente = await garantirAdmin(agora);
  } else {
    const c = emailValido(email) ? await repo().clientePorEmail(email) : null;
    // Sempre roda o scrypt (com hash nulo quando o e-mail não existe): o tempo não revela quem é cliente.
    confere = (await verificarSenha(senha, c?.senhaHash ?? null)) && c != null && c.ativo;
    if (confere) cliente = c;
  }
  await repo().registrarTentativa({ em: agora, ip, chave: chaveTentativa(email), sucesso: confere });
  if (!confere || !cliente) return { ok: false, motivo: 'credenciais' };
  cliente = { ...cliente, ultimoLoginEm: agora };
  await repo().salvarCliente(cliente);
  return { ok: true, cliente };
}

/** Novo código da extensão: só o sha256 fica no banco; parear de novo derruba o Chrome pareado antes. */
export async function parearExtensao(cliente: Cliente): Promise<string> {
  const token = randomBytes(24).toString('base64url');
  await repo().salvarCliente({ ...cliente, extTokenHash: hashToken(token) });
  return token;
}

export async function clienteDoToken(token: string): Promise<Cliente | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  return repo().clientePorToken(hashToken(token));
}

export async function criarCliente(dados: { nome: string; email: string; ativoAte: number | null; notas: string }, agora = Date.now()): Promise<{ cliente: Cliente; senha: string }> {
  const email = dados.email.trim().toLowerCase();
  if (!emailValido(email)) throw new Error('e-mail inválido');
  if (email === adminEmail()) throw new Error('esse é o e-mail do administrador');
  if (await repo().clientePorEmail(email)) throw new Error('e-mail já cadastrado');
  const senha = gerarSenhaProvisoria();
  const cliente: Cliente = {
    id: novoIdCliente(),
    email,
    nome: dados.nome.trim().slice(0, 80) || email,
    papel: 'cliente',
    ativo: true,
    ativoAte: dados.ativoAte,
    senhaHash: await gerarHash(senha),
    geracao: 1,
    extTokenHash: null,
    notas: dados.notas.slice(0, 1000),
    criadoEm: agora,
    ultimoLoginEm: null,
    telegramChatId: null,
    telegramNome: null,
  };
  await repo().salvarCliente(cliente);
  return { cliente, senha };
}

/** Nova senha (cliente esqueceu): a que o administrador escolheu ou uma provisória sorteada. Derruba as sessões abertas. */
export async function redefinirSenha(cliente: Cliente, escolhida?: string): Promise<string> {
  if (escolhida != null && problemaSenha(escolhida)) throw new Error(problemaSenha(escolhida) as string);
  const senha = escolhida ?? gerarSenhaProvisoria();
  await repo().salvarCliente({ ...cliente, senhaHash: await gerarHash(senha), geracao: cliente.geracao + 1 });
  return senha;
}

export async function trocarSenha(cliente: Cliente, atual: string, nova: string): Promise<{ ok: true; cliente: Cliente } | { ok: false; erro: string }> {
  if (cliente.papel === 'admin') return { ok: false, erro: 'a senha do administrador é a do /adm' };
  if (problemaSenha(nova)) return { ok: false, erro: problemaSenha(nova) as string };
  if (!(await verificarSenha(atual, cliente.senhaHash))) return { ok: false, erro: 'a senha atual não confere' };
  const novo = { ...cliente, senhaHash: await gerarHash(nova), geracao: cliente.geracao + 1 };
  await repo().salvarCliente(novo);
  return { ok: true, cliente: novo };
}

/** O que o administrador pode mudar num cliente. Bloquear também desliga a extensão pareada. */
export async function editarCliente(cliente: Cliente, m: { nome?: string; ativo?: boolean; ativoAte?: number | null; notas?: string }): Promise<Cliente> {
  const bloqueou = m.ativo === false && cliente.ativo;
  const novo: Cliente = {
    ...cliente,
    nome: m.nome != null ? m.nome.trim().slice(0, 80) || cliente.nome : cliente.nome,
    ativo: m.ativo ?? cliente.ativo,
    ativoAte: m.ativoAte !== undefined ? m.ativoAte : cliente.ativoAte,
    notas: m.notas != null ? m.notas.slice(0, 1000) : cliente.notas,
    geracao: bloqueou ? cliente.geracao + 1 : cliente.geracao,
    extTokenHash: bloqueou ? null : cliente.extTokenHash,
  };
  await repo().salvarCliente(novo);
  return novo;
}
