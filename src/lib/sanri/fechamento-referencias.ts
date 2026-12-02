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
  'ref.ia': 'França: 58% [7]; Brasil, IA cervical: 46% a 90% [8]; IATF fora da estação: cerca de 40% [21]',
  'ref.cobertura': '35 kg aconselhados [6]; ou 60% do peso adulto [5]; primeiro cio aos 6–7 meses [6]',
  'ref.aborto': 'Capragene, Saanen: 2,6% dos partos [3]',
  'ref.natimorto': 'Capragene, Saanen: 2,1% [3]; Alemanha: 6,5% [13]',
  'ref.mort_cria': 'Até a desmama: 6,9% no Brasil [11]; perdas acima de 10% na recria são alerta [10, 12]',
  'ref.mort_adulto': 'EUA, média de todos os sistemas: 7,2% ao ano [15]',
  'ref.recria':
    'Referência: peso ao nascer de 3,36 kg na Saanen [11]. Para cobrir com 32 a 35 kg aos 7–8 meses [6], a cabrita precisa ganhar em média de 120 a 150 g/dia do nascimento à cobertura.',
  'ref.ccs':
    'Referência: CCS do tanque abaixo de 750 mil células/mL é boa, de 750 mil a 1,5 milhão é intermediária e acima de 1,5 milhão é ruim [16]; o Brasil não tem limite legal de CCS para leite de cabra, e a Saanen do Capragene fica perto de 1,6 milhão [1]. A CBT vai até 500 mil UFC/mL pela IN 37/2000 [17, 19] e até 100 mil pelo padrão americano [20]. A IN 37 fixa os mínimos de 3,0% de gordura, 2,8% de proteína, 4,3% de lactose e 11,2% de sólidos totais [17, 18]; a lactose abaixo de 4,3% é comum nos rebanhos brasileiros [18]. Capragene, Saanen do Sudeste: 3,65% de gordura e 2,95% de proteína [1].',
};

export const REFERENCIAS: string[] = [
  'LÔBO, A. M. B. O. et al. Characterization of milk production and composition of four exotic goat breeds in Brazil. Small Ruminant Research, v. 153, p. 9–16, 2017.',
  'QUEIROZ, S. S. et al. Desempenho reprodutivo de caprinos das raças Alpina, Anglo-nubiana e Saanen dos rebanhos participantes do Capragene. Sobral: Embrapa Caprinos e Ovinos, 2011.',
  'MELO NETO, F. V. O. et al. Avaliação do tipo de nascimento em cabras das raças Alpina, Anglo-nubiana e Saanen do Capragene. Sobral: Embrapa Caprinos e Ovinos, 2011.',
  'NOGUEIRA, D. M. et al. Manejo reprodutivo. In: Produção de caprinos e ovinos no Semiárido. Petrolina: Embrapa Semiárido, 2011. cap. 16.',
  'SIMPLÍCIO, A. A.; SANTOS, D. O. Estação de monta x mercado de cordeiro e leite. In: I Simpósio de Caprinos e Ovinos da EV-UFMG. Belo Horizonte: Embrapa Caprinos e Ovinos, 2005.',
  'CHANVALLON, A. La physiologie de la reproduction caprine. Idele, Groupe Reproduction Caprine, 2012.',
  'COYRAL-CASTEL, S. et al. Évolution de la fertilité à l’IA chez les chèvres de 2004 à 2010. L’Essentiel, Idele, 2013.',
  'FONSECA, J. F. et al. Recent advances in goat artificial insemination in Brazil. Revista Brasileira de Reprodução Animal, v. 43, n. 2, p. 66–71, 2019.',
  'BALARO, M. F. A. et al. Reproductive seasonality in Saanen goats managed in southeast Brazil. Animal Reproduction, v. 13, n. 3, p. 620, 2016.',
  'HARDY, D. Raisonner le renouvellement du troupeau laitier caprin. Réussir La Chèvre, 2024.',
  'MEDEIROS, L. F. D.; VIEIRA, D. H.; FERREIRA, S. F. Estudo do crescimento de cabritos das raças Saanen, Parda Alemã e mestiços. Boletim de Indústria Animal, 2013.',
  'TODD, C. G. et al. Survival of replacement kids from birth to mating on commercial dairy goat farms in New Zealand. Journal of Dairy Science, v. 102, n. 10, p. 9382–9388, 2019.',
  'BALASOPOULOU, V. et al. Management and goat kid mortality on Southern German dairy goat farms. Berliner und Münchener Tierärztliche Wochenschrift, v. 135, p. 1–10, 2022.',
  'RATSEP, E. Kid mortality on Ontario goat farms. Tese (DVSc), University of Guelph, 2020.',
  'USDA-APHIS. Disease and mortality on U.S. goat operations (NAHMS Goat 2009). Fort Collins, 2012.',
  'KASKOUS, S.; FARSCHTSCHI, S.; PFAFFL, M. W. Physiological aspects of milk somatic cell count in small ruminants: a review. Dairy, v. 4, n. 1, p. 26–42, 2023.',
  'BRASIL. Ministério da Agricultura e do Abastecimento. Instrução Normativa nº 37, de 31 de outubro de 2000. Regulamento Técnico de Identidade e Qualidade de Leite de Cabra.',
  'SOUZA, V. et al. Contagem de células somáticas e composição do leite de cabra cru produzido no Cariri Paraibano e Sertão Pernambucano. Sobral: Embrapa Caprinos e Ovinos, 2022. (Comunicado Técnico 208).',
  'MAGALHÃES, A. C. M. Obtenção higiênica e parâmetros de qualidade do leite de cabra. Viçosa: UFV, 2005.',
  'ESTADOS UNIDOS. 7 CFR § 58.133: padrões de bactérias e células somáticas no leite cru (Pasteurized Milk Ordinance).',
  'FONSECA, I. F.; FONSECA, J. F. Inseminação artificial em tempo fixo em cabras acíclicas submetidas à indução de estro sincronizado. Sobral: Embrapa Caprinos e Ovinos, 2024.',
  'BASSUINO, D. M. et al. Causes of death in goats in Rio Grande do Sul state, Brazil: analysis of 322 cases (2000–2016). Pesquisa Veterinária Brasileira, v. 38, n. 11, 2018.',
];
