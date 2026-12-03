/**
 * Marcas de motos e de caminhões (as de carro ficam em catalogo-carros.ts).
 *
 * Motos: as 147 marcas do filtro "Marca" da OLX (api/filters/v1/attributes/motobrand), lidas em 03/12/2026. A marca
 * vai no endereço como nos carros (".../autos-e-pecas/motos/honda/estado-sc"), com o nome sem acento e com hífen;
 * conferido em 03/12/2026 abrindo o endereço de Honda, Yamaha, BMW, Harley-Davidson, Royal Enfield, CFMoto, MV Agusta,
 * Moto-Chefe, Mobílli, Casa Do Triciclo e Lon-V (o título da página traz a marca). A exceção é L'Aquila: "laquila".
 *
 * Caminhões: a OLX não tem filtro de marca nessa categoria. A marca no endereço é ignorada (vem caminhão de todas) e
 * a marca escrita na busca faz a OLX trocar de categoria ("volvo", "mercedes" e "volkswagen" foram para carros ou
 * para todas, conferido em 03/12/2026). Por isso a busca lê a categoria inteira e o nosso filtro confere o título:
 * passa o anúncio que tiver o nome da marca ou de um modelo conhecido dela ("ACTROS 2651" é Mercedes-Benz).
 */
import type { CategoriaOlx } from '@/lib/olx/tipos';

export interface Marca {
  slug: string;
  nome: string;
}

export interface MarcaCaminhao extends Marca {
  /** Palavras do título que identificam a marca (sem acento, minúsculas; espaço = qualquer separador). */
  termos: string[];
}

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const ordenar = <T extends Marca>(lista: T[], populares: string[]): T[] => {
  const ordem = (s: string) => (populares.includes(s) ? populares.indexOf(s) : populares.length);
  return [...lista].sort((a, b) => ordem(a.slug) - ordem(b.slug) || a.nome.localeCompare(b.nome, 'pt-BR'));
};

const NOMES_MOTO =
  "Adly|Agrale|Aima|Amazonas|Aprilia|Atala|Ataman|Avelloz|BMW|BRP|Bajaj|Bashi|Bee|Benelli|Benzhou|Beta|Bimota|Bitu|Brandy|Brava|Buell|Bueno|Bull|Bycristo|CFMoto|Cagiva|Caloi|Casa Do Triciclo|Cyklos|Daelim|Dafra|Dayang|Dayun|Derbi|Dream Bike|Ducati|Ecoviva|Emme|FYM|Fever|Fly|Fox|Fun Motors|Fusco Motosegura|Garinni|Gas Gas|Goes|Gotrix|Green|Hao Motors|Haobao|Haojue|Harley-Davidson|Hartford|Hero|Hisun|Hitech Eletric|Honda|Horwin|Husaberg|Husqvarna|Indian|Iros|Irun|JAC|Jiapeng Volcano|Jincheng|Johnnypag|Jonny|KTM|Kahena|Kasinski|Kawasaki|Kimco|Kingger|L'Aquila|Landum|Lavrale|Lerivo|Leva|Leva Motors|Lifan|Lon-V|Loncin Quadriciclo|MRX|MV Agusta|MVK|MXF|Magrão Triciclos|Malaguti|Minasol|Miza|Mobyou|Mobílli|Moto Guzzi|Moto-Chefe|Motocar|Motomorini|Motorino|Mottu|Munida|Niu|Orca|Pegassi|Peugeot|Piaggio|Polaris|Quadro|Regal Raptor|Riguete|Royal Enfield|SBM|SWM|Sanyang|Scooter Eletrica|Segway|Sherco|Shineray|Siamoto|Sousa Motos|Sudu|Sundown|Super Soco|Surron|Suzuki|Talaria|Targos|Tiger|Toda Trilha|Traxx|Trinity|Triumph|Vammo|Ventane Motors|Vento|Ventura|Vespa|Vmoto|Voge|Voltz|Watts|Wayy Mobility|Wuyang|Yadea|Yamaha|Yuejin|Zontes";

/** As mais procuradas primeiro no seletor. */
const POPULARES_MOTO = ['honda', 'yamaha', 'suzuki', 'kawasaki', 'bmw', 'harley-davidson', 'triumph', 'royal-enfield', 'shineray', 'haojue', 'dafra', 'ktm', 'ducati'];

export const MARCAS_MOTO: Marca[] = ordenar(
  NOMES_MOTO.split('|').map((nome) => ({ slug: slug(nome), nome })),
  POPULARES_MOTO,
);

const c = (s: string, nome: string, ...termos: string[]): MarcaCaminhao => ({ slug: s, nome, termos });

export const MARCAS_CAMINHAO: MarcaCaminhao[] = [
  c('mercedes-benz', 'Mercedes-Benz', 'mercedes', 'benz', 'mb', 'actros', 'atego', 'axor', 'accelo', 'arocs', 'atron'),
  c('volkswagen', 'Volkswagen', 'volkswagen', 'volks', 'vw', 'constellation', 'delivery', 'worker', 'meteor'),
  c('volvo', 'Volvo', 'volvo', 'fh', 'fm', 'fmx', 'vm', 'nh', 'nl'),
  c('scania', 'Scania', 'scania'),
  c('ford', 'Ford', 'ford', 'cargo', 'f 4000', 'f4000', 'f 350', 'f350', 'f 12000', 'f 14000'),
  c('iveco', 'Iveco', 'iveco', 'tector', 'stralis', 'daily', 'trakker', 'eurocargo', 'vertis', 'hi way', 's way'),
  c('daf', 'DAF', 'daf', 'xf', 'cf'),
  c('man', 'MAN', 'man', 'tgx', 'tgs'),
  c('international', 'International', 'international', 'navistar', 'durastar', 'workstar', 'prostar'),
  c('agrale', 'Agrale', 'agrale'),
  c('hyundai', 'Hyundai', 'hyundai', 'hr', 'mighty'),
  c('kia', 'Kia', 'kia', 'bongo'),
  c('chevrolet', 'Chevrolet', 'chevrolet', 'gm'),
  c('foton', 'Foton', 'foton', 'aumark'),
  c('jac', 'JAC', 'jac'),
  c('jmc', 'JMC', 'jmc'),
  c('shacman', 'Shacman', 'shacman'),
  c('sinotruk', 'Sinotruk', 'sinotruk', 'howo', 'sitrak'),
];

/** As marcas que a busca da categoria oferece (carros têm a lista própria, com modelos). */
export function marcasDaCategoria(categoria: CategoriaOlx): Marca[] {
  return categoria === 'motos' ? MARCAS_MOTO : categoria === 'caminhoes' ? MARCAS_CAMINHAO : [];
}

const separar = (t: string) => ` ${t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

/**
 * O título é de uma dessas marcas de caminhão? Cada termo vale no começo de uma palavra e não pode emendar em letra
 * ("FH540" e "MB 1620" valem; "manual" não é MAN). Sem marca escolhida, qualquer título serve.
 */
export function tituloDasMarcas(titulo: string, slugs: string[]): boolean {
  const marcas = MARCAS_CAMINHAO.filter((m) => slugs.includes(m.slug));
  if (marcas.length === 0) return true;
  const t = separar(titulo);
  return marcas.some((m) => m.termos.some((termo) => new RegExp(` ${termo.replace(/ /g, ' ?')}(?![a-z])`).test(t)));
}
