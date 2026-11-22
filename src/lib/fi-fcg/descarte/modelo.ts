/**
 * Vacas elegíveis para descarte e o destino de cada uma (documento do Sérgio,
 * 22/11/2026): A) venda direta da Inhumas, já no peso; B) terminação a pasto na
 * Inhumas, perto do peso; C) semiconfinamento na Campina Grande. Funções puras.
 */

export type Motivo = 'vazia' | 'vazia2' | 'idade' | 'perdeu' | 'fraco';
export type Destino = 'A' | 'B' | 'C' | '?';

export const ROTULO_MOTIVO: Record<Motivo, string> = {
  vazia: 'vazia no último toque',
  vazia2: 'vazia dois anos seguidos',
  idade: 'idade-limite',
  perdeu: 'perdeu o bezerro',
  fraco: 'bezerro entre os 10% mais leves',
};

/** Rendimento de carcaça da vaca de descarte usado no relatório. */
export const RENDIMENTO = 0.49;
export const ALVO_ARROBAS = 16.5;
/** Abaixo disso a vaca precisa ganhar mais de 2 @: semiconfinamento. */
export const LIMITE_B_ARROBAS = 14.5;

export const arrobas = (kg: number) => (kg * RENDIMENTO) / 15;
export const kgDeArrobas = (a: number) => (a * 15) / RENDIMENTO;

export interface Vaca {
  id: number;
  numero: string;
  propriedade_id: number;
  nascimento: string | null;
  peso: number | null;
  peso_data: string | null;
  escore: number | null;
  /** Último toque da estação atual e da anterior. */
  toque: 'positivo' | 'negativo' | null;
  toque_anterior: 'positivo' | 'negativo' | null;
  /** Último bezerro da safra: morreu ou natimorto; peso ajustado em percentil dentro da fazenda (0–1). */
  bezerro_perdido: boolean;
  bezerro_percentil: number | null;
}

export interface Elegivel extends Vaca {
  idade: number | null;
  motivos: Motivo[];
  destino: Destino;
  arrobas: number | null;
  /** Prenhe com motivo de descarte: sai depois da desmama, não agora. */
  depois_da_desmama: boolean;
}

export function idadeEm(nascimento: string | null, hoje: Date): number | null {
  if (!nascimento) return null;
  return Math.floor((hoje.getTime() - Date.parse(`${nascimento}T12:00:00Z`)) / (365.25 * 86_400_000));
}

export function destino(peso: number | null, pesoData: string | null, desde: string): Destino {
  if (peso == null || !pesoData || pesoData < desde) return '?';
  const a = arrobas(peso);
  if (a >= ALVO_ARROBAS) return 'A';
  if (a >= LIMITE_B_ARROBAS) return 'B';
  return 'C';
}

/**
 * Classifica as vacas. `idadeLimite` vem do painel (13 anos). Pesagem válida para
 * o destino: do ano corrente. Uma vaca pode ter mais de um motivo.
 */
export function classificar(vacas: Vaca[], hoje: Date, idadeLimite: number): Elegivel[] {
  const desde = `${hoje.getUTCFullYear()}-01-01`;
  const out: Elegivel[] = [];
  for (const v of vacas) {
    const idade = idadeEm(v.nascimento, hoje);
    const motivos: Motivo[] = [];
    if (v.toque === 'negativo') motivos.push(v.toque_anterior === 'negativo' ? 'vazia2' : 'vazia');
    if (idade != null && idade >= idadeLimite) motivos.push('idade');
    if (v.bezerro_perdido) motivos.push('perdeu');
    if (v.bezerro_percentil != null && v.bezerro_percentil < 0.1) motivos.push('fraco');
    if (!motivos.length) continue;
    out.push({
      ...v,
      idade,
      motivos,
      destino: destino(v.peso, v.peso_data, desde),
      arrobas: v.peso != null ? arrobas(v.peso) : null,
      depois_da_desmama: v.toque === 'positivo',
    });
  }
  const prioridade = (e: Elegivel) => Math.min(...e.motivos.map((m) => ['vazia2', 'vazia', 'idade', 'perdeu', 'fraco'].indexOf(m)));
  return out.sort((a, b) => a.propriedade_id - b.propriedade_id || prioridade(a) - prioridade(b) || (b.peso ?? 0) - (a.peso ?? 0));
}

export function resumo(e: Elegivel[]) {
  const conta = (f: (x: Elegivel) => boolean) => e.filter(f).length;
  return {
    total: e.length,
    agora: conta((x) => !x.depois_da_desmama),
    depois: conta((x) => x.depois_da_desmama),
    porMotivo: (Object.keys(ROTULO_MOTIVO) as Motivo[]).map((m) => ({ motivo: m, n: conta((x) => x.motivos.includes(m)) })),
    porDestino: (['A', 'B', 'C', '?'] as Destino[]).map((d) => ({ destino: d, n: conta((x) => !x.depois_da_desmama && x.destino === d) })),
  };
}

/** Percentil (0–1) de cada valor dentro da lista; menor valor → 0. */
export function percentis(valores: { id: number; v: number }[]): Map<number, number> {
  const ord = [...valores].sort((a, b) => a.v - b.v);
  const n = ord.length;
  return new Map(ord.map((x, i) => [x.id, n > 1 ? i / (n - 1) : 0.5]));
}
