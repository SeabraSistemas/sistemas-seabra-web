import { MARCAS_CARRO } from '@/lib/olx/catalogo-carros';
import type { CategoriaOlx, FiltrosBusca, NegocioImovel, Regras, TipoImovel } from '@/lib/olx/tipos';

/**
 * Endereços da busca na OLX a partir dos campos do painel. Tudo conferido no site em 30/11/2026:
 *
 *   carros     /autos-e-pecas/carros-vans-e-utilitarios[/<marca>[/<modelo>]]/estado-<uf>
 *   motos      /autos-e-pecas/motos/estado-<uf>        caminhões  /autos-e-pecas/caminhoes/estado-<uf>
 *   imóveis    /imoveis/<venda|aluguel>[/<apartamentos|casas>]/estado-<uf>
 *   qualquer   /estado-<uf>   (sem estado: /brasil, ou só o caminho da categoria)
 *
 *   q=<texto>        o que se digita na caixa de busca
 *   ps / pe          preço mínimo / máximo, em reais (carros e imóveis)
 *   rs / re          ano de / até (carros e motos: "rs=2018&re=2022", o ano escrito)
 *   me               quilometragem máxima
 *   f=p              só vendedor particular
 *   sf=1             mais recentes primeiro (o robô só lê as primeiras páginas)
 *
 * Um endereço por estado escolhido. Município a OLX só aceita com região e sub-região no caminho
 * (".../estado-sc/norte-de-santa-catarina/regiao-de-joinville-e-norte-do-estado/joinville"); por isso o
 * município fica com o nosso filtro, que lê a cidade de cada card (filtro.ts). Preço, ano e km vão nos dois:
 * na OLX, para vir menos anúncio fora do perfil, e no nosso filtro, por garantia.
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

/** Caminho da categoria (sem o estado). */
function caminhoCategoria(f: FiltrosBusca): string {
  if (f.categoria === 'carros') {
    const marca = slugValido(f.marca);
    const modelo = marca ? slugValido(f.modelo) : null;
    return [CATEGORIAS.carros.caminho, marca, modelo].filter(Boolean).join('/');
  }
  if (f.categoria === 'imoveis') return ['imoveis', f.negocio, f.tipoImovel === 'todos' ? null : f.tipoImovel].filter(Boolean).join('/');
  return CATEGORIAS[f.categoria].caminho;
}

type RegrasUrl = Pick<Regras, 'precoMin' | 'precoMax' | 'apenasParticular' | 'anoMin' | 'anoMax' | 'kmMax'>;

/** Um endereço por estado escolhido (ou um só, do Brasil inteiro). */
export function montarUrlsBusca(f: FiltrosBusca, r: RegrasUrl): string[] {
  const caminho = caminhoCategoria(f);
  const ufs = [...new Set(f.ufs.map(ufValida).filter((u): u is string => u != null))];
  const lugares: (string | null)[] = ufs.length > 0 ? ufs.map((u) => `estado-${u}`) : [caminho ? null : 'brasil'];
  return lugares.map((lugar) => {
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
export const filtrosVazios = (categoria: CategoriaOlx = 'carros'): FiltrosBusca => ({ categoria, ufs: [], municipios: [], termo: '', marca: null, modelo: null, negocio: 'venda', tipoImovel: 'apartamentos' });

/** Descrição curta para a lista de buscas ("Toyota Hilux · SC, PR · até R$ 300.000 · 2018–2022"). */
export function descreverBusca(f: FiltrosBusca, r: Regras): string {
  const marca = f.marca ? MARCAS_CARRO.find((m) => m.slug === f.marca) : null;
  const modelo = marca && f.modelo ? marca.modelos.find((m) => m.slug === f.modelo) : null;
  const oque =
    f.categoria === 'imoveis'
      ? `${f.tipoImovel === 'todos' ? 'Imóveis' : TIPOS_IMOVEL[f.tipoImovel]} para ${f.negocio === 'venda' ? 'comprar' : 'alugar'}`
      : [marca?.nome, modelo?.nome].filter(Boolean).join(' ') || CATEGORIAS[f.categoria].nome;
  const partes = [f.termo.trim() ? `${oque} · "${f.termo.trim()}"` : oque];
  partes.push(f.municipios.length > 0 ? f.municipios.map((m) => m.nome).join(', ') : f.ufs.length > 0 ? f.ufs.map((u) => u.toUpperCase()).join(', ') : 'Brasil');
  if (r.precoMin != null || r.precoMax != null) {
    const d = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`;
    partes.push(r.precoMin != null && r.precoMax != null ? `${d(r.precoMin)} a ${d(r.precoMax)}` : r.precoMax != null ? `até ${d(r.precoMax)}` : `a partir de ${d(r.precoMin as number)}`);
  }
  if (r.anoMin != null || r.anoMax != null) partes.push(r.anoMin != null && r.anoMax != null ? `${r.anoMin}–${r.anoMax}` : r.anoMin != null ? `de ${r.anoMin} em diante` : `até ${r.anoMax}`);
  if (r.kmMax != null) partes.push(`até ${r.kmMax.toLocaleString('pt-BR')} km`);
  if (r.apenasParticular) partes.push('particular');
  return partes.join(' · ');
}
