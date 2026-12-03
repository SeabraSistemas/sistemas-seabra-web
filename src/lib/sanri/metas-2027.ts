/**
 * Metas 2027 do Capril Sanri com prêmio por semestre (pedido da Maria em
 * 02/12/2026). Histórico por semestre tirado do banco do app (propriedade 244)
 * e dos laudos do tanque no Drive, em 02/12/2026; o 2º semestre de 2026 vai até
 * 02/12. Cada meta tem uma faixa cheia (todos os pontos) e uma faixa de metade.
 */

export const SEMESTRES = ['2024 · 1º', '2024 · 2º', '2025 · 1º', '2025 · 2º', '2026 · 1º', '2026 · 2º'] as const;

export type Grupo = 'Crias' | 'Recria' | 'Matrizes e reprodução' | 'Leite do tanque' | 'Produção';
export const GRUPOS: Grupo[] = ['Crias', 'Recria', 'Matrizes e reprodução', 'Leite do tanque', 'Produção'];

/** Faixa de uma meta: até/a partir de `cheio` vale todos os pontos; até/a partir de `metade`, a metade. */
export type Faixa = { cheio: number; metade: number };

export type Meta = {
  id: string;
  grupo: Grupo;
  item: string;
  /** Como se mede, em uma frase. */
  medida: string;
  melhor: 'maior' | 'menor';
  pontos: number;
  s1: Faixa;
  s2: Faixa;
  /** Formata o valor do indicador (ex.: 12 → "12%"). */
  fmt: (v: number) => string;
  /** Um valor por semestre, na ordem de SEMESTRES; null = sem dado. */
  historico: (number | null)[];
  detalhe: (string | null)[];
  /** Entra na regra de ouro: sem registro em dia, esses pontos não valem. */
  mortalidade?: boolean;
};

const pc = (casas = 0) => (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;

export const METAS: Meta[] = [
  {
    id: 'bercario',
    grupo: 'Crias',
    item: 'Mortalidade no berçário (2 a 60 dias)',
    medida: 'Cabritas que completaram 60 dias de vida no semestre: quantas morreram entre 2 e 60 dias.',
    melhor: 'menor',
    pontos: 25,
    s1: { cheio: 12, metade: 15 },
    s2: { cheio: 7, metade: 10 },
    fmt: pc(1),
    historico: [9.2, 5.1, 28.4, 9.4, 25.8, 5.9],
    detalhe: ['8 de 87', '4 de 79', '19 de 67', '6 de 64', '8 de 31', '4 de 68'],
    mortalidade: true,
  },
  {
    id: 'brix',
    grupo: 'Crias',
    item: 'Brix do colostro lançado',
    medida: 'Partos do semestre com o Brix do colostro lançado no sistema.',
    melhor: 'maior',
    pontos: 5,
    s1: { cheio: 95, metade: 85 },
    s2: { cheio: 95, metade: 85 },
    fmt: pc(),
    historico: [0, 0, 0, 0, 0, 0],
    detalhe: ['nenhum', 'nenhum', 'nenhum', 'nenhum', 'nenhum', 'nenhum'],
  },
  {
    id: 'desmama',
    grupo: 'Crias',
    item: 'Cabritas pesadas na desmama',
    medida: 'Cabritas que completaram 90 dias no semestre: quantas foram pesadas entre 45 e 90 dias.',
    melhor: 'maior',
    pontos: 5,
    s1: { cheio: 95, metade: 85 },
    s2: { cheio: 95, metade: 85 },
    fmt: pc(),
    historico: [80, 86, 71, 60, 0, 0],
    detalhe: ['60 de 75', '64 de 74', '35 de 49', '39 de 65', '0 de 20', '0 de 52'],
  },
  {
    id: 'recria',
    grupo: 'Recria',
    item: 'Cabritas com 30 kg aos 8 meses',
    medida: 'Cabritas que completaram 8 meses no semestre: quantas foram pesadas entre 7 e 9 meses com 30 kg ou mais. A que não foi pesada conta como abaixo.',
    melhor: 'maior',
    pontos: 10,
    s1: { cheio: 85, metade: 75 },
    s2: { cheio: 85, metade: 75 },
    fmt: pc(),
    historico: [19, 75, 0, 78, 52, 63],
    detalhe: ['12 de 62', '54 de 72', 'nenhuma pesada', '35 de 45', '25 de 48', '12 de 19'],
  },
  {
    id: 'matrizes',
    grupo: 'Matrizes e reprodução',
    item: 'Mortalidade de matrizes',
    medida: 'Fêmeas com mais de 1 ano no início do semestre: quantas morreram no semestre.',
    melhor: 'menor',
    pontos: 10,
    s1: { cheio: 1.5, metade: 2.5 },
    s2: { cheio: 1.5, metade: 2.5 },
    fmt: pc(1),
    historico: [3.8, 1.9, 4.2, 1.3, 0.3, 1.3],
    detalhe: ['11 de 288', '6 de 312', '14 de 333', '5 de 373', '1 de 307', '4 de 308'],
    mortalidade: true,
  },
  {
    id: 'prenhez',
    grupo: 'Matrizes e reprodução',
    item: 'Prenhez na monta controlada',
    medida: 'Diagnósticos de gestação do semestre em cabras cobertas na monta controlada: quantas estavam gestantes.',
    melhor: 'maior',
    pontos: 15,
    s1: { cheio: 75, metade: 70 },
    s2: { cheio: 90, metade: 85 },
    fmt: pc(),
    historico: [null, 86, 59, 84, 70, 92],
    detalhe: ['sem diagnóstico', '49 diagnósticos', '191 diagnósticos', '105 diagnósticos', '275 diagnósticos', '62 diagnósticos'],
  },
  {
    id: 'cbt',
    grupo: 'Leite do tanque',
    item: 'CBT do tanque',
    medida: 'Análises do tanque no semestre acima de 25 mil UFC/mL. Nenhuma acima vale todos os pontos; uma acima vale a metade.',
    melhor: 'menor',
    pontos: 10,
    s1: { cheio: 0, metade: 1 },
    s2: { cheio: 0, metade: 1 },
    fmt: (v) => (v === 0 ? 'nenhuma acima' : `${v} acima`),
    historico: [2, 0, null, 2, 0, 0],
    detalhe: ['2 de 3 acima', '0 de 3', 'sem análise', '2 de 2 acima', '0 de 4', '0 de 1'],
  },
  {
    id: 'ccs',
    grupo: 'Leite do tanque',
    item: 'CCS do tanque',
    medida: 'Mediana das análises do tanque no semestre, em mil células por mL.',
    melhor: 'menor',
    pontos: 10,
    s1: { cheio: 1000, metade: 1200 },
    s2: { cheio: 1000, metade: 1200 },
    fmt: (v) => `${v.toLocaleString('pt-BR')} mil`,
    historico: [1988, 2212, null, 1123, 1358, 890],
    detalhe: ['3 análises', '3 análises', 'sem análise', '3 análises', '4 análises', '1 análise'],
  },
  {
    id: 'producao',
    grupo: 'Produção',
    item: 'Leite das multíparas (61 a 120 dias)',
    medida: 'Média por cabra de 2ª lactação ou mais, de 61 a 120 dias de lactação, nos controles leiteiros do semestre (L/dia).',
    melhor: 'maior',
    pontos: 10,
    s1: { cheio: 3.2, metade: 3.0 },
    s2: { cheio: 3.2, metade: 3.0 },
    fmt: (v) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`,
    historico: [2.83, 3.05, 2.52, 3.05, 3.34, 2.9],
    detalhe: ['74 medições', '68 medições', '84 medições', '31 medições', '66 medições', '74 medições'],
  },
];

/** Regra de ouro: partos (com natimortos) e óbitos lançados em até 2 dias, e a contagem do rebanho batendo com o sistema. */
export const REGRA_DE_OURO = {
  minimoEmDia: 90,
  /** Partos lançados em até 2 dias. Antes de 2026 os partos vinham de importação de planilha. */
  partosEmDia: { '2026 · 1º': '20% (10 de 50)', '2026 · 2º': '18% (25 de 137)' } as Record<string, string>,
  obitosEmDia: { '2026 · 1º': '0% (0 de 11)', '2026 · 2º': '55% (11 de 20)' } as Record<string, string>,
};

/** Valor do prêmio cheio por pessoa em cada semestre (R$). null = o proprietário ainda não definiu. */
export const PREMIO_CHEIO: number | null = null;

export type Resultado = 'cheio' | 'metade' | 'nao' | 'sem_dado';

export function resultado(m: Meta, semestre: 1 | 2, valor: number | null): Resultado {
  if (valor == null) return 'sem_dado';
  const f = semestre === 1 ? m.s1 : m.s2;
  const ok = (limite: number) => (m.melhor === 'menor' ? valor <= limite : valor >= limite);
  if (ok(f.cheio)) return 'cheio';
  if (ok(f.metade)) return 'metade';
  return 'nao';
}

export function pontosDe(m: Meta, r: Resultado): number {
  return r === 'cheio' ? m.pontos : r === 'metade' ? m.pontos / 2 : 0;
}

/**
 * Pontos do semestre sobre 100. Item sem dado por falta do capril (ex.: mês sem
 * análise do tanque) sai da conta, e o total é refeito sobre o que pôde ser medido.
 * Sem a regra de ouro, os itens de mortalidade valem zero.
 */
export function totalDoSemestre(res: Record<string, Resultado>, regraDeOuro: boolean): { pontos: number; medidos: number; nota: number } {
  let pontos = 0;
  let medidos = 0;
  for (const m of METAS) {
    const r = res[m.id] ?? 'sem_dado';
    if (r === 'sem_dado') continue;
    medidos += m.pontos;
    if (m.mortalidade && !regraDeOuro) continue;
    pontos += pontosDe(m, r);
  }
  return { pontos, medidos, nota: medidos ? (pontos / medidos) * 100 : 0 };
}

/** Texto da faixa: "até 12%" ou "90% ou mais". */
export function textoFaixa(m: Meta, limite: number): string {
  if (m.id === 'cbt') return limite === 0 ? 'nenhuma acima de 25 mil' : `no máximo ${limite} acima`;
  return m.melhor === 'menor' ? `até ${m.fmt(limite)}` : `${m.fmt(limite)} ou mais`;
}
