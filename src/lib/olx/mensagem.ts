/**
 * Mensagem com variação, para cada conversa sair um pouco diferente (como quem escreve na mão).
 *
 *   {titulo} {cidade} {preco}   → dados do anúncio
 *   [Olá|Oi|Bom dia]            → sorteia uma das opções
 */
import type { Config, Lead } from '@/lib/olx/tipos';

export interface ContextoMensagem {
  titulo: string;
  cidade: string;
  preco: number | null;
  /** Instante do envio: "bom dia", "boa tarde" e "boa noite" seguem a hora de Brasília. Sem ele, o texto fica como saiu. */
  agora?: number;
}

/** "Bom dia" até meio-dia, "boa tarde" até 18h, "boa noite" depois, pela hora de Brasília. Mantém a maiúscula escrita. */
export function ajustarSaudacao(texto: string, agora: number): string {
  const h = new Date(agora - 3 * 3_600_000).getUTCHours();
  const certa = h < 12 ? 'bom dia' : h < 18 ? 'boa tarde' : 'boa noite';
  return texto.replace(/\b(bom dia|boa tarde|boa noite)\b/gi, (achada: string) => {
    if (achada === achada.toUpperCase()) return certa.toUpperCase();
    return achada[0] === achada[0].toUpperCase() ? certa[0].toUpperCase() + certa.slice(1) : certa;
  });
}

const VARIAVEIS = ['titulo', 'cidade', 'preco'] as const;

/** Variáveis escritas no texto que não existem — o painel avisa antes de salvar. */
export function variaveisDesconhecidas(template: string): string[] {
  const achadas = [...template.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1].trim());
  return [...new Set(achadas.filter((v) => !(VARIAVEIS as readonly string[]).includes(v)))];
}

const dinheiro = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`;

export function renderizar(template: string, ctx: ContextoMensagem, sorteio: () => number = Math.random): string {
  const comOpcoes = template.replace(/\[([^\[\]]*)\]/g, (_, miolo: string) => {
    const opcoes = miolo.split('|').map((o) => o.trim()).filter(Boolean);
    if (opcoes.length === 0) return '';
    return opcoes[Math.min(opcoes.length - 1, Math.floor(sorteio() * opcoes.length))];
  });
  const valores: Record<string, string> = {
    titulo: ctx.titulo,
    cidade: ctx.cidade,
    preco: ctx.preco != null ? dinheiro(ctx.preco) : '',
  };
  const texto = comOpcoes
    .replace(/\{([^{}]*)\}/g, (inteiro, nome: string) => (nome.trim() in valores ? valores[nome.trim()] : inteiro))
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.!?])/g, '$1')
    .trim();
  return ctx.agora != null ? ajustarSaudacao(texto, ctx.agora) : texto;
}

/** Sorteio fixo por anúncio (a prévia de cada um não muda a cada atualização do painel). */
export function sorteioFixo(semente: string): () => number {
  let s = 0;
  for (const c of semente) s = (Math.imul(s, 31) + c.charCodeAt(0)) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sorteia um dos textos configurados (o da busca ou, se não houver, o padrão). */
export function escolherTemplate(daBusca: string[], padrao: string[], sorteio: () => number = Math.random): string | null {
  const lista = (daBusca.length > 0 ? daBusca : padrao).filter((t) => t.trim());
  if (lista.length === 0) return null;
  return lista[Math.min(lista.length - 1, Math.floor(sorteio() * lista.length))];
}

/** A mensagem que o anúncio pronto vai receber (uma das variações, a mesma a cada atualização da tela). */
export function previaDoLead(l: Lead, cfg: Config, agora: number): string | null {
  const busca = cfg.buscas.find((b) => b.id === l.buscaId);
  const sorteio = sorteioFixo(l.id);
  const tpl = escolherTemplate(busca?.mensagens ?? [], cfg.mensagensPadrao, sorteio);
  return tpl ? renderizar(tpl, { titulo: l.titulo, cidade: (l.cidade.split(',')[0] ?? '').trim(), preco: l.preco, agora }, sorteio) : null;
}
