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
  /** Índice da linha do horário, entre as linhas não vazias. */
  linha: number;
  autorOriginal: string;
  textoOriginal: string;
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
    out.push({ minha: autor === 'voce', autor, texto: mensagem, linha: i, autorOriginal: linhas[i - 1], textoOriginal: linhas[i + 1] });
  });
  return out;
}

/** Um bloco de mensagens lido do chat pela extensão (0.3.8+), com o lado da tela em que a OLX o desenha. */
export interface FalaDoChat {
  /** "eu": à direita, saiu desta conta (robô, o corretor no celular, outro atendente). "outro": à esquerda, o vendedor. */
  lado: 'eu' | 'outro';
  autor: string;
  hora: string;
  /** Texto do bloco: uma ou mais mensagens seguidas do mesmo lado (a OLX junta sob um só nome e horário). */
  texto: string;
}

/** O que contou como resposta, para o corretor e eu conferirmos no painel. */
export interface RespostaAchada {
  autor: string;
  texto: string;
}

const STATUS = /^(enviada|enviado|entregue|lida|lido|visualizada)$/i;
/** Texto do bloco sem as linhas de status ("Lida"), numa linha só, para mostrar no painel. */
const limpar = (t: string) => t.split('\n').map((l) => l.trim()).filter((l) => l && !STATUS.test(l)).join(' ').slice(0, 300);
const ehAviso = (autor: string, texto: string) => NAO_AUTOR.some((r) => r.test(normaliza(autor))) || /^compr(?:e|ando) .*com seguranca/.test(normaliza(texto));

/**
 * Houve resposta quando o VENDEDOR escreveu depois da mensagem do robô. Mensagem da própria conta nunca conta: nem a do
 * robô, nem a que o corretor escreveu à mão (07/12/2026: o Rafael escrevia e a conversa virava "respondeu").
 *
 * Com `falas` (extensão 0.3.8+), quem escreveu é o lado da tela: a OLX põe à direita tudo o que sai desta conta, com
 * qualquer nome em cima. Sem elas, vale o texto: a linha antes do horário diz o autor, e "Você" é a conta.
 *
 * `nomeDoOutro` é o primeiro nome do vendedor, lido do campo "Responder Maria" (0.3.7+). Com ele, só conta o que essa
 * pessoa disse: avisos da OLX com horário ("Compre veículos com segurança") não viram resposta. O nome só é usado
 * quando aparece em alguma linha da conversa; se a OLX mudar o rótulo do campo, fica sem o filtro.
 */
export function acharResposta(textoConversa: string, minhaMensagem?: string | null, nomeDoOutro?: string | null, falasDoChat?: readonly FalaDoChat[] | null): RespostaAchada | null {
  const alvo = minhaMensagem ? normaliza(minhaMensagem) : '';
  // A mensagem do robô é uma linha; a OLX pode mostrar só o começo dela. Curta, só vale igual.
  const ehDoRobo = (linha: string) => {
    const n = normaliza(linha);
    return alvo.length > 0 && (n === alvo || (alvo.length > 20 && n.startsWith(alvo.slice(0, 40))));
  };
  const temAlvo = (t: string) => t.split('\n').some(ehDoRobo);
  const nome = normaliza(nomeDoOutro ?? '');
  const eDele = (autor: string) => autor === nome || autor.startsWith(`${nome} `);
  const nomeConfere = nome.length > 0 && nome !== 'voce' && textoConversa.split('\n').some((l) => eDele(normaliza(l)));
  const doVendedor = (autor: string) => !nomeConfere || eDele(normaliza(autor));

  const lados = (falasDoChat ?? []).filter((f) => f.lado === 'eu' || f.lado === 'outro');
  if (lados.length > 0) {
    // A mais nova primeiro, como no texto. O corte é o bloco desta conta que tem a mensagem do robô.
    let corte = alvo ? lados.findIndex((f) => f.lado === 'eu' && temAlvo(f.texto)) : -1;
    if (corte < 0) corte = lados.findIndex((f) => f.lado === 'eu');
    const fala = lados.slice(0, corte < 0 ? lados.length : corte).find((f) => f.lado === 'outro' && limpar(f.texto) && !ehAviso(f.autor, f.texto) && doVendedor(f.autor));
    return fala ? { autor: fala.autor.trim().slice(0, 80), texto: limpar(fala.texto) } : null;
  }

  const lista = falas(textoConversa);
  // Pelo texto: a linha da mensagem do robô (a mais nova) marca o corte. O que estiver abaixo dela é anterior; o bloco
  // dela, mesmo com outro nome em cima, é desta conta.
  const linhas = textoConversa.split('\n').map((l) => l.trim()).filter(Boolean);
  const linhaDoRobo = linhas.findIndex(ehDoRobo);
  let antes: Fala[];
  if (linhaDoRobo >= 0) {
    antes = lista.filter((f) => f.linha < linhaDoRobo && !temAlvo(f.texto));
    // O cabeçalho logo acima da mensagem do robô, sem outro horário no meio, é do bloco dela (desta conta).
    const dono = antes[antes.length - 1];
    if (dono && !linhas.slice(dono.linha + 1, linhaDoRobo).some((l) => HORA.test(l))) antes = antes.slice(0, -1);
  } else {
    const corte = lista.findIndex((f) => f.minha);
    antes = lista.slice(0, corte < 0 ? lista.length : corte);
  }
  const fala = antes.find((f) => !f.minha && doVendedor(f.autor));
  return fala ? { autor: fala.autorOriginal.slice(0, 80), texto: fala.textoOriginal.slice(0, 300) } : null;
}

export function detectarResposta(textoConversa: string, minhaMensagem?: string | null, _tituloAnuncio?: string, nomeDoOutro?: string | null): boolean {
  return acharResposta(textoConversa, minhaMensagem, nomeDoOutro) !== null;
}
