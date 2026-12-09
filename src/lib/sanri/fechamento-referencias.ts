/**
 * Referências da literatura do Fechamento 2026 (levantamento de 02/12/2026).
 * O número entre colchetes é a posição em REFERENCIAS (base 1). A literatura
 * mede leite em kg; 1 L de leite de cabra ≈ 1,03 kg (densidade 1,028–1,034).
 */
export const REF_TEXTO: Record<string, string> = {
  'ref.producao': 'Capragene: Saanen do Sudeste 3,13 kg/dia; Alpina 2,97; média das quatro raças 2,61 [1]',
  'ref.lactacao': 'Capragene: Saanen do Sudeste 287 dias; Alpina 265 dias [1]',
  'ref.prolificidade': 'Capragene, Saanen: cerca de 1,5 cria/parto e 43% de partos gemelares [3]',
  'ref.idade_parto': 'Capragene: Saanen 19 meses, Alpina 20 meses [2]',
  'ref.iep': 'Meta de 10 a 12 meses [4]; Capragene: Saanen 414 dias, Alpina 433 [2]',
  'ref.cobertura': '35 kg aconselhados [6]; ou 60% do peso adulto [5]; primeiro cio aos 6–7 meses [6]',
  'ref.aborto': 'Capragene, Saanen: 2,6% dos partos [3]',
  'ref.natimorto': 'Capragene, Saanen: 2,1% [3]; Alemanha: 6,5% [10]',
  'ref.mort_cria': 'Até a desmama: 6,9% no Brasil [8]; perdas acima de 10% na recria são alerta [7, 9]',
  'ref.mort_adulto': 'EUA, média de todos os sistemas: 7,2% ao ano [12]',
  'ref.recria':
    'Referência: peso ao nascer de 3,36 kg na Saanen [8]. Para cobrir com 32 a 35 kg aos 7–8 meses [6], a cabrita precisa ganhar em média de 120 a 150 g/dia do nascimento à cobertura.',
};

export const REFERENCIAS: string[] = [
  'LÔBO, A. M. B. O. et al. Characterization of milk production and composition of four exotic goat breeds in Brazil. Small Ruminant Research, v. 153, p. 9–16, 2017.',
  'QUEIROZ, S. S. et al. Desempenho reprodutivo de caprinos das raças Alpina, Anglo-nubiana e Saanen dos rebanhos participantes do Capragene. Sobral: Embrapa Caprinos e Ovinos, 2011.',
  'MELO NETO, F. V. O. et al. Avaliação do tipo de nascimento em cabras das raças Alpina, Anglo-nubiana e Saanen do Capragene. Sobral: Embrapa Caprinos e Ovinos, 2011.',
  'NOGUEIRA, D. M. et al. Manejo reprodutivo. In: Produção de caprinos e ovinos no Semiárido. Petrolina: Embrapa Semiárido, 2011. cap. 16.',
  'SIMPLÍCIO, A. A.; SANTOS, D. O. Estação de monta x mercado de cordeiro e leite. In: I Simpósio de Caprinos e Ovinos da EV-UFMG. Belo Horizonte: Embrapa Caprinos e Ovinos, 2005.',
  'CHANVALLON, A. La physiologie de la reproduction caprine. Idele, Groupe Reproduction Caprine, 2012.',
  'HARDY, D. Raisonner le renouvellement du troupeau laitier caprin. Réussir La Chèvre, 2024.',
  'MEDEIROS, L. F. D.; VIEIRA, D. H.; FERREIRA, S. F. Estudo do crescimento de cabritos das raças Saanen, Parda Alemã e mestiços. Boletim de Indústria Animal, 2013.',
  'TODD, C. G. et al. Survival of replacement kids from birth to mating on commercial dairy goat farms in New Zealand. Journal of Dairy Science, v. 102, n. 10, p. 9382–9388, 2019.',
  'BALASOPOULOU, V. et al. Management and goat kid mortality on Southern German dairy goat farms. Berliner und Münchener Tierärztliche Wochenschrift, v. 135, p. 1–10, 2022.',
  'RATSEP, E. Kid mortality on Ontario goat farms. Tese (DVSc), University of Guelph, 2020.',
  'USDA-APHIS. Disease and mortality on U.S. goat operations (NAHMS Goat 2009). Fort Collins, 2012.',
  'KASKOUS, S.; FARSCHTSCHI, S.; PFAFFL, M. W. Physiological aspects of milk somatic cell count in small ruminants: a review. Dairy, v. 4, n. 1, p. 26–42, 2023.',
  'BRASIL. Ministério da Agricultura e do Abastecimento. Instrução Normativa nº 37, de 31 de outubro de 2000. Regulamento Técnico de Identidade e Qualidade de Leite de Cabra.',
  'MAGALHÃES, A. C. M. Obtenção higiênica e parâmetros de qualidade do leite de cabra. Viçosa: UFV, 2005.',
  'ESTADOS UNIDOS. 7 CFR § 58.133: padrões de bactérias e células somáticas no leite cru (Pasteurized Milk Ordinance).',
];
