/**
 * Mensagem com variação, para cada conversa sair um pouco diferente (como quem escreve na mão).
 *
 *   {titulo} {cidade} {preco}   → dados do anúncio
 *   [Olá|Oi|Bom dia]            → sorteia uma das opções
 */
export interface ContextoMensagem {
  titulo: string;
  cidade: string;
  preco: number | null;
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
  return comOpcoes
    .replace(/\{([^{}]*)\}/g, (inteiro, nome: string) => (nome.trim() in valores ? valores[nome.trim()] : inteiro))
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.!?])/g, '$1')
    .trim();
}

/** Sorteia um dos textos configurados (o da busca ou, se não houver, o padrão). */
export function escolherTemplate(daBusca: string[], padrao: string[], sorteio: () => number = Math.random): string | null {
  const lista = (daBusca.length > 0 ? daBusca : padrao).filter((t) => t.trim());
  if (lista.length === 0) return null;
  return lista[Math.min(lista.length - 1, Math.floor(sorteio() * lista.length))];
}
