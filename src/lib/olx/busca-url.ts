import { MARCAS_CARRO } from '@/lib/olx/catalogo-carros';
import { marcasDaCategoria } from '@/lib/olx/catalogo-marcas';
import type { CategoriaOlx, FiltrosBusca, Municipio, NegocioImovel, Regras, TipoImovel } from '@/lib/olx/tipos';

/**
 * Endereços da busca na OLX a partir dos campos do painel. Tudo conferido no site em 30/11/2026:
 *
 *   carros     /autos-e-pecas/carros-vans-e-utilitarios[/<marca>[/<modelo>]]/estado-<uf>[/<município>]
 *              (várias marcas ou modelos: um endereço para cada, vezes cada lugar)
 *   motos      /autos-e-pecas/motos[/<marca>]/estado-<uf>   (uma marca por endereço; conferido em 03/12/2026)
 *   caminhões  /autos-e-pecas/caminhoes/estado-<uf>   (sem marca no endereço: ver catalogo-marcas.ts)
 *   imóveis    /imoveis/<venda|aluguel>[/<apartamentos|casas>]/estado-<uf>[/<município>]
 *   qualquer   /estado-<uf>   (sem estado: /brasil, ou só o caminho da categoria)
 *
 *   q=<texto>        o que se digita na caixa de busca
 *   ps / pe          preço mínimo / máximo, em reais (carros e imóveis)
 *   rs / re          ano de / até (carros e motos: "rs=2018&re=2022", o ano escrito)
 *   me               quilometragem máxima
 *   f=p              só vendedor particular
 *   sf=1             mais recentes primeiro (o robô só lê as primeiras páginas)
 *
 * Um endereço por lugar: cada município escolhido tem o seu ("/estado-sc/joinville", o nome do IBGE sem
 * acento, com hífen — conferido em 30/11/2026 no autocompletar de localização da OLX, município por
 * município; as poucas exceções estão em SLUG_OLX). Estado marcado sem município vai inteiro. Preço, ano e km
 * vão nos dois: na OLX, para vir menos anúncio fora do perfil, e no nosso filtro, por garantia.
 */
export const CATEGORIAS: Record<CategoriaOlx, { nome: string; caminho: string; temAno: boolean }> = {
  carros: { nome: 'Carros, vans e utilitários', caminho: 'autos-e-pecas/carros-vans-e-utilitarios', temAno: true },
  motos: { nome: 'Motos', caminho: 'autos-e-pecas/motos', temAno: true },
  caminhoes: { nome: 'Caminhões', caminho: 'autos-e-pecas/caminhoes', temAno: true },
  imoveis: { nome: 'Imóveis', caminho: 'imoveis', temAno: false },
  todas: { nome: 'Todas as categorias (qualquer produto)', caminho: '', temAno: false },
};

export const NEGOCIOS: Record<NegocioImovel, string> = { venda: 'Venda', aluguel: 'Aluguel' };
export const TIPOS_IMOVEL: Record<TipoImovel, string> = { apartamentos: 'Apartamento', casas: 'Casa', todos: 'Todos os tipos' };

export const UFS: { uf: string; nome: string }[] = [
  ['ac', 'Acre'], ['al', 'Alagoas'], ['ap', 'Amapá'], ['am', 'Amazonas'], ['ba', 'Bahia'], ['ce', 'Ceará'], ['df', 'Distrito Federal'],
  ['es', 'Espírito Santo'], ['go', 'Goiás'], ['ma', 'Maranhão'], ['mt', 'Mato Grosso'], ['ms', 'Mato Grosso do Sul'], ['mg', 'Minas Gerais'],
  ['pa', 'Pará'], ['pb', 'Paraíba'], ['pr', 'Paraná'], ['pe', 'Pernambuco'], ['pi', 'Piauí'], ['rj', 'Rio de Janeiro'], ['rn', 'Rio Grande do Norte'],
  ['rs', 'Rio Grande do Sul'], ['ro', 'Rondônia'], ['rr', 'Roraima'], ['sc', 'Santa Catarina'], ['sp', 'São Paulo'], ['se', 'Sergipe'], ['to', 'Tocantins'],
].map(([uf, nome]) => ({ uf, nome }));

const UF_VALIDA = new Set(UFS.map((u) => u.uf));

export const ufValida = (v: unknown): string | null => (typeof v === 'string' && UF_VALIDA.has(v.toLowerCase()) ? v.toLowerCase() : null);

/** Slug da OLX: minúsculas, números e hífen. Qualquer outra coisa não entra no caminho do endereço. */
export const slugValido = (v: unknown): string | null => (typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v) ? v : null);

/** "Herval d'Oeste" → "herval-d-oeste": a regra que a OLX usa no caminho do município. */
export const slugLugar = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Municípios cujo caminho na OLX foge da regra ("uf|Nome do IBGE" → slug): a OLX usa a grafia antiga ou outra.
 * Cada um conferido em 30/11/2026 abrindo o endereço na OLX, que devolve o código do IBGE do município.
 * Endereço com slug que não existe a OLX NÃO recusa: mostra o Brasil inteiro. Por isso a tabela.
 */
const SLUG_OLX: Record<string, string> = {
  'ba|Muquém do São Francisco': 'muquem-de-sao-francisco',
  'ba|Santa Terezinha': 'santa-teresinha',
  'mg|Barão do Monte Alto': 'barao-de-monte-alto',
  'mg|Dona Euzébia': 'dona-eusebia',
  'mg|São Tomé das Letras': 'sao-thome-das-letras',
  'mt|Santo Antônio de Leverger': 'santo-antonio-do-leverger',
  'rn|Arez': 'ares',
  'rn|Assú': 'acu',
  'rn|Campo Grande': 'augusto-severo',
  'rr|São Luiz do Anauá': 'sao-luiz',
  'se|Amparo do São Francisco': 'amparo-de-sao-francisco',
  'se|Graccho Cardoso': 'gracho-cardoso',
  'to|Tabocão': 'fortaleza-do-tabocao',
};
/** Municípios do IBGE que a OLX não tem (criados há pouco): buscam no estado e ficam com o nosso filtro de cidade. */
const FORA_DA_OLX = new Set<string>(['ma|Ribeirãozinho do Maranhão', 'mt|Boa Esperança do Norte']);

/** Caminho do município na OLX ("estado-sc/joinville"), ou null se a OLX não tem endereço para ele. */
export function caminhoMunicipio(m: Municipio): string | null {
  const uf = ufValida(m.uf);
  const chave = `${uf}|${m.nome}`;
  if (!uf || FORA_DA_OLX.has(chave)) return null;
  const slug = slugValido(SLUG_OLX[chave] ?? slugLugar(m.nome));
  return slug ? `estado-${uf}/${slug}` : null;
}

/** Limites da escolha de marcas e modelos: cada marca e cada modelo multiplica os endereços pelos lugares. */
export const MAX_MARCAS = 10;
export const MAX_MODELOS = 20;

/**
 * Caminhos da categoria (sem o estado). Carros: um por modelo escolhido ("/toyota/hilux") e um por marca marcada
 * sem modelo ("/honda"); motos: um por marca; sem marca, a categoria inteira. As outras categorias têm um caminho
 * só (as marcas de caminhão ficam no filtro do título).
 */
export function caminhosCategoria(f: Pick<FiltrosBusca, 'categoria' | 'marcas' | 'modelos' | 'negocio' | 'tipoImovel'>): string[] {
  if (f.categoria === 'carros') {
    const base = CATEGORIAS.carros.caminho;
    const marcas = [...new Set(f.marcas.map(slugValido).filter((m): m is string => m != null))];
    if (marcas.length === 0) return [base];
    return marcas.flatMap((marca) => {
      const modelos = [...new Set(f.modelos.filter((m) => m.marca === marca).map((m) => slugValido(m.modelo)).filter((m): m is string => m != null))];
      return modelos.length > 0 ? modelos.map((modelo) => `${base}/${marca}/${modelo}`) : [`${base}/${marca}`];
    });
  }
  if (f.categoria === 'motos') {
    const marcas = [...new Set(f.marcas.map(slugValido).filter((m): m is string => m != null))];
    return marcas.length > 0 ? marcas.map((marca) => `${CATEGORIAS.motos.caminho}/${marca}`) : [CATEGORIAS.motos.caminho];
  }
  if (f.categoria === 'imoveis') return [['imoveis', f.negocio, f.tipoImovel === 'todos' ? null : f.tipoImovel].filter(Boolean).join('/')];
  return [CATEGORIAS[f.categoria].caminho];
}

type RegrasUrl = Pick<Regras, 'precoMin' | 'precoMax' | 'apenasParticular' | 'anoMin' | 'anoMax' | 'kmMax'>;

/**
 * Os lugares da busca, na ordem dos estados: cada município escolhido com o seu caminho; estado sem
 * município vai inteiro (e também o estado de um município que a OLX não tem, que fica com o filtro de cidade).
 */
export function lugaresBusca(f: Pick<FiltrosBusca, 'ufs' | 'municipios' | 'categoria'>): string[] {
  const ufs = [...new Set([...f.ufs, ...f.municipios.map((m) => m.uf)].map(ufValida).filter((u): u is string => u != null))];
  // Sem categoria no caminho, a OLX dá erro em "/estado-sc/joinville" (conferido em 30/11/2026): em "todas as
  // categorias" o município busca no estado e fica com o filtro de cidade (cidadesDaPagina).
  const direto = f.categoria !== 'todas';
  const lugares: string[] = [];
  for (const uf of ufs) {
    const caminhos = f.municipios.filter((m) => ufValida(m.uf) === uf).map((m) => (direto ? caminhoMunicipio(m) : null));
    for (const c of caminhos) if (c && !lugares.includes(c)) lugares.push(c);
    if (caminhos.length === 0 || caminhos.includes(null)) lugares.push(`estado-${uf}`);
  }
  return lugares;
}

/** Páginas que o robô lê numa rodada de uma busca, somando todos os lugares. */
export const MAX_PAGINAS_RODADA = 12;

/** Quantos lugares cabem numa rodada lendo `maxPaginas` de cada um; com mais lugares, o robô reveza (tarefa.ts). */
export const porRodada = (maxPaginas: number): number => Math.max(1, Math.floor(MAX_PAGINAS_RODADA / Math.max(1, maxPaginas)));

/** Os estados marcados que vão inteiros (sem nenhum município escolhido neles). */
export const ufsInteiras = (f: Pick<FiltrosBusca, 'ufs' | 'municipios'>): string[] =>
  [...new Set(f.ufs.map(ufValida).filter((u): u is string => u != null))].filter((u) => !f.municipios.some((m) => ufValida(m.uf) === u));

/** Estado e município (slug) do fim do caminho de uma página da busca, ou null se não é de um estado. */
function lugarDaUrl(url: string): { uf: string; slug: string | null } | null {
  try {
    const m = new URL(url).pathname.match(/\/estado-([a-z]{2})(?:\/([a-z0-9-]+))?\/?$/);
    return m ? { uf: m[1], slug: m[2] ?? null } : null;
  } catch {
    return null;
  }
}

const slugNaOlx = (m: Municipio): string => caminhoMunicipio(m)?.split('/')[1] ?? slugLugar(m.nome);

/** "Joinville (SC)" ou "SC", para o link "Ver na OLX" de cada endereço. */
export function rotuloLugar(url: string, f: Pick<FiltrosBusca, 'municipios' | 'categoria'> | null): string {
  const l = lugarDaUrl(url);
  if (!l) return 'Brasil';
  const daqui = (f?.municipios ?? []).filter((x) => ufValida(x.uf) === l.uf);
  const UF = l.uf.toUpperCase();
  if (l.slug) {
    const muni = daqui.find((x) => slugNaOlx(x) === l.slug);
    return muni ? `${muni.nome} (${UF})` : UF;
  }
  // estado buscado por causa de municípios sem endereço próprio ("todas as categorias")
  const semCaminho = daqui.filter((x) => f?.categoria === 'todas' || !caminhoMunicipio(x));
  return semCaminho.length > 0 ? `${semCaminho.map((x) => x.nome).join(', ')} (${UF})` : UF;
}

/**
 * Cidades que valem numa página da busca. A OLX completa página de pouco anúncio com outras cidades
 * ("Expandimos a região da sua busca"), então cada página só aceita o lugar dela: a do município, o próprio
 * município; a do estado buscado por causa de município sem endereço, esses municípios. null = qualquer cidade.
 * Os nomes vêm no jeito do IBGE e no da OLX (slug), que às vezes diferem ("Muquém do/de São Francisco").
 */
export function cidadesDaPagina(f: Pick<FiltrosBusca, 'municipios'> | null, url: string | null): string[] | null {
  if (!f || !url || f.municipios.length === 0) return null;
  const l = lugarDaUrl(url);
  if (!l) return null;
  const daqui = f.municipios.filter((x) => ufValida(x.uf) === l.uf);
  const aceitas = (lista: Municipio[]) => lista.flatMap((x) => [x.nome, slugNaOlx(x)]);
  if (l.slug) {
    const muni = daqui.filter((x) => slugNaOlx(x) === l.slug);
    return muni.length > 0 ? aceitas(muni) : null;
  }
  return daqui.length > 0 ? aceitas(daqui) : null;
}

/** Um endereço por modelo (ou marca) e por lugar (município ou estado inteiro); sem lugar, o Brasil inteiro. */
export function montarUrlsBusca(f: FiltrosBusca, r: RegrasUrl): string[] {
  const escolhidos = lugaresBusca(f);
  const pares = caminhosCategoria(f).flatMap((caminho) => (escolhidos.length > 0 ? escolhidos : [caminho ? null : 'brasil']).map((lugar) => [caminho, lugar] as const));
  return pares.map(([caminho, lugar]) => {
    const u = new URL(`https://www.olx.com.br/${[caminho, lugar].filter(Boolean).join('/')}`);
    const termo = f.termo.trim().replace(/\s+/g, ' ');
    if (termo) u.searchParams.set('q', termo);
    if (r.precoMin != null && r.precoMin > 0) u.searchParams.set('ps', String(Math.round(r.precoMin)));
    if (r.precoMax != null && r.precoMax > 0) u.searchParams.set('pe', String(Math.round(r.precoMax)));
    if (CATEGORIAS[f.categoria].temAno) {
      if (r.anoMin != null) u.searchParams.set('rs', String(Math.round(r.anoMin)));
      if (r.anoMax != null) u.searchParams.set('re', String(Math.round(r.anoMax)));
      if (r.kmMax != null && r.kmMax > 0) u.searchParams.set('me', String(Math.round(r.kmMax)));
    }
    if (r.apenasParticular) u.searchParams.set('f', 'p');
    u.searchParams.set('sf', '1');
    return u.toString();
  });
}

/** O primeiro endereço (para mostrar e para quem só precisa de um). */
export const montarUrlBusca = (f: FiltrosBusca, r: RegrasUrl): string => montarUrlsBusca(f, r)[0];

/** Busca montada vazia, para "Nova busca" e para completar documento antigo. */
export const filtrosVazios = (categoria: CategoriaOlx = 'carros'): FiltrosBusca => ({ categoria, ufs: [], municipios: [], termo: '', marcas: [], modelos: [], negocio: 'venda', tipoImovel: 'apartamentos' });

const nomeMarca = (slug: string, categoria: CategoriaOlx = 'carros'): string =>
  (categoria === 'carros' ? MARCAS_CARRO : marcasDaCategoria(categoria)).find((m) => m.slug === slug)?.nome ?? slug;
const nomeModelo = (marca: string, modelo: string): string => MARCAS_CARRO.find((m) => m.slug === marca)?.modelos.find((m) => m.slug === modelo)?.nome ?? modelo;

/**
 * Os veículos escolhidos, na ordem das marcas: "Toyota Hilux", "Honda" (marca inteira). `curto` tira a marca do
 * modelo. Motos e caminhões só têm marca.
 */
function veiculos(f: Pick<FiltrosBusca, 'categoria' | 'marcas' | 'modelos'>, curto = false): string[] {
  if (f.categoria === 'motos' || f.categoria === 'caminhoes') return f.marcas.map((m) => nomeMarca(m, f.categoria));
  if (f.categoria !== 'carros') return [];
  return f.marcas.flatMap((marca) => {
    const modelos = f.modelos.filter((m) => m.marca === marca);
    if (modelos.length === 0) return [nomeMarca(marca)];
    return modelos.map((m) => (curto ? nomeModelo(marca, m.modelo) : `${nomeMarca(marca)} ${nomeModelo(marca, m.modelo)}`));
  });
}

/** "Hilux · Joinville (SC)" quando a busca tem mais de um carro; senão só o lugar (ver rotuloLugar). */
export function rotuloEndereco(url: string, f: FiltrosBusca | null): string {
  const lugar = rotuloLugar(url, f);
  if (!f || caminhosCategoria(f).length < 2) return lugar;
  try {
    const partes = new URL(url).pathname.split('/').filter(Boolean);
    const moto = partes.indexOf('motos');
    if (moto >= 0 && partes[moto + 1] && !partes[moto + 1].startsWith('estado-')) return `${nomeMarca(partes[moto + 1], 'motos')} · ${lugar}`;
    const i = partes.indexOf('carros-vans-e-utilitarios');
    if (i < 0) return lugar;
    const depois = partes.slice(i + 1);
    const fim = depois.findIndex((p) => p.startsWith('estado-'));
    const [marca, modelo] = fim < 0 ? depois : depois.slice(0, fim);
    if (!marca) return lugar;
    return `${modelo ? nomeModelo(marca, modelo) : nomeMarca(marca)} · ${lugar}`;
  } catch {
    return lugar;
  }
}

/**
 * Nome que a busca ganha sozinha enquanto o cliente não escreve outro ("Hilux, Corolla · Joinville, SC").
 * O painel troca o nome a cada mudança nos campos só se o nome atual ainda é o automático.
 */
export function nomeAutomatico(f: FiltrosBusca): string {
  const lista = (xs: string[], n = 2) => (xs.length > n ? `${xs.slice(0, n).join(', ')} +${xs.length - n}` : xs.join(', '));
  const termo = f.termo.trim();
  const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const oque =
    f.categoria === 'carros'
      ? lista(veiculos(f, true)) || (termo ? `Carros: ${termo}` : 'Carros')
      : (f.categoria === 'motos' || f.categoria === 'caminhoes') && f.marcas.length > 0
        ? `${CATEGORIAS[f.categoria].nome} ${lista(veiculos(f))}`
        : f.categoria === 'imoveis'
        ? `${f.tipoImovel === 'casas' ? 'Casas' : f.tipoImovel === 'apartamentos' ? 'Apartamentos' : 'Imóveis'} ${f.negocio === 'venda' ? 'à venda' : 'para alugar'}`
        : f.categoria === 'todas'
          ? maiuscula(termo) || 'Qualquer produto'
          : termo
            ? `${CATEGORIAS[f.categoria].nome}: ${termo}`
            : CATEGORIAS[f.categoria].nome;
  const onde = lista([...f.municipios.map((m) => m.nome), ...ufsInteiras(f).map((u) => u.toUpperCase())]) || 'Brasil';
  return `${oque} · ${onde}`.slice(0, 80);
}

/** Descrição curta para a lista de buscas ("Toyota Hilux · SC, PR · até R$ 300.000 · 2018–2022"). */
export function descreverBusca(f: FiltrosBusca, r: Regras): string {
  const oque =
    f.categoria === 'imoveis'
      ? `${f.tipoImovel === 'todos' ? 'Imóveis' : TIPOS_IMOVEL[f.tipoImovel]} para ${f.negocio === 'venda' ? 'comprar' : 'alugar'}`
      : f.categoria === 'carros'
        ? veiculos(f).join(', ') || CATEGORIAS.carros.nome
        : f.marcas.length > 0
          ? `${CATEGORIAS[f.categoria].nome}: ${veiculos(f).join(', ')}`
          : CATEGORIAS[f.categoria].nome;
  const partes = [f.termo.trim() ? `${oque} · "${f.termo.trim()}"` : oque];
  const onde = [...f.municipios.map((m) => m.nome), ...ufsInteiras(f).map((u) => u.toUpperCase())];
  partes.push(onde.length > 0 ? onde.join(', ') : 'Brasil');
  if (r.precoMin != null || r.precoMax != null) {
    const d = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`;
    partes.push(r.precoMin != null && r.precoMax != null ? `${d(r.precoMin)} a ${d(r.precoMax)}` : r.precoMax != null ? `até ${d(r.precoMax)}` : `a partir de ${d(r.precoMin as number)}`);
  }
  if (r.anoMin != null || r.anoMax != null) partes.push(r.anoMin != null && r.anoMax != null ? `${r.anoMin}–${r.anoMax}` : r.anoMin != null ? `de ${r.anoMin} em diante` : `até ${r.anoMax}`);
  if (r.kmMax != null) partes.push(`até ${r.kmMax.toLocaleString('pt-BR')} km`);
  if (r.apenasParticular) partes.push('particular');
  return partes.join(' · ');
}
