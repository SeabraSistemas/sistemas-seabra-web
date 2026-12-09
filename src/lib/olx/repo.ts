import type { SupabaseClient } from '@supabase/supabase-js';
import type { NovoRecado, Recado } from '@/lib/olx/recados';
import type { NovoRelato, Relato, StatusRelato, TipoRelato } from '@/lib/olx/relatos';
import type { ChaveDoc, Cliente } from '@/lib/olx/tipos';

/**
 * Onde o serviço /olx guarda as coisas. Duas implementações com o mesmo contrato:
 *
 *   RepoSupabase   o site (e o `npm run dev`, que usa o mesmo banco): tabelas olx_clientes, olx_dados,
 *                  olx_tentativas e olx_ajustes (supabase/olx/olx_0*.sql), só pela service_role.
 *   RepoMemoria    os testes.
 *
 * Cada cliente tem três documentos (config, estado, leads). A extensão e o painel escrevem neles ao mesmo
 * tempo, então toda gravação é condicional à versão lida (`versao`): se alguém gravou no meio, a
 * gravação falha e quem chamou relê e refaz (ver armazem.ts). Nada de trava em arquivo.
 */
export interface Doc<T> {
  valor: T | null;
  /** 0 = o documento ainda não existe. */
  versao: number;
}

export interface Tentativa {
  em: number;
  ip: string | null;
  chave: string;
  sucesso: boolean;
}

export interface Repo {
  listarClientes(): Promise<Cliente[]>;
  clientePorId(id: string): Promise<Cliente | null>;
  clientePorEmail(email: string): Promise<Cliente | null>;
  clientePorToken(hash: string): Promise<Cliente | null>;
  /** Cria ou substitui. Lança se o e-mail ou o código da extensão já forem de outro cliente. */
  salvarCliente(c: Cliente): Promise<void>;
  lerDoc<T>(clienteId: string, chave: ChaveDoc): Promise<Doc<T>>;
  /** Grava se a versão no banco ainda for `versaoLida`. Devolve false quando alguém gravou no meio. */
  gravarDoc<T>(clienteId: string, chave: ChaveDoc, valor: T, versaoLida: number): Promise<boolean>;
  registrarTentativa(t: Tentativa): Promise<void>;
  tentativasDesde(desde: number): Promise<Tentativa[]>;
  /** Liga (ou desliga, com null) o chat do Telegram que recebe os avisos do cliente. Só mexe nesses campos. */
  definirTelegram(clienteId: string, chatId: string | null, nome: string | null): Promise<void>;
  /** Desliga o chat de todos os clientes que o usam (comando /parar ou bot bloqueado). Devolve quantos. */
  desligarChatTelegram(chatId: string): Promise<number>;
  /** Ajustes do serviço inteiro (ex.: o bot do Telegram). */
  lerAjuste<T>(chave: string): Promise<T | null>;
  gravarAjuste<T>(chave: string, valor: T): Promise<void>;
  /** "Relatar um problema" (relatos.ts). A lista vem sem a imagem; ela é lida uma a uma. */
  criarRelato(r: NovoRelato): Promise<string>;
  listarRelatos(limite: number): Promise<Relato[]>;
  imagemRelato(id: string): Promise<string | null>;
  marcarRelato(id: string, status: StatusRelato, agora: number): Promise<boolean>;
  contarRelatosDesde(clienteId: string, desde: number): Promise<number>;
  /** Recados do administrador para o cliente (recados.ts). Sem cliente, os de todos. Mais novos primeiro. */
  criarRecado(r: NovoRecado): Promise<string>;
  listarRecados(clienteId: string | null, limite: number): Promise<Recado[]>;
  /** Marca como lidos os que o cliente ainda não abriu. Devolve quantos. */
  marcarRecadosLidos(clienteId: string, agora: number): Promise<number>;
}

// ── memória (testes) ──────────────────────────────────────────────────────────────────────────────

export class RepoMemoria implements Repo {
  clientes = new Map<string, Cliente>();
  docs = new Map<string, { valor: unknown; versao: number }>();
  tentativas: Tentativa[] = [];
  ajustes = new Map<string, unknown>();

  async listarClientes() {
    return [...this.clientes.values()].map((c) => ({ ...c }));
  }
  async clientePorId(id: string) {
    const c = this.clientes.get(id);
    return c ? { ...c } : null;
  }
  async clientePorEmail(email: string) {
    const e = email.trim().toLowerCase();
    return [...this.clientes.values()].find((c) => c.email === e) ?? null;
  }
  async clientePorToken(hash: string) {
    return [...this.clientes.values()].find((c) => c.extTokenHash === hash) ?? null;
  }
  async salvarCliente(c: Cliente) {
    for (const o of this.clientes.values()) {
      if (o.id === c.id) continue;
      if (o.email === c.email) throw new Error('e-mail já cadastrado');
      if (c.extTokenHash && o.extTokenHash === c.extTokenHash) throw new Error('código repetido');
    }
    // Como no banco: salvarCliente não mexe no Telegram (só definirTelegram).
    const antes = this.clientes.get(c.id);
    this.clientes.set(c.id, { ...c, telegramChatId: antes?.telegramChatId ?? null, telegramNome: antes?.telegramNome ?? null });
  }
  async lerDoc<T>(clienteId: string, chave: ChaveDoc): Promise<Doc<T>> {
    const d = this.docs.get(`${clienteId}/${chave}`);
    return d ? { valor: structuredClone(d.valor) as T, versao: d.versao } : { valor: null, versao: 0 };
  }
  async gravarDoc<T>(clienteId: string, chave: ChaveDoc, valor: T, versaoLida: number) {
    const k = `${clienteId}/${chave}`;
    const atual = this.docs.get(k)?.versao ?? 0;
    if (atual !== versaoLida) return false;
    this.docs.set(k, { valor: structuredClone(valor), versao: atual + 1 });
    return true;
  }
  async registrarTentativa(t: Tentativa) {
    this.tentativas.push(t);
  }
  async tentativasDesde(desde: number) {
    return this.tentativas.filter((t) => t.em >= desde);
  }
  async definirTelegram(clienteId: string, chatId: string | null, nome: string | null) {
    const c = this.clientes.get(clienteId);
    if (c) this.clientes.set(clienteId, { ...c, telegramChatId: chatId, telegramNome: chatId ? nome : null });
  }
  async desligarChatTelegram(chatId: string) {
    let n = 0;
    for (const c of this.clientes.values()) {
      if (c.telegramChatId !== chatId) continue;
      this.clientes.set(c.id, { ...c, telegramChatId: null, telegramNome: null });
      n++;
    }
    return n;
  }
  async lerAjuste<T>(chave: string) {
    return this.ajustes.has(chave) ? (structuredClone(this.ajustes.get(chave)) as T) : null;
  }
  async gravarAjuste<T>(chave: string, valor: T) {
    this.ajustes.set(chave, structuredClone(valor));
  }
  relatos: (Relato & { imagem: string | null })[] = [];
  async criarRelato(r: NovoRelato) {
    const id = `r${this.relatos.length + 1}`;
    this.relatos.push({ id, clienteId: r.clienteId, criadoEm: r.criadoEm, tipo: r.tipo, texto: r.texto, contexto: { ...r.contexto }, temImagem: r.imagem != null, imagem: r.imagem, status: 'novo', resolvidoEm: null });
    return id;
  }
  async listarRelatos(limite: number) {
    return [...this.relatos]
      .sort((a, b) => b.criadoEm - a.criadoEm)
      .slice(0, limite)
      .map((r) => ({ id: r.id, clienteId: r.clienteId, criadoEm: r.criadoEm, tipo: r.tipo, texto: r.texto, contexto: { ...r.contexto }, temImagem: r.temImagem, status: r.status, resolvidoEm: r.resolvidoEm }));
  }
  async imagemRelato(id: string) {
    return this.relatos.find((r) => r.id === id)?.imagem ?? null;
  }
  async marcarRelato(id: string, status: StatusRelato, agora: number) {
    const r = this.relatos.find((x) => x.id === id);
    if (!r) return false;
    r.status = status;
    r.resolvidoEm = status === 'resolvido' ? agora : null;
    return true;
  }
  async contarRelatosDesde(clienteId: string, desde: number) {
    return this.relatos.filter((r) => r.clienteId === clienteId && r.criadoEm >= desde).length;
  }
  recados: Recado[] = [];
  async criarRecado(r: NovoRecado) {
    const id = `m${this.recados.length + 1}`;
    this.recados.push({ ...r, id, lidoEm: null });
    return id;
  }
  async listarRecados(clienteId: string | null, limite: number) {
    return this.recados
      .filter((r) => clienteId == null || r.clienteId === clienteId)
      .sort((a, b) => b.criadoEm - a.criadoEm)
      .slice(0, limite)
      .map((r) => ({ ...r }));
  }
  async marcarRecadosLidos(clienteId: string, agora: number) {
    const abertos = this.recados.filter((r) => r.clienteId === clienteId && r.lidoEm == null);
    for (const r of abertos) r.lidoEm = agora;
    return abertos.length;
  }
}

// ── Supabase (site) ───────────────────────────────────────────────────────────────────────────────

interface LinhaCliente {
  id: string;
  email: string;
  nome: string;
  papel: 'cliente' | 'admin';
  ativo: boolean;
  ativo_ate: string | null;
  senha_hash: string | null;
  geracao: number;
  ext_token_hash: string | null;
  notas: string | null;
  criado_em: string;
  ultimo_login_em: string | null;
  telegram_chat_id: string | null;
  telegram_nome: string | null;
}

/** O que salvarCliente grava: tudo menos o Telegram, que só definirTelegram toca (upsert não apaga coluna omitida). */
type LinhaGravavel = Omit<LinhaCliente, 'telegram_chat_id' | 'telegram_nome'>;

const COLUNAS_CLIENTE = 'id, email, nome, papel, ativo, ativo_ate, senha_hash, geracao, ext_token_hash, notas, criado_em, ultimo_login_em, telegram_chat_id, telegram_nome';
const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);
const iso = (n: number | null) => (n == null ? null : new Date(n).toISOString());

function deLinha(l: LinhaCliente): Cliente {
  return {
    id: l.id,
    email: l.email,
    nome: l.nome,
    papel: l.papel,
    ativo: l.ativo,
    ativoAte: ms(l.ativo_ate),
    senhaHash: l.senha_hash,
    geracao: l.geracao,
    extTokenHash: l.ext_token_hash,
    notas: l.notas ?? '',
    criadoEm: ms(l.criado_em) ?? 0,
    ultimoLoginEm: ms(l.ultimo_login_em),
    telegramChatId: l.telegram_chat_id,
    telegramNome: l.telegram_nome,
  };
}

function paraLinha(c: Cliente): LinhaGravavel {
  return {
    id: c.id,
    email: c.email,
    nome: c.nome,
    papel: c.papel,
    ativo: c.ativo,
    ativo_ate: iso(c.ativoAte),
    senha_hash: c.senhaHash,
    geracao: c.geracao,
    ext_token_hash: c.extTokenHash,
    notas: c.notas,
    criado_em: iso(c.criadoEm) as string,
    ultimo_login_em: iso(c.ultimoLoginEm),
  };
}

export class RepoSupabase implements Repo {
  private readonly db: SupabaseClient;
  constructor(db: SupabaseClient) {
    this.db = db;
  }

  private async umCliente(coluna: 'id' | 'email' | 'ext_token_hash', valor: string): Promise<Cliente | null> {
    const { data, error } = await this.db.from('olx_clientes').select(COLUNAS_CLIENTE).eq(coluna, valor).maybeSingle();
    if (error) throw new Error(`olx_clientes: ${error.message}`);
    return data ? deLinha(data as LinhaCliente) : null;
  }
  async listarClientes() {
    const { data, error } = await this.db.from('olx_clientes').select(COLUNAS_CLIENTE).order('criado_em', { ascending: true }).limit(500);
    if (error) throw new Error(`olx_clientes: ${error.message}`);
    return (data as LinhaCliente[]).map(deLinha);
  }
  clientePorId(id: string) {
    return this.umCliente('id', id);
  }
  clientePorEmail(email: string) {
    return this.umCliente('email', email.trim().toLowerCase());
  }
  clientePorToken(hash: string) {
    return this.umCliente('ext_token_hash', hash);
  }
  async salvarCliente(c: Cliente) {
    const { error } = await this.db.from('olx_clientes').upsert(paraLinha(c));
    if (error) throw new Error(error.code === '23505' ? 'e-mail já cadastrado' : `olx_clientes: ${error.message}`);
  }
  async lerDoc<T>(clienteId: string, chave: ChaveDoc): Promise<Doc<T>> {
    const { data, error } = await this.db.from('olx_dados').select('valor, versao').eq('cliente_id', clienteId).eq('chave', chave).maybeSingle();
    if (error) throw new Error(`olx_dados: ${error.message}`);
    return data ? { valor: data.valor as T, versao: data.versao as number } : { valor: null, versao: 0 };
  }
  async gravarDoc<T>(clienteId: string, chave: ChaveDoc, valor: T, versaoLida: number) {
    const agora = new Date().toISOString();
    if (versaoLida === 0) {
      const { error } = await this.db.from('olx_dados').insert({ cliente_id: clienteId, chave, valor, versao: 1, atualizado_em: agora });
      if (!error) return true;
      if (error.code === '23505') return false; // outro gravou primeiro
      throw new Error(`olx_dados: ${error.message}`);
    }
    const { data, error } = await this.db
      .from('olx_dados')
      .update({ valor, versao: versaoLida + 1, atualizado_em: agora })
      .eq('cliente_id', clienteId)
      .eq('chave', chave)
      .eq('versao', versaoLida)
      .select('versao');
    if (error) throw new Error(`olx_dados: ${error.message}`);
    return Array.isArray(data) && data.length === 1;
  }
  async registrarTentativa(t: Tentativa) {
    const { error } = await this.db.from('olx_tentativas').insert({ em: new Date(t.em).toISOString(), ip: t.ip, chave: t.chave, sucesso: t.sucesso });
    if (error) console.error('[olx] tentativa de login não registrada:', error.message);
  }
  async tentativasDesde(desde: number) {
    const { data, error } = await this.db.from('olx_tentativas').select('em, ip, chave, sucesso').gte('em', new Date(desde).toISOString()).order('em', { ascending: false }).limit(1000);
    if (error) throw new Error(`olx_tentativas: ${error.message}`);
    return (data as { em: string; ip: string | null; chave: string; sucesso: boolean }[]).map((t) => ({ em: Date.parse(t.em), ip: t.ip, chave: t.chave, sucesso: t.sucesso }));
  }
  async definirTelegram(clienteId: string, chatId: string | null, nome: string | null) {
    const { error } = await this.db.from('olx_clientes').update({ telegram_chat_id: chatId, telegram_nome: chatId ? (nome ?? '').slice(0, 120) : null }).eq('id', clienteId);
    if (error) throw new Error(`olx_clientes: ${error.message}`);
  }
  async desligarChatTelegram(chatId: string) {
    const { data, error } = await this.db.from('olx_clientes').update({ telegram_chat_id: null, telegram_nome: null }).eq('telegram_chat_id', chatId).select('id');
    if (error) throw new Error(`olx_clientes: ${error.message}`);
    return Array.isArray(data) ? data.length : 0;
  }
  async lerAjuste<T>(chave: string) {
    const { data, error } = await this.db.from('olx_ajustes').select('valor').eq('chave', chave).maybeSingle();
    if (error) throw new Error(`olx_ajustes: ${error.message}`);
    return data ? (data.valor as T) : null;
  }
  async gravarAjuste<T>(chave: string, valor: T) {
    const { error } = await this.db.from('olx_ajustes').upsert({ chave, valor, atualizado_em: new Date().toISOString() });
    if (error) throw new Error(`olx_ajustes: ${error.message}`);
  }
  async criarRelato(r: NovoRelato) {
    const { data, error } = await this.db
      .from('olx_relatos')
      .insert({ cliente_id: r.clienteId, criado_em: new Date(r.criadoEm).toISOString(), tipo: r.tipo, texto: r.texto, contexto: r.contexto, imagem: r.imagem })
      .select('id')
      .single();
    if (error) throw new Error(`olx_relatos: ${error.message}`);
    return (data as { id: string }).id;
  }
  async listarRelatos(limite: number) {
    const { data, error } = await this.db
      .from('olx_relatos')
      .select('id, cliente_id, criado_em, tipo, texto, contexto, tem_imagem, status, resolvido_em')
      .order('criado_em', { ascending: false })
      .limit(limite);
    if (error) throw new Error(`olx_relatos: ${error.message}`);
    type Linha = { id: string; cliente_id: string; criado_em: string; tipo: TipoRelato | null; texto: string; contexto: Record<string, string> | null; tem_imagem: boolean; status: StatusRelato; resolvido_em: string | null };
    return (data as Linha[]).map((l) => ({
      id: l.id,
      clienteId: l.cliente_id,
      criadoEm: Date.parse(l.criado_em),
      tipo: l.tipo === 'melhoria' ? ('melhoria' as const) : ('bug' as const),
      texto: l.texto,
      contexto: l.contexto ?? {},
      temImagem: l.tem_imagem,
      status: l.status,
      resolvidoEm: l.resolvido_em ? Date.parse(l.resolvido_em) : null,
    }));
  }
  async imagemRelato(id: string) {
    const { data, error } = await this.db.from('olx_relatos').select('imagem').eq('id', id).maybeSingle();
    if (error) throw new Error(`olx_relatos: ${error.message}`);
    return (data as { imagem: string | null } | null)?.imagem ?? null;
  }
  async marcarRelato(id: string, status: StatusRelato, agora: number) {
    const { data, error } = await this.db
      .from('olx_relatos')
      .update({ status, resolvido_em: status === 'resolvido' ? new Date(agora).toISOString() : null })
      .eq('id', id)
      .select('id');
    if (error) throw new Error(`olx_relatos: ${error.message}`);
    return Array.isArray(data) && data.length === 1;
  }
  async contarRelatosDesde(clienteId: string, desde: number) {
    const { count, error } = await this.db
      .from('olx_relatos')
      .select('id', { count: 'exact', head: true })
      .eq('cliente_id', clienteId)
      .gte('criado_em', new Date(desde).toISOString());
    if (error) throw new Error(`olx_relatos: ${error.message}`);
    return count ?? 0;
  }
  async criarRecado(r: NovoRecado) {
    const { data, error } = await this.db
      .from('olx_recados')
      .insert({ cliente_id: r.clienteId, criado_em: new Date(r.criadoEm).toISOString(), texto: r.texto, relato_id: r.relatoId, sobre: r.sobre })
      .select('id')
      .single();
    if (error) throw new Error(`olx_recados: ${error.message}`);
    return (data as { id: string }).id;
  }
  async listarRecados(clienteId: string | null, limite: number) {
    let q = this.db.from('olx_recados').select('id, cliente_id, criado_em, texto, relato_id, sobre, lido_em');
    if (clienteId != null) q = q.eq('cliente_id', clienteId);
    const { data, error } = await q.order('criado_em', { ascending: false }).limit(limite);
    if (error) throw new Error(`olx_recados: ${error.message}`);
    type Linha = { id: string; cliente_id: string; criado_em: string; texto: string; relato_id: string | null; sobre: string | null; lido_em: string | null };
    return (data as Linha[]).map((l) => ({
      id: l.id,
      clienteId: l.cliente_id,
      criadoEm: Date.parse(l.criado_em),
      texto: l.texto,
      relatoId: l.relato_id,
      sobre: l.sobre,
      lidoEm: l.lido_em ? Date.parse(l.lido_em) : null,
    }));
  }
  async marcarRecadosLidos(clienteId: string, agora: number) {
    const { data, error } = await this.db
      .from('olx_recados')
      .update({ lido_em: new Date(agora).toISOString() })
      .eq('cliente_id', clienteId)
      .is('lido_em', null)
      .select('id');
    if (error) throw new Error(`olx_recados: ${error.message}`);
    return Array.isArray(data) ? data.length : 0;
  }
}
