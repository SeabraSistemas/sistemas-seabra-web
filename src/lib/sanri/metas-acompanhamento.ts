/**
 * Acompanhamento das Metas com prêmio da Sanri — regras puras (sem banco, sem tela).
 *
 * Quem calcula é o banco do app (migration 20261204140000_metas_premio_sanri.sql):
 * metas_premio_resultado devolve o semestre inteiro em jsonb, metas_premio_texto
 * monta a mensagem do WhatsApp e metas_premio_html o e-mail. O site só mostra
 * esse resultado, deixa lançar o que não está no sistema (vistoria, escritório,
 * CBT, CCS individual, contagem) e diz como está cada canal de envio.
 *
 * Os três canais (painel, WhatsApp, e-mail) estão MONTADOS e DESLIGADOS até a
 * Maria escolher; ligar é um UPDATE em metas_premio_canal, sem deploy.
 */

export type Responsavel = 'campo' | 'escritorio';
export type Unidade = 'pct' | 'g_dia' | 'litros' | 'contagem' | 'nota';
export type Canal = 'painel' | 'whatsapp' | 'email';

/** Metas que o site deixa lançar (as outras vêm do sistema). */
export const TIPOS_LANCAMENTO = ['limpeza', 'kesia_manejo', 'kesia_compras', 'kesia_documentos', 'cbt', 'ccs_individual', 'contagem', 'baias'] as const;
export type TipoLancamento = (typeof TIPOS_LANCAMENTO)[number];

export const ROTULO_LANCAMENTO: Record<TipoLancamento, string> = {
  limpeza: 'Vistoria de limpeza e organização',
  kesia_manejo: 'Escritório: lançamentos de manejo',
  kesia_compras: 'Escritório: custo das compras',
  kesia_documentos: 'Escritório: documentos',
  cbt: 'CBT do tanque (laudo do laticínio)',
  ccs_individual: 'CCS individual (laudo)',
  contagem: 'Contagem do rebanho',
  baias: 'Conferência das baias',
};

export const ROTULO_CANAL: Record<Canal, string> = { painel: 'Painel', whatsapp: 'WhatsApp', email: 'E-mail' };
export const CANAIS: Canal[] = ['painel', 'whatsapp', 'email'];

export interface MetaResultado {
  id: string;
  ordem: number;
  responsavel: Responsavel;
  grupo: string;
  nome: string;
  medida: string;
  unidade: Unidade;
  melhor: 'maior' | 'menor';
  fonte: 'sistema' | 'laudo' | 'lancamento';
  aDefinir: boolean;
  regraDeOuro: boolean;
  faixas: [number, number, number];
  valores: [number, number, number];
  valor: number | null;
  detalhe: string | null;
  /** 0 = abaixo, 1 a 3 = faixa atingida, null = sem dado. */
  faixa: number | null;
  premio: number;
  /** Meta de mortalidade que não vale porque a regra de ouro não foi cumprida. */
  travada: boolean;
}

export interface ParteRegra {
  total: number;
  emDia: number;
  pct: number | null;
}

export interface Totais {
  premio: number;
  /** Máximo só com as metas que têm dado (meta sem dado sai da conta). */
  maximo: number;
  /** Máximo com todas as metas (R$ 750 na equipe de campo). */
  teto: number;
  /** Metas com dado no semestre. */
  medidas: number;
  metas: number;
}

export interface ResultadoMetas {
  ano: number;
  semestre: 1 | 2;
  inicio: string;
  fim: string;
  ate: string;
  final: boolean;
  /** Semestre sem cadastro do próprio ano (2026): sem R$, só a faixa. */
  previa: boolean;
  cadastroAno: number;
  regraDeOuro: { minimo: number; partos: ParteRegra; obitos: ParteRegra; contagem: boolean | null; ok: boolean };
  metas: MetaResultado[];
  totais: Record<Responsavel, Totais>;
  /** Conferência mensal: mês com animal na baia errada = a equipe de campo perde o prêmio do mês. */
  baias: ConferenciaBaias;
}

export interface ConferenciaBaias {
  meses: { mes: string; ok: boolean; nota: string | null }[];
  perdidos: number;
  desconto: number;
}

export interface CanalEnvio {
  canal: Canal;
  ativo: boolean;
  destino: string | null;
  frequencia: 'mensal' | 'semestral';
  diaMes: number;
}

export interface Lancamento {
  id: number;
  metaId: TipoLancamento;
  dataReferencia: string;
  valor: number;
  numerador: number | null;
  denominador: number | null;
  nota: string | null;
  lancadoPor: string | null;
}

export interface EnvioMetas {
  canal: Canal;
  referencia: string;
  enviadoEm: string;
  tentativas: number;
  statusHttp: number | null;
  erro: string | null;
}

// ───────────────────────── período ─────────────────────────

/** Primeiro semestre que o seletor oferece: o 1º de 2026 (prévia, sem R$). */
export const PRIMEIRO_PERIODO = { ano: 2026, semestre: 1 as const };

export interface Periodo {
  ano: number;
  semestre: 1 | 2;
}

export function periodoDe(dataIso: string): Periodo {
  const ano = Number(dataIso.slice(0, 4));
  const mes = Number(dataIso.slice(5, 7));
  return { ano, semestre: mes <= 6 ? 1 : 2 };
}

export function chavePeriodo(p: Periodo): string {
  return `${p.ano}-${p.semestre}`;
}

/** "2027-1" → período; null se não for um semestre entre o primeiro e o atual. */
export function periodoValido(v: string | undefined | null, hoje: string): Periodo | null {
  const m = /^(\d{4})-([12])$/.exec(v ?? '');
  if (!m) return null;
  const p: Periodo = { ano: Number(m[1]), semestre: Number(m[2]) as 1 | 2 };
  return periodos(hoje).some((x) => x.ano === p.ano && x.semestre === p.semestre) ? p : null;
}

/** Do semestre atual para trás, até o primeiro. */
export function periodos(hoje: string): Periodo[] {
  const atual = periodoDe(hoje);
  const lista: Periodo[] = [];
  let { ano, semestre } = atual;
  while (ano > PRIMEIRO_PERIODO.ano || (ano === PRIMEIRO_PERIODO.ano && semestre >= PRIMEIRO_PERIODO.semestre)) {
    lista.push({ ano, semestre });
    if (semestre === 2) semestre = 1;
    else {
      semestre = 2;
      ano -= 1;
    }
  }
  return lista;
}

export function rotuloPeriodo(p: Periodo): string {
  return `${p.semestre}º semestre de ${p.ano}`;
}

/** Datas do semestre (AAAA-MM-DD). */
export function limitesPeriodo(p: Periodo): { inicio: string; fim: string } {
  return p.semestre === 1 ? { inicio: `${p.ano}-01-01`, fim: `${p.ano}-06-30` } : { inicio: `${p.ano}-07-01`, fim: `${p.ano}-12-31` };
}

// ───────────────────────── formatação ─────────────────────────

function num(v: number, casas: number): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Mesmo formato de metas_premio_valor_texto no banco. */
export function valorTexto(m: Pick<MetaResultado, 'valor' | 'unidade'>): string | null {
  if (m.valor == null) return null;
  switch (m.unidade) {
    case 'pct':
      return `${num(m.valor, 1)}%`;
    case 'g_dia':
      return `${num(m.valor, 0)} g/dia`;
    case 'litros':
      return `${num(m.valor, 2)} L`;
    case 'nota':
      return `nota ${num(m.valor, 1)}`;
    case 'contagem':
      return m.valor === 0 ? 'nenhuma acima de 25 mil' : `${num(m.valor, 0)} acima de 25 mil`;
  }
}

/** "até 10 / 8,5 / 7%", "130 / 145 / 160 g/dia ou mais" — mesmo formato de metas_premio_faixas_texto. */
export function faixasTexto(m: Pick<MetaResultado, 'faixas' | 'unidade' | 'melhor'>): string {
  const casas = m.unidade === 'litros' ? 2 : m.unidade === 'g_dia' || m.unidade === 'contagem' ? 0 : 1;
  const n = m.faixas.map((f) => (Number.isInteger(f) && m.unidade !== 'litros' ? String(f) : num(f, casas))).join(' / ');
  const sufixo = { pct: '%', g_dia: ' g/dia', litros: ' L', nota: '', contagem: ' acima de 25 mil' }[m.unidade];
  if (m.unidade === 'contagem') return `no máximo ${n}${sufixo}`;
  return m.melhor === 'menor' ? `até ${n}${sufixo}` : `${n}${sufixo} ou mais`;
}

export type Situacao = 'sem_dado' | 'a_definir' | 'abaixo' | 'travada' | 'faixa';

export function situacao(m: MetaResultado): Situacao {
  if (m.valor == null) return m.aDefinir ? 'a_definir' : 'sem_dado';
  if (m.travada) return 'travada';
  if (!m.faixa) return 'abaixo';
  return 'faixa';
}

/**
 * O que a meta rendeu. Na prévia (2026) nunca aparece R$: em 2026 o prêmio é
 * um valor fixo (Maria, 04/12/2026), então mostra só a faixa atingida.
 */
export function resultadoTexto(m: MetaResultado, previa: boolean): string {
  switch (situacao(m)) {
    case 'sem_dado':
      return 'sem dado';
    case 'a_definir':
      return 'a definir';
    case 'travada':
      return previa ? 'não vale' : 'R$ 0';
    case 'abaixo':
      return 'abaixo';
    case 'faixa':
      if (previa) return m.faixa === 3 ? 'meta cheia' : m.faixa === 2 ? '75% da meta' : '50% da meta';
      return `R$ ${num(m.premio, 0)}`;
  }
}

export function metasAtingidas(r: ResultadoMetas, resp: Responsavel): number {
  return r.metas.filter((m) => m.responsavel === resp && m.premio > 0).length;
}

export function reais(v: number): string {
  return `R$ ${num(v, 0)}`;
}

export function pctTexto(p: number | null): string {
  return p == null ? '—' : `${num(p, 0)}%`;
}

/** "todo dia 1" + o que vai em cada mês. */
export function quandoChega(c: Pick<CanalEnvio, 'frequencia' | 'diaMes'>): string {
  return c.frequencia === 'mensal'
    ? `Todo dia ${c.diaMes}: parcial do semestre; em janeiro e julho, o resultado fechado.`
    : `Dia ${c.diaMes} de janeiro e de julho: o resultado do semestre que fechou.`;
}

// ───────────────────────── leitura do jsonb ─────────────────────────

function n(v: unknown): number | null {
  if (v == null) return null;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : null;
}

function tres(v: unknown): [number, number, number] {
  const a = Array.isArray(v) ? v.map((x) => n(x) ?? 0) : [];
  return [a[0] ?? 0, a[1] ?? 0, a[2] ?? 0];
}

function parte(v: unknown): ParteRegra {
  const o = (v ?? {}) as Record<string, unknown>;
  return { total: n(o.total) ?? 0, emDia: n(o.em_dia) ?? 0, pct: n(o.pct) };
}

function totais(v: unknown): Totais {
  const o = (v ?? {}) as Record<string, unknown>;
  return { premio: n(o.premio) ?? 0, maximo: n(o.maximo) ?? 0, teto: n(o.teto) ?? 0, medidas: n(o.medidas) ?? 0, metas: n(o.metas) ?? 0 };
}

function baias(v: unknown): ConferenciaBaias {
  const o = (v ?? {}) as Record<string, unknown>;
  const meses = Array.isArray(o.meses) ? (o.meses as Record<string, unknown>[]) : [];
  return {
    meses: meses.map((m) => ({ mes: String(m.mes ?? ''), ok: m.ok === true, nota: typeof m.nota === 'string' ? m.nota : null })),
    perdidos: n(o.perdidos) ?? 0,
    desconto: n(o.desconto) ?? 0,
  };
}

/** jsonb de metas_premio_resultado → ResultadoMetas (null se faltar o essencial). */
export function mapResultado(v: unknown): ResultadoMetas | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const ano = n(o.ano);
  const semestre = n(o.semestre);
  if (ano == null || (semestre !== 1 && semestre !== 2) || !Array.isArray(o.metas)) return null;
  const ouro = (o.regra_de_ouro ?? {}) as Record<string, unknown>;
  const t = (o.totais ?? {}) as Record<string, unknown>;

  const metas: MetaResultado[] = (o.metas as Record<string, unknown>[])
    .map((m) => ({
      id: String(m.id),
      ordem: n(m.ordem) ?? 0,
      responsavel: (m.responsavel === 'escritorio' ? 'escritorio' : 'campo') as Responsavel,
      grupo: String(m.grupo ?? ''),
      nome: String(m.nome ?? ''),
      medida: String(m.medida ?? ''),
      unidade: (['pct', 'g_dia', 'litros', 'contagem', 'nota'].includes(String(m.unidade)) ? m.unidade : 'pct') as Unidade,
      melhor: (m.melhor === 'menor' ? 'menor' : 'maior') as 'maior' | 'menor',
      fonte: (m.fonte === 'laudo' || m.fonte === 'lancamento' ? m.fonte : 'sistema') as MetaResultado['fonte'],
      aDefinir: m.a_definir === true,
      regraDeOuro: m.regra_de_ouro === true,
      faixas: tres(m.faixas),
      valores: tres(m.valores),
      valor: n(m.valor),
      detalhe: typeof m.detalhe === 'string' ? m.detalhe : null,
      faixa: n(m.faixa),
      premio: n(m.premio) ?? 0,
      travada: m.travada === true,
    }))
    .sort((a, b) => a.ordem - b.ordem);

  return {
    ano,
    semestre,
    inicio: String(o.inicio ?? ''),
    fim: String(o.fim ?? ''),
    ate: String(o.ate ?? ''),
    final: o.final === true,
    previa: o.previa === true,
    cadastroAno: n(o.cadastro_ano) ?? ano,
    regraDeOuro: {
      minimo: n(ouro.minimo) ?? 90,
      partos: parte(ouro.partos),
      obitos: parte(ouro.obitos),
      contagem: typeof ouro.contagem === 'boolean' ? ouro.contagem : null,
      ok: ouro.ok === true,
    },
    metas,
    totais: { campo: totais(t.campo), escritorio: totais(t.escritorio) },
    baias: baias(o.baias),
  };
}

// ───────────────────────── lançamento (validação da API) ─────────────────────────

export interface NovoLancamento {
  metaId: TipoLancamento;
  dataReferencia: string;
  valor: number;
  numerador: number | null;
  denominador: number | null;
  nota: string | null;
}

function dataOk(v: unknown, hoje: string): string | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  if (v < `${PRIMEIRO_PERIODO.ano}-01-01` || v > hoje) return null;
  return v;
}

function numero(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string' || !v.trim()) return null;
  const x = Number(v.trim().replace(',', '.'));
  return Number.isFinite(x) ? x : null;
}

/**
 * Corpo do POST → lançamento pronto para gravar, ou a mensagem do erro.
 * Notas de 0 a 10; CBT em mil UFC/mL; CCS = cabras até 1 milhão / analisadas;
 * contagem = igual (1) ou diferente (0) do sistema.
 */
export function validarLancamento(c: Record<string, unknown>, hoje: string): NovoLancamento | string {
  const metaId = c.metaId;
  if (typeof metaId !== 'string' || !(TIPOS_LANCAMENTO as readonly string[]).includes(metaId)) return 'escolha o que lançar';
  const tipo = metaId as TipoLancamento;
  const data = dataOk(c.data, hoje);
  if (!data) return 'data inválida (não pode ser no futuro)';
  const nota = typeof c.nota === 'string' && c.nota.trim() ? c.nota.trim().slice(0, 300) : null;

  if (tipo === 'ccs_individual') {
    const ate = numero(c.numerador);
    const total = numero(c.denominador);
    if (total == null || !Number.isInteger(total) || total <= 0) return 'informe quantas cabras foram analisadas';
    if (ate == null || !Number.isInteger(ate) || ate < 0 || ate > total) return 'cabras até 1 milhão: de 0 até o total analisado';
    return { metaId: tipo, dataReferencia: data, valor: 0, numerador: ate, denominador: total, nota };
  }
  if (tipo === 'contagem' || tipo === 'baias') {
    if (c.valor !== 0 && c.valor !== 1 && c.valor !== '0' && c.valor !== '1') return tipo === 'baias' ? 'os animais estavam na baia certa?' : 'a contagem bateu com o sistema?';
    return { metaId: tipo, dataReferencia: data, valor: Number(c.valor), numerador: null, denominador: null, nota };
  }
  const v = numero(c.valor);
  if (tipo === 'cbt') {
    if (v == null || v < 0 || v > 100000) return 'CBT em mil UFC/mL (ex.: 18)';
    return { metaId: tipo, dataReferencia: data, valor: v, numerador: null, denominador: null, nota };
  }
  if (v == null || v < 0 || v > 10) return 'nota de 0 a 10';
  return { metaId: tipo, dataReferencia: data, valor: Math.round(v * 10) / 10, numerador: null, denominador: null, nota };
}

/** Como um lançamento aparece na lista. */
export function lancamentoTexto(l: Pick<Lancamento, 'metaId' | 'valor' | 'numerador' | 'denominador'>): string {
  switch (l.metaId) {
    case 'ccs_individual':
      return `${l.numerador ?? 0} de ${l.denominador ?? 0} cabras até 1 milhão`;
    case 'contagem':
      return l.valor === 1 ? 'igual ao sistema' : 'diferente do sistema';
    case 'baias':
      return l.valor === 1 ? 'todos na baia certa' : 'animal na baia errada';
    case 'cbt':
      return `${num(l.valor, 0)} mil UFC/mL`;
    default:
      return `nota ${num(l.valor, 1)}`;
  }
}
