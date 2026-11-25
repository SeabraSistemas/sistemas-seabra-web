import dados from './descarte-dezembro-2026.json';

/**
 * Seleção de descarte de dezembro/2026 do Capril Sanri.
 *
 * Retrato fixo, gerado em 24/11/2026 a partir do banco do app (controle
 * leiteiro até 11/11/2026, lactações encerradas, pai e mãe). Junta as duas
 * seleções: a Seleção Maria Pia (animais para descarte, da proprietária) e a
 * Seleção Seabra (descarte por produção de 16/11). A decisão e o motivo de
 * cada animal são da Seabra.
 */
export type Lista = 'dela' | 'minha' | 'ambas';
export type Decisao = 'sai' | 'fica' | 'ctrl';

export type Controle = { data: string; litros: number; del: number | null };
export type Lactacao = { ano: string; inicio: string; media: number; estimada: boolean };

export type AnimalDescarte = {
  nome: string;
  numero: string;
  lista: Lista;
  decisao: Decisao;
  motivo: string;
  corte: number;
  controles: Controle[];
  mediaLactacaoAtual: number | null;
  lactacoes: Lactacao[];
  pai: { nome: string | null; mediaFilhas: number | null; filhas: number };
  mae: { nome: string | null; media: number | null; lactacoes: number };
  filhas: { media: number | null; n: number };
};

export type Descarte = {
  controleReferencia: string;
  mediaControle: number;
  mediaLactacoesCapril: number;
  geradoEm: string;
  animais: AnimalDescarte[];
};

export const DESCARTE = dados as Descarte;

/**
 * Cenários do controle de 11/11: situação atual e a média estimada depois de
 * retirar os animais indicados em cada seleção. Ordem de parto pelo histórico
 * de partos (embrapa_ordem_parto), não pelo campo do cadastro.
 */
export const CENARIOS = [
  { titulo: 'Situação atual', rotulo: 'média por animal em lactação', cabras: 109, media: 2.61, litros: 283.9, ordem: 2.04, primiparas: 38, destaque: false },
  { titulo: 'Após o descarte pela Seleção Maria Pia', rotulo: 'média estimada por animal em lactação', cabras: 87, media: 2.75, litros: 239.6, ordem: 1.95, primiparas: 39, destaque: false },
  { titulo: 'Após o descarte pela Seleção Seabra', rotulo: 'média estimada por animal em lactação', cabras: 92, media: 2.79, litros: 257.0, ordem: 1.99, primiparas: 39, destaque: true },
] as const;

/** Produção média em 11/11 das 92 matrizes mantidas pela Seleção Seabra, por ordem de parto. */
export const MEDIA_POR_ORDEM = [
  { ordem: '1', matrizes: 36, media: 2.65 },
  { ordem: '2', matrizes: 35, media: 2.71 },
  { ordem: '3', matrizes: 11, media: 2.86 },
  { ordem: '4 ou mais', matrizes: 10, media: 3.55 },
] as const;

export const ROTULO_LISTA: Record<Lista, string> = {
  dela: 'Seleção Maria Pia',
  minha: 'Seleção Seabra',
  ambas: 'Nas duas seleções',
};

export const ROTULO_DECISAO: Record<Decisao, string> = { sai: 'Descarte', fica: 'Manter', ctrl: 'Reavaliar' };

/** Último controle do mês (AAAA-MM), se houver. */
export function controleDoMes(a: AnimalDescarte, mes: string): number | null {
  const doMes = a.controles.filter((c) => c.data.startsWith(mes));
  return doMes.length ? doMes[doMes.length - 1].litros : null;
}

/** Quebra os controles em lactações: o DEL volta a zero ou passa de 75 dias sem controle. */
export function lactacoesDosControles(c: Controle[]): Controle[][] {
  const out: Controle[][] = [];
  let atual: Controle[] = [];
  let ant: Controle | null = null;
  for (const x of c) {
    if (ant) {
      const voltou = x.del != null && ant.del != null && x.del < ant.del;
      const dias = (Date.parse(x.data) - Date.parse(ant.data)) / 86_400_000;
      if (voltou || dias > 75) {
        out.push(atual);
        atual = [];
      }
    }
    atual.push(x);
    ant = x;
  }
  if (atual.length) out.push(atual);
  return out;
}

export function litros(v: number | null | undefined, casas = 1): string {
  return v == null ? '—' : v.toFixed(casas).replace('.', ',');
}
