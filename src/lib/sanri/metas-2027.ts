/**
 * Metas 2027 do Capril Sanri com prêmio por semestre (pedido da Maria em
 * 02/12/2026; modelo dela de 03/12 e respostas de 04/12/2026).
 *
 * Cada meta vale R$ 25, R$ 50 ou R$ 75 por pessoa no semestre, conforme a
 * faixa atingida; abaixo da primeira faixa, R$ 0. O valor é igual para toda a
 * equipe de campo. Histórico por semestre tirado do banco do app (propriedade
 * 244) e dos laudos do Drive, em 04/12/2026; o 2º semestre de 2026 vai até 04/12.
 *
 * As faixas também estão na tabela `metas_premio_meta` do banco (migration
 * 20261204140000 do seabra-app-main), que alimenta o acompanhamento e os
 * relatórios automáticos. Mudou aqui, muda lá.
 */

export const SEMESTRES = ['2024 · 1º', '2024 · 2º', '2025 · 1º', '2025 · 2º', '2026 · 1º', '2026 · 2º'] as const;

export type Grupo = 'Crias' | 'Recria' | 'Matrizes e reprodução' | 'Leite' | 'Produção' | 'Instalações' | 'Escritório';
/** Grupos da equipe de campo, na ordem da página e dos slides. */
export const GRUPOS_CAMPO: Grupo[] = ['Crias', 'Recria', 'Matrizes e reprodução', 'Leite', 'Produção', 'Instalações'];

export type Unidade = 'pct' | 'g_dia' | 'litros' | 'contagem' | 'nota';

/** Limites das três faixas, na ordem R$ 25, R$ 50, R$ 75. */
export type Faixas = [number, number, number];

export type Meta = {
  id: string;
  grupo: Grupo;
  responsavel: 'campo' | 'escritorio';
  item: string;
  /** Como se mede, em uma frase. */
  medida: string;
  melhor: 'maior' | 'menor';
  unidade: Unidade;
  faixas: { s1: Faixas; s2: Faixas };
  /** Um valor por semestre, na ordem de SEMESTRES; null = sem dado. */
  historico: (number | null)[];
  detalhe: (string | null)[];
  /** Entra na regra de ouro: sem registro em dia, a meta fica sem prêmio. */
  regraDeOuro?: boolean;
  /** Critério ainda a definir pela Maria. */
  aDefinir?: boolean;
};

/** Prêmio por pessoa em cada faixa (R$). */
export const VALORES = [25, 50, 75] as const;

const SEM_HISTORICO = [null, null, null, null, null, null];

export const METAS: Meta[] = [
  {
    id: 'bercario',
    grupo: 'Crias',
    responsavel: 'campo',
    item: 'Mortalidade de 2 a 60 dias',
    medida: 'Cabritas que completaram 60 dias no semestre: quantas morreram entre 2 e 60 dias.',
    melhor: 'menor',
    unidade: 'pct',
    faixas: { s1: [15, 13.5, 12], s2: [10, 8.5, 7] },
    historico: [9.2, 5.1, 28.4, 9.5, 26.7, 5.9],
    detalhe: ['8 de 87', '4 de 79', '19 de 67', '6 de 63', '8 de 30', '4 de 68'],
    regraDeOuro: true,
  },
  {
    id: 'cria_61_180',
    grupo: 'Crias',
    responsavel: 'campo',
    item: 'Mortalidade de 61 a 180 dias',
    medida: 'Cabritas que completaram 180 dias no semestre, vivas aos 61: quantas morreram entre 61 e 180 dias.',
    melhor: 'menor',
    unidade: 'pct',
    faixas: { s1: [8, 6, 4], s2: [8, 6, 4] },
    historico: [8.5, 8.9, 10.7, 9.6, 4.7, 10.0],
    detalhe: ['5 de 59', '7 de 79', '8 de 75', '5 de 52', '3 de 64', '1 de 10'],
    regraDeOuro: true,
  },
  {
    id: 'ganho_desmame',
    grupo: 'Crias',
    responsavel: 'campo',
    item: 'Ganho de peso até o desmame',
    medida: 'Última pesagem de cada cabrita entre 30 e 120 dias de vida no semestre: ganho médio do nascimento até essa pesagem. Ganho fora de 0 a 600 g/dia (peso digitado errado) fica de fora.',
    melhor: 'maior',
    unidade: 'g_dia',
    faixas: { s1: [130, 145, 160], s2: [130, 145, 160] },
    historico: [135, 164, 169, 149, 139, null],
    detalhe: ['71 cabritas', '77 cabritas', '45 cabritas', '51 cabritas', '21 cabritas', 'nenhuma pesada'],
  },
  {
    id: 'recria_30kg',
    grupo: 'Recria',
    responsavel: 'campo',
    item: 'Cabritas com 30 kg aos 8 meses',
    medida: 'Cabritas que completaram 8 meses no semestre: quantas foram pesadas entre 7 e 9 meses com 30 kg ou mais. A que não foi pesada conta como abaixo.',
    melhor: 'maior',
    unidade: 'pct',
    faixas: { s1: [75, 80, 85], s2: [75, 80, 85] },
    historico: [19, 76, 0, 76, 46, 63],
    detalhe: ['12 de 62', '55 de 72', 'nenhuma pesada (67)', '34 de 45', '22 de 48', '12 de 19'],
  },
  {
    id: 'matrizes',
    grupo: 'Matrizes e reprodução',
    responsavel: 'campo',
    item: 'Mortalidade de matrizes',
    medida: 'Fêmeas com mais de 1 ano no início do semestre: quantas morreram no semestre.',
    melhor: 'menor',
    unidade: 'pct',
    faixas: { s1: [2.5, 2, 1.5], s2: [2.5, 2, 1.5] },
    historico: [3.8, 1.9, 4.2, 1.3, 0.3, 1.6],
    detalhe: ['11 de 288', '6 de 312', '14 de 333', '5 de 373', '1 de 307', '5 de 308'],
    regraDeOuro: true,
  },
  {
    id: 'prenhez_ia',
    grupo: 'Matrizes e reprodução',
    responsavel: 'campo',
    item: 'Prenhez na inseminação',
    medida: 'Diagnósticos de gestação do semestre feitos 25 a 100 dias depois de uma inseminação, sem outra cobertura no meio: quantos deram gestante.',
    melhor: 'maior',
    unidade: 'pct',
    faixas: { s1: [40, 50, 60], s2: [40, 50, 60] },
    historico: [null, null, 0, null, 64, 100],
    detalhe: ['sem diagnóstico', 'sem diagnóstico', '0 de 12', 'sem diagnóstico', '14 de 22', '1 diagnóstico'],
  },
  {
    id: 'ccs_individual',
    grupo: 'Leite',
    responsavel: 'campo',
    item: 'Cabras com CCS até 1 milhão',
    medida: 'Três análises individuais por semestre, a cada dois meses: percentual das cabras com CCS até 1 milhão de células/mL, somando as três análises.',
    melhor: 'maior',
    unidade: 'pct',
    faixas: { s1: [45, 55, 65], s2: [45, 55, 65] },
    historico: [null, null, null, 45, null, 37],
    detalhe: ['sem análise', 'sem análise', 'sem análise', '32 de 71 (18/07/2025)', 'sem análise', '36 de 97 (16/10/2026)'],
  },
  {
    id: 'cbt',
    grupo: 'Leite',
    responsavel: 'campo',
    item: 'CBT do tanque',
    medida: 'Análise mensal do laticínio: quantas análises do semestre deram acima de 25 mil UFC/mL.',
    melhor: 'menor',
    unidade: 'contagem',
    faixas: { s1: [2, 1, 0], s2: [2, 1, 0] },
    historico: [2, 0, null, 2, 0, 0],
    detalhe: ['2 de 3 acima', '0 de 3', 'sem análise', '2 de 2 acima', '0 de 4', '0 de 1'],
  },
  {
    id: 'producao',
    grupo: 'Produção',
    responsavel: 'campo',
    item: 'Leite das multíparas de 61 a 120 dias',
    medida: 'Média por cabra de 2ª lactação ou mais, de 61 a 120 dias de lactação, nos controles leiteiros do semestre.',
    melhor: 'maior',
    unidade: 'litros',
    faixas: { s1: [3, 3.1, 3.2], s2: [3, 3.1, 3.2] },
    historico: [2.83, 3.05, 2.52, 3.05, 3.34, 2.9],
    detalhe: ['74 medições', '68 medições', '84 medições', '31 medições', '66 medições', '74 medições'],
  },
  {
    id: 'limpeza',
    grupo: 'Instalações',
    responsavel: 'campo',
    item: 'Limpeza e organização',
    medida: 'Nota média das vistorias do semestre. Os quesitos da vistoria ficam a definir pela Maria.',
    melhor: 'maior',
    unidade: 'nota',
    faixas: { s1: [7, 8, 9], s2: [7, 8, 9] },
    historico: SEM_HISTORICO,
    detalhe: SEM_HISTORICO,
    aDefinir: true,
  },
  {
    id: 'kesia_manejo',
    grupo: 'Escritório',
    responsavel: 'escritorio',
    item: 'Lançamentos de manejo do rebanho no sistema',
    medida: 'Vacinas e demais manejos do rebanho lançados no sistema. Critério a definir pela Maria.',
    melhor: 'maior',
    unidade: 'nota',
    faixas: { s1: [7, 8, 9], s2: [7, 8, 9] },
    historico: SEM_HISTORICO,
    detalhe: SEM_HISTORICO,
    aDefinir: true,
  },
  {
    id: 'kesia_compras',
    grupo: 'Escritório',
    responsavel: 'escritorio',
    item: 'Avaliação de custo das compras',
    medida: 'Cotação e comparação de custo nas compras do capril. Critério a definir pela Maria.',
    melhor: 'maior',
    unidade: 'nota',
    faixas: { s1: [7, 8, 9], s2: [7, 8, 9] },
    historico: SEM_HISTORICO,
    detalhe: SEM_HISTORICO,
    aDefinir: true,
  },
  {
    id: 'kesia_documentos',
    grupo: 'Escritório',
    responsavel: 'escritorio',
    item: 'Organização de documentos',
    medida: 'Documentos do capril organizados e entregues no prazo. Critério a definir pela Maria.',
    melhor: 'maior',
    unidade: 'nota',
    faixas: { s1: [7, 8, 9], s2: [7, 8, 9] },
    historico: SEM_HISTORICO,
    detalhe: SEM_HISTORICO,
    aDefinir: true,
  },
];

export const METAS_CAMPO = METAS.filter((m) => m.responsavel === 'campo');
export const METAS_ESCRITORIO = METAS.filter((m) => m.responsavel === 'escritorio');

/** Prêmio máximo por pessoa no semestre (R$). */
export const TOTAL_CAMPO = METAS_CAMPO.length * VALORES[2];
export const TOTAL_ESCRITORIO = METAS_ESCRITORIO.length * VALORES[2];

/** Regra de ouro: partos (com natimortos) e óbitos lançados em até 2 dias, e a contagem do rebanho batendo com o sistema. */
export const REGRA_DE_OURO = {
  minimoEmDia: 90,
  /** Partos (mãe + data, não crias) lançados em até 2 dias. Antes de 2026 os partos vinham de importação de planilha. */
  partosEmDia: { '2026 · 1º': '17% (5 de 30)', '2026 · 2º': '20% (17 de 87)' } as Record<string, string>,
  obitosEmDia: { '2026 · 1º': '0% (0 de 11)', '2026 · 2º': '52% (11 de 21)' } as Record<string, string>,
};

/** Indicadores que seguem acompanhados, sem prêmio por enquanto. */
export const METAS_DE_MANEJO: [string, string][] = [
  ['Prenhez na monta em lote', 'fica fora do prêmio por enquanto, como a Maria sugeriu'],
  ['Brix do colostro', 'lançado em todo parto'],
  ['CCS do tanque', 'a CCS individual já cobre a saúde do úbere'],
  ['Mastite clínica pelo registro', 'meta de poucos casos lançados premiaria quem não lança'],
  ['Idade ao primeiro parto', 'depende de decisão do proprietário'],
  ['Funil nos três primeiros controles', 'leva mais de um semestre para aparecer no número'],
  ['Primíparas × multíparas', 'leva mais de um semestre para aparecer no número'],
];

const decimal = (v: number, min: number, max: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max });

/** Valor do indicador com a unidade (ex.: 12 → "12%", 3.2 → "3,20 L"). */
export function fmt(m: Meta, v: number): string {
  switch (m.unidade) {
    case 'pct':
      return `${decimal(v, 0, 1)}%`;
    case 'g_dia':
      return `${decimal(v, 0, 0)} g/dia`;
    case 'litros':
      return `${decimal(v, 2, 2)} L`;
    case 'contagem':
      return v === 0 ? 'nenhuma acima' : `${decimal(v, 0, 0)} acima`;
    case 'nota':
      return `nota ${decimal(v, 0, 1)}`;
  }
}

/** Faixa atingida: 0 = abaixo da primeira; 1, 2, 3 = R$ 25, R$ 50, R$ 75. */
export function faixaAtingida(m: Meta, semestre: 1 | 2, valor: number): 0 | 1 | 2 | 3 {
  const f = semestre === 1 ? m.faixas.s1 : m.faixas.s2;
  const ok = (limite: number) => (m.melhor === 'menor' ? valor <= limite : valor >= limite);
  if (ok(f[2])) return 3;
  if (ok(f[1])) return 2;
  if (ok(f[0])) return 1;
  return 0;
}

/** Prêmio por pessoa da faixa (R$). */
export function premioDaFaixa(faixa: 0 | 1 | 2 | 3): number {
  return faixa === 0 ? 0 : VALORES[faixa - 1];
}

/** Texto do limite de uma faixa: "até 12%", "130 g/dia ou mais", "nenhuma acima de 25 mil". */
export function textoLimite(m: Meta, limite: number): string {
  if (m.unidade === 'contagem') return limite === 0 ? 'nenhuma acima de 25 mil' : `no máximo ${limite} acima de 25 mil`;
  return m.melhor === 'menor' ? `até ${fmt(m, limite)}` : `${fmt(m, limite)} ou mais`;
}

/** Versão curta do limite, para os slides: "até 12%", "≥ 130 g/dia", "nenhuma", "no máx. 1". */
export function limiteCurto(m: Meta, limite: number): string {
  if (m.unidade === 'contagem') return limite === 0 ? 'nenhuma' : `no máx. ${limite}`;
  if (m.unidade === 'nota') return `nota ≥ ${decimal(limite, 0, 1)}`;
  return m.melhor === 'menor' ? `até ${fmt(m, limite)}` : `≥ ${fmt(m, limite)}`;
}

/** As faixas são iguais nos dois semestres? */
export function mesmaFaixa(m: Meta, k: 0 | 1 | 2): boolean {
  return m.faixas.s1[k] === m.faixas.s2[k];
}
