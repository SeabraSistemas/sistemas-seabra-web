import { CATEGORIAS, MAX_MARCAS, MAX_MODELOS, montarUrlsBusca, slugValido, ufsInteiras, ufValida } from '@/lib/olx/busca-url';
import { MARCAS_CAMINHAO } from '@/lib/olx/catalogo-marcas';
import { configPadrao, TELAS_CONFIGURACAO, TELAS_INICIO, HORA_HUMANA_FIM, HORA_HUMANA_INICIO, REGRAS_VAZIAS, type Busca, type CategoriaOlx, type Config, type FiltrosBusca, type ModeloCarro, type Municipio, type Regras, type Ritmo } from '@/lib/olx/tipos';

/**
 * Tudo que vem do painel passa por aqui antes de valer: tipos forçados, limites sensatos e só endereços
 * da OLX nas buscas. Nunca lança — o que não serve cai no padrão.
 */
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown, padrao: number, min: number, max: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};
const numOuNull = (v: unknown, min: number, max: number): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
const textos = (v: unknown, max = 40, tam = 600): string[] =>
  (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, tam)).filter(Boolean).slice(0, max);

/** Só https e só domínio da OLX: o robô nunca navega para fora dela por causa de um campo de texto. */
export function urlDeBuscaValida(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'olx.com.br' || u.hostname.endsWith('.olx.com.br'));
  } catch {
    return false;
  }
}

function regras(v: unknown): Regras {
  const o = obj(v);
  return {
    precoMin: numOuNull(o.precoMin, 0, 1e9),
    precoMax: numOuNull(o.precoMax, 0, 1e9),
    anoMin: numOuNull(o.anoMin, 1950, 2100),
    anoMax: numOuNull(o.anoMax, 1950, 2100),
    kmMax: numOuNull(o.kmMax, 0, 5e6),
    palavrasObrigatorias: textos(o.palavrasObrigatorias, 20, 60),
    palavrasProibidas: textos(o.palavrasProibidas, 40, 60),
    ignorarPatrocinados: o.ignorarPatrocinados === undefined ? REGRAS_VAZIAS.ignorarPatrocinados : o.ignorarPatrocinados === true,
    idadeMaxDias: numOuNull(o.idadeMaxDias, 0, 365),
    apenasParticular: o.apenasParticular === true,
    cidades: textos(o.cidades, 30, 60),
  };
}

function filtros(v: unknown): FiltrosBusca | null {
  if (v == null || typeof v !== 'object') return null;
  const o = obj(v);
  const categoria = (typeof o.categoria === 'string' && o.categoria in CATEGORIAS ? o.categoria : 'carros') as CategoriaOlx;
  const municipios = (Array.isArray(o.municipios) ? o.municipios : [])
    .map(obj)
    .map((m) => ({ uf: ufValida(m.uf), nome: typeof m.nome === 'string' ? m.nome.trim().replace(/\s+/g, ' ').slice(0, 60) : '' }))
    .filter((m): m is Municipio => m.uf != null && m.nome !== '')
    .filter((m, i, a) => a.findIndex((x) => x.uf === m.uf && x.nome === m.nome) === i)
    .slice(0, 40);
  // Documento antigo tinha `uf` (um estado só). Município escolhido puxa o estado dele para a busca.
  const brutas = Array.isArray(o.ufs) ? o.ufs : o.uf != null ? [o.uf] : [];
  const ufs = [...new Set([...brutas.map(ufValida), ...municipios.map((m) => m.uf)].filter((u): u is string => u != null))];
  // Documento antigo tinha `marca` e `modelo` (um de cada); hoje são listas. Modelo só vale com a marca dele marcada.
  const marcasBrutas = Array.isArray(o.marcas) ? o.marcas : o.marca != null ? [o.marca] : [];
  // Carros e motos: a marca vai no endereço. Caminhões: só as marcas que o filtro do título conhece.
  const comMarca = categoria === 'carros' || categoria === 'motos' || categoria === 'caminhoes';
  const marcas = comMarca
    ? [...new Set(marcasBrutas.map(slugValido).filter((m): m is string => m != null && (categoria !== 'caminhoes' || MARCAS_CAMINHAO.some((x) => x.slug === m))))].slice(0, MAX_MARCAS)
    : [];
  const modelosBrutos = Array.isArray(o.modelos) ? o.modelos.map(obj) : o.marca != null && o.modelo != null ? [{ marca: o.marca, modelo: o.modelo }] : [];
  const modelos = modelosBrutos
    .map((m) => ({ marca: slugValido(m.marca), modelo: slugValido(m.modelo) }))
    .filter((m): m is ModeloCarro => categoria === 'carros' && m.marca != null && m.modelo != null && marcas.includes(m.marca))
    .filter((m, i, a) => a.findIndex((x) => x.marca === m.marca && x.modelo === m.modelo) === i)
    .slice(0, MAX_MODELOS);
  return {
    categoria,
    ufs,
    municipios,
    termo: (typeof o.termo === 'string' ? o.termo : '').trim().slice(0, 80),
    marcas,
    modelos,
    negocio: o.negocio === 'aluguel' ? 'aluguel' : 'venda',
    tipoImovel: o.tipoImovel === 'casas' ? 'casas' : o.tipoImovel === 'todos' ? 'todos' : 'apartamentos',
  };
}

function busca(v: unknown, i: number): Busca | null {
  const o = obj(v);
  const r = regras(o.regras);
  const montada = filtros(o.montada);
  if (montada) {
    // Município tem endereço próprio na OLX; o filtro de cidade fica só de reserva, e só quando a busca é toda
    // de municípios: com um estado inteiro junto, ele recusaria os anúncios desse estado (o card não traz a UF).
    // Busca montada não tem o campo de cidades na tela, então nada que sobrou do modo "colar endereço" vale aqui.
    r.cidades = montada.municipios.length > 0 && ufsInteiras(montada).length === 0 ? montada.municipios.map((m) => m.nome) : [];
    // Ano e km só valem para veículo.
    if (!CATEGORIAS[montada.categoria].temAno) Object.assign(r, { anoMin: null, anoMax: null, kmMax: null });
  }
  // Montada pelos campos: os endereços são sempre recalculados aqui, nunca confiados ao que veio do navegador.
  const urls = montada ? montarUrlsBusca(montada, r) : [typeof o.url === 'string' ? o.url.trim() : ''];
  if (urls.length === 0 || !urls.every(urlDeBuscaValida)) return null;
  const url = urls[0];
  const id = typeof o.id === 'string' && /^[a-z0-9_-]{1,40}$/i.test(o.id) ? o.id : `busca${i + 1}`;
  return {
    id,
    nome: (typeof o.nome === 'string' && o.nome.trim() ? o.nome.trim() : `Busca ${i + 1}`).slice(0, 80),
    ativa: o.ativa !== false,
    montada,
    url,
    urls,
    maxPaginas: Math.round(num(o.maxPaginas, 2, 1, 5)),
    regras: r,
    mensagens: textos(o.mensagens, 10),
  };
}

/** Tetos do ritmo (03/12/2026, a pedido do Felipe: até 200 por dia). O intervalo mínimo de 2 min continua. */
export const MAX_POR_DIA = 200;
export const MAX_POR_HORA = 25;
export const INTERVALO_MIN_SEG = 120;

/**
 * Os três ritmos da configuração guiada. Cada um cabe no dia de 7h às 17h (10 h): a média do intervalo sorteado deixa
 * chegar ao teto do dia, e o teto da hora fica acima do que o intervalo permite (só segura rajada).
 */
export const RITMOS_PRONTOS = [
  { rotulo: 'Devagar', maxPorDia: 50, maxPorHora: 8, intervaloMinSeg: 240, intervaloMaxSeg: 720 },
  { rotulo: 'Normal', maxPorDia: 100, maxPorHora: 14, intervaloMinSeg: 150, intervaloMaxSeg: 390 },
  { rotulo: 'Rápido', maxPorDia: 200, maxPorHora: 25, intervaloMinSeg: INTERVALO_MIN_SEG, intervaloMaxSeg: 160 },
] as const;

/**
 * Sem o campo (config de antes de 03/12/2026), a configuração guiada ainda não foi feita. Sem `acompanhadoEm` (antes
 * das telas da busca, do ensaio e do envio), quem já tinha terminado a configuração não volta para elas.
 */
function inicio(v: unknown): Config['inicio'] {
  const o = obj(v);
  const data = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null);
  const concluidoEm = data(o.concluidoEm);
  const acompanhadoEm = concluidoEm == null ? null : 'acompanhadoEm' in o ? data(o.acompanhadoEm) : concluidoEm;
  const passo = Math.round(num(o.passo, 0, 0, TELAS_INICIO - 1));
  // As telas depois da configuração só existem com ela terminada.
  return { passo: concluidoEm == null ? Math.min(passo, TELAS_CONFIGURACAO - 1) : passo, concluidoEm, acompanhadoEm };
}

function ritmo(v: unknown): Ritmo {
  const p = configPadrao().ritmo;
  const o = obj(v);
  const dias = (Array.isArray(o.diasSemana) ? o.diasSemana : p.diasSemana).filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6);
  // Horário de gente: a janela do cliente fica sempre dentro de 7h–17h (ver tipos.ts).
  const horaInicio = Math.round(num(o.horaInicio, p.horaInicio, HORA_HUMANA_INICIO, HORA_HUMANA_FIM - 1));
  const horaFim = Math.round(num(o.horaFim, p.horaFim, HORA_HUMANA_INICIO + 1, HORA_HUMANA_FIM));
  // Intervalo nunca abaixo de 2 min (houve cliente em 50/dia a cada 30 s antes deste piso).
  const a = Math.round(num(o.intervaloMinSeg, p.intervaloMinSeg, INTERVALO_MIN_SEG, 7200));
  const b = Math.round(num(o.intervaloMaxSeg, p.intervaloMaxSeg, INTERVALO_MIN_SEG, 7200));
  return {
    horaInicio: Math.min(horaInicio, horaFim - 1),
    horaFim,
    diasSemana: [...new Set(dias)].sort(),
    maxPorDia: Math.round(num(o.maxPorDia, p.maxPorDia, 0, MAX_POR_DIA)),
    maxPorHora: Math.round(num(o.maxPorHora, p.maxPorHora, 0, MAX_POR_HORA)),
    intervaloMinSeg: Math.min(a, b),
    intervaloMaxSeg: Math.max(a, b),
  };
}

export function normalizarConfig(raw: unknown): Config {
  const p = configPadrao();
  const o = obj(raw);
  const m = obj(o.monitoramento);
  const buscas = (Array.isArray(o.buscas) ? o.buscas : []).map(busca).filter((b): b is Busca => b !== null).slice(0, 30);
  // ids repetidos viram ids novos: o funil liga cada anúncio à busca pelo id
  const vistos = new Set<string>();
  for (const b of buscas) {
    let id = b.id;
    for (let n = 2; vistos.has(id); n++) id = `${b.id}-${n}`;
    vistos.add(id);
    b.id = id;
  }
  const padraoMsgs = textos(o.mensagensPadrao, 10);
  return {
    versao: 1,
    pausado: o.pausado === true,
    // Só sai do modo simulado com `false` escrito de propósito: documento apagado ou torto nunca envia.
    modoSimulado: o.modoSimulado !== false,
    buscas,
    mensagensPadrao: padraoMsgs.length > 0 ? padraoMsgs : p.mensagensPadrao,
    ritmo: ritmo(o.ritmo),
    monitoramento: {
      diasMonitorar: Math.round(num(m.diasMonitorar, p.monitoramento.diasMonitorar, 1, 90)),
      verificarACadaMin: Math.round(num(m.verificarACadaMin, p.monitoramento.verificarACadaMin, 10, 720)),
      buscarACadaMin: Math.round(num(m.buscarACadaMin, p.monitoramento.buscarACadaMin, 15, 1440)),
    },
    inicio: inicio(o.inicio),
  };
}
