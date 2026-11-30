import type { CategoriaOlx, FiltrosBusca, Regras } from '@/lib/olx/tipos';

/**
 * Endereço da busca na OLX a partir dos campos do painel. Conferido no site em 30/11/2026:
 *
 *   /autos-e-pecas/<categoria>/estado-<uf>   estado (sem ele, o Brasil inteiro)
 *   /estado-<uf>  ou  /brasil                todas as categorias (qualquer produto: vara de pesca, celular…)
 *   q=<texto>                                o que se digita na caixa de busca
 *   ps / pe                                  preço mínimo / máximo, em reais
 *   f=p                                      só vendedor particular
 *   sf=1                                     mais recentes primeiro (o robô só precisa das primeiras páginas)
 *
 * Ano e quilometragem a OLX filtra por códigos internos; esses ficam com o nosso filtro (filtro.ts), que lê
 * o card e decide. O preço vai nos dois: na OLX, para vir menos anúncio, e no nosso filtro, por garantia.
 */
export const CATEGORIAS: Record<CategoriaOlx, { nome: string; caminho: string }> = {
  carros: { nome: 'Carros, vans e utilitários', caminho: 'autos-e-pecas/carros-vans-e-utilitarios' },
  motos: { nome: 'Motos', caminho: 'autos-e-pecas/motos' },
  caminhoes: { nome: 'Caminhões', caminho: 'autos-e-pecas/caminhoes' },
  todas: { nome: 'Todas as categorias (qualquer produto)', caminho: '' },
};

export const UFS: { uf: string; nome: string }[] = [
  ['ac', 'Acre'], ['al', 'Alagoas'], ['ap', 'Amapá'], ['am', 'Amazonas'], ['ba', 'Bahia'], ['ce', 'Ceará'], ['df', 'Distrito Federal'],
  ['es', 'Espírito Santo'], ['go', 'Goiás'], ['ma', 'Maranhão'], ['mt', 'Mato Grosso'], ['ms', 'Mato Grosso do Sul'], ['mg', 'Minas Gerais'],
  ['pa', 'Pará'], ['pb', 'Paraíba'], ['pr', 'Paraná'], ['pe', 'Pernambuco'], ['pi', 'Piauí'], ['rj', 'Rio de Janeiro'], ['rn', 'Rio Grande do Norte'],
  ['rs', 'Rio Grande do Sul'], ['ro', 'Rondônia'], ['rr', 'Roraima'], ['sc', 'Santa Catarina'], ['sp', 'São Paulo'], ['se', 'Sergipe'], ['to', 'Tocantins'],
].map(([uf, nome]) => ({ uf, nome }));

const UF_VALIDA = new Set(UFS.map((u) => u.uf));

export const ufValida = (v: unknown): string | null => (typeof v === 'string' && UF_VALIDA.has(v.toLowerCase()) ? v.toLowerCase() : null);

export function montarUrlBusca(f: FiltrosBusca, r: Pick<Regras, 'precoMin' | 'precoMax' | 'apenasParticular'>): string {
  const uf = ufValida(f.uf);
  const caminho = CATEGORIAS[f.categoria].caminho;
  // Sem categoria a OLX precisa de um lugar no caminho: /estado-sc ou /brasil.
  const partes = [caminho, uf ? `estado-${uf}` : caminho ? '' : 'brasil'].filter(Boolean);
  const u = new URL(`https://www.olx.com.br/${partes.join('/')}`);
  const termo = f.termo.trim().replace(/\s+/g, ' ');
  if (termo) u.searchParams.set('q', termo);
  if (r.precoMin != null && r.precoMin > 0) u.searchParams.set('ps', String(Math.round(r.precoMin)));
  if (r.precoMax != null && r.precoMax > 0) u.searchParams.set('pe', String(Math.round(r.precoMax)));
  if (r.apenasParticular) u.searchParams.set('f', 'p');
  u.searchParams.set('sf', '1');
  return u.toString();
}

/** Descrição curta para a lista de buscas ("Hilux · SC · até R$ 300.000"). */
export function descreverBusca(f: FiltrosBusca, r: Regras): string {
  const partes = [f.termo.trim() || CATEGORIAS[f.categoria].nome, f.uf ? f.uf.toUpperCase() : 'Brasil'];
  if (r.precoMin != null || r.precoMax != null) {
    const d = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`;
    partes.push(r.precoMin != null && r.precoMax != null ? `${d(r.precoMin)} a ${d(r.precoMax)}` : r.precoMax != null ? `até ${d(r.precoMax)}` : `a partir de ${d(r.precoMin as number)}`);
  }
  if (r.anoMin != null || r.anoMax != null) partes.push(r.anoMin != null && r.anoMax != null ? `${r.anoMin}–${r.anoMax}` : r.anoMin != null ? `de ${r.anoMin} em diante` : `até ${r.anoMax}`);
  if (r.kmMax != null) partes.push(`até ${r.kmMax.toLocaleString('pt-BR')} km`);
  if (r.cidades.length > 0) partes.push(r.cidades.join(', '));
  if (r.apenasParticular) partes.push('particular');
  return partes.join(' · ');
}
