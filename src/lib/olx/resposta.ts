/**
 * Reconhece, no texto visível de uma conversa do chat da OLX, se a OUTRA pessoa respondeu.
 *
 * Calibrado com uma conversa real (teste fechado entre duas contas, 30/11/2026). O texto da conversa vem
 * com a mensagem MAIS NOVA PRIMEIRO e, para cada mensagem, três linhas seguidas:
 *
 *   <autor>      ("Você" nas nossas; o nome da outra pessoa nas dela)
 *   <HH:MM>
 *   <texto da mensagem>
 *
 * Por isso a regra é estrutural, e não por exclusão: houve resposta quando existe uma linha de horário
 * cujo autor (a linha anterior) não é "Você" e que tem texto de mensagem logo depois. O cartão do vendedor
 * ("5 anos na OLX", "Comprar"…) e os status ("Enviada", "Lida") não têm esse formato e nunca contam.
 *
 * Limite conhecido: validado com uma única conversa de texto simples. Resposta só com foto, áudio ou
 * vídeo pode vir sem texto e não ser reconhecida.
 */
const normaliza = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const HORA = /^\d{1,2}:\d{2}$/;
/** Linhas que podem vir antes de um horário sem ser o nome de quem falou. */
const NAO_AUTOR = [/^(hoje|ontem)(,|$)/, /^\d{1,2} de [a-z]+ de \d{4}$/, /^(enviada|enviado|entregue|lida|lido|visualizada|agora)$/, /^novas mensagens$/];

export function detectarResposta(textoConversa: string, _minhaMensagem?: string | null, _tituloAnuncio?: string): boolean {
  const linhas = textoConversa.split('\n').map((l) => l.trim()).filter(Boolean);
  return linhas.some((linha, i) => {
    if (!HORA.test(linha) || i === 0 || i + 1 >= linhas.length) return false;
    const autor = normaliza(linhas[i - 1]);
    if (!autor || autor === 'voce' || HORA.test(autor) || NAO_AUTOR.some((r) => r.test(autor))) return false;
    const mensagem = linhas[i + 1];
    return !HORA.test(mensagem) && normaliza(mensagem).length > 0;
  });
}
