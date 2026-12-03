/**
 * "Bugs / melhorias" no painel do /olx: o cliente relata um bug ou sugere uma melhoria (digitando ou ditando),
 * pode mandar um print da tela, e o painel junta sozinho onde ele estava. O administrador vê em /olx/admin e
 * recebe aviso no Telegram (se ligou o dele). Tabela olx_relatos (supabase/olx/olx_03_relatos.sql e olx_04).
 */

export type StatusRelato = 'novo' | 'resolvido';
export type TipoRelato = 'bug' | 'melhoria';
export const TIPOS_RELATO: readonly TipoRelato[] = ['bug', 'melhoria'];
export const ROTULO_TIPO: Record<TipoRelato, string> = { bug: 'Bug', melhoria: 'Melhoria' };

export interface Relato {
  id: string;
  clienteId: string;
  criadoEm: number;
  tipo: TipoRelato;
  texto: string;
  contexto: Record<string, string>;
  temImagem: boolean;
  status: StatusRelato;
  resolvidoEm: number | null;
}

export interface NovoRelato {
  clienteId: string;
  criadoEm: number;
  tipo: TipoRelato;
  texto: string;
  contexto: Record<string, string>;
  /** data URL (JPEG/PNG/WebP) ou null. */
  imagem: string | null;
}

export const MAX_TEXTO_RELATO = 4000;
/** ~1,2 MB de imagem em base64: o painel reduz o print para caber folgado. */
export const MAX_IMAGEM_RELATO = 1_600_000;
/** Teto por cliente em 24 h, para um clique repetido (ou um abuso) não encher a tabela. */
export const MAX_RELATOS_DIA = 60;

const IMAGEM_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** O que o navegador pode contar sobre onde o cliente estava. O resto o servidor junta. */
const CHAVES_CONTEXTO_NAVEGADOR = ['aba', 'pagina', 'tela'] as const;

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Confere o que veio do painel. Nunca lança: devolve o relato limpo ou o motivo da recusa. */
export function lerRelato(v: unknown): { tipo: TipoRelato; texto: string; imagem: string | null; contexto: Record<string, string> } | { erro: string } {
  const o = obj(v);
  const tipo: TipoRelato = o.tipo === 'melhoria' ? 'melhoria' : 'bug';
  const texto = (typeof o.texto === 'string' ? o.texto : '').replace(/\r\n?/g, '\n').trim().slice(0, MAX_TEXTO_RELATO);
  let imagem: string | null = null;
  if (o.imagem != null && o.imagem !== '') {
    if (typeof o.imagem !== 'string' || o.imagem.length > MAX_IMAGEM_RELATO || !IMAGEM_OK.test(o.imagem)) return { erro: 'O print veio grande demais ou num formato que não aceito. Tente de novo.' };
    imagem = o.imagem;
  }
  if (!texto && !imagem) return { erro: tipo === 'melhoria' ? 'Conte a melhoria que você quer ou mande um print.' : 'Escreva o que aconteceu ou mande um print.' };
  const c = obj(o.contexto);
  const contexto: Record<string, string> = {};
  for (const k of CHAVES_CONTEXTO_NAVEGADOR) if (typeof c[k] === 'string' && c[k]) contexto[k] = (c[k] as string).slice(0, 300);
  return { tipo, texto, imagem, contexto };
}

/** Rótulos do contexto, na ordem em que o administrador lê. */
export const ROTULOS_CONTEXTO: Record<string, string> = {
  aba: 'Aba',
  diagnostico: 'Diagnóstico',
  modo: 'Modo',
  extensao: 'Extensão',
  extensaoVista: 'Extensão vista em',
  olx: 'OLX',
  ultimoErro: 'Último erro',
  buscas: 'Buscas ativas',
  pagina: 'Página',
  tela: 'Tela',
  navegador: 'Navegador',
};
