import type { Apresentacao, Logo } from '@/components/apresentacao/tipos';

/**
 * Plano de negócio 2027 em slides (/plano2027): serviços com IA para pequenos
 * negócios em Florianópolis inteira e São José, com e sem o Sebraetec.
 * Página pessoal, noindex, atrás da sessão do /adm.
 *
 * DE ONDE VÊM OS NÚMEROS
 * - Mercado, preços e segmentos: pesquisa de 02/12/2026 (sete frentes), com
 *   relatório em seabra-app-main/reports/Serviços com IA na Grande Florianópolis.md.
 * - Cenários: script cenarios2027.py da mesma data. Receita bruta, projeto
 *   contado no mês em que fecha. Premissas no slide "As premissas de cada cenário".
 *   Horas: R$ 180/h no projeto direto, R$ 130/h no Sebraetec, 10 h para implantar
 *   e 1,5 h por mês por cliente de serviço mensal, mais 20 h por mês de
 *   prospecção e administração.
 *
 * SEÇÕES
 * Cada `divisor` abre uma seção; a agenda se monta sozinha a partir deles.
 */

const SEABRA: Logo = {
  src: '/images/apresentacao-ovinos/logo-seabra-gerenciamento.png',
  alt: 'Seabra — Sistemas de Gerenciamento',
  largura: 1400,
  altura: 321,
};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const plano2027: Apresentacao = {
  titulo: 'Plano 2027',
  slides: [
    /* ── Abertura ─────────────────────────────────────────────────────── */
    {
      id: 'capa',
      tipo: 'capa',
      evento: 'Florianópolis e São José · 2027',
      titulo: 'Plano 2027',
      apresentador: 'Felipe Seabra',
      cargo: 'Serviços com IA para pequenos negócios',
      logo: SEABRA,
      foto: {
        src: '/images/plano2027/capa.png',
        alt: 'Barras crescentes: a receita acumulada de 2027 no cenário base',
        briefing: 'Gráfico de barras com a receita acumulada mês a mês no cenário base.',
      },
    },
    {
      id: 'ideia',
      tipo: 'topicos',
      titulo: 'A ideia em uma frase',
      lead: 'Usar o que eu já faço no Sistema Seabra para resolver o dia a dia dos pequenos negócios daqui.',
      itens: [
        {
          texto: 'Projetos pagam as contas do ano',
          detalhe: 'Sites, integrações, automações e sistemas sob medida',
        },
        {
          texto: 'Mensalidades viram renda que se repete',
          detalhe: 'Recepção no WhatsApp, presença no Google e manutenção',
        },
        {
          texto: 'O Sebraetec ajuda, mas o plano fica de pé sem ele',
          detalhe: 'Ele traz o cliente pronto e paga menos por hora',
        },
        {
          texto: 'O Sistema Seabra vai para o Brasil inteiro',
          detalhe: 'Marketing para todos os ruminantes, com microchips e leitores',
        },
      ],
    },
    { id: 'agenda', tipo: 'agenda', titulo: 'O caminho' },

    /* ── 01 De onde eu parto ──────────────────────────────────────────── */
    {
      id: 'd-parto',
      tipo: 'divisor',
      titulo: 'De onde eu parto',
      subtitulo: 'O que eu já sei fazer, já fiz e já tenho aberto.',
    },
    {
      id: 'tenho',
      tipo: 'colunas',
      titulo: 'O que eu já tenho na mão',
      colunas: [
        {
          titulo: 'Produto no ar',
          subtitulo: 'Sistema Seabra',
          itens: [
            'Aplicativo e web funcionando no campo',
            'Clientes pagando por assinatura e por boleto',
            'Painéis sob medida para fazendas',
          ],
        },
        {
          titulo: 'Ferramentas prontas',
          subtitulo: 'Servem para qualquer cliente',
          itens: [
            'Robô de WhatsApp',
            'Boleto, Pix e aviso de vencimento',
            'Importação de planilhas e relatórios',
            'Sites e apresentações',
          ],
        },
        {
          titulo: 'Portas abertas',
          subtitulo: 'Já conquistadas',
          itens: [
            'Credenciado no Sebraetec, com 24 fichas',
            'Empresa aberta desde 2023',
            'Nome feito no agro',
          ],
        },
      ],
    },
    {
      id: 'ia',
      tipo: 'topicos',
      titulo: 'O que mudou com a IA',
      lead: 'Sozinho, eu entrego hoje o que antes pedia uma equipe.',
      itens: [
        {
          texto: 'O custo da IA por tarefa é de centavos',
          detalhe: 'Ler um documento de 10 páginas custa cerca de R$ 0,01',
        },
        {
          texto: 'O site simples virou commodity',
          detalhe: 'Há construtor com IA a partir de R$ 4,90 por mês',
        },
        {
          texto: 'O valor foi para a integração e o suporte',
          detalhe: 'Ligar o WhatsApp, a cobrança e o sistema do cliente',
        },
        {
          texto: 'Sobra um vão entre a ferramenta pronta e a software house',
          detalhe: 'De um lado, R$ 300 por mês; do outro, equipe a partir de R$ 55 mil por mês',
        },
      ],
    },

    /* ── 02 O mercado aqui do lado ────────────────────────────────────── */
    {
      id: 'd-mercado',
      tipo: 'divisor',
      titulo: 'O mercado aqui do lado',
      subtitulo: 'Florianópolis inteira e São José.',
    },
    {
      id: 'tamanho',
      tipo: 'numeros',
      titulo: 'O tamanho das duas cidades',
      lead: 'Empresas ativas na base da Receita em novembro de 2026.',
      numeros: [
        {
          rotulo: 'Empresas ativas (CNPJs) nas duas cidades',
          valor: '222',
          unidade: 'mil',
          detalhe: '161 mil em Florianópolis e 61 mil em São José',
        },
        {
          rotulo: 'Microempreendedores (MEI)',
          valor: '106',
          unidade: 'mil',
          detalhe: 'Cerca de 72 mil em Florianópolis e 34 mil em São José',
        },
        {
          rotulo: 'Micro e pequenas empresas',
          valor: '88',
          unidade: 'mil',
          detalhe: '74 mil micro e 13,8 mil de pequeno porte',
        },
        {
          rotulo: 'Negócios que servem para mim',
          valor: '70',
          unidade: 'mil',
          detalhe: 'Estimativa minha: empresas com operação e MEI com ponto',
        },
      ],
    },
    {
      id: 'regioes',
      tipo: 'tabela',
      titulo: 'Onde as empresas estão',
      colunas: ['Região', 'CNPJs', 'Bairros que puxam'],
      linhas: [
        ['Centro e Itacorubi', '50,5 mil', 'Centro, Trindade, Itacorubi e Agronômica'],
        ['Norte da Ilha', '31,4 mil', 'Ingleses, com 13,2 mil, é o 2º bairro da cidade'],
        ['Sul e Leste da Ilha', '19,5 mil', 'Campeche, com 8,6 mil'],
        ['Continente', '17,9 mil', 'Os quatro maiores bairros do continente'],
        ['São José', '61,2 mil', 'Barreiros, Campinas, Serraria e Kobrasol'],
      ],
      nota: 'Soma dos 20 maiores bairros de Florianópolis por região; São José é a cidade inteira.',
    },
    {
      id: 'como-vende',
      tipo: 'topicos',
      titulo: 'Como o pequeno negócio vende hoje',
      lead: 'Ele já está no WhatsApp. O que falta é organizar. Pesquisas do Sebrae e da RD Station de 2026.',
      itens: [
        { texto: '82% vendem pelo WhatsApp', detalhe: 'Só 10% têm loja virtual própria' },
        { texto: '54% não têm CRM', detalhe: '62% não medem de onde vem a venda' },
        {
          texto: 'Metade já usa IA, mas só para post e texto',
          detalhe: 'A trava declarada é não saber aplicar no próprio negócio',
        },
        {
          texto: 'Em SC, 44,7% nunca treinaram a equipe em IA',
          detalhe: '65% nunca discutiram regras de uso',
        },
      ],
    },
    {
      id: 'segmentos',
      tipo: 'tabela',
      titulo: 'Por onde eu começo',
      colunas: ['Segmento', 'A dor', 'O que eu vendo'],
      linhas: [
        ['Veterinária e pet', 'Retorno, vacina e agenda de banho', 'Lembretes, agenda e plano próprio'],
        ['Odonto e estética', 'Falta e orçamento que não fecha', 'Confirmação, reativação e cobrança'],
        ['Temporada', 'Estrangeiro fora de hora', 'Atendimento em 3 idiomas e reservas'],
        ['Imobiliárias', 'Interessado sem resposta', 'Resposta na hora e cobrança de aluguel'],
        ['Contabilidade', 'Documentos e reforma tributária', 'Coleta de documentos e integrações'],
      ],
      nota: 'Ordem pela pesquisa: dor medida, dinheiro para pagar e porta que eu consigo abrir.',
    },
    {
      id: 'depois',
      tipo: 'topicos',
      titulo: 'O que fica para depois',
      itens: [
        {
          texto: 'Restaurantes e varejo de bairro',
          detalhe: 'Margem apertada e muito suporte para pouco dinheiro',
        },
        { texto: 'Advocacia', detalhe: 'A OAB veda captação, e o sistema líder já tem IA' },
        {
          texto: 'Consultório médico da ilha',
          detalhe: 'É onde estão todos os concorrentes e a regra mais pesada',
        },
        {
          texto: 'Vender hora para empresa de tecnologia',
          detalhe: 'Dá caixa, mas não constrói nada',
        },
      ],
    },

    /* ── 03 O que eu posso vender ─────────────────────────────────────── */
    {
      id: 'd-vender',
      tipo: 'divisor',
      titulo: 'O que eu posso vender',
      subtitulo: 'Tudo o que já faço no Sistema Seabra, aberto para qualquer negócio.',
    },
    {
      id: 'catalogo-1',
      tipo: 'colunas',
      titulo: 'Presença, atendimento e cobrança',
      colunas: [
        {
          titulo: 'Presença e vendas',
          subtitulo: 'Ser achado e fechar',
          itens: [
            'Site com agendamento e área do cliente',
            'Perfil no Google e avaliações',
            'Anúncio com clique para o WhatsApp',
            'Funil de vendas e CRM',
          ],
        },
        {
          titulo: 'WhatsApp',
          subtitulo: 'Recepção que não dorme',
          itens: [
            'Atendente com IA no número oficial',
            'Agendamento e lembrete',
            'Triagem de quem chega',
            'Passa para uma pessoa quando precisa',
          ],
        },
        {
          titulo: 'Cobrança e nota',
          subtitulo: 'Dinheiro entrando sozinho',
          itens: [
            'Boleto e Pix com aviso de vencimento',
            'Pix Automático para mensalidade',
            'Nota fiscal no padrão nacional',
            'Baixa automática no caixa',
          ],
        },
      ],
    },
    {
      id: 'catalogo-2',
      tipo: 'colunas',
      titulo: 'Integrações, sistemas e IA',
      colunas: [
        {
          titulo: 'Conexões',
          subtitulo: 'Um sistema fala com o outro',
          itens: [
            'Banco e cobrança ligados ao ERP',
            'Planilha virando sistema',
            'Automação de rotinas repetidas',
            'Painel com os números do negócio',
          ],
        },
        {
          titulo: 'Sob medida',
          subtitulo: 'O que não existe pronto',
          itens: [
            'Sistema web e aplicativo',
            'Portal do cliente',
            'Ordem de serviço e estoque',
            'Manutenção mensal',
          ],
        },
        {
          titulo: 'IA aplicada',
          subtitulo: 'Ensinar e implantar',
          itens: [
            'Diagnóstico do negócio',
            'Treinamento da equipe',
            'Leitura automática de documentos',
            'Gerador de orçamentos e relatórios',
          ],
        },
      ],
    },
    {
      id: 'precos',
      tipo: 'tabela',
      titulo: 'Quanto o mercado paga',
      colunas: ['Serviço', 'Para implantar', 'Por mês'],
      linhas: [
        ['Site com módulos', 'R$ 2,5 mil a R$ 7 mil', 'R$ 150 a R$ 800'],
        ['WhatsApp com IA', 'R$ 500 a R$ 3,5 mil', 'R$ 300 a R$ 1.500'],
        ['Google e anúncios', 'R$ 500 a R$ 3 mil', 'R$ 500 a R$ 4 mil'],
        ['Automações', 'R$ 300 a R$ 1,5 mil por fluxo', 'R$ 200 a R$ 900'],
        ['Agente de IA', 'R$ 3 mil a R$ 15 mil', 'R$ 500 a R$ 3 mil'],
        ['Sistema sob medida', 'R$ 8 mil a R$ 100 mil', 'R$ 3 mil a R$ 8 mil'],
      ],
      nota: 'Faixas publicadas em 2026, quase todas por quem vende o serviço.',
    },
    {
      id: 'commodity',
      tipo: 'colunas',
      titulo: 'O que perdeu preço e o que segura',
      colunas: [
        {
          titulo: 'Perdeu preço',
          subtitulo: 'A ferramenta pronta faz',
          itens: [
            'Site simples de modelo pronto',
            'Resposta automática de avaliações, a R$ 39 por mês',
            'Pacote básico de posts',
            'Ata de reunião e imagem com IA',
          ],
        },
        {
          titulo: 'Segura preço',
          subtitulo: 'Pede alguém que entenda',
          itens: [
            'O que liga os sistemas do cliente',
            'O que roda todo mês com acompanhamento',
            'O que mexe com cobrança e nota fiscal',
            'O que exige conhecer o negócio',
          ],
        },
      ],
    },
    {
      id: 'ofertas',
      tipo: 'topicos',
      titulo: 'Quatro ofertas para abrir a porta',
      lead: 'Meus preços de partida, dentro das faixas do mercado.',
      estilo: 'numerado',
      itens: [
        { texto: 'Recepção no WhatsApp', detalhe: 'R$ 1.500 para implantar e R$ 400 por mês' },
        { texto: 'Presença local', detalhe: 'Site, Google e avaliações, de R$ 300 a R$ 600 por mês' },
        { texto: 'Diagnóstico com IA', detalhe: 'De R$ 1,5 mil a R$ 3 mil, e dele sai o projeto' },
        {
          texto: 'O pacote de R$ 39,90 continua',
          detalhe: 'É a entrada para oficinas, salões e comércio de bairro',
        },
      ],
    },

    /* ── 04 Com e sem o Sebraetec ─────────────────────────────────────── */
    {
      id: 'd-sebraetec',
      tipo: 'divisor',
      titulo: 'Com e sem o Sebraetec',
      subtitulo: 'Ele é uma porta a mais, não a base do plano.',
    },
    {
      id: 'sebraetec-fluxo',
      tipo: 'fluxo',
      titulo: 'Como o Sebraetec funciona em SC',
      passos: [
        { titulo: 'O cliente pede', detalhe: 'Na agência do Sebrae/SC', icone: 'grupo' },
        { titulo: 'O Sebrae abre a demanda', detalhe: 'E avisa os credenciados por e-mail', icone: 'ficha' },
        { titulo: 'Eu mando a proposta', detalhe: 'Em até 5 dias úteis', icone: 'calendario' },
        { titulo: 'O menor preço leva o subsídio', detalhe: 'É uma licitação', icone: 'balanca' },
        { titulo: 'Eu entrego e recebo', detalhe: 'Em pelo menos 2 parcelas', icone: 'selo' },
      ],
    },
    {
      id: 'sebraetec-regras',
      tipo: 'colunas',
      titulo: 'O que ele dá e o que ele não deixa',
      colunas: [
        {
          titulo: 'O que ele me dá',
          itens: [
            'Cliente que chega sem eu prospectar',
            'Subsídio para o cliente (o site anuncia até 50%)',
            'Quem me paga é o Sebrae/SC',
            'Nota e reputação a cada entrega',
          ],
        },
        {
          titulo: 'O que ele não deixa',
          itens: [
            'Oferecer o programa ao cliente',
            'Vender o meu sistema ou mensalidade dentro do projeto',
            'Cobrar qualquer valor por fora',
            'Usar o que vi no cliente para vender depois',
          ],
        },
      ],
    },
    {
      id: 'direto-x-sebraetec',
      tipo: 'tabela',
      titulo: 'Com as mesmas horas, o que muda',
      colunas: ['', 'Projeto direto', 'Pelo Sebraetec'],
      linhas: [
        ['Quem traz o cliente', 'Eu, por indicação e visita', 'O Sebrae/SC, pelo sistema'],
        ['Quanto paga por hora', 'Cerca de R$ 180', 'Cerca de R$ 130'],
        ['Mensalidade depois', 'Sim, em contrato à parte', 'Não, termina na entrega'],
        ['O risco', 'Ficar sem projeto', 'Perder a disputa de preço'],
      ],
      nota: 'O Sebraetec vale para encher as horas vagas, não para trocar o projeto direto.',
    },

    /* ── 05 Quanto dá em 2027 ─────────────────────────────────────────── */
    {
      id: 'd-quanto',
      tipo: 'divisor',
      titulo: 'Quanto dá em 2027',
      subtitulo: 'Três cenários, com e sem o Sebraetec. Receita bruta, antes dos impostos.',
    },
    {
      id: 'premissas',
      tipo: 'tabela',
      titulo: 'As premissas de cada cenário',
      colunas: ['No ano', 'Conservador', 'Base', 'Otimista'],
      linhas: [
        ['Projetos diretos', '4 de R$ 4 mil', '10 de R$ 5 mil', '18 de R$ 6 mil'],
        ['Sistemas sob medida', '1 de R$ 15 mil', '3 de R$ 20 mil', '5 de R$ 30 mil'],
        ['Serviço mensal', '5 clientes novos', '12 clientes novos', '20 clientes novos'],
        ['Pacote de R$ 39,90', '3 vendas por mês', '7 vendas por mês', '12 vendas por mês'],
        ['Projetos Sebraetec', '3 de R$ 5 mil', '8 de R$ 7 mil', '15 de R$ 9 mil'],
      ],
      nota: 'Serviço mensal a R$ 400, com R$ 1.500 de implantação. No base e no otimista, a manutenção de sistema entra em setembro.',
    },
    {
      id: 'base',
      tipo: 'numeros',
      titulo: 'O cenário base',
      lead: 'O que eu considero provável.',
      numeros: [
        {
          rotulo: 'Sem o Sebraetec, em 2027',
          valor: '179',
          unidade: 'mil reais',
          detalhe: '109 horas por mês',
        },
        {
          rotulo: 'Com o Sebraetec, em 2027',
          valor: '235',
          unidade: 'mil reais',
          detalhe: '145 horas por mês',
        },
        {
          rotulo: 'Renda que se repete, em dezembro',
          valor: '10,2',
          unidade: 'mil/mês',
          detalhe: '54 do pacote, 10 mensais e 2 manutenções',
        },
      ],
    },
    {
      id: 'mes-a-mes',
      tipo: 'grafico',
      titulo: 'Mês a mês no cenário base',
      lead: 'Os picos são os sistemas sob medida; o chão sobe com as mensalidades.',
      rotulos: MESES,
      unidade: 'R$ mil',
      paineis: [
        {
          titulo: 'Sem o Sebraetec',
          valores: [0, 5, 27.3, 8, 8.7, 29.4, 10.1, 10.7, 35.3, 15.9, 16.4, 12],
        },
        {
          titulo: 'Com o Sebraetec',
          valores: [0, 12, 34.3, 8, 15.7, 36.4, 17.1, 17.7, 35.3, 22.9, 23.4, 12],
        },
      ],
      ilustrativo: true,
    },
    {
      id: 'cenarios',
      tipo: 'tabela',
      titulo: 'Os três cenários',
      colunas: ['Em 2027', 'Conservador', 'Base', 'Otimista'],
      linhas: [
        ['Sem o Sebraetec', 'R$ 53 mil', 'R$ 179 mil', 'R$ 396 mil'],
        ['Com o Sebraetec', 'R$ 68 mil', 'R$ 235 mil', 'R$ 531 mil'],
        ['Renda mensal em dezembro', 'R$ 2,5 mil', 'R$ 10,2 mil', 'R$ 22,8 mil'],
        ['Horas por mês, sem e com', '47 e 57', '109 e 145', '215 e 301'],
      ],
      nota: 'Receita bruta. O Simples começa em 6% ou em 15,5%, conforme o anexo que o contador confirmar.',
    },
    {
      id: 'cautelosa',
      tipo: 'numeros',
      titulo: 'A conta mais cautelosa',
      lead: 'O relatório da pesquisa refez o cenário base com menos projetos e teto de 130 horas por mês.',
      numeros: [
        {
          rotulo: 'Sem o Sebraetec, em 2027',
          valor: '147',
          unidade: 'mil reais',
          detalhe: '103 horas por mês',
        },
        {
          rotulo: 'Com o Sebraetec, em 2027',
          valor: '182',
          unidade: 'mil reais',
          detalhe: '125 horas por mês',
        },
        {
          rotulo: 'Renda que se repete, em dezembro',
          valor: '11,2',
          unidade: 'mil/mês',
          detalhe: '8 mensais de R$ 900 e 100 do pacote',
        },
      ],
    },
    {
      id: 'horas',
      tipo: 'topicos',
      titulo: 'O limite são as minhas horas',
      lead: 'Um mês cheio de trabalho tem cerca de 160 horas, e o Sistema Seabra continua.',
      itens: [
        {
          texto: 'O base sem o Sebraetec cabe: 109 horas por mês',
          detalhe: 'Pouco mais de meio mês de trabalho',
        },
        {
          texto: 'O base com o Sebraetec aperta: 145 horas por mês',
          detalhe: 'Só cabe se ele entrar no lugar de projeto direto que não veio',
        },
        {
          texto: 'O otimista não cabe em mim: de 215 a 301 horas',
          detalhe: 'Pede um segundo desenvolvedor, pago por entrega',
        },
      ],
    },
    {
      id: 'comparacao',
      tipo: 'numeros',
      titulo: 'A comparação que importa',
      lead: 'Quanto ganha, em média, um programador contratado como PJ em Santa Catarina.',
      numeros: [
        {
          rotulo: 'PJ em SC, média de 2026',
          valor: '134',
          unidade: 'mil/ano',
          detalhe: 'R$ 11.167 por mês, em pesquisa com 17 mil programadores',
        },
        {
          rotulo: 'Base sem o Sebraetec',
          valor: '179',
          unidade: 'mil/ano',
          detalhe: 'Bruto, e o Sistema Seabra fica fora desta conta',
        },
        {
          rotulo: 'O que já entra em 2028',
          valor: '122',
          unidade: 'mil/ano',
          detalhe: 'Os R$ 10,2 mil por mês de dezembro, se ninguém cancelar',
        },
      ],
    },

    /* ── 06 O Sistema Seabra no Brasil inteiro ────────────────────────── */
    {
      id: 'd-sistema',
      tipo: 'divisor',
      titulo: 'O Sistema Seabra no Brasil inteiro',
      subtitulo: 'Marketing para todos os ruminantes, com os microchips e leitores junto.',
    },
    {
      id: 'provado',
      tipo: 'numeros',
      titulo: 'O que o sistema já provou em 2026',
      lead: 'Contagem do próprio sistema em 02/12/2026.',
      numeros: [
        {
          rotulo: 'Animais no sistema',
          valor: '56,8',
          unidade: 'mil',
          detalhe: '34 mil bovinos, 14 mil ovinos, 9 mil caprinos',
        },
        {
          rotulo: 'Fazendas com rebanho',
          valor: '46',
          unidade: 'fazendas',
          detalhe: 'Pequenos ruminantes e bovinos de corte',
        },
        {
          rotulo: 'Assinaturas ativas',
          valor: '37',
          unidade: 'ativas',
          detalhe: '29 de pequenos ruminantes e 8 de bovinos',
        },
      ],
    },
    {
      id: 'brasil',
      tipo: 'numeros',
      titulo: 'O tamanho do Brasil',
      lead: 'Rebanho de 2025, pelo IBGE. Quase todo caprino e três quartos dos ovinos estão no Nordeste.',
      numeros: [
        {
          rotulo: 'Bovinos, de corte e de leite',
          valor: '234',
          unidade: 'milhões',
          detalhe: '36,7 bilhões de litros de leite',
        },
        {
          rotulo: 'Ovinos',
          valor: '22,3',
          unidade: 'milhões',
          detalhe: '76% no Nordeste',
        },
        {
          rotulo: 'Caprinos',
          valor: '13,5',
          unidade: 'milhões',
          detalhe: '97% no Nordeste',
        },
      ],
    },
    {
      id: 'publicos',
      tipo: 'tabela',
      titulo: 'Um sistema, quatro públicos',
      colunas: ['Público', 'Onde está o rebanho', 'O que eu mostro primeiro'],
      linhas: [
        ['Caprinos', 'Nordeste e Sudeste', 'Controle leiteiro e genealogia'],
        ['Ovinos', 'Nordeste e Rio Grande do Sul', 'Peso, ganho e desmame'],
        ['Bovinos de corte', 'Centro-Oeste, Norte e Minas', 'Manejo, pesagem e ganho por lote'],
        ['Vaca leiteira', 'Minas, Sul e Goiás', 'Controle leiteiro e reprodução'],
      ],
      nota: 'A vaca leiteira entra no sistema em 2027. Os microchips e leitores servem aos quatro públicos.',
    },
    {
      id: 'diagnostico',
      tipo: 'topicos',
      titulo: 'Por que eu não chego em gente nova',
      itens: [
        {
          texto: 'O Instagram fala com quem já me segue',
          detalhe: 'São 1.900 seguidores; o Reel de propaganda de outubro não passou de 10 visualizações',
        },
        {
          texto: 'O produtor procura orientação técnica em vídeo',
          detalhe: 'Em 2025, 61% usavam o YouTube para isso e 96% decidiam negócio pelo WhatsApp',
        },
        {
          texto: 'O site não mostra o preço da assinatura',
          detalhe: 'Quem chega pelo vídeo precisa ver o preço e testar sem falar comigo',
        },
        {
          texto: 'Em 2026 o esforço foi para o produto',
          detalhe: 'O sistema está provado no campo; agora falta mostrar',
        },
      ],
    },
    {
      id: 'conteudo',
      tipo: 'colunas',
      titulo: 'O plano de conteúdo',
      colunas: [
        {
          titulo: 'Instagram',
          subtitulo: '1 Reel de dica por dia',
          itens: [
            'Gancho em 1 segundo e 3 passos',
            'Imagem de campo, de 15 a 20 segundos',
            'Fecho pedindo para salvar e enviar',
            'Anúncio só no Reel que já rendeu sozinho',
          ],
        },
        {
          titulo: 'YouTube',
          subtitulo: '1 vídeo por semana',
          itens: [
            'Manejo explicado por veterinário',
            'O sistema aparece resolvendo o problema',
            'Título com a pergunta que o produtor digita',
            'Cada vídeo vira 3 ou 4 Reels',
          ],
        },
        {
          titulo: 'WhatsApp',
          subtitulo: 'Onde a venda fecha',
          itens: [
            'Todo vídeo leva para a conversa',
            'Demonstração de 15 minutos por chamada',
            'Plano grátis para começar a usar',
            'Aviso antes do vencimento, que já roda',
          ],
        },
      ],
    },
    {
      id: 'semana',
      tipo: 'tabela',
      titulo: 'A semana de conteúdo',
      colunas: ['Dia', 'Público', 'Exemplo de tema'],
      linhas: [
        ['Segunda', 'Caprinos', 'Qual cabra dá lucro? Três anotações'],
        ['Terça', 'Ovinos', 'Cordeiro nasceu fraco: o que fazer'],
        ['Quarta', 'Bovinos de corte', 'Quanto o lote ganhou de peso no mês'],
        ['Quinta', 'Vaca leiteira', 'Quanto custa produzir 1 litro de leite'],
        ['Sexta', 'Identificação', 'Brinco eletrônico: vale a pena?'],
      ],
      nota: 'Toda dica técnica passa por mim antes de publicar. No sábado, o vídeo mais longo do YouTube.',
    },
    {
      id: 'chips',
      tipo: 'topicos',
      titulo: 'Microchips e leitores',
      itens: [
        {
          texto: 'O catálogo já está no site',
          detalhe: 'Microchip a R$ 8,60, leitor de mão a R$ 280 e leitor bastão a R$ 4.950',
        },
        {
          texto: 'A identificação do boi vira obrigação aos poucos',
          detalhe: 'Em 2027 para fêmeas vacinadas contra brucelose; até 2032 para todo o rebanho',
        },
        {
          texto: 'A regra do boi pede brinco ou botton eletrônico',
          detalhe: 'Falta conferir se o leitor e o catálogo atendem a esse padrão',
        },
        {
          texto: 'O leitor abre a porta do sistema',
          detalhe: 'Quem lê o animal precisa de um lugar para guardar a leitura',
        },
        {
          texto: 'Prospecção por quem já reúne os produtores',
          detalhe: 'Associações de raça, leilões, lojas agropecuárias e veterinários de campo',
        },
      ],
    },
    {
      id: 'valor-cliente',
      tipo: 'numeros',
      titulo: 'Quanto vale cada cliente novo',
      lead: 'Dez fazendas novas de boi somam R$ 44 mil por ano; dez assinaturas Pro, R$ 18 mil.',
      numeros: [
        {
          rotulo: 'Boi, até 3 fazendas',
          valor: '4,4',
          unidade: 'mil/ano',
          detalhe: 'R$ 370 por mês; R$ 3.774 na anuidade',
        },
        {
          rotulo: 'Pro de pequenos ruminantes',
          valor: '1,8',
          unidade: 'mil/ano',
          detalhe: 'R$ 150 por mês; R$ 1.530 no plano anual',
        },
        {
          rotulo: 'Leitor de mão e 100 microchips',
          valor: '1,1',
          unidade: 'mil reais',
          detalhe: 'Venda única, que abre a conversa',
        },
      ],
    },
    {
      id: 'marketing-90',
      tipo: 'topicos',
      titulo: 'Os primeiros 90 dias do marketing',
      estilo: 'passos',
      itens: [
        {
          texto: 'Chamar de volta as 13 assinaturas vencidas',
          detalhe: 'Mensagem pessoal no WhatsApp, antes de qualquer anúncio',
        },
        {
          texto: 'Pôr o preço e o plano grátis no site',
          detalhe: 'Para o vídeo ter para onde mandar o produtor',
        },
        {
          texto: 'Gravar 3 telas do sistema e 3 falas minhas',
          detalhe: 'É o material que falta para um mês de Reels',
        },
        {
          texto: 'Publicar 1 Reel por dia e 1 vídeo por semana',
          detalhe: 'Medir alcance fora dos seguidores, conversas e testes',
        },
        {
          texto: 'Montar a lista de prospecção dos leitores',
          detalhe: 'Associações, leilões, lojas agropecuárias e veterinários',
        },
      ],
    },

    /* ── 07 Como eu começo ────────────────────────────────────────────── */
    {
      id: 'd-comeco',
      tipo: 'divisor',
      titulo: 'Como eu começo',
      subtitulo: 'O calendário, os primeiros passos e os riscos.',
    },
    {
      id: 'calendario',
      tipo: 'timeline',
      titulo: 'O ano de 2027',
      etapas: [
        { marco: 'Dez–fev', titulo: 'Preparar', detalhe: 'Ofertas, contrato e os primeiros casos' },
        {
          marco: 'Mar–jun',
          titulo: 'Veterinária, odontologia e estética',
          detalhe: 'Primeiros clientes de serviço mensal',
        },
        { marco: 'Jul', titulo: 'Pós-venda', detalhe: 'Ajustar o que não funcionou' },
        {
          marco: 'Ago–nov',
          titulo: 'Temporada e pousadas',
          detalhe: 'Atendimento em 3 idiomas pronto antes do verão',
        },
        { marco: 'Dez', titulo: 'Fechar o ano', detalhe: 'Medir e decidir 2028' },
      ],
      destaque: 1,
      nota: 'Imobiliárias e projetos sob medida correm o ano inteiro. O Sebraetec entra quando a demanda aparecer.',
    },
    {
      id: 'noventa-dias',
      tipo: 'topicos',
      titulo: 'Os primeiros 90 dias',
      estilo: 'passos',
      itens: [
        {
          texto: 'Fechar o balanço de 2026 com o contador',
          detalhe: 'Confirma o anexo do Simples e abre o edital da FAPESC',
        },
        {
          texto: 'Montar as quatro ofertas com preço e contrato',
          detalhe: 'Com a cláusula de quem é dono do código e dos dados',
        },
        {
          texto: 'Pedir a verificação da empresa na Meta',
          detalhe: 'Para atender no número oficial do WhatsApp do cliente',
        },
        {
          texto: 'Fazer dois casos a preço de custo',
          detalhe: 'Uma veterinária e um consultório, para ter o que mostrar',
        },
        {
          texto: 'Cadastrar o meu CPF como consultor no Sebraetec',
          detalhe: 'E responder toda demanda dentro dos 5 dias úteis',
        },
      ],
    },
    {
      id: 'riscos',
      tipo: 'tabela',
      titulo: 'Os riscos e como eu reduzo',
      colunas: ['Risco', 'O que acontece', 'Como eu reduzo'],
      linhas: [
        ['Número bloqueado', 'A Meta restringe o WhatsApp do cliente', 'Só número oficial e só quem deu o contato'],
        ['Robô responde errado', 'O cliente responde pelo erro', 'Assunto limitado e passagem para uma pessoa'],
        ['Dado sensível', 'Clínica guarda dado de saúde', 'Contrato dizendo quem é dono do dado'],
        ['Depender de um canal', 'O Sebraetec ou um cliente grande some', 'Três fontes de receita'],
        ['Faltar hora', 'O projeto atrasa e a nota cai', 'Parceiro pago por entrega'],
      ],
    },
    {
      id: 'decidir',
      tipo: 'topicos',
      titulo: 'O que eu preciso decidir',
      estilo: 'numerado',
      itens: [
        {
          texto: 'Quantas horas por mês eu separo para esta frente',
          detalhe: 'O cenário base pede de 109 a 145',
        },
        {
          texto: 'Por qual segmento eu começo',
          detalhe: 'A pesquisa aponta veterinária e pet, pela minha formação',
        },
        {
          texto: 'Se o pacote de R$ 39,90 continua na rua em 2027',
          detalhe: 'Ele rende R$ 11 mil no ano e toma tempo de visita',
        },
        {
          texto: 'Quantas horas por semana vão para o marketing',
          detalhe: 'Gravar, publicar e responder disputam as mesmas horas',
        },
        {
          texto: 'Quando eu chamo um segundo desenvolvedor',
          detalhe: 'Antes de fechar trabalho que passe das minhas horas',
        },
      ],
    },
    {
      id: 'chegar',
      tipo: 'topicos',
      titulo: 'Onde eu consigo chegar em 2027',
      lead: 'O primeiro valor de cada linha é sem o Sebraetec; o segundo, com.',
      itens: [
        { texto: 'Pé no chão: de R$ 53 mil a R$ 68 mil' },
        {
          texto: 'Provável: de R$ 179 mil a R$ 235 mil',
          detalhe: 'E 2028 começa com R$ 10 mil por mês que se repetem',
        },
        {
          texto: 'Na conta mais cautelosa: de R$ 147 mil a R$ 182 mil',
          detalhe: 'O mesmo cenário, com menos projetos e 8 clientes mensais',
        },
        {
          texto: 'Se tudo andar: de R$ 396 mil a R$ 531 mil',
          detalhe: 'Com ajuda, porque não cabe nas minhas horas',
        },
      ],
    },
  ],
};
