/**
 * Tipos do serviço /olx (painel do cliente, área do administrador e extensão do Chrome). Só tipos e a
 * configuração padrão, sem import de runtime.
 */

export type Vendedor = 'particular' | 'profissional' | null;

/** O que o robô lê de um card da busca. */
export interface Anuncio {
  id: string;
  url: string;
  titulo: string;
  preco: number | null;
  km: number | null;
  ano: number | null;
  cidade: string;
  patrocinado: boolean;
  /** Quando foi publicado (ms), lido de "Hoje, 13:48" / "27 nov, 13:48". null se não deu para ler. */
  publicadoEm: number | null;
  vendedor: Vendedor;
}

/** Exigências do anúncio para a mensagem ser enviada. null/vazio = sem exigência. */
export interface Regras {
  precoMin: number | null;
  precoMax: number | null;
  anoMin: number | null;
  anoMax: number | null;
  kmMax: number | null;
  /** Todas precisam aparecer no título. */
  palavrasObrigatorias: string[];
  /** Qualquer uma no título descarta o anúncio. */
  palavrasProibidas: string[];
  ignorarPatrocinados: boolean;
  /** Só anúncios publicados há no máximo N dias. */
  idadeMaxDias: number | null;
  apenasParticular: boolean;
  /** Só anúncios destas cidades (o começo da linha "Cidade, Bairro" do card). Vazio = qualquer uma. */
  cidades: string[];
}

export type CategoriaOlx = 'carros' | 'motos' | 'caminhoes' | 'imoveis' | 'todas';
export type NegocioImovel = 'venda' | 'aluguel';
export type TipoImovel = 'apartamentos' | 'casas' | 'todos';

export interface Municipio {
  /** Sigla do estado, minúscula. */
  uf: string;
  /** Nome como no IBGE ("Balneário Camboriú"). */
  nome: string;
}

export interface ModeloCarro {
  marca: string;
  modelo: string;
}

/** Busca montada pelos campos do painel; os endereços da OLX saem daqui (ver busca-url.ts). */
export interface FiltrosBusca {
  categoria: CategoriaOlx;
  /** Estados (siglas minúsculas). Vazio = o Brasil inteiro. Estado sem município escolhido vai inteiro. */
  ufs: string[];
  /** Municípios escolhidos: cada um tem o seu endereço na OLX ("/estado-sc/joinville"). */
  municipios: Municipio[];
  /** O que se digitaria na caixa de busca da OLX ("hilux", "vara de pesca", "frente mar"). */
  termo: string;
  /** Carros: marcas como a OLX escreve no endereço ("toyota"). Vazio = todas. */
  marcas: string[];
  /** Carros: modelos escolhidos ("toyota" + "hilux"). Marca marcada sem modelo vai inteira. */
  modelos: ModeloCarro[];
  /** Imóveis. */
  negocio: NegocioImovel;
  tipoImovel: TipoImovel;
}

export interface Busca {
  id: string;
  nome: string;
  ativa: boolean;
  /** Preenchido quando a busca foi montada pelos campos; null quando o endereço foi colado. */
  montada: FiltrosBusca | null;
  /** Primeiro endereço da busca na OLX (gerado a partir de `montada` ou colado pelo cliente). */
  url: string;
  /** Todos os endereços (um por estado escolhido). Calculado no servidor; colado = só `url`. */
  urls: string[];
  maxPaginas: number;
  regras: Regras;
  /** Se vazio, usa as mensagens padrão. */
  mensagens: string[];
}

/**
 * Horário de Brasília. Cliente novo começa em 7h–17h; cada um escolhe a janela que quiser dentro do dia
 * inteiro (0h–24h).
 */
export const HORA_PADRAO_INICIO = 7;
export const HORA_PADRAO_FIM = 17;
export const HORA_MIN = 0;
export const HORA_MAX = 24;

export interface Ritmo {
  /** Hora local (Brasília) em que o robô começa / para de trabalhar (dentro de 0h–24h). */
  horaInicio: number;
  horaFim: number;
  /** 0 = domingo … 6 = sábado. */
  diasSemana: number[];
  maxPorDia: number;
  maxPorHora: number;
  intervaloMinSeg: number;
  intervaloMaxSeg: number;
}

export interface Config {
  versao: 1;
  /** Chave geral: com true o robô não envia nada e só observa. */
  pausado: boolean;
  /** Com true o robô faz tudo, menos apertar "enviar": só registra o que enviaria. Começa ligado. */
  modoSimulado: boolean;
  buscas: Busca[];
  mensagensPadrao: string[];
  ritmo: Ritmo;
  monitoramento: {
    /** Depois de tantos dias sem resposta, o anúncio vira "descartado" e deixa de ser olhado. */
    diasMonitorar: number;
    verificarACadaMin: number;
    /** De quanto em quanto tempo cada busca é relida. */
    buscarACadaMin: number;
  };
  /**
   * Configuração guiada do primeiro acesso: a tela em que a pessoa parou (0 a TELAS_INICIO - 1), quando terminou as
   * telas da configuração (enquanto não termina, o robô não trabalha: a busca pode estar pela metade) e quando
   * terminou as telas que acompanham a primeira busca, o ensaio e o primeiro envio (até lá o painel volta para elas).
   */
  inicio: { passo: number; concluidoEm: number | null; acompanhadoEm: number | null };
}

/** Quantas telas tem a configuração guiada. */
export const TELAS_INICIO = 10;
/** As primeiras telas montam a busca; o robô só trabalha depois delas. As outras acompanham a busca, o ensaio e o envio. */
export const TELAS_CONFIGURACAO = 7;

/** Senha do cliente: 6 caracteres ou mais (o administrador pode escolher uma simples para quem é próximo). */
export const MIN_SENHA = 6;

export type StatusLead = 'fila' | 'enviado' | 'respondeu' | 'descartado' | 'ignorado' | 'erro';

export interface Lead {
  id: string;
  url: string;
  titulo: string;
  preco: number | null;
  cidade: string;
  buscaId: string;
  status: StatusLead;
  /** Por que foi ignorado/descartado/deu erro. */
  motivo: string | null;
  encontradoEm: number;
  enviadoEm: number | null;
  respondeuEm: number | null;
  ultimaVerificacaoEm: number | null;
  mensagem: string | null;
  tentativas: number;
  /** Enviado de verdade (false = só simulado). */
  real: boolean;
  /** O que o robô leu como resposta do vendedor (quem e o quê), para conferir no painel. */
  resposta?: { autor: string; texto: string } | null;
  /** Voltou para "enviado" para o robô ler de novo; se a resposta se confirmar, não avisa outra vez. */
  reconferir?: boolean;
}

export type SessaoOlx = 'ok' | 'expirada' | 'verificacao' | 'desconhecida';

/** Escrito pela extensão (via rotas /olx/api/ext); o painel só lê. */
export interface EstadoRobo {
  ultimaExecucao: number | null;
  ultimaAcao: string | null;
  sessao: SessaoOlx;
  ultimoErro: string | null;
  /** Instantes (ms) dos envios reais, para o teto por dia/hora. */
  envios: number[];
  /** O robô só envia depois deste instante (intervalo aleatório entre envios). */
  proximoEnvioApos: number;
  /** Última leitura de cada busca (por id) e do chat. */
  ultimaBuscaEm: Record<string, number>;
  /** Quantas rodadas cada busca já fez: com muitos lugares, cada rodada lê a vez seguinte deles (tarefa.ts). */
  giroBusca: Record<string, number>;
  ultimoMonitorEm: number;
  /** Pausa automática (ms) depois de bloqueio ou pedido de verificação da OLX. */
  pausadoAte: number;
  /** Última vez que a extensão falou com o painel. */
  extensaoVistaEm: number | null;
  /** Versão da extensão que falou por último. */
  extensaoVersao: string | null;
  /** Placar da última rodada de cada busca (por id): o painel mostra ao cliente o quanto o robô leu. */
  leituras: Record<string, LeituraBusca>;
  /** Envios que falharam em seguida (zera quando um sai). Com 3 ou mais, o robô espera uma hora entre as tentativas. */
  falhasEnvio?: { seguidas: number; motivo: string; em: number } | null;
}

/** Com tantas falhas de envio seguidas o defeito é da página ou da extensão, não do anúncio: o robô desacelera e avisa. */
export const FALHAS_ENVIO_SEGUIDAS = 3;

/** Uma rodada de busca somada página a página (a extensão manda cada página lida separada). */
export interface LeituraBusca {
  /** Quando chegou a última página da rodada. */
  em: number;
  /** Anúncios lidos em cada página, na ordem. */
  porPagina: number[];
  /** Anúncios lidos (cards entendidos) na rodada. */
  lidos: number;
  /** Cards que a leitura não entendeu (sem link ou sem título). */
  ilegiveis: number;
  /** Cards da vitrine "Você pode gostar de…" (fora da busca): ignorados, só contados. */
  sugestoes: number;
  /** Até 3 cards que a leitura não entendeu, como vieram (endereço sem parâmetros, tamanho, começo do texto). */
  amostrasIlegiveis?: string[];
  /** De outra cidade que a OLX misturou na página: nem entram na lista. */
  foraDoLugar: number;
  /** Já estavam na lista de rodadas anteriores. */
  jaConhecidos: number;
  /** Entraram agora: prontos para enviar + ignorados. */
  novos: number;
  /** Dos novos, os que passaram nas regras. */
  prontos: number;
}

export const REGRAS_VAZIAS: Regras = {
  precoMin: null,
  precoMax: null,
  anoMin: null,
  anoMax: null,
  kmMax: null,
  palavrasObrigatorias: [],
  palavrasProibidas: [],
  ignorarPatrocinados: true,
  idadeMaxDias: null,
  apenasParticular: false,
  cidades: [],
};

export function configPadrao(): Config {
  return {
    versao: 1,
    pausado: false,
    modoSimulado: true,
    buscas: [],
    mensagensPadrao: ['[Olá|Oi|Bom dia], tudo bem? Vi seu anúncio do {titulo} em {cidade}. [Ainda está disponível?|Continua à venda?]'],
    ritmo: { horaInicio: HORA_PADRAO_INICIO, horaFim: HORA_PADRAO_FIM, diasSemana: [1, 2, 3, 4, 5, 6], maxPorDia: 50, maxPorHora: 8, intervaloMinSeg: 240, intervaloMaxSeg: 720 },
    monitoramento: { diasMonitorar: 7, verificarACadaMin: 30, buscarACadaMin: 60 },
    inicio: { passo: 0, concluidoEm: null, acompanhadoEm: null },
  };
}

export function estadoRoboVazio(): EstadoRobo {
  return { ultimaExecucao: null, ultimaAcao: null, sessao: 'desconhecida', ultimoErro: null, envios: [], proximoEnvioApos: 0, ultimaBuscaEm: {}, giroBusca: {}, ultimoMonitorEm: 0, pausadoAte: 0, extensaoVistaEm: null, extensaoVersao: null, leituras: {} };
}

/** Quem usa o serviço: cada cliente tem o seu funil, a sua configuração e a sua extensão. */
export interface Cliente {
  id: string;
  email: string;
  nome: string;
  papel: 'cliente' | 'admin';
  ativo: boolean;
  /** Assinatura paga até (ms). null = sem data de vencimento. */
  ativoAte: number | null;
  /** scrypt (ver src/lib/adm/password.ts). O administrador entra com a senha do /adm, não com esta. */
  senhaHash: string | null;
  /** Sobe a cada troca de senha ou bloqueio: derruba as sessões e a extensão pareada. */
  geracao: number;
  /** sha256 do código da extensão pareada (o código em si só existe dentro da extensão). */
  extTokenHash: string | null;
  notas: string;
  criadoEm: number;
  ultimoLoginEm: number | null;
  /**
   * Chat do Telegram que recebe os avisos (ligado pelo próprio cliente pelo link do painel). Só o
   * Repo.definirTelegram grava estes dois campos: salvarCliente não mexe neles.
   */
  telegramChatId: string | null;
  telegramNome: string | null;
}

export type ChaveDoc = 'config' | 'estado' | 'leads';

/** O cliente pode usar o robô agora? (ativo e dentro do prazo pago) */
export function assinaturaValida(c: Pick<Cliente, 'ativo' | 'ativoAte' | 'papel'>, agora: number): boolean {
  if (c.papel === 'admin') return true;
  return c.ativo && (c.ativoAte == null || agora <= c.ativoAte);
}
