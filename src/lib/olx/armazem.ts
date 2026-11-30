import { publicClient } from '@/lib/adm/supabase-admin';
import { normalizarConfig } from '@/lib/olx/config';
import { podarLeads } from '@/lib/olx/funil';
import { RepoSupabase, type Repo } from '@/lib/olx/repo';
import { estadoRoboVazio, type ChaveDoc, type Config, type EstadoRobo, type Lead } from '@/lib/olx/tipos';

/**
 * Os três documentos de cada cliente (config, estado do robô e funil), por cima do Repo. Toda escrita é
 * "lê, deixa mexer, grava se ninguém gravou no meio"; havendo conflito, relê e refaz (até 6 vezes).
 */
let atual: Repo | null = null;

/** Para os testes trocarem o banco por memória. */
export function usarRepo(r: Repo | null) {
  atual = r;
}

export class FaltaConfigurar extends Error {}

export function repo(): Repo {
  if (atual) return atual;
  const db = publicClient();
  if (!db) throw new FaltaConfigurar('Falta configurar o banco (NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY).');
  atual = new RepoSupabase(db);
  return atual;
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function atualizarDoc<T, R>(clienteId: string, chave: ChaveDoc, padrao: () => T, mexer: (valor: T) => { valor: T; resultado: R }): Promise<R> {
  for (let i = 0; i < 6; i++) {
    const d = await repo().lerDoc<T>(clienteId, chave);
    const { valor, resultado } = mexer(d.valor ?? padrao());
    if (await repo().gravarDoc(clienteId, chave, valor, d.versao)) return resultado;
    await espera(40 + Math.random() * 160 * (i + 1));
  }
  throw new Error(`não consegui gravar ${chave}: muita gente escrevendo ao mesmo tempo`);
}

export async function lerConfig(clienteId: string): Promise<Config> {
  return normalizarConfig((await repo().lerDoc<unknown>(clienteId, 'config')).valor);
}

/** Grava a configuração inteira (vem do painel já normalizada) e devolve a anterior. */
export function gravarConfig(clienteId: string, c: Config): Promise<Config> {
  return atualizarDoc<unknown, Config>(clienteId, 'config', () => null, (antes) => ({ valor: normalizarConfig(c), resultado: normalizarConfig(antes) }));
}

export async function lerEstadoRobo(clienteId: string): Promise<EstadoRobo> {
  return { ...estadoRoboVazio(), ...((await repo().lerDoc<Partial<EstadoRobo>>(clienteId, 'estado')).valor ?? {}) };
}

export function atualizarEstado(clienteId: string, mexer: (e: EstadoRobo) => EstadoRobo): Promise<EstadoRobo> {
  return atualizarDoc<Partial<EstadoRobo>, EstadoRobo>(clienteId, 'estado', () => ({}), (e) => {
    const novo = mexer({ ...estadoRoboVazio(), ...e });
    return { valor: novo, resultado: novo };
  });
}

export async function lerLeads(clienteId: string): Promise<Lead[]> {
  const v = (await repo().lerDoc<Lead[]>(clienteId, 'leads')).valor;
  return Array.isArray(v) ? v : [];
}

/** Lê o funil, deixa `mexer` alterar e grava (com poda dos ignorados antigos). */
export function atualizarLeads<T>(clienteId: string, mexer: (leads: Lead[]) => { leads: Lead[]; resultado: T }, agora = Date.now()): Promise<T> {
  return atualizarDoc<Lead[], T>(clienteId, 'leads', () => [], (v) => {
    const r = mexer(Array.isArray(v) ? v : []);
    return { valor: podarLeads(r.leads, agora), resultado: r.resultado };
  });
}
