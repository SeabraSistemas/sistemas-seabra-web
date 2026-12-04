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
 * Só vale o que a outra pessoa escreveu DEPOIS da mensagem do robô (no texto, acima dela). A conversa pode ter
 * histórico: em 01/12/2026 o robô mandou para um anúncio que já tinha conversa de 30/11, e a resposta antiga
 * fez o lead virar "respondeu" um minuto depois do envio. A mensagem do robô é achada pelo texto (a ocorrência
 * mais nova); sem ela, vale a mensagem mais nova de "Você"; sem nenhuma, qualquer fala da outra pessoa.
 *
 * Limite conhecido: validado com conversas de texto simples. Resposta só com foto, áudio ou vídeo pode vir sem
 * texto e não ser reconhecida.
 */
const normaliza = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const HORA = /^\d{1,2}:\d{2}$/;
/** Linhas que podem vir antes de um horário sem ser o nome de quem falou. */
const NAO_AUTOR = [
  /^(hoje|ontem)(,|$)/,
  /^\d{1,2} de [a-z]+ de \d{4}$/,
  /^(enviada|enviado|entregue|lida|lido|visualizada|agora)$/,
  /^novas mensagens$/,
  // Aviso de segurança que a OLX põe nas conversas de veículo, com horário (visto em 04/12/2026).
  /^compr(?:e|ando) .*com seguranca$/,
  /^saiba mais$/,
];
/** Separador de dia da conversa ("Hoje, 04 de dezembro de 2026", "Terça, 01 de dezembro de 2026"): não é mensagem. */
const SEPARADOR_DE_DIA = /^(?:[a-z-]+,\s*)?\d{1,2} de [a-z]+ de \d{4}$/;

interface Fala {
  minha: boolean;
  /** Quem falou, como veio na linha do autor (sem acento, minúsculo). */
  autor: string;
  texto: string;
}

/** As mensagens da conversa, na ordem do texto (a mais nova primeiro). */
function falas(textoConversa: string): Fala[] {
  const linhas = textoConversa.split('\n').map((l) => l.trim()).filter(Boolean);
  const out: Fala[] = [];
  linhas.forEach((linha, i) => {
    if (!HORA.test(linha) || i === 0 || i + 1 >= linhas.length) return;
    const autor = normaliza(linhas[i - 1]);
    if (!autor || HORA.test(autor) || NAO_AUTOR.some((r) => r.test(autor))) return;
    const mensagem = normaliza(linhas[i + 1]);
    // Depois do horário de um aviso da OLX vem o separador de dia ou o autor da mensagem seguinte, não um texto.
    if (HORA.test(mensagem) || mensagem.length === 0 || SEPARADOR_DE_DIA.test(mensagem) || mensagem === 'voce') return;
    out.push({ minha: autor === 'voce', autor, texto: mensagem });
  });
  return out;
}

/**
 * `nomeDoOutro` é o primeiro nome de quem está do outro lado, lido pela extensão (0.3.7+) do campo "Responder Maria".
 * Com ele, só conta como resposta o que essa pessoa disse: avisos da OLX com horário ("Compre veículos com
 * segurança") não viram resposta. O nome só é usado quando aparece em alguma linha da conversa (no cabeçalho, por
 * exemplo); se a OLX mudar o rótulo do campo, vale a regra antiga.
 */
export function detectarResposta(textoConversa: string, minhaMensagem?: string | null, _tituloAnuncio?: string, nomeDoOutro?: string | null): boolean {
  const lista = falas(textoConversa);
  const alvo = minhaMensagem ? normaliza(minhaMensagem) : '';
  let corte = alvo ? lista.findIndex((f) => f.minha && (f.texto === alvo || (alvo.length > 20 && f.texto.startsWith(alvo.slice(0, 40))))) : -1;
  if (corte < 0) corte = lista.findIndex((f) => f.minha);
  const nome = normaliza(nomeDoOutro ?? '');
  const eDele = (autor: string) => autor === nome || autor.startsWith(`${nome} `);
  const nomeConfere = nome.length > 0 && nome !== 'voce' && textoConversa.split('\n').some((l) => eDele(normaliza(l)));
  return lista.slice(0, corte < 0 ? lista.length : corte).some((f) => !f.minha && (!nomeConfere || eDele(f.autor)));
}
