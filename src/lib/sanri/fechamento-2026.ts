/**
 * Fechamento 2026 do Capril Sanri: indicadores zootécnicos de 2024, 2025 e
 * 2026, para a reunião de fim de ano com a equipe.
 *
 * Retrato fixo, gerado em 02/12/2026 a partir do banco do app (propriedade
 * 244): controle leiteiro, partos (crias por mãe e data), diagnósticos de
 * gestação, inseminações, pesagens, óbitos e secagens. 2026 vai até 30/11.
 * Análises de leite do tanque: aba "Leite" da planilha AppSheet (2024–2025).
 * As consultas estão descritas junto de cada bloco.
 */

export type Ano = 2024 | 2025 | 2026;
export const ANOS: Ano[] = [2024, 2025, 2026];

/** Valor por ano; null = sem dado comparável naquele ano. */
export type PorAno = Record<Ano, number | null>;

export type Linha = {
  indicador: string;
  unidade?: string;
  valores: PorAno;
  /** Texto curto ao lado do valor (ex.: "19 de 300"). */
  detalhe?: Partial<Record<Ano, string>>;
  casas?: number;
  /** 'maior' = quanto maior, melhor; 'menor' = quanto menor, melhor; null = neutro. */
  melhor: 'maior' | 'menor' | null;
  referencia?: string;
};

/* ---------- Controle leiteiro ---------- */

/**
 * Controles com 30 cabras ou mais. Média = soma das duas ordenhas por cabra.
 * Fonte: controle_leiteiro (propriedade 244), agrupado por data.
 */
export const CONTROLES: { data: string; cabras: number; media: number }[] = [
  { data: '2024-01-23', cabras: 78, media: 2.79 },
  { data: '2024-02-22', cabras: 118, media: 3.28 },
  { data: '2024-03-20', cabras: 128, media: 3.03 },
  { data: '2024-04-23', cabras: 116, media: 2.57 },
  { data: '2024-05-28', cabras: 85, media: 2.85 },
  { data: '2024-07-01', cabras: 75, media: 2.73 },
  { data: '2024-08-01', cabras: 76, media: 3.04 },
  { data: '2024-09-09', cabras: 126, media: 2.7 },
  { data: '2024-10-22', cabras: 135, media: 2.71 },
  { data: '2024-11-19', cabras: 138, media: 2.52 },
  { data: '2025-01-21', cabras: 99, media: 2.2 },
  { data: '2025-03-12', cabras: 93, media: 2.64 },
  { data: '2025-05-22', cabras: 125, media: 2.43 },
  { data: '2025-06-24', cabras: 114, media: 2.56 },
  { data: '2025-07-17', cabras: 72, media: 2.65 },
  { data: '2025-08-19', cabras: 77, media: 2.91 },
  { data: '2025-09-30', cabras: 71, media: 2.92 },
  { data: '2025-10-23', cabras: 76, media: 2.71 },
  { data: '2025-12-03', cabras: 108, media: 3.34 },
  { data: '2026-01-09', cabras: 92, media: 2.88 },
  { data: '2026-02-09', cabras: 74, media: 2.88 },
  { data: '2026-03-09', cabras: 70, media: 2.66 },
  { data: '2026-04-09', cabras: 82, media: 2.55 },
  { data: '2026-05-08', cabras: 73, media: 2.1 },
  { data: '2026-06-09', cabras: 48, media: 2.15 },
  { data: '2026-07-08', cabras: 37, media: 2.59 },
  { data: '2026-08-07', cabras: 61, media: 2.72 },
  { data: '2026-09-08', cabras: 66, media: 2.99 },
  { data: '2026-10-09', cabras: 79, media: 2.76 },
  { data: '2026-11-11', cabras: 109, media: 2.6 },
];

export const PRODUCAO: Linha[] = [
  { indicador: 'Controles leiteiros no ano', valores: { 2024: 11, 2025: 9, 2026: 11 }, casas: 0, melhor: 'maior' },
  { indicador: 'Cabras por controle (média)', valores: { 2024: 104, 2025: 90, 2026: 68 }, casas: 0, melhor: null },
  {
    indicador: 'Produção média por cabra no controle',
    unidade: 'L/dia',
    valores: { 2024: 2.9, 2025: 2.73, 2026: 2.75 },
    casas: 2,
    melhor: 'maior',
    referencia: 'ref.producao',
  },
  { indicador: 'Cabras com 3,5 L/dia ou mais', unidade: '%', valores: { 2024: 30.2, 2025: 21.9, 2026: 25.1 }, casas: 1, melhor: 'maior' },
  { indicador: 'Cabras abaixo de 2,0 L/dia', unidade: '%', valores: { 2024: 17.4, 2025: 22.4, 2026: 22.3 }, casas: 1, melhor: 'menor' },
  {
    indicador: 'Duração da lactação (DEL na secagem, mediana)',
    unidade: 'dias',
    valores: { 2024: null, 2025: 298, 2026: 259 },
    casas: 0,
    melhor: null,
    referencia: 'ref.lactacao',
  },
];

/**
 * Produção no controle por fase da lactação (DEL), primíparas × multíparas.
 * Ordem de parto pelo histórico de partos (embrapa_ordem_parto), não pelo cadastro.
 */
export const POR_FASE: { fase: string; prim: PorAno; multi: PorAno }[] = [
  { fase: 'até 60 DEL', prim: { 2024: 2.97, 2025: 2.97, 2026: 2.78 }, multi: { 2024: 3.25, 2025: 3.59, 2026: 3.29 } },
  { fase: '61 a 120 DEL', prim: { 2024: 2.92, 2025: 2.8, 2026: 2.71 }, multi: { 2024: 2.94, 2025: 2.66, 2026: 3.11 } },
  { fase: '121 a 210 DEL', prim: { 2024: 2.9, 2025: 2.65, 2026: 2.35 }, multi: { 2024: 2.72, 2025: 2.6, 2026: 2.78 } },
  { fase: 'mais de 210 DEL', prim: { 2024: 2.74, 2025: 2.57, 2026: 2.18 }, multi: { 2024: 2.52, 2025: 2.26, 2026: 2.49 } },
];

/* ---------- Reprodução ---------- */

/** Parto = mãe + data de nascimento das crias (sem a fêmea "dna"). 2026 até 30/11. */
export const REPRODUCAO: Linha[] = [
  { indicador: 'Partos', valores: { 2024: 202, 2025: 187, 2026: 116 }, casas: 0, melhor: null, detalhe: { 2026: 'até 30/11' } },
  { indicador: 'Crias nascidas', valores: { 2024: 321, 2025: 302, 2026: 184 }, casas: 0, melhor: null },
  { indicador: 'Prolificidade', unidade: 'crias/parto', valores: { 2024: 1.59, 2025: 1.61, 2026: 1.59 }, casas: 2, melhor: 'maior', referencia: 'ref.prolificidade' },
  { indicador: 'Partos gemelares ou mais', unidade: '%', valores: { 2024: 51.5, 2025: 57.2, 2026: 54.3 }, casas: 1, melhor: null },
  {
    indicador: 'Idade ao primeiro parto (mediana)',
    unidade: 'meses',
    valores: { 2024: 17.5, 2025: 17.5, 2026: 17.5 },
    casas: 1,
    melhor: 'menor',
    referencia: 'ref.idade_parto',
  },
  {
    indicador: 'Intervalo entre partos (mediana)',
    unidade: 'dias',
    valores: { 2024: 340, 2025: 388, 2026: 322 },
    detalhe: { 2024: 'média 360', 2025: 'média 413', 2026: 'média 339' },
    casas: 0,
    melhor: 'menor',
    referencia: 'ref.iep',
  },
  {
    indicador: 'Diagnósticos de gestação positivos',
    unidade: '%',
    valores: { 2024: null, 2025: 62.3, 2026: 70.4 },
    detalhe: { 2025: '202 de 324', 2026: '242 de 344' },
    casas: 1,
    melhor: 'maior',
  },
  {
    indicador: 'Abortos registrados',
    valores: { 2024: 11, 2025: 4, 2026: 3 },
    detalhe: { 2024: '5,4% dos partos', 2025: '2,1%', 2026: '2,6%' },
    casas: 0,
    melhor: 'menor',
    referencia: 'ref.aborto',
  },
  {
    indicador: 'Idade à primeira cobertura',
    unidade: 'meses',
    valores: { 2024: 10.6, 2025: 9.6, 2026: 10.8 },
    casas: 1,
    melhor: null,
    referencia: 'ref.cobertura',
  },
  {
    indicador: 'Peso à primeira cobertura',
    unidade: 'kg',
    valores: { 2024: 35.9, 2025: 35.4, 2026: 38.6 },
    detalhe: { 2024: '38 pesadas', 2025: '46 pesadas', 2026: '24 pesadas' },
    casas: 1,
    melhor: 'maior',
    referencia: 'ref.cobertura',
  },
];

/* ---------- Crias e recria ---------- */

/**
 * Por geração (ano de nascimento das cabritas): peso aos 8 meses ajustado a
 * 240 dias a partir da pesagem mais próxima entre 190 e 290 dias de idade.
 */
export const RECRIA: { geracao: number; n: number; peso8m: number; gmd: number; pct30: number; pct35: number }[] = [
  { geracao: 2023, n: 68, peso8m: 31.9, gmd: 120, pct30: 68, pct35: 26 },
  { geracao: 2024, n: 67, peso8m: 33.0, gmd: 124, pct30: 81, pct35: 31 },
  { geracao: 2025, n: 74, peso8m: 34.9, gmd: 132, pct30: 95, pct35: 46 },
];

export const PESO_NASCER: PorAno = { 2024: null, 2025: 3.36, 2026: 3.22 };

/* ---------- Mortalidade ---------- */

/**
 * Cabritas (fêmeas nascidas vivas) por geração. Taxa = óbitos na faixa ÷ cabritas
 * vivas no início da faixa. Em 2026 só entram as que já completaram a idade.
 * Matrizes = fêmeas com parto, cobertura, DG ou controle no ano.
 */
export const MORTALIDADE: Linha[] = [
  {
    indicador: 'Natimortos',
    unidade: '% das crias',
    valores: { 2024: null, 2025: 3.2, 2026: 1.1 },
    detalhe: { 2025: '10 de 308', 2026: '2 de 187' },
    casas: 1,
    melhor: 'menor',
    referencia: 'ref.natimorto',
  },
  {
    indicador: 'Cabritas de 2 a 60 dias',
    unidade: '%',
    valores: { 2024: 9.9, 2025: 15.7, 2026: 11.8 },
    detalhe: { 2024: '17 de 171', 2025: '22 de 140', 2026: '10 de 85' },
    casas: 1,
    melhor: 'menor',
    referencia: 'ref.mort_cria',
  },
  {
    indicador: 'Cabritas de 61 a 120 dias',
    unidade: '%',
    valores: { 2024: 8.4, 2025: 5.1, 2026: 4.3 },
    detalhe: { 2024: '13 de 154', 2025: '6 de 118', 2026: '2 de 47' },
    casas: 1,
    melhor: 'menor',
    referencia: 'ref.mort_cria',
  },
  {
    indicador: 'Matrizes (fêmeas acima de 1 ano)',
    unidade: '% ao ano',
    valores: { 2024: 7.3, 2025: 6.3, 2026: 2.9 },
    detalhe: { 2024: '19 de 262', 2025: '19 de 300', 2026: '6 de 204' },
    casas: 1,
    melhor: 'menor',
    referencia: 'ref.mort_adulto',
  },
];

/** Óbitos de crias em 2026, por causa informada (uma cria pode ter mais de uma suspeita). */
export const CAUSAS_CRIAS_2026: { causa: string; n: number }[] = [
  { causa: 'Pneumonia', n: 10 },
  { causa: 'Clostridiose', n: 9 },
  { causa: 'Colibacilose', n: 4 },
  { causa: 'Natimorto', n: 2 },
  { causa: 'Asfixia ou cria fraca', n: 2 },
];

/** Cabritas nascidas a partir de 03/10/2026: 6 das 18 morreram até 02/12. */
export const ALERTA_CRIAS = {
  nascidasDesde: '03/10/2026',
  nascidas: 18,
  mortas: 6,
  mortasDesde1510: 10,
  clostridiose: 5,
};

/* ---------- Qualidade do leite (tanque) ---------- */

/**
 * Análises do leite do tanque. CCS em mil células/mL; CBT em mil UFC/mL;
 * gordura, proteína, lactose e sólidos totais (ST) em %.
 * 2024 e 2025: aba "Leite" da planilha do capril e laudo da Clínica do Leite
 * (18/07/2025). 2026: laudos do LabUFMG e da Clínica do Leite na pasta do
 * capril (levantamento de 02/12/2026). De agosto a novembro de 2026 não há
 * análise de tanque.
 */
export type AnaliseLeite = {
  data: string;
  ano: Ano;
  ccs: number;
  cbt: number | null;
  gordura: number;
  proteina: number;
  lactose: number;
  st: number;
  estimado?: boolean;
};

export const ANALISES_LEITE: AnaliseLeite[] = [
  { data: '19/01/2024', ano: 2024, ccs: 1632, cbt: 134, gordura: 2.55, proteina: 3.03, lactose: 4.22, st: 10.68 },
  { data: '15/02/2024', ano: 2024, ccs: 2217, cbt: 33, gordura: 2.8, proteina: 3.01, lactose: 4.04, st: 10.81 },
  { data: '14/03/2024', ano: 2024, ccs: 1988, cbt: 22, gordura: 2.73, proteina: 2.88, lactose: 4.06, st: 10.63 },
  { data: '25/07/2024', ano: 2024, ccs: 2212, cbt: 21, gordura: 3.65, proteina: 3.16, lactose: 4.19, st: 12.08 },
  { data: '06/08/2024', ano: 2024, ccs: 2367, cbt: 11, gordura: 2.87, proteina: 3.02, lactose: 4.17, st: 11.06 },
  { data: '11/12/2024', ano: 2024, ccs: 1816, cbt: 23, gordura: 2.82, proteina: 2.76, lactose: 4.14, st: 10.73 },
  { data: '18/07/2025', ano: 2025, ccs: 1123, cbt: null, gordura: 3.5, proteina: 2.97, lactose: 4.04, st: 11.4 },
  { data: '09/10/2025', ano: 2025, ccs: 1953, cbt: 32, gordura: 2.71, proteina: 3.07, lactose: 4.2, st: 10.93 },
  { data: '27/11/2025', ano: 2025, ccs: 692, cbt: 157, gordura: 2.75, proteina: 2.85, lactose: 4.23, st: 10.77 },
  { data: '29/01/2026', ano: 2026, ccs: 2201, cbt: 22, gordura: 3.02, proteina: 2.54, lactose: 3.9, st: 10.5 },
  { data: '25/03/2026', ano: 2026, ccs: 601, cbt: 10, gordura: 3.0, proteina: 3.04, lactose: 4.31, st: 11.32 },
  { data: '09/04/2026', ano: 2026, ccs: 1448, cbt: 21, gordura: 2.91, proteina: 2.95, lactose: 4.08, st: 10.78, estimado: true },
  { data: '23/06/2026', ano: 2026, ccs: 1268, cbt: 10, gordura: 2.9, proteina: 2.94, lactose: 3.88, st: 10.62 },
  { data: '21/07/2026', ano: 2026, ccs: 890, cbt: 14, gordura: 3.05, proteina: 2.87, lactose: 4.28, st: 11.04 },
];

/** Mediana da CCS e da CBT do tanque por ano, e quantas análises tiveram CBT até 25 mil. */
export const LEITE_ANO: Record<Ano, { n: number; ccs: number; cbt: number | null; cbtAte25: string }> = {
  2024: { n: 6, ccs: 2100, cbt: 22.5, cbtAte25: '4 de 6' },
  2025: { n: 3, ccs: 1123, cbt: null, cbtAte25: '0 de 2' },
  2026: { n: 5, ccs: 1268, cbt: 14, cbtAte25: '5 de 5' },
};

/**
 * Composição do leite do tanque: mediana das análises do ano, em %.
 * Referência = parâmetros que o capril já usa (planilha "Qualidade do leite",
 * de 2024): gordura 3,0, proteína 2,8 e lactose 4,3 pela IN 37/2000;
 * sólidos totais 11,2 é meta do próprio capril.
 */
export const COMPOSICAO: { item: string; valores: Record<Ano, number>; referencia: number; origem: 'IN 37/2000' | 'meta do capril' }[] = [
  { item: 'Gordura', valores: { 2024: 2.81, 2025: 2.75, 2026: 3.0 }, referencia: 3.0, origem: 'IN 37/2000' },
  { item: 'Proteína', valores: { 2024: 3.02, 2025: 2.97, 2026: 2.94 }, referencia: 2.8, origem: 'IN 37/2000' },
  { item: 'Lactose', valores: { 2024: 4.16, 2025: 4.2, 2026: 4.08 }, referencia: 4.3, origem: 'IN 37/2000' },
  { item: 'Sólidos totais', valores: { 2024: 10.77, 2025: 10.93, 2026: 10.78 }, referencia: 11.2, origem: 'meta do capril' },
];

/* ---------- Funil dos três primeiros controles ---------- */

/**
 * Lactações de 2024 a 2026 com os três primeiros controles (1º controle até
 * 60 DEL). Sinalizada = abaixo do corte (2,0 L na primípara, 2,3 L na
 * multípara) em dois controles seguidos entre os três primeiros.
 */
export const FUNIL = {
  corte: { primipara: 2.0, multipara: 2.3 },
  lactacoes: 327,
  sinalizadas: 40,
  sinalizadas2026: { lactacoes: 54, sinalizadas: 6 },
  media3: { sinalizadas: 1.93, demais: 3.29 },
  mediaLactacao: { sinalizadas: 1.88, demais: 2.92 },
  depoisDo3: 1.56,
  delNo3: 97,
  delUltimo: 151,
};

export function num(v: number | null | undefined, casas = 1): string {
  if (v == null) return '—';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}
