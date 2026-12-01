/**
 * Marcas e modelos de carro como a OLX escreve no endereço (".../carros-vans-e-utilitarios/toyota/hilux/...").
 * Lido da própria OLX em 30/11/2026: as 133 marcas da página de carros e os modelos das marcas mais comuns
 * (uma página por marca). Marca sem lista de modelos aqui: o modelo vai como texto na busca (q=).
 *
 * Para atualizar: abrir https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/<marca> e ler os links
 * ".../<marca>/<modelo>". Slug errado não quebra nada: a OLX só devolve menos resultado.
 */
export interface MarcaCarro {
  slug: string;
  nome: string;
  modelos: { slug: string; nome: string }[];
}

type Par = [string, string];

/** As mais procuradas aparecem primeiro no seletor, na ordem da OLX. */
const POPULARES = ['vw-volkswagen', 'gm-chevrolet', 'fiat', 'honda', 'toyota', 'ford', 'hyundai', 'renault', 'byd', 'mitsubishi', 'nissan', 'jeep'];

const MARCAS: Par[] = [
  ['vw-volkswagen', 'Volkswagen'], ['gm-chevrolet', 'Chevrolet'], ['fiat', 'Fiat'], ['honda', 'Honda'], ['toyota', 'Toyota'], ['ford', 'Ford'],
  ['hyundai', 'Hyundai'], ['renault', 'Renault'], ['byd', 'BYD'], ['mitsubishi', 'Mitsubishi'], ['nissan', 'Nissan'], ['am-gen', 'AM GEN'],
  ['acura', 'Acura'], ['agrale', 'Agrale'], ['alfa-romeo', 'Alfa Romeo'], ['amazon', 'Amazon'], ['americar', 'Americar'], ['arrow', 'Arrow'],
  ['asia-motors', 'Asia Motors'], ['aston-martin', 'Aston Martin'], ['audi', 'Audi'], ['austin', 'Austin'], ['auto-gabarito', 'Auto Gabarito'],
  ['bmw', 'BMW'], ['brm', 'BRM'], ['baby', 'Baby'], ['bentley', 'Bentley'], ['bugatti', 'Bugatti'], ['buggy', 'Buggy'], ['bugre', 'Bugre'],
  ['cab-motors', 'CAB Motors'], ['can-am', 'CAN AM'], ['cbt-jipe', 'CBT Jipe'], ['cadillac', 'Cadillac'], ['caoa-changan', 'Caoa Changan'],
  ['chana', 'Chana'], ['changan', 'Changan'], ['chery', 'Chery'], ['chrysler', 'Chrysler'], ['citroen', 'Citroen'], ['cross-lander', 'Cross Lander'],
  ['d2d', 'D2D'], ['dfsk', 'DFSK'], ['dkw-vemag', 'DKW Vemag'], ['dacon', 'Dacon'], ['daewoo', 'Daewoo'], ['daihatsu', 'Daihatsu'], ['denza', 'Denza'],
  ['dodge', 'Dodge'], ['effa', 'Effa'], ['engesa', 'Engesa'], ['envemo', 'Envemo'], ['ferrari', 'Ferrari'], ['fever', 'Fever'], ['fibravan', 'Fibravan'],
  ['foton', 'Foton'], ['fyber', 'Fyber'], ['gac-motors', 'GAC Motors'], ['gcx', 'GCX'], ['gmc', 'GMC'], ['gwm', 'GWM'], ['geely', 'Geely'],
  ['great-wall', 'Great Wall'], ['gurgel', 'Gurgel'], ['hafei', 'Hafei'], ['hitech-eletric', 'Hitech Eletric'], ['infiniti', 'Infiniti'], ['isuzu', 'Isuzu'],
  ['iveco', 'Iveco'], ['jac', 'JAC'], ['jpx', 'JPX'], ['jaecoo', 'Jaecoo'], ['jaguar', 'Jaguar'], ['jeep', 'Jeep'], ['jetour', 'Jetour'], ['jinbei', 'Jinbei'],
  ['kia-motors', 'Kia Motors'], ['lada', 'Lada'], ['lamborghini', 'Lamborghini'], ['land-rover', 'Land Rover'], ['landwind', 'Landwind'],
  ['leapmotor', 'Leapmotor'], ['lexus', 'Lexus'], ['lifan', 'Lifan'], ['lobini', 'Lobini'], ['lotus', 'Lotus'], ['mg', 'MG'], ['mp-lafer', 'MP Lafer'],
  ['mahindra', 'Mahindra'], ['maserati', 'Maserati'], ['matra', 'Matra'], ['mazda', 'Mazda'], ['mclaren', 'McLaren'], ['mercedes-benz', 'Mercedes-Benz'],
  ['mercury', 'Mercury'], ['mini', 'Mini'], ['miura', 'Miura'], ['mon', 'Mon'], ['neta', 'Neta'], ['omoda', 'Omoda'], ['peugeot', 'Peugeot'],
  ['plymouth', 'Plymouth'], ['pontiac', 'Pontiac'], ['porsche', 'Porsche'], ['puma', 'Puma'], ['ram', 'Ram'], ['rely', 'Rely'], ['riddara', 'Riddara'],
  ['rivian', 'Rivian'], ['rolls-royce', 'Rolls-Royce'], ['rover', 'Rover'], ['saab', 'Saab'], ['saturn', 'Saturn'], ['seat', 'Seat'], ['seres', 'Seres'],
  ['shelby', 'Shelby'], ['shineray', 'Shineray'], ['smart', 'Smart'], ['ssangyong', 'Ssangyong'], ['subaru', 'Subaru'], ['sunbeam-talbot', 'Sunbeam Talbot'],
  ['suzuki', 'Suzuki'], ['swell-mini-veiculos', 'Swell Mini Veiculos'], ['tac', 'TAC'], ['tesla', 'Tesla'], ['troller', 'Troller'], ['vw', 'VW'],
  ['ventura', 'Ventura'], ['volvo', 'Volvo'], ['wake', 'Wake'], ['walk', 'Walk'], ['willys-overland', 'Willys Overland'], ['zeekr', 'Zeekr'],
];

/** Modelo cujo nome é o próprio slug com maiúscula em cada palavra ("land-cruiser" → "Land Cruiser"). */
const t = (...slugs: string[]): Par[] => slugs.map((s) => [s, s.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ')]);
/** Modelo escrito em maiúsculas ("cr-v" → "CR-V"). */
const u = (...slugs: string[]): Par[] => slugs.map((s) => [s, s.toUpperCase()]);

const MODELOS: Record<string, Par[]> = {
  'vw-volkswagen': [
    ...t('amarok'), ['apolo', 'Apollo'], ...t('bora', 'brasilia', 'buggy', 'caravelle', 'corrado', 'crossfox', 'delivery-express', 'eos', 'eurovan', 'fox', 'fusca', 'gol', 'golf', 'grand-saveiro'),
    ['id4', 'ID.4'], ['idbuzz', 'ID.Buzz'], ...t('jetta'), ['karmann-ghia', 'Karmann-Ghia'], ...t('kombi', 'logus', 'new', 'nivus'), ['pag-nick', 'PAG Nick'],
    ...t('parati', 'passat', 'pointer', 'polo', 'pretty-dakar', 'quantum', 'santana', 'saveiro', 'spacecross', 'spacefox'), ['t-cross', 'T-Cross'], ['tl', 'TL'],
    ...t('taos', 'tera', 'tiguan', 'touareg'), ['up', 'Up!'], ...t('van', 'variant', 'virtus', 'voyage'),
  ],
  'gm-chevrolet': [
    ...u('a-10', 'a-20'), ...t('agile', 'astra', 'belair', 'blazer', 'bolt', 'bonanza', 'brasil', 'brasinca'), ...u('c-10', 'c-14', 'c-20'),
    ...t('calibra', 'camaro', 'caprice', 'captiva', 'caravan', 'cavalier', 'celta', 'chevette', 'chevy', 'cheynne', 'classic', 'cobalt', 'corsa', 'corvette', 'cruze'),
    ...u('d-10', 'd-20'), ...t('equinox', 'ipanema', 'joy', 'kadett', 'lumina', 'malibu', 'marajo', 'master', 'meriva', 'montana', 'monte-carlo', 'monza', 'omega', 'onix', 'opala', 'pick-up', 'prisma'),
    ...u('s10', 'ss10'), ...t('saturn', 'sierra', 'silverado', 'sonic', 'sonoma', 'spacevan', 'spark', 'spin', 'suburban', 'suprema', 'syclone', 'tahoe', 'tigra', 'tracker', 'trafic', 'trailblazer', 'vectra', 'veraneio', 'zafira'),
  ],
  fiat: [
    ['147', '147'], ['500', '500'], ['500e', '500e'], ['850-cabriolet', '850 Cabriolet'], ...t('argo', 'brava', 'bravo', 'cinquecento', 'coupe', 'cronos', 'doblo', 'ducato'),
    ['ducato-10', 'Ducato-10'], ['ducato-15', 'Ducato-15'], ['ducato-8', 'Ducato-8'], ...t('duna'), ['e-scudo', 'E-Scudo'],
    ...t('elba', 'fastback', 'fiorino', 'freemont', 'grand-siena'), ['i', 'I'], ...t('idea', 'linea', 'marea', 'mobi', 'oggi', 'palio', 'panorama', 'premio', 'pulse', 'punto', 'scudo', 'siena', 'stilo', 'strada', 'tempra', 'tipo', 'titano', 'toro', 'uno'),
  ],
  honda: [...t('accord'), ['cr-v', 'CR-V'], ...t('city', 'civic', 'fit'), ['hr-v', 'HR-V'], ...t('odyssey', 'passport', 'prelude'), ['wr-v', 'WR-V'], ['zr-v', 'ZR-V']],
  toyota: [
    ...t('altezza', 'avalon'), ['band', 'Bandeirante'], ['bandjipe', 'Bandeirante Jipe'], ['bandpicape', 'Bandeirante Picape'], ...t('camry', 'celica', 'corolla', 'corona', 'etios', 'fielder', 'hiace', 'hilux', 'land-cruiser'),
    ['mr-2', 'MR-2'], ...t('paseo', 'previa', 'prius'), ['rav4', 'RAV4'], ...t('sienna', 'supra'), ['t-100', 'T-100'], ...t('tundra', 'venza', 'yaris', 'yaris-cross'), ['bz4x', 'bZ4X'],
  ],
  ford: [
    ...t('aerostar', 'aspire', 'belina', 'bronco', 'club', 'contour', 'corcel', 'courier', 'crown', 'custom', 'del-rey'), ['e-transit', 'E-Transit'], ...t('ecosport', 'edge', 'escort', 'expedition', 'explorer'),
    ...u('f-100', 'f-1000', 'f-150', 'f-250', 'f-350', 'f-4000', 'f-75'), ...t('fairlane', 'fiesta', 'focus', 'furglaine', 'fusion'), ['gt', 'GT'], ...t('galaxie', 'ibiza', 'jeep'), ['ka', 'Ka'], ['ka-mais', 'Ka+'],
    ...t('lincoln', 'maverick', 'mondeo', 'mustang'), ['mao-inglesa', 'Mão Inglesa'], ...t('pampa', 'phaeton', 'probe', 'ranger', 'royale', 'taurus', 'territory', 'thunderbird', 'transit', 'tudor-roadster', 'verona', 'versailles', 'willys', 'windstar'),
  ],
  hyundai: [
    ...t('accent', 'atos', 'azera', 'coupe', 'creta', 'elantra', 'equus', 'excel', 'galloper', 'genesis', 'grand-santa-fe'), ...u('h1', 'h100', 'hb20', 'hb20s', 'hb20x', 'hr', 'i20', 'i30', 'i30cw', 'ix35'),
    ...t('ioniq', 'kona', 'matrix', 'palisade', 'porter', 'santa-fe', 'scoupe', 'sonata', 'terracan', 'trajet', 'tucson', 'veloster', 'veracruz'),
  ],
  renault: [['19', '19'], ['21', '21'], ...t('boreal', 'captur', 'clio', 'duster', 'express', 'fluence', 'kangoo', 'kardian', 'koleos', 'kwid', 'laguna', 'logan', 'master', 'megane', 'safrane', 'sandero', 'scenic', 'stepway', 'symbol', 'trafic', 'twingo', 'zoe')],
  byd: [...t('atto'), ['d1', 'D1'], ...t('dolphin'), ['han-ev', 'Han EV'], ...t('king', 'seal', 'sealion', 'shark', 'song-plus', 'song-pro'), ['t3', 'T3'], ['tan-ev', 'Tan EV'], ...t('yuan-plus', 'yuan-pro')],
  mitsubishi: [
    ['asx', 'ASX'], ['asx-s', 'ASX-S'], ...t('airtrek', 'colt', 'diamant', 'eclipse', 'eclipse-cross', 'expo', 'galant', 'grandis'), ...u('l200', 'l300'),
    ...t('lancer', 'mirage', 'montero', 'outlander', 'pajero', 'pajero-sport', 'space'), ['triton', 'Triton'],
  ],
  nissan: [
    ...u('350z', '370z', '400z', 'ax'), ...t('altima'), ['d-21', 'D-21'], ...t('frontier'), ['gt-r', 'GT-R'], ...t('grand-livina', 'infinit', 'kait', 'kicks', 'king-cab', 'leaf', 'livina', 'march', 'maxima', 'micra', 'murano'),
    ['nx', 'NX'], ...t('navara', 'pathfinder', 'pick-up', 'primera', 'quest'), ['sx', 'SX'], ...t('sentra', 'stanza', 'terrano', 'tiida', 'versa'), ['x-trail', 'X-Trail'], ...t('xterra'), ['zx', 'ZX'],
  ],
  jeep: t('avenger', 'cherokee', 'commander', 'compass', 'gladiator', 'grand-cherokee', 'renegade', 'wrangler'),
  peugeot: [
    ...['106', '205', '206', '207', '208', '306', '307', '308', '405', '406', '407', '408', '504', '505', '508', '605', '607', '806', '807'].map((s): Par => [s, s]),
    ...t('boxer'), ['e-2008', 'e-2008'], ['e-208', 'e-208'], ...t('expert', 'hoggar', 'partner'), ['rcz', 'RCZ'],
  ],
  citroen: [
    ['ax', 'AX'], ...t('aircross'), ['bx', 'BX'], ...t('basalt', 'berlingo'), ...u('c3', 'c4', 'c5', 'c6', 'c8', 'ds3', 'ds4', 'ds5'), ...t('evasion'), ['grand-c4', 'Grand C4'],
    ...t('jumper', 'jumpy'), ['xm', 'XM'], ...t('xantia', 'xsara'), ['zx', 'ZX'],
  ],
  'kia-motors': [
    ...t('besta', 'bongo', 'cadenza', 'carens', 'carnival', 'cerato', 'ceres', 'clarus'), ...u('ev5', 'ev9'), ...t('grand-carnival', 'magentis', 'mohave', 'niro', 'opirus', 'optima', 'picanto', 'quoris', 'rio', 'sephia', 'shuma', 'sorento', 'soul', 'sportage', 'stinger', 'stonic', 'tasman'),
  ],
  'mercedes-benz': [
    ...u('180-d', '190-e', '220-s', '230-e', '260-e', '300-d', '300-e', '300-se', '300-sl', '300-te', '500-e'), ['500-sec-sl', '500-SEC/SL'], ...u('500-sel', '560-sel', 'a-200', 'a-250', 'a-45', 'a35'),
    ...u('c-180', 'c-200', 'c-220', 'c-230', 'c-240', 'c-250', 'c-280', 'c-300', 'c-320', 'c-350', 'c-36', 'c-43', 'c-450', 'c-55', 'c-63', 'cl-500', 'cl-55', 'cl-600', 'cl-63', 'cl-65'),
    ...u('cla-180', 'cla-200', 'cla-250', 'cla-35', 'cla-45', 'clc-200', 'clk-230', 'clk-320', 'clk-350', 'clk-430', 'clk-500', 'clk-55', 'cls-350', 'cls-400', 'cls-450', 'cls-500', 'cls-53', 'cls-55', 'cls-63'),
    ['classe-a', 'Classe A'], ['classe-b', 'Classe B'], ['classe-r', 'Classe R'], ...t('classic'),
    ...u('e-190', 'e-200', 'e-220', 'e-230', 'e-240', 'e-250', 'e-280', 'e-300', 'e-320', 'e-350', 'e-400', 'e-420', 'e-43', 'e-430', 'e-500', 'e-53', 'e-55', 'e-63'),
    ['eqa-250', 'EQA 250'], ['eqb-250', 'EQB 250'], ['eqb-250plus', 'EQB 250+'], ['eqb-350', 'EQB 350'], ...u('eqc', 'eqe', 'eqs'), ['esprinter', 'eSprinter'],
    ...u('g-55', 'g-63', 'gl-350', 'gl-500', 'gl-63', 'gla', 'gla-200', 'glb', 'glc', 'glc-300', 'glc-53', 'glc-63', 'gle-350', 'gle-400', 'gle-43', 'gle-450', 'gle-53', 'gle-63', 'glk', 'gls-350', 'gls-450', 'gls-500', 'gls-63', 'gt', 'gt-63'),
    ...u('ml-230', 'ml-320', 'ml-350', 'ml-430', 'ml-500', 'ml-55', 'ml-63', 's-320', 's-400', 's-420', 's-500', 's-500l', 's-55', 's-560l', 's-580e', 's-600', 's-63', 's-65', 's-680', 'se-500'),
    ...u('sl-280', 'sl-320', 'sl-350', 'sl-400', 'sl-500', 'sl-55', 'sl-600', 'sl-63', 'sl-65', 'slc-280', 'slc-300', 'slc-43', 'slk-200', 'slk-230', 'slk-250', 'slk-300', 'slk-320', 'slk-350', 'slk-55', 'sls-63'),
    ...t('sprinter', 'vito'),
  ],
  bmw: [
    ...u('116ia', '118i', '118ia', '120i', '125i', '130i', '135ia', '218i'), ['220itourer', '220i Tourer'], ['220i', '220i'], ...u('225i'), ['30si', '3.0si'],
    ...u('316i', '318i', '320i', '323i', '325i', '328i', '330e', '330i', '335i', '420i', '428i', '430i', '435ia', '520i'), ['525i-ia', '525i/ia'], ...u('528ia', '530e', '530i'), ['530i-ia', '530i/ia'],
    ...u('535ia', '540i', '545ia', '550ia', '640i', '645i', '650i', '730i'), ['735i-ia', '735i/ia'], ...u('740i', '745ia', '745le', '750i', '760il', '840ci', '850i'),
    ['i3', 'i3'], ['i4', 'i4'], ['i5', 'i5'], ['i7', 'i7'], ['i8', 'i8'], ['ix', 'iX'], ['ix-xdrive-40', 'iX xDrive 40'], ['ix1', 'iX1'], ['ix2', 'iX2'], ['ix3', 'iX3'],
    ...u('m', 'm1', 'm2', 'm235i', 'm3', 'm340i', 'm4', 'm440i', 'm5', 'm6', 'm760li', 'm8', 'm850i'), ['mini-one', 'Mini One'], ...u('x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'z3', 'z4', 'z8'),
  ],
  audi: [
    ['100', '100'], ['80', '80'], ...u('a1', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'), ...t('allroad', 'avant'), ['e-tron', 'e-tron'], ...u('q3', 'q5', 'q6', 'q7', 'q8', 'r8', 'rs'), ['rs-q3', 'RS Q3'],
    ...u('rs3', 'rs4', 'rs5', 'rs6', 'rs7', 's', 's3', 's4', 's5', 's6', 's7', 's8', 'sq5', 'sq6', 'sq8', 'tt', 'ttrs', 'tts'),
  ],
  chery: [
    ...t('arrizo', 'celer', 'cielo', 'face', 'icar'), ['qq', 'QQ'], ['s-18', 'S-18'], ...t('tiggo'), ['tiggo2', 'Tiggo 2'], ['tiggo-3x', 'Tiggo 3X'], ['tiggo-5x', 'Tiggo 5X'], ['tiggo-5x-pro', 'Tiggo 5X Pro'],
    ['tiggo-7', 'Tiggo 7'], ['tiggo-7-pro', 'Tiggo 7 Pro'], ['tiggo-8', 'Tiggo 8'], ['tiggo-8-pro', 'Tiggo 8 Pro'], ['tiggo-9', 'Tiggo 9'],
  ],
  ram: t('classic', 'dakota', 'rampage'),
  'land-rover': [...t('defender', 'discovery'), ['discovery3', 'Discovery 3'], ['discovery4', 'Discovery 4'], ...t('freelander'), ['freelander2', 'Freelander 2'], ...t('range', 'range-rover')],
  volvo: [
    ...['440', '460', '850', '940', '960'].map((s): Par => [s, s]), ...u('c30', 'c40', 'c70', 'ec40', 'es90', 'ex30', 'ex40', 'ex90', 's40', 's60', 's70', 's80', 's90', 'v40', 'v50', 'v60', 'v70', 'xc', 'xc-60', 'xc-90', 'xc40'),
  ],
  suzuki: [...t('baleno', 'grand-vitara', 'ignis', 'jimny'), ['s-cross', 'S-Cross'], ['sx4', 'SX4'], ...t('samurai', 'sidekick', 'super', 'swift', 'vitara', 'wagon')],
  gwm: [['h9', 'H9'], ...t('haval', 'ora', 'poer'), ['rd6', 'RD6'], ...t('tank'), ['wey-07', 'Wey 07']],
  mini: t('aceman', 'cooper', 'one'),
  porsche: [
    ...['356', '718', '911'].map((s): Par => [s, s]), ['912e', '912E'], ...['928', '944', '968'].map((s): Par => [s, s]), ...t('boxster'), ['carrera-gt', 'Carrera GT'], ...t('cayenne', 'cayman'),
    ['cayman-r', 'Cayman R'], ['cayman-s', 'Cayman S'], ...t('kremer', 'macan', 'panamera'), ['spyder-500', 'Spyder 500'], ['spyder-550', 'Spyder 550'], ...t('taycan'),
  ],
  troller: [...t('pantanal'), ['rf', 'RF'], ['t-4', 'T4']],
  dodge: t('avenger', 'challenger', 'charger', 'dakota', 'dart', 'durango', 'journey', 'kingsway', 'magnum', 'polara', 'ram', 'shadow', 'stealth', 'viper'),
  jac: [
    ['e-j7', 'E-J7'], ['e-js1', 'E-JS1'], ['e-js4', 'E-JS4'], ['e-jt35', 'E-JT3.5'], ['e-jv', 'E-JV'], ['e-jv12', 'E-JV12'], ['e-jv5-5', 'E-JV5.5'], ['e-jv7l', 'E-JV7L'], ...t('hunter'), ['iev', 'iEV'],
    ...u('j2', 'j3', 'j5', 'j6', 't', 't40', 't5', 't50', 't6', 't60', 't8', 't80', 'v260'),
  ],
  chrysler: [
    ['300', '300'], ...t('caravan', 'cirrus', 'esplanada'), ['esplanada-gtx', 'Esplanada GTX'], ...t('grand-caravan', 'le-baron', 'neon'), ['pt-cruiser', 'PT Cruiser'], ...t('pacifica', 'sebring', 'simca', 'stratus'),
    ['town-country', 'Town & Country'], ...t('vision'),
  ],
  subaru: [...t('forester', 'impreza', 'legacy', 'outback'), ['svx', 'SVX'], ...t('tribeca', 'vivio'), ['xv', 'XV']],
  lexus: [
    ...u('ct200h', 'es-300', 'es-300h', 'es-330', 'es-350', 'gs', 'is-250', 'is-300', 'ls', 'ls-460l', 'nx-200t', 'nx-300', 'nx-350h'), ['nx-450hplus', 'NX-450h+'], ...u('rx-300', 'rx-350', 'rx-450h'),
    ['rx-450hplus', 'RX-450h+'], ...u('rx-500h', 'rz-500e', 'sc', 'ux-250h', 'ux-300h'),
  ],
  mg: [['4', '4'], ['550', '550'], ...t('cyberster'), ...u('mg4', 'mg6', 's5')],
  omoda: [['5', '5'], ['7', '7'], ['e5', 'E5']],
  jaecoo: [['5', '5'], ['7', '7 / J7'], ['j7', 'J7']],
  geely: u('ec7', 'ex2', 'ex5', 'gc2'),
  leapmotor: u('b10', 'c10'),
  zeekr: [['001-flagship', '001 Flagship'], ['001-premium', '001 Premium'], ['7x', '7X'], ['x-flagship', 'X Flagship'], ['x-premium', 'X Premium']],
  tesla: [...t('cybertruck'), ['model-3', 'Model 3'], ['model-s', 'Model S'], ['model-x', 'Model X'], ['model-y', 'Model Y']],
  iveco: [...t('daily'), ['daily-chassi', 'Daily Chassi'], ['dailycity', 'Daily City'], ['daily-furgao', 'Daily Furgão'], ['daily-minibus', 'Daily Minibus'], ['daily-vetrato', 'Daily Vetrato']],
  effa: [...u('k01', 'k02', 'm-100'), ...t('plutus', 'start'), ...u('ulc', 'v21', 'v22', 'v25')],
  lifan: [['320', '320'], ['530', '530'], ['620', '620'], ...t('foison'), ...u('x60', 'x80')],
  ssangyong: [...t('actyon', 'chairman', 'istana', 'korando', 'kyron', 'musso', 'rexton', 'tivoli'), ['xlv', 'XLV']],
};

const ordem = (slug: string) => {
  const i = POPULARES.indexOf(slug);
  return i >= 0 ? i : POPULARES.length;
};

export const MARCAS_CARRO: MarcaCarro[] = MARCAS.map(([slug, nome]) => ({ slug, nome, modelos: (MODELOS[slug] ?? []).map(([s, n]) => ({ slug: s, nome: n })) })).sort(
  (a, b) => ordem(a.slug) - ordem(b.slug) || a.nome.localeCompare(b.nome, 'pt-BR'),
);

export const marcaPorSlug = (slug: string | null | undefined): MarcaCarro | null => (slug ? (MARCAS_CARRO.find((m) => m.slug === slug) ?? null) : null);
