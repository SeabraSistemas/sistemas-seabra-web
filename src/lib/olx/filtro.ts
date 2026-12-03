import { tituloDasMarcas } from '@/lib/olx/catalogo-marcas';
import type { Anuncio, FiltrosBusca, Regras } from '@/lib/olx/tipos';

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const chaveCidade = (s: string) => sem(s).replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * "Florianópolis, Ingleses" é de Florianópolis? Compara só a cidade, sem acento, sem caixa e sem pontuação
 * ("Herval D'Oeste" = "Herval d'Oeste" = "herval-d-oeste", o slug da OLX).
 */
export function cidadeConfere(cidadeDoCard: string, aceitas: string[]): boolean {
  const cidade = chaveCidade(cidadeDoCard.split(',')[0] ?? '');
  return aceitas.some((c) => chaveCidade(c) === cidade);
}

export interface Veredito {
  ok: boolean;
  /** Por que não passou (aparece na tabela do painel). */
  motivo: string | null;
}

/**
 * O anúncio atende às exigências da busca? Devolve o PRIMEIRO motivo de recusa. `montada` traz as marcas de
 * caminhão, que a OLX não filtra e ficam conferidas aqui pelo título.
 */
export function aplicarRegras(a: Anuncio, r: Regras, agora: number, montada: Pick<FiltrosBusca, 'categoria' | 'marcas'> | null = null): Veredito {
  const no = (motivo: string): Veredito => ({ ok: false, motivo });
  const titulo = sem(a.titulo);

  if (r.ignorarPatrocinados && a.patrocinado) return no('patrocinado');
  if (r.apenasParticular && a.vendedor === 'profissional') return no('vendedor profissional');

  if (r.precoMin != null || r.precoMax != null) {
    if (a.preco == null) return no('sem preço');
    if (r.precoMin != null && a.preco < r.precoMin) return no(`preço abaixo de ${r.precoMin}`);
    if (r.precoMax != null && a.preco > r.precoMax) return no(`preço acima de ${r.precoMax}`);
  }
  // Ano e km a OLX já filtra no endereço (rs/re/me): sem ano ou km no card, o anúncio passa.
  if ((r.anoMin != null || r.anoMax != null) && a.ano != null) {
    if (r.anoMin != null && a.ano < r.anoMin) return no(`ano abaixo de ${r.anoMin}`);
    if (r.anoMax != null && a.ano > r.anoMax) return no(`ano acima de ${r.anoMax}`);
  }
  if (r.kmMax != null && a.km != null && a.km > r.kmMax) return no(`km acima de ${r.kmMax}`);
  if (montada?.categoria === 'caminhoes' && !tituloDasMarcas(a.titulo, montada.marcas)) return no('não é das marcas escolhidas');
  for (const p of r.palavrasObrigatorias) {
    if (p.trim() && !titulo.includes(sem(p.trim()))) return no(`falta "${p.trim()}" no título`);
  }
  for (const p of r.palavrasProibidas) {
    if (p.trim() && titulo.includes(sem(p.trim()))) return no(`tem "${p.trim()}" no título`);
  }
  if (r.cidades.length > 0 && !cidadeConfere(a.cidade, r.cidades)) return no(`fora das cidades escolhidas (${a.cidade.split(',')[0] || 'sem cidade'})`);
  if (r.idadeMaxDias != null) {
    if (a.publicadoEm == null) return no('data de publicação não lida');
    if (agora - a.publicadoEm > r.idadeMaxDias * 86_400_000) return no(`publicado há mais de ${r.idadeMaxDias} dias`);
  }
  return { ok: true, motivo: null };
}
