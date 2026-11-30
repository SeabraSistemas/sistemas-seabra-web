import type { SupabaseClient } from '@supabase/supabase-js';
import type { ChaveDoc, Cliente } from '@/lib/olx/tipos';

/**
 * Onde o serviço /olx guarda as coisas. Duas implementações com o mesmo contrato:
 *
 *   RepoSupabase   o site (e o `npm run dev`, que usa o mesmo banco): tabelas olx_clientes, olx_dados e
 *                  olx_tentativas (supabase/olx/olx_01_servico.sql), só pela service_role.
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
}

// ── memória (testes) ──────────────────────────────────────────────────────────────────────────────

export class RepoMemoria implements Repo {
  clientes = new Map<string, Cliente>();
  docs = new Map<string, { valor: unknown; versao: number }>();
  tentativas: Tentativa[] = [];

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
    this.clientes.set(c.id, { ...c });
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
}

const COLUNAS_CLIENTE = 'id, email, nome, papel, ativo, ativo_ate, senha_hash, geracao, ext_token_hash, notas, criado_em, ultimo_login_em';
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
  };
}

function paraLinha(c: Cliente): LinhaCliente {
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
}
