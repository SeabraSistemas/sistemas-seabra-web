/**
 * Revisão de lactações da Casa Bianchi (fazenda 238): monta, a partir do que a
 * função `revisao_lactacao_animal` devolve, cada par "lactação → próxima" que
 * o produtor precisa conferir. Módulo puro — sem React, sem Supabase.
 *
 * Um par é candidato quando a lactação SEGUINTE foi aberta pelo motor de
 * inferência por intervalo entre controles (o banco já marca `candidato`).
 */

export const PROPRIEDADE_BIANCHI = 238;

export type Lactacao = {
  id: number;
  inicio: string;
  fim: string | null;
  dias: number | null;
  total: number | null;
  media_corrigida: number | null;
  metodo: string | null;
  prox_id: number | null;
  candidato: boolean;
};

export type Controle = { data: string; litros: number | null };
/** `te`: nasceu de transferência de embrião (receptora ≠ mãe) — não é parto da mãe. */
export type Cria = { numero: string; nascimento: string; te?: boolean };

/** Parto da própria ovelha: crias que não são de TE, nascidas com até 5 dias de diferença. */
export type Parto = { data: string; crias: string[] };
export type Revisao = {
  id: number;
  lactacao_id: number;
  prox_lactacao_id: number;
  /** 'ok' = está certa; 'unir' = marcada para unir (a união roda depois, em lote); 'unida' = já unida. */
  decisao: 'ok' | 'unir' | 'unida';
  em: string;
  inicio: string | null;
  fim_antes: string | null;
  prox_inicio: string | null;
  /** Nome de quem marcou. */
  por?: string | null;
};

/** Observação livre de um par (uma por par; gravar de novo substitui). */
export type Observacao = {
  lactacao_id: number;
  prox_lactacao_id: number;
  texto: string;
  em: string;
  por?: string | null;
};

export type DetalheAnimal = {
  animal: {
    id: number;
    numero: string;
    nome: string | null;
    status: string;
    categoria: string | null;
    nascimento: string | null;
    raca: string | null;
  };
  lactacoes: Lactacao[];
  controles: Controle[];
  crias: Cria[];
  revisoes: Revisao[];
  observacoes?: Observacao[];
};

export type Indicador = {
  nivel: 'certa' | 'unir';
  titulo: string;
  motivo: string;
};

export type Par = {
  atual: Lactacao;
  proxima: Lactacao;
  /** Último controle dentro da lactação atual. */
  ultimoControle: Controle | null;
  /** Primeiro controle dentro da próxima. */
  primeiroControle: Controle | null;
  /** Dias entre esses dois controles (o "buraco" que o motor viu). */
  diasEntreControles: number | null;
  /** Dias entre o fim da atual e o início da próxima. */
  diasFimInicio: number | null;
  /** Partos da própria ovelha entre o fim da atual (−15 d) e o início da próxima (+15 d). */
  partosEntre: Parto[];
  /** Crias de transferência de embrião nascidas nesse intervalo (não são parto dela). */
  teEntre: number;
  indicador: Indicador;
  /** Observação livre do par, se houver. */
  observacao: Observacao | null;
  /** Marcação já feita para este par ('ok' ou 'unir'), se houver. */
  revisao: Revisao | null;
};

const DIA = 24 * 60 * 60 * 1000;

/** Datas 'AAAA-MM-DD' (ou ISO) → dias desde a época, em UTC, sem fuso. */
export function diaNumero(data: string): number {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(a, m - 1, d) / DIA);
}

export function diferencaDias(de: string, ate: string): number {
  return diaNumero(ate) - diaNumero(de);
}

/** Agrupa as crias que não são de TE em partos (nascidas com até 5 dias de diferença). */
export function partosDa(crias: Cria[]): Parto[] {
  const proprias = crias.filter((c) => !c.te).sort((a, b) => diaNumero(a.nascimento) - diaNumero(b.nascimento));
  const partos: Parto[] = [];
  for (const c of proprias) {
    const ult = partos[partos.length - 1];
    if (ult && diaNumero(c.nascimento) - diaNumero(ult.data) <= 5) ult.crias.push(c.numero);
    else partos.push({ data: c.nascimento.slice(0, 10), crias: [c.numero] });
  }
  return partos;
}

export function indicadorDoPar(partosEntre: Parto[], diasEntreControles: number | null): Indicador {
  if (partosEntre.length) {
    const p = partosEntre[0];
    return {
      nivel: 'certa',
      titulo: 'Houve parto entre as duas: a divisão parece certa',
      motivo: `A ovelha pariu em ${formatarData(p.data)} (${p.crias.length} ${p.crias.length === 1 ? 'cria' : 'crias'}), então a segunda lactação é nova: veio desse parto.`,
    };
  }
  const dias = diasEntreControles != null ? `ficou ${diasEntreControles} dias sem controle e ` : '';
  return {
    nivel: 'unir',
    titulo: 'Sem parto entre as duas: pode ser a mesma lactação',
    motivo: `A ovelha ${dias}não há parto registrado no intervalo. Se ela não pariu nesse período, é uma lactação só e o certo é unir.`,
  };
}

/** Controles cuja data cai dentro da lactação (fim aberto = até hoje). */
export function controlesDa(lact: Lactacao, controles: Controle[]): Controle[] {
  const ini = diaNumero(lact.inicio);
  const fim = lact.fim ? diaNumero(lact.fim) : Number.POSITIVE_INFINITY;
  return controles.filter((c) => {
    const d = diaNumero(c.data);
    return d >= ini && d <= fim;
  });
}

export function montarPares(det: DetalheAnimal): Par[] {
  const ordenadas = [...det.lactacoes].sort((a, b) => diaNumero(a.inicio) - diaNumero(b.inicio));
  const pares: Par[] = [];
  for (let i = 0; i < ordenadas.length - 1; i++) {
    const atual = ordenadas[i];
    const proxima = ordenadas[i + 1];
    if (!atual.candidato) continue;
    const ca = controlesDa(atual, det.controles);
    const cp = controlesDa(proxima, det.controles);
    const ultimoControle = ca.length ? ca[ca.length - 1] : null;
    const primeiroControle = cp.length ? cp[0] : null;
    const diasEntreControles =
      ultimoControle && primeiroControle ? diferencaDias(ultimoControle.data, primeiroControle.data) : null;
    const diasFimInicio = atual.fim ? diferencaDias(atual.fim, proxima.inicio) : null;
    const de = (atual.fim ? diaNumero(atual.fim) : diaNumero(atual.inicio)) - 15;
    const ate = diaNumero(proxima.inicio) + 15;
    const dentro = (data: string) => {
      const d = diaNumero(data);
      return d > de && d <= ate;
    };
    const partosEntre = partosDa(det.crias).filter((pt) => dentro(pt.data));
    const teEntre = det.crias.filter((c) => c.te && dentro(c.nascimento)).length;
    const indicador = indicadorDoPar(partosEntre, diasEntreControles);
    const revisao =
      det.revisoes.find((r) => r.decisao !== 'unida' && r.lactacao_id === atual.id && r.prox_lactacao_id === proxima.id) ??
      null;
    const observacao =
      (det.observacoes ?? []).find((o) => o.lactacao_id === atual.id && o.prox_lactacao_id === proxima.id) ?? null;
    pares.push({ observacao, atual, proxima, ultimoControle, primeiroControle, diasEntreControles, diasFimInicio, partosEntre, teEntre, indicador, revisao });
  }
  return pares;
}

/** Só a decisão mais recente do animal pode ser desfeita (regra do banco). */
export function revisaoDesfazivel(det: DetalheAnimal): Revisao | null {
  if (!det.revisoes.length) return null;
  return det.revisoes.reduce((a, b) => (b.id > a.id ? b : a));
}

export function formatarData(data: string | null | undefined): string {
  if (!data) return '–';
  const [a, m, d] = data.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function formatarNumero(n: number | null | undefined, casas = 1): string {
  if (n == null || Number.isNaN(Number(n))) return '–';
  return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}
