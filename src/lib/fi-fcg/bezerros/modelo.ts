/**
 * Bezerros: lista do creep (Inhumas, pedido do Sérgio em 22/11/2026) e seleção
 * das bezerras para reposição. Funções puras.
 */
import { p120, p205, type Pesagem } from '@/lib/fi-fcg/touros/modelo';

/**
 * Corte do creep pelo peso ajustado a 120 dias, medido na safra 2025/26: abaixo de
 * 130 kg, 85–100% ficaram abaixo de 210 kg aos 8 meses; de 130 a 140 kg, 55%;
 * de 140 a 150 kg, 29%.
 */
export const CREEP_CERTO = 130;
export const CREEP_OLHAR = 140;
export const PESO_DESMAMA_MINIMO = 210;

export interface Bezerro {
  id: number;
  numero: string;
  propriedade_id: number;
  sexo: 'macho' | 'femea';
  nascimento: string | null;
  pesagens: Pesagem[];
  mae_id: number | null;
  pai_id: number | null;
}

export interface NoCreep {
  id: number;
  numero: string;
  propriedade_id: number;
  sexo: 'macho' | 'femea';
  nascimento: string | null;
  idade_dias: number | null;
  p120: number | null;
  faixa: 'creep' | 'olhar' | 'ok' | 'sem peso';
}

const dias = (de: string, ate: Date) => Math.round((ate.getTime() - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/** Bezerros com 3 meses ou mais e ainda sem desmama: quem entra no lote do creep. */
export function listaCreep(bezerros: Bezerro[], hoje: Date): NoCreep[] {
  return bezerros
    .map((b) => {
      const idade = b.nascimento ? dias(b.nascimento, hoje) : null;
      const p = p120(b);
      const faixa: NoCreep['faixa'] = p == null ? 'sem peso' : p < CREEP_CERTO ? 'creep' : p < CREEP_OLHAR ? 'olhar' : 'ok';
      return { id: b.id, numero: b.numero, propriedade_id: b.propriedade_id, sexo: b.sexo, nascimento: b.nascimento, idade_dias: idade, p120: p, faixa };
    })
    .filter((b) => b.idade_dias != null && b.idade_dias >= 90 && b.idade_dias <= 250)
    .sort((a, b) => (a.p120 ?? 9999) - (b.p120 ?? 9999));
}

export interface MaeInfo {
  numero: string;
  idade: number | null;
  partos: number;
}

export interface Bezerra {
  id: number;
  numero: string;
  propriedade_id: number;
  p205: number | null;
  posicao: number | null;
  mae: MaeInfo | null;
  pai: string | null;
  avo_materno: string | null;
  filha_de_vaca_velha: boolean;
  faixa: 'reter' | 'vender' | 'sem peso';
}

/**
 * Ranqueia as bezerras do grupo (as duas fazendas juntas, como a reposição é do
 * grupo) pelo P205 e marca as `reter` melhores. Filha de vaca de 13 anos ou mais
 * entra pelo próprio desempenho: a idade da mãe não tira a filha.
 */
export function selecionarBezerras(
  bezerras: Bezerro[],
  reter: number,
  maes: Map<number, MaeInfo>,
  nomes: Map<number, string>,
  paiDaMae: Map<number, number | null>,
): Bezerra[] {
  const comPeso = bezerras.map((b) => ({ b, p: p205(b) }));
  const ord = comPeso.filter((x) => x.p != null).sort((a, z) => (z.p as number) - (a.p as number));
  const pos = new Map(ord.map((x, i) => [x.b.id, i + 1]));
  return comPeso
    .map(({ b, p }) => {
      const mae = b.mae_id != null ? maes.get(b.mae_id) ?? null : null;
      const avo = b.mae_id != null ? paiDaMae.get(b.mae_id) ?? null : null;
      const posicao = pos.get(b.id) ?? null;
      return {
        id: b.id,
        numero: b.numero,
        propriedade_id: b.propriedade_id,
        p205: p,
        posicao,
        mae,
        pai: b.pai_id != null ? nomes.get(b.pai_id) ?? `#${b.pai_id}` : null,
        avo_materno: avo != null ? nomes.get(avo) ?? `#${avo}` : null,
        filha_de_vaca_velha: (mae?.idade ?? 0) >= 13,
        faixa: (posicao == null ? 'sem peso' : posicao <= reter ? 'reter' : 'vender') as Bezerra['faixa'],
      };
    })
    .sort((a, z) => (a.posicao ?? 1e9) - (z.posicao ?? 1e9));
}
