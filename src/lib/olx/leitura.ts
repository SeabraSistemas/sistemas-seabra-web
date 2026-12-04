/**
 * Leitura dos textos de um card de anúncio da OLX. Funções puras: o robô tira o texto da página e
 * passa para cá, assim dá para testar sem abrir navegador.
 */

/** "R$ 275.900" → 275900. null quando não há número ("Preço a combinar"). */
export function parsePreco(texto: string | null | undefined): number | null {
  if (!texto) return null;
  const m = texto.replace(/\s/g, '').match(/R\$([\d.]+)(?:,(\d{1,2}))?/);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, ''));
  return Number.isFinite(n) ? n : null;
}

/** "53.000 km" → 53000. */
export function parseKm(texto: string | null | undefined): number | null {
  if (!texto) return null;
  const m = texto.toLowerCase().match(/([\d.]+)\s*km/);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Último número que parece ano no título ("Hilux SRX 2.8 TDI 2024" → 2024). */
export function extrairAno(titulo: string): number | null {
  const todos = [...titulo.matchAll(/(?<![\d.,])((?:19[89]\d)|(?:20[0-4]\d))(?![\d.,])/g)];
  if (todos.length === 0) return null;
  return Number(todos[todos.length - 1][1]);
}

/** O número do anúncio é o que fecha o endereço: ...-2024-1533482966. */
export function idAnuncio(url: string): string | null {
  const m = url.match(/-(\d{6,})(?:[/?#]|$)/);
  return m ? m[1] : null;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const BRT_MS = 3 * 3_600_000; // Brasília = UTC-3, sem horário de verão desde 2019

/** "Hoje, 13:48" / "Ontem, 13:48" / "27 nov, 13:48" → instante em ms. null se não reconhecer. */
export function parseDataAnuncio(texto: string | null | undefined, agora: number): number | null {
  if (!texto) return null;
  const t = texto.trim().toLowerCase();
  const hora = t.match(/(\d{1,2}):(\d{2})/);
  if (!hora) return null;
  const h = Number(hora[1]);
  const min = Number(hora[2]);
  const local = new Date(agora - BRT_MS); // campos UTC deste objeto = relógio de Brasília
  let ano = local.getUTCFullYear();
  let mes = local.getUTCMonth();
  let dia = local.getUTCDate();

  if (t.startsWith('hoje')) {
    // mantém
  } else if (t.startsWith('ontem')) {
    const d = new Date(Date.UTC(ano, mes, dia - 1));
    ano = d.getUTCFullYear();
    mes = d.getUTCMonth();
    dia = d.getUTCDate();
  } else {
    // "25 nov, 09:05" e, desde 01/12/2026 nos cards de produto, "18 de nov, 10:53".
    const m = t.match(/(\d{1,2})\s+(?:de\s+)?([a-zç]{3})/);
    if (!m) return null;
    const i = MESES.indexOf(m[2]);
    if (i < 0) return null;
    dia = Number(m[1]);
    mes = i;
  }
  let ms = Date.UTC(ano, mes, dia, h, min) + BRT_MS;
  if (ms > agora + 86_400_000) ms = Date.UTC(ano - 1, mes, dia, h, min) + BRT_MS; // "30 dez" lido em janeiro
  return ms;
}

/** Tira o texto "Enviar mensagem", "Patrocinado" etc. do aria-label do detalhe; só números interessam aqui. */
export function normalizarTitulo(t: string): string {
  return t.replace(/\s+/g, ' ').trim();
}

const LINHA_DATA = /^(hoje|ontem|\d{1,2}\s+(?:de\s+)?[a-zç]{3}\.?),?\s+\d{1,2}:\d{2}$/i;
/** Linha que termina na data, com outra coisa antes ("Joinville, Iririú | Hoje, 18:38"): cidade e data na mesma linha. */
const DATA_NO_FIM = /^(.*?)[\s|·•–-]+((?:hoje|ontem|\d{1,2}\s+(?:de\s+)?[a-zç]{3}\.?),?\s+\d{1,2}:\d{2})$/i;
/** Selos e controles que podem vir antes do título quando a OLX muda o layout do card. */
const SELO = /^(destaque|patrocinado|adicionar aos favoritos|slide(?: \d+)?|\d+|ir para o(?: .*)?|slide anterior|pr[óo]ximo slide|-?\d+\s?%(?: off)?)$/i;
/** Linhas do card que não são cidade: botões, selos e marcações da OLX. */
// Linhas do card que não são a cidade. As de "frete/parcelas/nota do vendedor" aparecem nos produtos em geral
// (lidas na busca de "vara de pesca" em 30/11/2026: "em até 10x de R$ 120,00 sem juros", "Entrega Fácil", "5.0"); as de
// imóvel trazem área, IPTU, condomínio e "Direto com o proprietário" (lidas em 30/11/2026).
const NAO_CIDADE = /^(enviar mensagem|chat|online|aceita trocas?|slide(?: \d+)?|ir para o(?: .*)?|slide anterior|pr[óo]ximo slide|festival de carros|publicado(?: em)?|anunciado(?: em)?|atualizado(?: em)?|patrocinado|destaque|adicionar aos favoritos|hist[óo]rico veicular|garantia.*|loja verificada|novo|usado|seminovo|frete gr[áa]tis|entrega f[áa]cil|at[ée] \d+x sem juros|em at[ée] \d+x.*|\d+(?:[.,]\d+)?|iptu.*|condom[íi]nio.*|direto com o propriet[áa]rio|\d+\s?m²)$/i;

/**
 * Um card da busca, a partir do endereço e do texto visível ("innerText") do cartão. Devolve null se
 * não der para identificar o anúncio. Formatos lidos ao vivo:
 *   29/11/2026: título / "53.000 km" / cor / "R$ 275.900" / cidade, bairro / "Ontem, 13:48" / "Enviar mensagem" / … / "Patrocinado"
 *   30/11/2026: título / km / cor / "Aceita trocas" / "R$ 131.990" (antigo) / "R$ 129.990" (atual) / "Online" / cidade / data / "Chat" / …
 * Com preço baixado aparecem dois valores: vale o ÚLTIMO, que é o atual.
 */
export function parseCard(url: string, texto: string, agora: number, tituloDaPagina: string | null = null): import('@/lib/olx/tipos').Anuncio | null {
  const id = idAnuncio(url);
  let linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean);
  // "Patrocinado" conta onde estiver no card, mesmo em cima do título.
  const patrocinado = linhas.some((l) => /^patrocinado$/i.test(l));
  // Selo antes do título ("Destaque" em cima da foto): o título é a primeira linha que não é selo.
  while (linhas.length > 1 && SELO.test(linhas[0])) linhas = linhas.slice(1);
  if (!id || linhas.length === 0) return null;
  // Cidade e data na mesma linha viram duas (a do título fica como veio).
  linhas = linhas.flatMap((l, i) => {
    const m = i > 0 ? l.match(DATA_NO_FIM) : null;
    return m && m[1].trim() ? [m[1].trim(), m[2].trim()] : [l];
  });
  // O título que a extensão leu do próprio link do anúncio (0.3.7+) vale mais que a primeira linha do card.
  const daPagina = normalizarTitulo(tituloDaPagina ?? '');
  const titulo = daPagina.length >= 3 && !/^R\$/.test(daPagina) && !SELO.test(daPagina) ? daPagina.slice(0, 200) : normalizarTitulo(linhas[0]);
  const ePreco = (l: string) => /^R\$\s*[\d.]/.test(l);
  let iPreco = linhas.findIndex(ePreco);
  while (iPreco >= 0 && iPreco + 1 < linhas.length && ePreco(linhas[iPreco + 1])) iPreco++;
  const resto = iPreco >= 0 ? linhas.slice(iPreco + 1) : linhas.slice(1);
  const podeSerCidade = (l: string) => !LINHA_DATA.test(l) && !NAO_CIDADE.test(l) && !/^R\$/.test(l) && parseKm(l) == null;
  // A cidade é a linha logo antes da data em todos os layouts lidos (carro, produto, imóvel, janela estreita e a
  // lista com "cidade | data" na mesma linha). Entre o preço e a cidade a OLX põe selos que mudam ("Online",
  // "Festival de carros", parcelas…): por isso a linha antes da data vem primeiro, e a regra antiga (primeira linha
  // depois do preço que pode ser cidade) fica para o card sem data.
  const iData = linhas.findIndex((l) => LINHA_DATA.test(l));
  const antesDaData = iData > 1 && iData - 1 > iPreco && podeSerCidade(linhas[iData - 1]) ? linhas[iData - 1] : null;
  const cidade = antesDaData ?? resto.find(podeSerCidade) ?? '';
  const data = iData >= 0 ? linhas[iData] : null;
  const km = linhas.map(parseKm).find((n) => n != null) ?? null;
  return {
    id,
    url,
    titulo,
    preco: iPreco >= 0 ? parsePreco(linhas[iPreco]) : null,
    km,
    ano: extrairAno(titulo),
    cidade,
    patrocinado,
    publicadoEm: parseDataAnuncio(data, agora),
    vendedor: null,
  };
}
