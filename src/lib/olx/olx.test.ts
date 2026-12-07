import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aplicarRegras } from '@/lib/olx/filtro';
import { caminhoMunicipio, cidadesDaPagina, descreverBusca, filtrosVazios, montarUrlBusca, montarUrlsBusca, nomeAutomatico, rotuloEndereco, rotuloLugar, slugLugar } from '@/lib/olx/busca-url';
import { versaoMenor } from '@/lib/olx/extensao';
import { decidirPonte, PONTE_OUTRA_ATIVA_MS } from '@/lib/olx/ponte';
import { lerRelato, MAX_IMAGEM_RELATO } from '@/lib/olx/relatos';
import { avisoRecado, avisoRelato } from '@/lib/olx/telegram';
import { lerRecado, naoLidos, sobreRelato } from '@/lib/olx/recados';
import { RepoMemoria } from '@/lib/olx/repo';
import { assinarSessao, avaliarBloqueio, lerSessao } from '@/lib/olx/sessao';
import { INTERVALO_MIN_SEG, MAX_POR_DIA, MAX_POR_HORA, normalizarConfig, RITMOS_PRONTOS, urlDeBuscaValida } from '@/lib/olx/config';
import { buscasComRegrasNovas, expirarSemResposta, podarLeads, reavaliarComRegrasNovas, resumo } from '@/lib/olx/funil';
import { extrairAno, idAnuncio, parseCard, parseDataAnuncio, parseKm, parsePreco } from '@/lib/olx/leitura';
import { ajustarSaudacao, cidadeParaMensagem, escolherTemplate, renderizar, sorteioFixo, variaveisDesconhecidas } from '@/lib/olx/mensagem';
import { foraDoExpediente, janela, podeEnviar, podarEnvios, sortearIntervaloMs } from '@/lib/olx/ritmo';
import { assinaturaValida, configPadrao, estadoRoboVazio, FALHAS_ENVIO_SEGUIDAS, REGRAS_VAZIAS, TELAS_CONFIGURACAO, TELAS_INICIO, type Anuncio, type Lead } from '@/lib/olx/tipos';
import { acharResposta, detectarResposta, type FalaDoChat } from '@/lib/olx/resposta';
import { marcarPresenca, soltarPausa } from '@/lib/olx/pausa';
import { BUSCAR_AGORA_MIN_MS, buscasParaAgora, chatsDaVez, intervaloDoChatMs, MAX_CHATS_RODADA, proximaTarefa as tarefaBruta } from '@/lib/olx/tarefa';
import { diagnosticar, problemasDaVigia, resumirDiagnostico, textoDiagnostico, type EntradaDiagnostico } from '@/lib/olx/diagnostico';
import { compararVigia } from '@/lib/olx/vigia';
import { VERSAO_ATUAL_EXTENSAO, VERSAO_MINIMA_EXTENSAO } from '@/lib/olx/extensao';
import { MARCAS_MOTO, tituloDasMarcas } from '@/lib/olx/catalogo-marcas';

/** Nos testes do robô a configuração guiada já terminou; o teste próprio dela usa `tarefaBruta`. */
const proximaTarefa: typeof tarefaBruta = (cfg, ...resto) => tarefaBruta(cfg.inicio.concluidoEm == null ? { ...cfg, inicio: { passo: TELAS_INICIO - 1, concluidoEm: 1, acompanhadoEm: 1 } } : cfg, ...resto);

// 27/11/2026 (sexta) 15:00 em Brasília = 18:00 UTC
const AGORA = Date.UTC(2026, 10, 27, 18, 0, 0);
const H = 3_600_000;

const anuncio = (o: Partial<Anuncio> = {}): Anuncio => ({
  id: '1', url: 'https://x', titulo: 'Toyota Hilux CD SRX 4X4 2.8 TDI Aut. 2024', preco: 275900, km: 53000, ano: 2024,
  cidade: 'Balneário Camboriú', patrocinado: false, publicadoEm: AGORA - H, vendedor: null, ...o,
});

test('leitura: preço, km, ano e id do anúncio', () => {
  assert.equal(parsePreco('R$ 275.900'), 275900);
  assert.equal(parsePreco('R$ 1.250,50'), 1250);
  assert.equal(parsePreco('Preço a combinar'), null);
  assert.equal(parseKm('53.000 km'), 53000);
  assert.equal(parseKm('0 km'), 0);
  assert.equal(extrairAno('Toyota Hilux CD SRX Plus 4X4 2.8 TDI Die. Aut. 2024'), 2024);
  assert.equal(extrairAno('Fiat Uno 1.0 8v'), null);
  assert.equal(idAnuncio('https://sc.olx.com.br/norte/autos/toyota-hilux-2024-1533482966'), '1533482966');
  assert.equal(idAnuncio('https://sc.olx.com.br/norte/autos/toyota-hilux-2024-1533482966?lis=x'), '1533482966');
  assert.equal(idAnuncio('https://www.olx.com.br/'), null);
});

test('leitura: datas "Hoje", "Ontem" e "27 nov" no relógio de Brasília', () => {
  assert.equal(parseDataAnuncio('Hoje, 13:48', AGORA), Date.UTC(2026, 10, 27, 16, 48));
  assert.equal(parseDataAnuncio('Ontem, 13:48', AGORA), Date.UTC(2026, 10, 26, 16, 48));
  assert.equal(parseDataAnuncio('25 nov, 09:05', AGORA), Date.UTC(2026, 10, 25, 12, 5));
  assert.equal(parseDataAnuncio('18 de nov, 10:53', AGORA), Date.UTC(2026, 10, 18, 13, 53), 'formato com "de" (cards de produto, 01/12/2026)');
  assert.equal(parseDataAnuncio('30 dez, 10:00', Date.UTC(2027, 0, 2, 15, 0)), Date.UTC(2026, 11, 30, 13, 0), 'dezembro lido em janeiro é do ano anterior');
  assert.equal(parseDataAnuncio('sem data', AGORA), null);
});

test('filtro: cada exigência recusa com o motivo certo', () => {
  const r = { ...REGRAS_VAZIAS };
  assert.deepEqual(aplicarRegras(anuncio(), r, AGORA), { ok: true, motivo: null });
  assert.match(aplicarRegras(anuncio({ patrocinado: true }), r, AGORA).motivo!, /patrocinado/);
  assert.equal(aplicarRegras(anuncio({ patrocinado: true }), { ...r, ignorarPatrocinados: false }, AGORA).ok, true);
  assert.match(aplicarRegras(anuncio({ preco: 50000 }), { ...r, precoMin: 100000 }, AGORA).motivo!, /abaixo/);
  assert.match(aplicarRegras(anuncio({ preco: 900000 }), { ...r, precoMax: 300000 }, AGORA).motivo!, /acima/);
  assert.match(aplicarRegras(anuncio({ preco: null }), { ...r, precoMax: 300000 }, AGORA).motivo!, /sem preço/);
  assert.match(aplicarRegras(anuncio({ ano: 2015 }), { ...r, anoMin: 2020 }, AGORA).motivo!, /ano/);
  assert.match(aplicarRegras(anuncio({ km: 200000 }), { ...r, kmMax: 100000 }, AGORA).motivo!, /km/);
  assert.match(aplicarRegras(anuncio(), { ...r, palavrasObrigatorias: ['automática'] }, AGORA).motivo!, /falta/);
  assert.equal(aplicarRegras(anuncio({ titulo: 'Hilux Automática' }), { ...r, palavrasObrigatorias: ['automatica'] }, AGORA).ok, true, 'ignora acento e maiúscula');
  assert.match(aplicarRegras(anuncio({ titulo: 'Hilux batida' }), { ...r, palavrasProibidas: ['BATIDA'] }, AGORA).motivo!, /tem/);
  assert.match(aplicarRegras(anuncio({ publicadoEm: AGORA - 10 * 24 * H }), { ...r, idadeMaxDias: 3 }, AGORA).motivo!, /dias/);
  assert.match(aplicarRegras(anuncio({ vendedor: 'profissional' }), { ...r, apenasParticular: true }, AGORA).motivo!, /profissional/);
  assert.equal(aplicarRegras(anuncio({ vendedor: null }), { ...r, apenasParticular: true }, AGORA).ok, true, 'vendedor não identificado não barra');
});

test('mensagem: variáveis, opções sorteadas e variáveis erradas', () => {
  const ctx = { titulo: 'Hilux 2024', cidade: 'Joinville', preco: 275900 };
  assert.equal(renderizar('Oi, vi o {titulo} em {cidade} por {preco}.', ctx), 'Oi, vi o Hilux 2024 em Joinville por R$ 275.900.');
  assert.equal(renderizar('[Olá|Oi|Bom dia]!', ctx, () => 0), 'Olá!');
  assert.equal(renderizar('[Olá|Oi|Bom dia]!', ctx, () => 0.99), 'Bom dia!');
  assert.equal(renderizar('{preco}', { ...ctx, preco: null }), '');
  assert.deepEqual(variaveisDesconhecidas('{titulo} {nome} {telefone}'), ['nome', 'telefone']);
  assert.equal(renderizar('Oi {nome}', ctx), 'Oi {nome}', 'variável desconhecida fica visível, não some');
  assert.equal(escolherTemplate([], ['padrão'], () => 0), 'padrão');
  assert.equal(escolherTemplate(['da busca'], ['padrão'], () => 0), 'da busca');
  assert.equal(escolherTemplate([], []), null);
});

test('ritmo: janela, dias, tetos e intervalo', () => {
  const r = { ...configPadrao().ritmo, maxPorDia: 15, maxPorHora: 4, intervaloMinSeg: 240, intervaloMaxSeg: 900 }; // 7h–17h, seg–sáb
  assert.deepEqual(podeEnviar(AGORA, r, [], 0), { ok: true, motivo: null });
  assert.match(podeEnviar(Date.UTC(2026, 10, 27, 9, 59), r, [], 0).motivo!, /horário/, '06:59 de Brasília');
  assert.equal(podeEnviar(Date.UTC(2026, 10, 27, 10, 0), r, [], 0).ok, true, '07:00 já pode');
  assert.match(podeEnviar(Date.UTC(2026, 10, 27, 20, 0), r, [], 0).motivo!, /horário/, '17:00 já é fora');
  assert.match(podeEnviar(Date.UTC(2026, 10, 29, 18, 0), r, [], 0).motivo!, /dia de trabalho/, 'domingo');
  // Janela livre dentro do dia (0h–24h); fora do dia ela é cortada, nem gravada torta nem montada à mão
  assert.equal(podeEnviar(Date.UTC(2026, 10, 27, 21, 0), { ...r, horaInicio: 0, horaFim: 24 }, [], 0).ok, true, '18:00 com janela 0h–24h');
  assert.equal(podeEnviar(Date.UTC(2026, 10, 27, 5, 30), { ...r, horaInicio: 0, horaFim: 24 }, [], 0).ok, true, '02:30 com janela 0h–24h');
  assert.match(podeEnviar(Date.UTC(2026, 10, 28, 2, 0), { ...r, horaInicio: 0, horaFim: 23 }, [], 0).motivo!, /0h às 23h/, '23:00 com janela 0h–23h');
  assert.deepEqual(janela({ ...r, horaInicio: -3, horaFim: 30 }), { inicio: 0, fim: 24 });
  assert.deepEqual(janela({ ...r, horaInicio: 9, horaFim: 12 }), { inicio: 9, fim: 12 }, 'estreitar pode');
  assert.deepEqual(normalizarConfig({}).ritmo.horaInicio, 7, 'cliente novo começa às 7h');
  const n = normalizarConfig({ ritmo: { horaInicio: 5, horaFim: 22 } }).ritmo;
  assert.deepEqual([n.horaInicio, n.horaFim], [5, 22], 'gravar 5h–22h fica 5h–22h');
  const t = normalizarConfig({ ritmo: { horaInicio: -2, horaFim: 99 } }).ritmo;
  assert.deepEqual([t.horaInicio, t.horaFim], [0, 24], 'fora do dia vira 0h–24h');
  assert.equal(foraDoExpediente(AGORA, r), null);
  assert.match(podeEnviar(AGORA, r, [AGORA - 50 * 60_000, AGORA - 40 * 60_000, AGORA - 30 * 60_000, AGORA - 20 * 60_000], 0).motivo!, /hora/);
  const dia = Array.from({ length: 15 }, (_, i) => Date.UTC(2026, 10, 27, 12, i)); // 09:00… do mesmo dia
  assert.match(podeEnviar(AGORA, r, dia, 0).motivo!, /dia/);
  assert.equal(podeEnviar(AGORA, r, dia.map((e) => e - 86_400_000), 0).ok, true, 'envios de ontem não contam no teto do dia');
  assert.match(podeEnviar(AGORA, r, [], AGORA + 1000).motivo!, /intervalo/);
  assert.equal(sortearIntervaloMs(r, () => 0), 240_000);
  assert.equal(sortearIntervaloMs(r, () => 1), 900_000);
  assert.equal(podarEnvios([AGORA - 4 * 86_400_000, AGORA], AGORA).length, 1);
});

const lead = (o: Partial<Lead>): Lead => ({
  id: '1', url: 'u', titulo: 't', preco: 1, cidade: 'c', buscaId: 'b', status: 'enviado', motivo: null,
  encontradoEm: AGORA - 10 * 24 * H, enviadoEm: AGORA - 8 * 24 * H, respondeuEm: null, ultimaVerificacaoEm: null, mensagem: 'm', tentativas: 1, real: true, ...o,
});

test('funil: expira só quem foi enviado e passou do prazo; resumo e taxa de resposta', () => {
  const leads = [lead({ id: 'a' }), lead({ id: 'b', enviadoEm: AGORA - 2 * 24 * H }), lead({ id: 'c', status: 'respondeu', respondeuEm: AGORA - 7 * 24 * H }), lead({ id: 'd', status: 'fila', enviadoEm: null })];
  const { leads: depois, expirados } = expirarSemResposta(leads, AGORA, 7);
  assert.equal(expirados, 1);
  assert.deepEqual(depois.map((l) => l.status), ['descartado', 'enviado', 'respondeu', 'fila']);
  assert.match(depois[0].motivo!, /7 dias/);
  const r = resumo(depois);
  assert.equal(r.enviados, 3);
  assert.equal(r.responderam, 1);
  assert.equal(Math.round((r.taxaResposta as number) * 100), 33);
  assert.equal(Math.round(r.medianaHorasAteResposta as number), 24);
  assert.equal(resumo([lead({ real: false })]).taxaResposta, null, 'simulado não entra na taxa');
});

test('config: só endereço da OLX, limites aplicados e modo simulado sempre ligado por padrão', () => {
  assert.equal(urlDeBuscaValida('https://www.olx.com.br/autos-e-pecas/carros'), true);
  assert.equal(urlDeBuscaValida('https://sc.olx.com.br/x'), true);
  assert.equal(urlDeBuscaValida('http://www.olx.com.br/x'), false);
  assert.equal(urlDeBuscaValida('https://olx.com.br.evil.com/x'), false);
  assert.equal(urlDeBuscaValida('https://evil.com/olx.com.br'), false);
  assert.equal(urlDeBuscaValida('javascript:alert(1)'), false);

  const vazio = normalizarConfig(null);
  assert.equal(vazio.modoSimulado, true);
  assert.equal(vazio.pausado, false);
  assert.equal(normalizarConfig({ modoSimulado: 'false' }).modoSimulado, true, 'só o booleano false desliga');
  assert.equal(normalizarConfig({ modoSimulado: false }).modoSimulado, false);

  const c = normalizarConfig({
    buscas: [
      { nome: 'ok', url: 'https://www.olx.com.br/a', maxPaginas: 99, regras: { precoMax: '300000', kmMax: -5 } },
      { nome: 'ruim', url: 'https://evil.com' },
      { id: 'busca1', url: 'https://www.olx.com.br/b' },
    ],
    ritmo: { horaInicio: 20, horaFim: 10, maxPorDia: 9999, intervaloMinSeg: 900, intervaloMaxSeg: 100 },
  });
  assert.equal(c.buscas.length, 2, 'a de fora da OLX cai');
  assert.equal(c.buscas[0].maxPaginas, 5);
  assert.equal(c.buscas[0].regras.precoMax, 300000);
  assert.equal(c.buscas[0].regras.kmMax, 0);
  assert.notEqual(c.buscas[0].id, c.buscas[1].id, 'ids repetidos são separados');
  assert.ok(c.ritmo.horaInicio < c.ritmo.horaFim);
  assert.equal(c.ritmo.maxPorDia, MAX_POR_DIA);
  assert.ok(c.ritmo.intervaloMinSeg <= c.ritmo.intervaloMaxSeg);
});

test('leitura: card real da busca (texto lido na OLX em 29/11/2026)', () => {
  const texto = 'Toyota Hilux CD SRX Plus 4X4 2.8 TDI Die. Aut. 2024\n53.000 km\nBranco\nR$ 275.900\n\nBalneário Camboriú, Praia dos Amores\n\nOntem, 13:48\n\nEnviar mensagem\nSlide 1\nSlide 2\nPatrocinado\nAdicionar aos favoritos';
  const a = parseCard('https://sc.olx.com.br/norte-de-santa-catarina/autos-e-pecas/carros-vans-e-utilitarios/toyota-hilux-cd-srx-plus-4x4-2-8-tdi-die-aut-2024-1533482966', texto, AGORA)!;
  assert.equal(a.id, '1533482966');
  assert.equal(a.titulo, 'Toyota Hilux CD SRX Plus 4X4 2.8 TDI Die. Aut. 2024');
  assert.equal(a.preco, 275900);
  assert.equal(a.km, 53000);
  assert.equal(a.ano, 2024);
  assert.equal(a.cidade, 'Balneário Camboriú, Praia dos Amores');
  assert.equal(a.patrocinado, true);
  assert.equal(a.publicadoEm, Date.UTC(2026, 10, 26, 16, 48));
  assert.equal(parseCard('https://www.olx.com.br/sem-id', texto, AGORA), null);
  const semPreco = parseCard('https://x.olx.com.br/a-1234567', 'Fiat Uno 2010\nSão Paulo\nHoje, 10:00', AGORA)!;
  assert.equal(semPreco.preco, null);
  assert.equal(semPreco.cidade, 'São Paulo');
});

const MSG = 'Olá, tudo bem? Vi seu anúncio do Hilux 2024 em Joinville. Ainda está disponível?';

// Conversa real capturada em 30/11/2026 (mensagem mais nova primeiro; autor, horário e texto em linhas seguidas).
const CARTAO = 'Hoje, 30 de novembro de 2026\nF\nFelipe Leal\n5\nanos na OLX\nComprar\nFazer oferta\nFotos\nCâmera\nVídeos\nDetalhes da conversa\nSom de computador\n\nR$ 450\n\nNegociante\nF\nFelipe Leal\n5 anos na OLX\n1 anuncio\nAcessar perfil completo\nMarcar como não lido\nDenunciar conversa\nBloquear usuário\nExcluir conversa\nRobô OLX: conferindo respostas (supervisionado)\nParar';
const NOSSA = 'Você\n14:49\nOlá, tudo bem? Vi seu anúncio do Som de computador. Ainda está disponível?\nLida';
const TOPO = 'A OLX não solicita seus dados ou envia links por este chat.\n\nF\nSom de computador';

test('resposta: reconhece a fala da outra pessoa pelo formato autor/horário/texto, sem confundir cartão do vendedor nem status', () => {
  const semResposta = `${TOPO}\n${NOSSA}\n${CARTAO}`;
  assert.equal(detectarResposta(semResposta, MSG), false, 'só a nossa mensagem e o cartão do vendedor: sem resposta');
  const comResposta = `${TOPO}\nFelipe Leal\nFelipe Leal\n14:53\nSim, ainda está disponível.\n${NOSSA}\n${CARTAO}`;
  assert.equal(detectarResposta(comResposta, MSG), true, 'a resposta vem ANTES da nossa mensagem no texto');
  assert.equal(detectarResposta('', MSG), false);
  assert.equal(detectarResposta('Você\n09:12\nOlá\nEnviada\nHoje, 29 de novembro de 2026', MSG), false, 'status e cabeçalho de dia não são resposta');
  assert.equal(detectarResposta('Super Auto\n09:40\nBom dia! Está sim.', MSG), true);

  // Conversa com histórico (01/12/2026): o robô mandou de novo para o anúncio do teste de 30/11. A resposta antiga
  // fica ABAIXO da mensagem nova no texto e não conta; só a fala da outra pessoa acima dela é resposta.
  const NOVA = 'Oi, tudo bem? Melhora o preço?';
  const antiga = `Felipe Leal\nFelipe Leal\n14:53\nSim, ainda está disponível.\n${NOSSA}\n${CARTAO}`;
  const reenvio = `${TOPO}\nHoje\nVocê\n15:58\n${NOVA}\nEnviada\n30 de novembro de 2026\n${antiga}`;
  assert.equal(detectarResposta(reenvio, NOVA), false, 'resposta antiga, de antes da mensagem do robô, não é resposta');
  assert.equal(detectarResposta(`${TOPO}\nFelipe Leal\n16:10\nFaço por 420.\n${reenvio.slice(TOPO.length + 1)}`, NOVA), true, 'resposta nova, acima da mensagem do robô');
  // o cliente escreveu à mão depois do robô: a resposta entre as duas ainda conta
  const manual = `${TOPO}\nVocê\n16:20\nPosso buscar amanhã?\nFelipe Leal\n16:10\nFaço por 420.\nVocê\n15:58\n${NOVA}\n${antiga}`;
  assert.equal(detectarResposta(manual, NOVA), true);
});

test('tarefa: prioridade envio > monitor > busca, ritmo respeitado e pausas', () => {
  const cfg = { ...configPadrao(), buscas: [{ id: 'b1', nome: 'B1', ativa: true, montada: null, url: 'https://www.olx.com.br/x?q=a', urls: [], maxPaginas: 2, regras: { ...REGRAS_VAZIAS }, mensagens: [] }] };
  const est = estadoRoboVazio();
  const fila = lead({ id: '111111', status: 'fila', enviadoEm: null, real: false, mensagem: null, cidade: 'Joinville, Centro' });
  const nada = (t: ReturnType<typeof proximaTarefa>) => t.tipo === 'nada';

  assert.deepEqual(proximaTarefa({ ...cfg, pausado: true }, [fila], est, AGORA).tipo, 'nada');
  assert.equal(proximaTarefa(cfg, [fila], { ...est, pausadoAte: AGORA + 1 }, AGORA).tipo, 'nada');

  // ensaio só mapeia: com anúncio pronto e ritmo livre, o robô não abre chat nenhum (cai para a busca vencida)
  assert.equal(cfg.modoSimulado, true);
  const mapa = proximaTarefa(cfg, [fila], est, AGORA, () => 0);
  assert.equal(mapa.tipo, 'buscar', 'no ensaio não há tarefa de envio');
  const quieto = proximaTarefa(cfg, [fila], { ...est, ultimaBuscaEm: { b1: AGORA } }, AGORA);
  assert.equal(quieto.tipo, 'nada');
  if (quieto.tipo === 'nada') assert.match(quieto.motivo, /ensaio: 1 anúncio pronto/);

  const t = proximaTarefa({ ...cfg, modoSimulado: false }, [fila], est, AGORA, () => 0);
  assert.equal(t.tipo, 'enviar');
  if (t.tipo === 'enviar') {
    assert.equal(t.simular, false, 'envio ligado: a extensão aperta enviar');
    assert.equal(t.chatUrl, 'https://chat.olx.com.br/?list-id=111111');
    assert.match(t.texto, /Olá/);
    assert.ok(!t.texto.includes('['), 'variações já sorteadas');
    assert.match(t.texto, / em Joinville\./, '{cidade} sem o bairro');
  }

  // fora do horário escolhido (aqui o padrão, 7h–17h) o robô não faz NADA: nem busca, nem envio, nem olhar o chat
  const enviado = lead({ id: '222222', status: 'enviado', real: true });
  const noite = Date.UTC(2026, 10, 27, 23, 30); // 20:30 de Brasília
  for (const quando of [noite, Date.UTC(2026, 10, 27, 20, 0) /* 17:00 */, Date.UTC(2026, 10, 27, 9, 30) /* 06:30 */]) {
    const t2 = proximaTarefa(cfg, [fila, enviado], est, quando);
    assert.equal(t2.tipo, 'nada');
    if (t2.tipo === 'nada') assert.match(t2.motivo, /horário/);
  }
  // com a janela 0h–24h ele trabalha à noite
  const t24 = proximaTarefa({ ...cfg, ritmo: { ...cfg.ritmo, horaInicio: 0, horaFim: 24 } }, [fila, enviado], est, noite);
  assert.ok(!(t24.tipo === 'nada' && /horário/.test(t24.motivo)), '20:30 com janela 0h–24h');
  assert.equal(proximaTarefa(cfg, [fila, enviado], est, Date.UTC(2026, 10, 29, 18, 0)).tipo, 'nada', 'domingo não está nos dias');

  // dentro do horário, sem poder enviar ainda (intervalo): cai para a busca vencida
  const b = proximaTarefa(cfg, [fila], { ...est, proximoEnvioApos: AGORA + 60_000 }, AGORA);
  assert.equal(b.tipo, 'buscar');
  if (b.tipo === 'buscar') {
    assert.equal(b.urls.length, 2);
    assert.match(b.urls[1], /o=2/);
  }
  // busca recente + nada vencido
  assert.ok(nada(proximaTarefa(cfg, [], { ...est, ultimaBuscaEm: { b1: AGORA - 5 * 60_000 } }, AGORA)));
  // monitor vence antes da busca; só olha enviados DE VERDADE
  assert.equal(proximaTarefa(cfg, [enviado], { ...est, ultimoMonitorEm: AGORA - 31 * 60_000 }, AGORA).tipo, 'monitorar');
  assert.notEqual(proximaTarefa(cfg, [lead({ id: '3', status: 'enviado', real: false })], { ...est, ultimoMonitorEm: 0 }, AGORA).tipo, 'monitorar');
  // intervalo entre envios
  assert.notEqual(proximaTarefa(cfg, [fila], { ...est, proximoEnvioApos: AGORA + 60_000 }, AGORA).tipo, 'enviar');
});

test('aplicar: busca vira fila/ignorado, ensaio não gasta teto real, resposta marca o lead, alerta pausa — e um cliente não vê o do outro', async () => {
  const a = await import('@/lib/olx/armazem');
  const ap = await import('@/lib/olx/aplicar');
  a.usarRepo(new RepoMemoria());
  const C = 'c_um';
  await a.gravarConfig(C, { ...configPadrao(), modoSimulado: false, buscas: [{ id: 'b1', nome: 'B1', ativa: true, montada: null, url: 'https://www.olx.com.br/x', urls: [], maxPaginas: 1, regras: { ...REGRAS_VAZIAS, precoMax: 300000 }, mensagens: [] }] });

  const card = (id: string, preco: string, extra = '') => ({ url: `https://sc.olx.com.br/a/carro-teste-${id}`, texto: `Carro ${id}\nR$ ${preco}\nJoinville\nHoje, 10:00${extra}` });
  const r = await ap.aplicarBusca(C, 'b1', [card('1000001', '100.000'), card('1000002', '900.000'), card('1000003', '120.000', '\nPatrocinado')], AGORA);
  assert.deepEqual(r, { novos: 3, aFila: 1 });
  assert.equal((await ap.aplicarBusca(C, 'b1', [card('1000001', '100.000')], AGORA)).novos, 0, 'não repete anúncio');
  assert.equal((await a.lerEstadoRobo(C)).ultimaBuscaEm.b1, AGORA);
  // placar da rodada: as duas páginas vieram juntas (mesma rodada) e somam
  assert.deepEqual((await a.lerEstadoRobo(C)).leituras.b1, { em: AGORA, porPagina: [3, 1], lidos: 4, ilegiveis: 0, sugestoes: 0, foraDoLugar: 0, jaConhecidos: 1, novos: 3, prontos: 1, amostrasIlegiveis: [] });
  // rodada seguinte (mais de 5 min depois) recomeça o placar; card sem título não entra; a vitrine
  // "Você pode gostar de…" (link /vi/<número>, de outro estado e preço) não vira anúncio nem conta como ilegível
  const sugestao = { url: 'https://www.olx.com.br/vi/1557155578?lis=listing_x', texto: 'Vara de pesca para molinete Starmex Carbon\nFrete grátis\nR$ 190\n30/11/2026, 8:15\nTaubaté - SP' };
  assert.equal(ap.ehSugestaoDaOlx(sugestao.url), true);
  assert.equal(ap.ehSugestaoDaOlx('https://sc.olx.com.br/florianopolis-e-regiao/esportes-e-lazer/esportes-aquaticos/vara-pescar-1553182149'), false);
  await ap.aplicarBusca(C, 'b1', [card('1000001', '100.000'), { url: 'https://sc.olx.com.br/x', texto: '' }, sugestao], AGORA + 60 * 60_000);
  assert.deepEqual((await a.lerEstadoRobo(C)).leituras.b1, { em: AGORA + 60 * 60_000, porPagina: [1], lidos: 1, ilegiveis: 1, sugestoes: 1, foraDoLugar: 0, jaConhecidos: 1, novos: 0, prontos: 0, amostrasIlegiveis: ['sc.olx.com.br/x | 0 car. | '] });
  assert.ok(!(await a.lerLeads(C)).some((l) => l.id === '1557155578'), 'sugestão da OLX não entra na lista');
  assert.deepEqual(await a.lerLeads('c_outro'), [], 'o funil é de cada cliente');
  assert.equal((await ap.aplicarBusca('c_outro', 'b1', [card('1000009', '1')], AGORA)).novos, 0, 'busca de outro cliente não existe para este');

  await ap.aplicarEnvio(C, { leadId: '1000001', ok: true, simulado: true, texto: 'msg' }, AGORA, () => 0);
  let l = (await a.lerLeads(C)).find((x) => x.id === '1000001')!;
  assert.equal(l.status, 'enviado');
  assert.equal(l.real, false);
  assert.equal((await a.lerEstadoRobo(C)).envios.length, 0, 'ensaio não conta no teto de envios reais');
  assert.ok((await a.lerEstadoRobo(C)).proximoEnvioApos > AGORA, 'mas respeita o intervalo');

  // regras trocadas no minuto do envio: o lead virou ignorado, mas a mensagem saiu e fica registrada (não manda de novo)
  await ap.aplicarEnvio(C, { leadId: '1000002', ok: false, simulado: false, motivo: 'x' }, AGORA, () => 0);
  assert.equal((await a.lerLeads(C)).find((x) => x.id === '1000002')!.status, 'ignorado', 'falha não mexe no ignorado');
  await ap.aplicarEnvio(C, { leadId: '1000002', ok: true, simulado: false, texto: 'msg' }, AGORA, () => 0);
  const saiu = (await a.lerLeads(C)).find((x) => x.id === '1000002')!;
  assert.deepEqual([saiu.status, saiu.real], ['enviado', true]);

  await a.atualizarLeads(C, (ls) => ({ leads: ls.map((x) => (x.id === '1000001' ? { ...x, real: true, mensagem: MSG } : x)), resultado: null }));
  const m = await ap.aplicarMonitor(C, [{ leadId: '1000001', texto: `Super Auto\n09:40\nPode vir ver sim\nVocê\n09:12\n${MSG}` }], AGORA + 3_600_000);
  assert.deepEqual(m.respondeu.map((x) => x.leadId), ['1000001']);
  assert.deepEqual([m.respondeu[0].url, m.respondeu[0].preco], ['https://sc.olx.com.br/a/carro-teste-1000001', 100000], 'o aviso leva o link e o preço');
  l = (await a.lerLeads(C)).find((x) => x.id === '1000001')!;
  assert.equal(l.status, 'respondeu');
  assert.deepEqual(l.resposta, { autor: 'Super Auto', texto: 'Pode vir ver sim' }, 'guarda quem respondeu e o quê');
  assert.equal(m.respondeu[0].resposta, 'Pode vir ver sim');

  // Reconferida: volta a "enviado"; a resposta que se confirma não avisa de novo, a que some fica aguardando.
  await a.atualizarLeads(C, (ls) => ({ leads: ls.map((x) => (x.id === '1000001' ? { ...x, status: 'enviado' as const, reconferir: true } : x)), resultado: null }));
  const m2 = await ap.aplicarMonitor(C, [{ leadId: '1000001', texto: '', falas: [{ lado: 'outro', autor: 'Super Auto', hora: '09:40', texto: 'Pode vir ver sim' }, { lado: 'eu', autor: 'Você', hora: '09:12', texto: MSG }] }], AGORA + 7_200_000);
  assert.equal(m2.respondeu.length, 0, 'já tinha sido avisado');
  l = (await a.lerLeads(C)).find((x) => x.id === '1000001')!;
  assert.deepEqual([l.status, l.reconferir, l.respondeuEm], ['respondeu', undefined, AGORA + 3_600_000], 'mantém a hora da primeira resposta');
  await a.atualizarLeads(C, (ls) => ({ leads: ls.map((x) => (x.id === '1000001' ? { ...x, status: 'enviado' as const, reconferir: true } : x)), resultado: null }));
  await ap.aplicarMonitor(C, [{ leadId: '1000001', texto: '', falas: [{ lado: 'eu', autor: 'Admin', hora: '09:40', texto: 'Sou corretor' }, { lado: 'eu', autor: 'Você', hora: '09:12', texto: MSG }] }], AGORA + 7_200_000);
  l = (await a.lerLeads(C)).find((x) => x.id === '1000001')!;
  assert.deepEqual([l.status, l.reconferir, l.respondeuEm, l.resposta], ['enviado', undefined, null, null], 'só a conta falou: continua aguardando');

  await ap.aplicarAlerta(C, 'A OLX bloqueou o acesso', AGORA);
  assert.ok((await a.lerEstadoRobo(C)).pausadoAte >= AGORA + 6 * 3_600_000);
  assert.match((await a.lerEstadoRobo(C)).ultimoErro!, /6 horas/);

  assert.equal((await ap.aplicarSessao(C, false, AGORA)).caiu, true, 'saiu da OLX: avisa');
  assert.equal((await ap.aplicarSessao(C, false, AGORA)).caiu, false, 'avisa uma vez só');
  assert.equal((await ap.aplicarSessao(C, true, AGORA)).caiu, false);
  a.usarRepo(null);
});

test('armazém: gravação condicional — duas escritas ao mesmo tempo não se perdem', async () => {
  const a = await import('@/lib/olx/armazem');
  const repo = new RepoMemoria();
  a.usarRepo(repo);
  await Promise.all(Array.from({ length: 5 }, (_, i) => a.atualizarLeads('c', (ls) => ({ leads: [...ls, lead({ id: `x${i}` })], resultado: null }))));
  assert.equal((await a.lerLeads('c')).length, 5, 'as cinco gravações entraram');
  assert.equal(await repo.gravarDoc('c', 'leads', [], 1), false, 'versão velha é recusada');
  assert.equal((await a.lerConfig('nunca')).modoSimulado, true, 'sem documento: padrão seguro (ensaio)');
  a.usarRepo(null);
});

test('busca montada: endereço da OLX conferido no site em 30/11/2026, recalculado no servidor', () => {
  const r = { ...REGRAS_VAZIAS, precoMin: 100000, precoMax: 300000, apenasParticular: true };
  const f = (o: Partial<ReturnType<typeof filtrosVazios>>) => ({ ...filtrosVazios(), ...o });
  assert.equal(montarUrlBusca(f({ ufs: ['sc'], termo: 'hilux' }), r), 'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/estado-sc?q=hilux&ps=100000&pe=300000&f=p&sf=1');
  assert.equal(montarUrlBusca(f({ categoria: 'motos' }), REGRAS_VAZIAS), 'https://www.olx.com.br/autos-e-pecas/motos?sf=1');
  assert.equal(montarUrlBusca(f({ categoria: 'caminhoes', ufs: ['xx'], termo: ' scania  r450 ' }), REGRAS_VAZIAS), 'https://www.olx.com.br/autos-e-pecas/caminhoes?q=scania+r450&sf=1', 'estado inválido vira Brasil');
  const c = normalizarConfig({ buscas: [{ nome: 'm', montada: { categoria: 'carros', uf: 'PR', termo: 'civic' }, url: 'https://evil.com', regras: { precoMax: 80000 } }] });
  assert.equal(c.buscas.length, 1);
  assert.equal(c.buscas[0].url, 'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/estado-pr?q=civic&pe=80000&sf=1', 'o endereço que veio do navegador é ignorado');
  assert.deepEqual(c.buscas[0].montada?.ufs, ['pr'], 'documento antigo com `uf` vira `ufs`');
  assert.match(descreverBusca(f({ ufs: ['sc'], termo: 'hilux' }), r), /Carros, vans e utilitários · "hilux" · SC · R\$ 100\.000 a R\$ 300\.000 · particular/);
});

test('leitura: card de 30/11/2026 com preço baixado, "Online", "Aceita trocas" e "Chat"', () => {
  const t = 'Toyota Hilux SW4 SRV D4-d 4X4 3.0 TDI Dies. AUT 2013\n219.000 km\nBranco\nAceita trocas\n\nR$ 131.990\n\nR$ 129.990\nOnline\n\nChapecó, Jardim Itália\n\nHoje, 15:54\n\nChat\nSlide 1\nSlide 2\nHistórico Veicular\nAdicionar aos favoritos';
  const a = parseCard('https://sc.olx.com.br/oeste-de-santa-catarina/autos-e-pecas/carros-vans-e-utilitarios/toyota-hilux-sw4-2013-1525573723', t, AGORA)!;
  assert.equal(a.preco, 129990, 'vale o preço atual (o último)');
  assert.equal(a.cidade, 'Chapecó, Jardim Itália', '"Online" não é cidade');
  assert.equal(a.km, 219000);
  assert.equal(a.ano, 2013);
  const b = parseCard('https://sc.olx.com.br/x/hilux-2018-1557258404', 'Toyota Hilux CD SRV 2018\n146.000 km\nPrata\nAceita trocas\nR$ 145.900\n\nFlorianópolis, Ingleses\n\nHoje, 14:34\n\nChat', AGORA)!;
  assert.equal(b.preco, 145900);
  assert.equal(b.cidade, 'Florianópolis, Ingleses');
});

test('filtro: cidades escolhidas comparam só a cidade, sem acento', () => {
  const r = { ...REGRAS_VAZIAS, cidades: ['Florianopolis', 'São José'] };
  assert.equal(aplicarRegras(anuncio({ cidade: 'Florianópolis, Ingleses' }), r, AGORA).ok, true);
  assert.equal(aplicarRegras(anuncio({ cidade: 'São José, Kobrasol' }), r, AGORA).ok, true);
  assert.match(aplicarRegras(anuncio({ cidade: 'Palhoça, Centro' }), r, AGORA).motivo!, /fora das cidades/);
});

test('funil: poda só ignorados antigos e nunca quem recebeu mensagem', () => {
  const velhos = Array.from({ length: 30 }, (_, i) => lead({ id: `i${i}`, status: 'ignorado', encontradoEm: AGORA - 40 * 24 * H, enviadoEm: null }));
  const enviados = Array.from({ length: 5 }, (_, i) => lead({ id: `e${i}`, encontradoEm: AGORA - 90 * 24 * H }));
  const novos = Array.from({ length: 10 }, (_, i) => lead({ id: `n${i}`, status: 'ignorado', encontradoEm: AGORA - H, enviadoEm: null }));
  const p = podarLeads([...velhos, ...enviados, ...novos], AGORA, 20);
  assert.equal(p.filter((l) => l.id.startsWith('e')).length, 5);
  assert.equal(p.filter((l) => l.id.startsWith('i')).length, 0);
  assert.equal(p.length, 15);
  assert.equal(podarLeads(velhos, AGORA, 3000).length, 30, 'abaixo do limite não mexe');
});

test('sessão: assinatura, geração e validade', () => {
  process.env.OLX_SESSION_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!!';
  const v = assinarSessao({ id: 'c_abc', geracao: 3 }, AGORA)!;
  assert.deepEqual(lerSessao(v, AGORA + H), { id: 'c_abc', geracao: 3 });
  assert.equal(lerSessao(v, AGORA + 31 * 24 * H), null, 'vence em 30 dias');
  assert.equal(lerSessao(v.replace('c_abc', 'admin'), AGORA), null, 'trocar o id quebra a assinatura');
  assert.equal(lerSessao(v.replace('.3.', '.4.'), AGORA), null);
  assert.equal(lerSessao('lixo', AGORA), null);
  assert.equal(assinarSessao({ id: 'a.b', geracao: 1 }, AGORA), null, 'id com ponto não entra');
});

test('trava de tentativas: 5 erros no e-mail ou 10 no IP fecham 15 minutos; acerto zera', () => {
  const M = 60_000;
  const falha = (em: number, ip = '1.1.1.1', chave = 'e:a') => ({ em, ip, chave, sucesso: false });
  const quatro = [1, 2, 3, 4].map((i) => falha(AGORA - i * M));
  assert.equal(avaliarBloqueio(quatro, '1.1.1.1', 'e:a', AGORA).bloqueado, false);
  const cinco = [...quatro, falha(AGORA - 30_000)];
  const b = avaliarBloqueio(cinco, '9.9.9.9', 'e:a', AGORA);
  assert.equal(b.bloqueado, true);
  assert.ok(b.esperaSegundos > 14 * 60 && b.esperaSegundos <= 15 * 60);
  assert.equal(avaliarBloqueio(cinco, '9.9.9.9', 'e:a', AGORA + 16 * M).bloqueado, false, 'libera depois de 15 min');
  assert.equal(avaliarBloqueio([...cinco, { em: AGORA - 10_000, ip: '1.1.1.1', chave: 'e:a', sucesso: true }], '1.1.1.1', 'e:a', AGORA).bloqueado, false, 'acerto zera');
  const varredura = Array.from({ length: 10 }, (_, i) => falha(AGORA - i * 1000, '2.2.2.2', `e:${i}`));
  assert.equal(avaliarBloqueio(varredura, '2.2.2.2', 'e:nova', AGORA).bloqueado, true, 'muitos e-mails do mesmo IP');
});

test('contas: cliente entra com a senha dele; bloqueado não entra; administrador entra com a senha do /adm; extensão pareia', async () => {
  process.env.OLX_SESSION_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!!';
  const a = await import('@/lib/olx/armazem');
  const contas = await import('@/lib/olx/contas');
  const { gerarHash } = await import('@/lib/adm/password');
  const repo = new RepoMemoria();
  a.usarRepo(repo);
  process.env.OLX_ADMIN_EMAIL = 'dono@exemplo.com';
  process.env.OLX_ADMIN_PASSWORD_HASH = await gerarHash('senha-do-admin-teste');

  const { cliente, senha } = await contas.criarCliente({ nome: 'Corretor', email: ' Corretor@Exemplo.com ', ativoAte: null, notas: '' }, AGORA);
  assert.equal(cliente.email, 'corretor@exemplo.com');
  assert.match(senha, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.ok(!JSON.stringify(await repo.clientePorId(cliente.id)).includes(senha), 'senha só como hash');
  await assert.rejects(contas.criarCliente({ nome: 'x', email: 'corretor@exemplo.com', ativoAte: null, notas: '' }), /já cadastrado/);

  assert.equal((await contas.autenticar('corretor@exemplo.com', 'errada', '1.1.1.1', AGORA)).ok, false);
  const ok = await contas.autenticar('CORRETOR@exemplo.com', senha, '1.1.1.1', AGORA);
  assert.equal(ok.ok, true);
  assert.equal((await contas.autenticar('ninguem@exemplo.com', senha, '1.1.1.1', AGORA)).ok, false);

  const token = await contas.parearExtensao((await repo.clientePorId(cliente.id))!);
  assert.equal((await contas.clienteDoToken(token))?.id, cliente.id);
  assert.ok(!JSON.stringify(await repo.listarClientes()).includes(token), 'código da extensão só como hash');
  const token2 = await contas.parearExtensao((await repo.clientePorId(cliente.id))!);
  assert.equal(await contas.clienteDoToken(token), null, 'parear de novo desliga o Chrome anterior');
  assert.equal((await contas.clienteDoToken(token2))?.id, cliente.id);

  const trocou = await contas.trocarSenha((await repo.clientePorId(cliente.id))!, senha, 'nova-senha-123');
  assert.equal(trocou.ok, true);
  assert.equal((await repo.clientePorId(cliente.id))!.geracao, 2, 'troca de senha derruba as sessões');

  // O administrador escolhe a senha (6 ou mais) para quem é próximo; vazio continua sorteando.
  await assert.rejects(contas.redefinirSenha((await repo.clientePorId(cliente.id))!, '12345'), /de 6 a 200/);
  assert.equal(await contas.redefinirSenha((await repo.clientePorId(cliente.id))!, '123456'), '123456');
  assert.equal((await contas.autenticar('corretor@exemplo.com', '123456', '5.5.5.5', AGORA)).ok, true);
  assert.equal((await repo.clientePorId(cliente.id))!.geracao, 3, 'senha escolhida também derruba as sessões');
  assert.equal((await contas.trocarSenha((await repo.clientePorId(cliente.id))!, '123456', 'nova-senha-123')).ok, true);

  await contas.editarCliente((await repo.clientePorId(cliente.id))!, { ativo: false });
  assert.equal((await contas.autenticar('corretor@exemplo.com', 'nova-senha-123', '3.3.3.3', AGORA)).ok, false, 'bloqueado não entra');
  assert.equal((await repo.clientePorId(cliente.id))!.extTokenHash, null, 'bloquear desliga a extensão');

  const adm = await contas.autenticar('dono@exemplo.com', 'senha-do-admin-teste', '4.4.4.4', AGORA);
  assert.equal(adm.ok && adm.cliente.papel, 'admin');
  assert.equal((await repo.clientePorId('admin'))?.email, 'dono@exemplo.com');
  assert.equal(assinaturaValida({ ativo: true, ativoAte: AGORA - 1, papel: 'cliente' }, AGORA), false, 'vencido');
  assert.equal(assinaturaValida({ ativo: true, ativoAte: AGORA - 1, papel: 'admin' }, AGORA), true);
  assert.equal(versaoMenor('0.1.5', '0.2.0'), true);
  assert.equal(versaoMenor('0.10.0', '0.9.9'), false);
  a.usarRepo(null);
});

test('telegram: link assinado liga o chat, aviso chega com botão, /parar e bot bloqueado desligam', async () => {
  process.env.OLX_SESSION_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!!';
  delete process.env.OLX_TELEGRAM_TOKEN;
  const a = await import('@/lib/olx/armazem');
  const tg = await import('@/lib/olx/telegram');
  const contas = await import('@/lib/olx/contas');
  const repo = new RepoMemoria();
  a.usarRepo(repo);
  tg.esquecerBot();
  const chamadas: { metodo: string; corpo: Record<string, unknown> }[] = [];
  let bloqueado = false;
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const metodo = String(url).split('/').pop() as string;
    const corpo = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    chamadas.push({ metodo, corpo });
    if (metodo === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'seabra_teste_bot', is_bot: true } }));
    if (metodo === 'sendMessage' && bloqueado) return new Response(JSON.stringify({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }));
    return new Response(JSON.stringify({ ok: true, result: true }));
  }) as typeof fetch;
  const ultimoTexto = () => String(chamadas.filter((c) => c.metodo === 'sendMessage').at(-1)?.corpo.text ?? '');
  try {
    assert.equal(await tg.botConfigurado(AGORA), null, 'sem bot configurado');
    const TOKEN = `123456:${'a'.repeat(35)}`;
    assert.equal((await tg.configurarBot('abc', 'https://x', AGORA)).ok, false, 'token sem cara de token');
    assert.equal((await tg.configurarBot(TOKEN, 'http://localhost:3000', AGORA)).ok, false, 'webhook só em https');
    assert.deepEqual(await tg.configurarBot(TOKEN, 'https://www.sistemaseabra.com.br', AGORA), { ok: true, usuario: 'seabra_teste_bot' });
    const hook = chamadas.find((c) => c.metodo === 'setWebhook') as { corpo: Record<string, unknown> };
    assert.equal(hook.corpo.url, 'https://www.sistemaseabra.com.br/olx/api/telegram');
    assert.equal(tg.webhookAutentico(hook.corpo.secret_token as string), true);
    assert.equal(tg.webhookAutentico('outro'), false);
    assert.equal(tg.webhookAutentico(null), false);
    assert.equal((await tg.botConfigurado(AGORA))?.usuario, 'seabra_teste_bot');

    const { cliente } = await contas.criarCliente({ nome: 'Corretor <Zé>', email: 'tg@exemplo.com', ativoAte: null, notas: '' }, AGORA);
    const link = tg.linkLigacao({ usuario: 'seabra_teste_bot' }, cliente.id, AGORA) as string;
    assert.match(link, /^https:\/\/t\.me\/seabra_teste_bot\?start=[A-Za-z0-9_-]{1,64}$/);
    const codigo = link.split('start=')[1];
    assert.equal(tg.lerCodigoLigacao(codigo, AGORA), cliente.id);
    assert.equal(tg.lerCodigoLigacao(codigo, AGORA + 3 * H), null, 'vence em 2 horas');
    assert.equal(tg.lerCodigoLigacao(codigo.replace(/.$/, (x) => (x === 'a' ? 'b' : 'a')), AGORA), null, 'assinatura mexida não vale');
    assert.equal(tg.lerCodigoLigacao(`admin-${codigo.split('-').slice(-2).join('-')}`, AGORA), null, 'não dá para trocar o cliente do link');

    const msg = (texto: string, chat = 555) => ({ message: { text: texto, chat: { id: chat, type: 'private' }, from: { first_name: 'Zé', last_name: 'Corretor' } } });
    await tg.processarAtualizacao(msg(`/start ${codigo}`), AGORA);
    let c = (await repo.clientePorId(cliente.id)) as NonNullable<Awaited<ReturnType<typeof repo.clientePorId>>>;
    assert.deepEqual([c.telegramChatId, c.telegramNome], ['555', 'Zé Corretor']);
    assert.match(ultimoTexto(), /^Pronto, Zé\./);

    await repo.salvarCliente({ ...cliente, ultimoLoginEm: AGORA });
    assert.equal((await repo.clientePorId(cliente.id))?.telegramChatId, '555', 'salvar o cliente (login, senha) não apaga o Telegram');

    await tg.processarAtualizacao(msg(`/start ${codigo}`, 777), AGORA + 3 * H);
    assert.match(ultimoTexto(), /venceu/);
    await tg.processarAtualizacao(msg('oi'), AGORA);
    assert.match(ultimoTexto(), /Minha conta/, 'qualquer outra coisa recebe a ajuda');
    const antes = chamadas.length;
    await tg.processarAtualizacao({ message: { text: `/start ${codigo}`, chat: { id: -100, type: 'group' } } }, AGORA);
    assert.equal(chamadas.length, antes, 'grupo é ignorado');

    c = (await repo.clientePorId(cliente.id)) as typeof c;
    const av = tg.avisoResposta(c, { leadId: '1557149342', titulo: 'Hilux <SRX> & cia', url: 'https://sc.olx.com.br/a/hilux-1557149342', preco: 189900, cidade: 'Joinville, Centro' });
    assert.match(av.texto, /Hilux &lt;SRX&gt; &amp; cia/);
    assert.match(av.texto, /R\$ 189\.900 · Joinville\n/);
    assert.match(av.texto, /Corretor &lt;Zé&gt;/);
    assert.equal(av.botoes[0][0].url, 'https://chat.olx.com.br/?list-id=1557149342');
    assert.equal(av.botoes[1][0].url, 'https://sc.olx.com.br/a/hilux-1557149342');
    assert.equal(tg.avisoResposta(c, { leadId: '1', titulo: 't', url: 'javascript:alert(1)', preco: null, cidade: '' }).botoes.length, 1, 'link estranho não vira botão');
    assert.deepEqual(await tg.avisar(c, av.texto, av.botoes), { ok: true });
    const enviado = chamadas.filter((x) => x.metodo === 'sendMessage').at(-1)?.corpo as Record<string, unknown>;
    assert.equal(enviado.chat_id, '555');
    assert.equal(enviado.parse_mode, 'HTML');

    await tg.processarAtualizacao(msg('/parar'), AGORA);
    assert.equal((await repo.clientePorId(cliente.id))?.telegramChatId, null, '/parar desliga');
    assert.match(ultimoTexto(), /Desliguei/);

    await repo.definirTelegram(cliente.id, '555', 'Zé');
    bloqueado = true;
    assert.equal((await tg.avisar((await repo.clientePorId(cliente.id)) as typeof c, 'oi')).ok, false);
    assert.equal((await repo.clientePorId(cliente.id))?.telegramChatId, null, 'bot bloqueado pelo cliente: desliga sozinho');
    assert.equal((await tg.avisar((await repo.clientePorId(cliente.id)) as typeof c, 'oi')).erro, 'o Telegram não está ligado');
    assert.ok(!JSON.stringify(await repo.listarClientes()).includes(TOKEN), 'o token do bot não vai para o cliente');
  } finally {
    globalThis.fetch = fetchOriginal;
    tg.esquecerBot();
    a.usarRepo(null);
  }
});

test('produto qualquer: busca em todas as categorias e card de "vara de pesca" (lidos na OLX em 30/11/2026)', () => {
  const r = { ...REGRAS_VAZIAS, apenasParticular: true };
  assert.equal(montarUrlBusca({ ...filtrosVazios('todas'), ufs: ['sc'], termo: 'vara de pesca' }, r), 'https://www.olx.com.br/estado-sc?q=vara+de+pesca&f=p&sf=1');
  assert.equal(montarUrlBusca({ ...filtrosVazios('todas'), termo: 'vara de pesca' }, r), 'https://www.olx.com.br/brasil?q=vara+de+pesca&f=p&sf=1');
  assert.equal(normalizarConfig({ buscas: [{ montada: { categoria: 'todas', uf: 'sc', termo: 'molinete' } }] }).buscas[0].url, 'https://www.olx.com.br/estado-sc?q=molinete&sf=1');

  const loja = parseCard('https://sc.olx.com.br/florianopolis-e-regiao/esportes-e-lazer/kit-de-pesca-1369387640', 'Kit de pesca ultra light vara 1,80 molinete 1000\nEntrega Fácil\n\nsbrivarolla\n5.0\n\nR$ 200\nem até 1x de R$ 200,00 sem juros\n\nFlorianópolis, Ingleses\n\nHoje, 10:21\n\nSlide 1\nSlide 2\nAdicionar aos favoritos', AGORA);
  assert.deepEqual([loja?.preco, loja?.cidade], [200, 'Florianópolis, Ingleses'], 'parcelas e nota do vendedor não viram cidade');
  const frete = parseCard('https://sc.olx.com.br/x/vara-netuno-1557287455', 'VENDO VARA DE PESCA NETUNO COM CARRETILHA ABUGARCIA UNOX\nFrete grátis\nAté 10x sem juros\nR$ 1.200\nem até 10x de R$ 120,00 sem juros\n\nFlorianópolis, Ingleses do Rio Vermelho\n\nHoje, 16:02\n\nSlide 1\nAdicionar aos favoritos', AGORA);
  assert.deepEqual([frete?.id, frete?.preco, frete?.cidade, frete?.km], ['1557287455', 1200, 'Florianópolis, Ingleses do Rio Vermelho', null]);
  assert.equal(frete?.publicadoEm, Date.UTC(2026, 10, 27, 19, 2));
});

test('busca nova: marca e modelo, ano e km na OLX, vários estados, municípios e imóveis (conferidos na OLX em 30/11/2026)', () => {
  const r = { ...REGRAS_VAZIAS, anoMin: 2018, anoMax: 2022, kmMax: 100000, apenasParticular: true };
  // carros: marca e modelo no caminho; ano (rs/re) e km (me) como a própria OLX escreve
  assert.deepEqual(montarUrlsBusca({ ...filtrosVazios(), marcas: ['toyota'], modelos: [{ marca: 'toyota', modelo: 'hilux' }], ufs: ['sc', 'pr'] }, r), [
    'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/toyota/hilux/estado-sc?rs=2018&re=2022&me=100000&f=p&sf=1',
    'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/toyota/hilux/estado-pr?rs=2018&re=2022&me=100000&f=p&sf=1',
  ]);
  assert.equal(montarUrlBusca({ ...filtrosVazios(), marcas: ['../evil'], modelos: [{ marca: '../evil', modelo: 'hilux' }] }, REGRAS_VAZIAS), 'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios?sf=1', 'marca torta não entra no caminho (e o modelo cai junto)');
  // imóveis: venda/aluguel e tipo no caminho; ano e km não se aplicam
  assert.equal(montarUrlBusca({ ...filtrosVazios('imoveis'), negocio: 'aluguel', tipoImovel: 'casas', ufs: ['sc'] }, { ...r, precoMin: 1500, precoMax: 3000 }), 'https://www.olx.com.br/imoveis/aluguel/casas/estado-sc?ps=1500&pe=3000&f=p&sf=1');
  assert.equal(montarUrlBusca({ ...filtrosVazios('imoveis'), tipoImovel: 'todos', ufs: ['sc'] }, REGRAS_VAZIAS), 'https://www.olx.com.br/imoveis/venda/estado-sc?sf=1');

  // normalização: município puxa o estado e tem endereço próprio; imóvel perde ano/km; marca só em carro
  const c = normalizarConfig({
    buscas: [
      { montada: { categoria: 'imoveis', negocio: 'venda', tipoImovel: 'apartamentos', ufs: [], municipios: [{ uf: 'SC', nome: 'Joinville' }, { uf: 'sc', nome: 'Joinville' }, { uf: 'pr', nome: 'Curitiba' }] }, regras: { anoMin: 2010, kmMax: 5 } },
      { montada: { categoria: 'motos', marca: 'honda', ufs: ['sc'] } },
    ],
  });
  const [imovel, moto] = c.buscas;
  assert.deepEqual(imovel.montada?.ufs, ['sc', 'pr']);
  assert.deepEqual(imovel.montada?.municipios, [{ uf: 'sc', nome: 'Joinville' }, { uf: 'pr', nome: 'Curitiba' }], 'repetido sai');
  assert.deepEqual(imovel.regras.cidades, ['Joinville', 'Curitiba']);
  assert.deepEqual([imovel.regras.anoMin, imovel.regras.kmMax], [null, null]);
  assert.deepEqual(imovel.urls, ['https://www.olx.com.br/imoveis/venda/apartamentos/estado-sc/joinville?sf=1', 'https://www.olx.com.br/imoveis/venda/apartamentos/estado-pr/curitiba?sf=1']);
  assert.deepEqual([moto.montada?.marcas, moto.montada?.modelos], [['honda'], []], 'moto tem marca (desde 03/12/2026), sem modelo');

  // tarefa: página 1 de cada lugar antes da página 2
  const cfg = { ...configPadrao(), buscas: [{ ...imovel, maxPaginas: 2 }] };
  const t = proximaTarefa(cfg, [], estadoRoboVazio(), AGORA);
  assert.equal(t.tipo, 'buscar');
  if (t.tipo === 'buscar') assert.deepEqual(t.urls.map((x) => x.replace('https://www.olx.com.br/imoveis/venda/apartamentos/', '')), ['estado-sc/joinville?sf=1', 'estado-pr/curitiba?sf=1', 'estado-sc/joinville?sf=1&o=2', 'estado-pr/curitiba?sf=1&o=2']);

  // card de imóvel: área, IPTU, condomínio e "direto com o proprietário" não viram cidade
  const ap = parseCard('https://sc.olx.com.br/x/apartamento-1500000001', 'Apartamento 3 Quartos com 1 Suíte - Jardim Atlântico\n109m²\n3\n3\n2\nR$ 1.490.000\nIPTU R$ 20\nCondomínio R$ 850\n\nFlorianópolis, Jardim Atlântico\n\nHoje, 20:40\n\nChat\nSlide 1\nAdicionar aos favoritos', AGORA);
  assert.deepEqual([ap?.preco, ap?.cidade, ap?.km], [1490000, 'Florianópolis, Jardim Atlântico', null]);
  const casa = parseCard('https://sc.olx.com.br/x/casa-1500000002', 'Alugo casa Navegantes SC\n50m²\n2\n1\n1\nDireto com o proprietário\nR$ 1.500\n\nNavegantes, Machados\n\nHoje, 19:35\n\nChat', AGORA);
  assert.deepEqual([casa?.preco, casa?.cidade], [1500, 'Navegantes, Machados']);
  // ano/km que o card não mostra não derrubam o anúncio: a OLX já filtrou no endereço
  assert.equal(aplicarRegras(anuncio({ ano: null, km: null }), { ...REGRAS_VAZIAS, anoMin: 2018, kmMax: 100000 }, AGORA).ok, true);
  assert.match(aplicarRegras(anuncio({ ano: 2015 }), { ...REGRAS_VAZIAS, anoMin: 2018 }, AGORA).motivo!, /ano abaixo/);
});

test('várias marcas e modelos: um endereço por modelo (ou marca inteira) e por lugar; documento antigo vira lista', () => {
  const base = 'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/';
  const f = {
    ...filtrosVazios(),
    marcas: ['toyota', 'honda'],
    modelos: [{ marca: 'toyota', modelo: 'hilux' }, { marca: 'toyota', modelo: 'corolla' }],
    ufs: ['pr', 'sc'],
    municipios: [{ uf: 'sc', nome: 'Joinville' }],
  };
  const urls = montarUrlsBusca(f, REGRAS_VAZIAS);
  assert.deepEqual(urls.map((u) => u.replace(base, '').replace('?sf=1', '')), [
    'toyota/hilux/estado-pr',
    'toyota/hilux/estado-sc/joinville',
    'toyota/corolla/estado-pr',
    'toyota/corolla/estado-sc/joinville',
    'honda/estado-pr',
    'honda/estado-sc/joinville',
  ]);
  // o link "Ver na OLX" diz o carro e o lugar quando há mais de um carro
  assert.deepEqual(urls.slice(0, 2).map((u) => rotuloEndereco(u, f)), ['Hilux · PR', 'Hilux · Joinville (SC)']);
  assert.equal(rotuloEndereco(urls[4], f), 'Honda · PR');
  assert.equal(rotuloEndereco(montarUrlsBusca({ ...f, marcas: ['toyota'], modelos: [] }, REGRAS_VAZIAS)[1], { ...f, marcas: ['toyota'], modelos: [] }), 'Joinville (SC)', 'um carro só: só o lugar');
  assert.match(descreverBusca(f, REGRAS_VAZIAS), /^Toyota Hilux, Toyota Corolla, Honda · Joinville, PR/);

  // documento antigo (marca e modelo, um de cada) continua valendo; modelo de marca não marcada sai
  const c = normalizarConfig({
    buscas: [
      { montada: { categoria: 'carros', marca: 'toyota', modelo: 'hilux', ufs: ['sc'] } },
      { montada: { categoria: 'carros', marcas: ['ford', '../x'], modelos: [{ marca: 'ford', modelo: 'ranger' }, { marca: 'fiat', modelo: 'toro' }, { marca: 'ford', modelo: 'ranger' }] } },
    ],
  });
  assert.deepEqual([c.buscas[0].montada?.marcas, c.buscas[0].montada?.modelos], [['toyota'], [{ marca: 'toyota', modelo: 'hilux' }]]);
  assert.deepEqual(c.buscas[0].urls, [`${base}toyota/hilux/estado-sc?sf=1`]);
  assert.deepEqual([c.buscas[1].montada?.marcas, c.buscas[1].montada?.modelos], [['ford'], [{ marca: 'ford', modelo: 'ranger' }]]);
});

test('nome automático da busca: o que e onde, curto', () => {
  assert.equal(nomeAutomatico(filtrosVazios()), 'Carros · Brasil');
  assert.equal(nomeAutomatico({ ...filtrosVazios(), marcas: ['toyota'], modelos: [{ marca: 'toyota', modelo: 'hilux' }], ufs: ['sc'], municipios: [{ uf: 'sc', nome: 'Joinville' }] }), 'Hilux · Joinville');
  assert.equal(nomeAutomatico({ ...filtrosVazios(), marcas: ['toyota', 'honda', 'ford'], ufs: ['sc', 'pr', 'rs'] }), 'Toyota, Honda +1 · SC, PR +1');
  assert.equal(nomeAutomatico({ ...filtrosVazios('imoveis'), negocio: 'aluguel', tipoImovel: 'casas', ufs: ['sc'] }), 'Casas para alugar · SC');
  assert.equal(nomeAutomatico({ ...filtrosVazios('todas'), termo: 'vara de pesca', ufs: ['sc'] }), 'Vara de pesca · SC');
});

test('município direto na OLX: caminho próprio, estado inteiro junto e rodízio (conferido na OLX em 30/11/2026)', () => {
  // o caminho é o nome do IBGE sem acento, com hífen ("Herval d'Oeste" → herval-d-oeste, visto no autocompletar da OLX)
  assert.equal(slugLugar("Herval d'Oeste"), 'herval-d-oeste');
  assert.equal(slugLugar('Balneário Camboriú'), 'balneario-camboriu');
  assert.equal(slugLugar("Olhos-d'Água"), 'olhos-d-agua');
  assert.equal(caminhoMunicipio({ uf: 'sc', nome: 'Joinville' }), 'estado-sc/joinville');
  assert.equal(caminhoMunicipio({ uf: 'xx', nome: 'Joinville' }), null);

  // SC só em dois municípios, PR inteiro: um endereço por lugar, e o filtro de cidade sai (recusaria o PR)
  const c = normalizarConfig({ buscas: [{ montada: { categoria: 'carros', marca: 'toyota', ufs: ['pr'], municipios: [{ uf: 'sc', nome: 'Joinville' }, { uf: 'sc', nome: 'Balneário Camboriú' }] } }] });
  const [b] = c.buscas;
  assert.deepEqual(b.urls.map((u) => u.replace('https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/toyota/', '')), ['estado-pr?sf=1', 'estado-sc/joinville?sf=1', 'estado-sc/balneario-camboriu?sf=1']);
  assert.deepEqual(b.regras.cidades, []);
  assert.match(descreverBusca(b.montada!, b.regras), /Joinville, Balneário Camboriú, PR/);
  assert.deepEqual(b.urls.map((u) => rotuloLugar(u, b.montada)), ['PR', 'Joinville (SC)', 'Balneário Camboriú (SC)']);

  // só municípios: o filtro de cidade fica de reserva; sobra do modo "colar endereço" não vale na busca montada
  const so = normalizarConfig({ buscas: [{ montada: { categoria: 'imoveis', municipios: [{ uf: 'sc', nome: "Herval d'Oeste" }] }, regras: { cidades: ['Lages'] } }, { montada: { categoria: 'imoveis', ufs: ['sc'] }, regras: { cidades: ['Lages'] } }] });
  assert.deepEqual(so.buscas[0].regras.cidades, ["Herval d'Oeste"]);
  assert.deepEqual(so.buscas[1].regras.cidades, []);
  // o card escreve a cidade do jeito da OLX: pontuação e caixa não importam
  assert.equal(aplicarRegras(anuncio({ cidade: "Herval D'Oeste, Centro" }), so.buscas[0].regras, AGORA).ok, true);

  // muitos lugares: 12 páginas por rodada, e cada rodada pega a vez seguinte até passar por todos
  const muitos = normalizarConfig({ buscas: [{ montada: { categoria: 'carros', ufs: ['sc', 'pr', 'rs', 'sp', 'rj', 'mg', 'go'] }, maxPaginas: 5 }] });
  const vistos = new Set<string>();
  for (let giro = 0; giro < 4; giro++) {
    const t = proximaTarefa({ ...configPadrao(), buscas: muitos.buscas }, [], { ...estadoRoboVazio(), giroBusca: { [muitos.buscas[0].id]: giro } }, AGORA);
    assert.equal(t.tipo, 'buscar');
    if (t.tipo !== 'buscar') continue;
    assert.equal(t.urls.length, 10, 'dois estados de 5 páginas');
    assert.ok(t.urls.slice(0, 2).every((u) => !u.includes('o=')), 'a página 1 de cada lugar vem primeiro');
    for (const u of t.urls) vistos.add(u.match(/estado-([a-z]{2})/)![1]);
  }
  assert.equal(vistos.size, 7, 'em 4 rodadas todos os estados foram lidos');
});

test('página de município: card de outra cidade (região expandida pela OLX) nem entra; rodízio conta rodadas, não páginas', async () => {
  const a = await import('@/lib/olx/armazem');
  const ap = await import('@/lib/olx/aplicar');
  a.usarRepo(new RepoMemoria());
  const C = 'c_lugar';
  const cfg = normalizarConfig({ modoSimulado: false, buscas: [{ id: 'b1', montada: { categoria: 'imoveis', negocio: 'aluguel', tipoImovel: 'casas', municipios: [{ uf: 'sc', nome: 'Balneário Camboriú' }, { uf: 'sc', nome: 'Florianópolis' }] } }] });
  await a.gravarConfig(C, cfg);
  const [bc, fln] = cfg.buscas[0].urls;
  assert.match(bc, /estado-sc\/balneario-camboriu/);
  const card = (id: string, cidade: string) => ({ url: `https://sc.olx.com.br/a/casa-${id}`, texto: `Casa ${id}\nR$ 3.000\n\n${cidade}\n\nHoje, 10:00` });

  // na página de Balneário Camboriú, a casa de Florianópolis que a OLX pôs para completar fica de fora...
  const r1 = await ap.aplicarBusca(C, 'b1', [card('2000001', 'Balneário Camboriú, Centro'), card('2000002', 'Florianópolis, Centro')], AGORA, bc);
  assert.deepEqual(r1, { novos: 1, aFila: 1 });
  // ...e entra quando aparece na página do lugar dela
  const r2 = await ap.aplicarBusca(C, 'b1', [card('2000002', 'Florianópolis, Centro')], AGORA + 20_000, fln);
  assert.deepEqual(r2, { novos: 1, aFila: 1 });
  // extensão antiga (sem o endereço): vale o filtro de cidades da busca inteira
  const r3 = await ap.aplicarBusca(C, 'b1', [card('2000003', 'Itajaí, Centro')], AGORA + 40_000);
  assert.deepEqual(r3, { novos: 1, aFila: 0 });

  // as três páginas vieram a segundos uma da outra: uma rodada só
  assert.equal((await a.lerEstadoRobo(C)).giroBusca.b1, 1);
  await ap.aplicarBusca(C, 'b1', [], AGORA + 3_600_000, bc);
  assert.equal((await a.lerEstadoRobo(C)).giroBusca.b1, 2, 'uma hora depois é outra rodada');
  a.usarRepo(null);

  // "todas as categorias": sem categoria a OLX não aceita o município no caminho; busca o estado e confere a cidade
  const todas = normalizarConfig({ buscas: [{ montada: { categoria: 'todas', termo: 'vara de pesca', municipios: [{ uf: 'sc', nome: 'Joinville' }] } }] }).buscas[0];
  assert.deepEqual(todas.urls, ['https://www.olx.com.br/estado-sc?q=vara+de+pesca&sf=1']);
  assert.deepEqual(cidadesDaPagina(todas.montada, todas.urls[0]), ['Joinville', 'joinville']);
  assert.equal(rotuloLugar(todas.urls[0], todas.montada), 'Joinville (SC)');
  // estado inteiro e endereço que não é de estado: qualquer cidade
  assert.equal(cidadesDaPagina({ municipios: [{ uf: 'sc', nome: 'Joinville' }] }, 'https://www.olx.com.br/imoveis/venda/estado-pr?sf=1'), null);
  assert.equal(cidadesDaPagina({ municipios: [{ uf: 'sc', nome: 'Joinville' }] }, 'https://www.olx.com.br/brasil?q=x'), null);
});

test('municípios: todo nome do IBGE vira um caminho válido na OLX, e as exceções existem na lista', async () => {
  const { readFileSync } = await import('node:fs');
  const lista = JSON.parse(readFileSync('public/olx/municipios.json', 'utf8')) as Record<string, string[]>;
  const todos = Object.entries(lista).flatMap(([uf, nomes]) => nomes.map((nome) => ({ uf, nome })));
  assert.ok(todos.length > 5500);
  const sem = todos.filter((m) => caminhoMunicipio(m) == null).map((m) => `${m.uf}|${m.nome}`);
  assert.deepEqual(sem.sort(), ['ma|Ribeirãozinho do Maranhão', 'mt|Boa Esperança do Norte'], 'só os que a OLX não tem');
  const caminhos = todos.map(caminhoMunicipio).filter((c): c is string => c != null);
  assert.ok(caminhos.every((c) => /^estado-[a-z]{2}\/[a-z0-9-]+$/.test(c)));
  assert.equal(new Set(caminhos).size, caminhos.length, 'dois municípios nunca dão o mesmo endereço');
  // exceções conferidas na OLX pelo código do IBGE (a chave tem de bater com o nome da lista, senão a exceção não vale)
  assert.equal(caminhoMunicipio({ uf: 'rn', nome: 'Campo Grande' }), 'estado-rn/augusto-severo');
  assert.equal(caminhoMunicipio({ uf: 'to', nome: 'Tabocão' }), 'estado-to/fortaleza-do-tabocao');
  for (const k of ['ba|Muquém do São Francisco', 'ba|Santa Terezinha', 'mg|Barão do Monte Alto', 'mg|Dona Euzébia', 'mg|São Tomé das Letras', 'mt|Santo Antônio de Leverger', 'rn|Arez', 'rn|Assú', 'rn|Campo Grande', 'rr|São Luiz do Anauá', 'se|Amparo do São Francisco', 'se|Graccho Cardoso', 'to|Tabocão']) {
    const [uf, nome] = k.split('|');
    assert.ok(lista[uf].includes(nome), `${k} está na lista do IBGE`);
    assert.notEqual(caminhoMunicipio({ uf, nome }), `estado-${uf}/${slugLugar(nome)}`, `${k} foge da regra`);
  }
});

test('relatar problema: texto e print conferidos, contexto só com o que o navegador pode contar', async () => {
  const png = 'data:image/jpeg;base64,' + 'A'.repeat(100);
  assert.deepEqual(lerRelato({ texto: '  Cliquei em salvar\r\ne sumiu  ', imagem: png, contexto: { aba: 'O que buscar', modo: 'real', pagina: '/olx' } }), {
    tipo: 'bug',
    texto: 'Cliquei em salvar\ne sumiu',
    imagem: png,
    contexto: { aba: 'O que buscar', pagina: '/olx' },
  });
  assert.deepEqual(lerRelato({ texto: '', imagem: png }), { tipo: 'bug', texto: '', imagem: png, contexto: {} }, 'só o print vale');
  assert.equal((lerRelato({ tipo: 'melhoria', texto: 'horário por busca' }) as { tipo: string }).tipo, 'melhoria');
  assert.equal((lerRelato({ tipo: 'qualquer', texto: 'oi' }) as { tipo: string }).tipo, 'bug', 'tipo desconhecido vira bug');
  assert.ok('erro' in lerRelato({ texto: '   ' }), 'sem texto e sem print, recusa');
  assert.match((lerRelato({ tipo: 'melhoria', texto: '' }) as { erro: string }).erro, /melhoria/);
  assert.ok('erro' in lerRelato({ texto: 'oi', imagem: 'javascript:alert(1)' }), 'imagem só como data URL de imagem');
  assert.ok('erro' in lerRelato({ texto: 'oi', imagem: 'data:image/svg+xml;base64,AAAA' }), 'svg não');
  assert.ok('erro' in lerRelato({ texto: 'oi', imagem: 'data:image/jpeg;base64,' + 'A'.repeat(MAX_IMAGEM_RELATO) }), 'grande demais');
  assert.equal((lerRelato({ texto: 'x'.repeat(5000) }) as { texto: string }).texto.length, 4000);

  // o aviso do Telegram escapa o texto do cliente e só põe botão com https
  const a = avisoRelato({ nome: 'Ana <b>', email: 'ana@x.com' }, 'quebrou <script>', true, 'Resultados', 'https://www.sistemaseabra.com.br/olx/admin#relatos');
  assert.match(a.texto, /Ana &lt;b&gt;/);
  assert.match(a.texto, /quebrou &lt;script&gt;/);
  assert.match(a.texto, /com print · aba Resultados/);
  assert.match(a.texto, /Bug relatado/);
  assert.equal(a.botoes.length, 1);
  assert.match(avisoRelato({ nome: 'Ana', email: 'a@x.com' }, 'ideia', false, null, 'https://x/olx/admin', 'melhoria').texto, /Melhoria sugerida/);
  assert.equal(avisoRelato({ nome: 'Ana', email: 'a@x.com' }, '', false, null, 'http://localhost:3000/olx/admin').botoes.length, 0);

  // repositório em memória: cria, lista sem imagem, lê a imagem, marca, conta por dia
  const r = new RepoMemoria();
  const id = await r.criarRelato({ clienteId: 'c1', criadoEm: AGORA, tipo: 'melhoria', texto: 'oi', contexto: { aba: 'Resultados' }, imagem: png });
  const [l] = await r.listarRelatos(10);
  assert.deepEqual([l.id, l.tipo, l.temImagem, l.status, 'imagem' in l], [id, 'melhoria', true, 'novo', false]);
  assert.equal(await r.imagemRelato(id), png);
  assert.equal(await r.marcarRelato(id, 'resolvido', AGORA + 1), true);
  assert.equal((await r.listarRelatos(10))[0].resolvidoEm, AGORA + 1);
  assert.equal(await r.contarRelatosDesde('c1', AGORA - 1), 1);
  assert.equal(await r.contarRelatosDesde('c2', 0), 0);
});

test('ponte: o painel conecta a extensão de um cliente sem outra extensão trabalhando na conta', () => {
  const agora = 1_800_000_000_000;
  const cliente = { papel: 'cliente' as const, extTokenHash: null };
  assert.deepEqual(decidirPonte(cliente, { extensaoVistaEm: null }, agora), { conectar: true });
  // Pareada antes, mas sem sinal há mais de 5 min: o Chrome novo assume.
  assert.deepEqual(decidirPonte({ ...cliente, extTokenHash: 'h' }, { extensaoVistaEm: agora - PONTE_OUTRA_ATIVA_MS - 1 }, agora), { conectar: true });
  // Outra extensão trabalhando agora: trocar de Chrome é pelo ícone, não pelo painel.
  assert.deepEqual(decidirPonte({ ...cliente, extTokenHash: 'h' }, { extensaoVistaEm: agora - 60_000 }, agora), { conectar: false, motivo: 'outro-chrome' });
  // Sinal recente de uma extensão que já foi desligada (sem código no banco) não segura a conta.
  assert.deepEqual(decidirPonte(cliente, { extensaoVistaEm: agora - 60_000 }, agora), { conectar: true });
  assert.deepEqual(decidirPonte({ papel: 'admin', extTokenHash: null }, { extensaoVistaEm: null }, agora), { conectar: false, motivo: 'admin' });
});

test('regras da busca mudaram: ignorados são relidos, prontos que não passam viram ignorados, enviados não mudam', () => {
  const base = normalizarConfig({ buscas: [{ id: 'b1', nome: 'Vara', url: 'https://www.olx.com.br/estado-sc?q=vara', regras: { palavrasObrigatorias: ['Vara'] } }, { id: 'b2', nome: 'Outra', url: 'https://www.olx.com.br/estado-sc?q=molinete' }] });
  const nova = normalizarConfig({ ...base, buscas: base.buscas.map((b) => (b.id === 'b1' ? { ...b, regras: { ...b.regras, palavrasObrigatorias: ['Vara de pesca'], idadeMaxDias: 30 } } : b)) });
  assert.deepEqual(buscasComRegrasNovas(base, nova), ['b1']);
  assert.deepEqual(buscasComRegrasNovas(base, normalizarConfig(JSON.parse(JSON.stringify(base)))), []);
  const lead = (id: string, buscaId: string, status: Lead['status'], titulo: string, extra: Partial<Lead> = {}): Lead => ({ id, url: `https://sc.olx.com.br/x-${id}`, titulo, preco: 70, cidade: 'Florianópolis', buscaId, status, motivo: null, encontradoEm: 1, enviadoEm: null, respondeuEm: null, ultimaVerificacaoEm: null, mensagem: null, tentativas: 0, real: false, ...extra });
  const leads = [
    lead('1', 'b1', 'ignorado', 'Kit de pesca'),
    lead('2', 'b1', 'fila', 'Vara de pesca telescópica'),
    lead('3', 'b1', 'fila', 'Vara para Molinete Voxxi'),
    lead('4', 'b1', 'enviado', 'Vara para carretilha', { enviadoEm: 5, mensagem: 'Oi', motivo: 'ensaio: não apertei enviar' }),
    lead('5', 'b1', 'enviado', 'Vara para molinete', { enviadoEm: 5, real: true }),
    lead('6', 'b2', 'ignorado', 'Molinete'),
    lead('7', 'b1', 'enviado', 'Vara de pesca 2,10 m', { enviadoEm: 5, mensagem: 'Oi', motivo: 'ensaio: não apertei enviar' }),
  ];
  const r = reavaliarComRegrasNovas(leads, nova.buscas.filter((b) => b.id === 'b1'), Date.UTC(2026, 11, 1));
  assert.equal(r.esquecidos, 1, 'só o ignorado da busca mudada é esquecido');
  assert.equal(r.barrados, 2);
  const por = new Map(r.leads.map((l) => [l.id, l]));
  assert.deepEqual([...por.keys()], ['2', '3', '4', '5', '6', '7']);
  assert.equal(por.get('2')?.status, 'fila', 'passa no título; a idade (que o lead não guarda) não barra aqui');
  assert.equal(por.get('3')?.status, 'ignorado');
  assert.equal(por.get('3')?.motivo, 'falta "Vara de pesca" no título');
  assert.equal(por.get('4')?.status, 'ignorado', 'ensaio antigo que não passa');
  assert.equal(por.get('4')?.enviadoEm, null);
  assert.equal(por.get('5')?.status, 'enviado', 'mensagem real nunca é mexida');
  assert.equal(por.get('6')?.status, 'ignorado', 'outra busca fica como está');
  assert.deepEqual({ s: por.get('7')?.status, e: por.get('7')?.enviadoEm, m: por.get('7')?.mensagem }, { s: 'fila', e: null, m: null }, 'ensaio antigo que passa volta a ser pronto');
});

test('card de produto com a data "18 de nov, 10:53" (lido na busca de vara de pesca em 01/12/2026)', () => {
  const agora = Date.UTC(2026, 11, 1, 15, 0);
  const url = 'https://sc.olx.com.br/florianopolis-e-regiao/esportes-e-lazer/esportes-aquaticos/vara-para-molinete-voxxi-v400-1802-1-80-m-15-30-lb-1554048679';
  const a = parseCard(url, 'Vara para Molinete Voxxi V400 1802 - 1,80 m 15-30 lb\nR$ 70\n\nFlorianópolis, Ingleses\n\n18 de nov, 10:53\n\nChat\nSlide 1\nSlide 2\nAdicionar aos favoritos', agora);
  assert.ok(a);
  assert.equal(a.preco, 70);
  assert.equal(a.cidade, 'Florianópolis, Ingleses');
  assert.equal(a.publicadoEm, Date.UTC(2026, 10, 18, 13, 53));
  const kit = parseCard('https://sc.olx.com.br/florianopolis-e-regiao/esportes-e-lazer/esportes-aquaticos/kit-de-pesca-infantil-1491358316', 'Kit de pesca infantil\nEntrega Fácil\n\nsbrivarolla\n5.0\n\nR$ 80\nem até 1x de R$ 80,00 sem juros\n\nFlorianópolis, Ingleses\n\n12 de nov, 11:44\n\nSlide 1\nAdicionar aos favoritos', agora);
  assert.equal(kit?.publicadoEm, Date.UTC(2026, 10, 12, 14, 44));
  assert.equal(kit?.cidade, 'Florianópolis, Ingleses');
});

test('saudação segue a hora de Brasília e a prévia de cada anúncio não muda entre atualizações', () => {
  const manha = Date.UTC(2026, 11, 1, 13, 0); // 10h em Brasília
  const tarde = Date.UTC(2026, 11, 1, 17, 19); // 14h19
  assert.equal(ajustarSaudacao('Bom dia, tudo bem?', manha), 'Bom dia, tudo bem?');
  assert.equal(ajustarSaudacao('Bom dia, tudo bem?', tarde), 'Boa tarde, tudo bem?');
  assert.equal(ajustarSaudacao('BOM DIA!', tarde), 'BOA TARDE!');
  assert.equal(ajustarSaudacao('oi, boa noite', manha), 'oi, bom dia');
  assert.equal(ajustarSaudacao('Olá, tudo bem?', tarde), 'Olá, tudo bem?', 'sem saudação de horário, nada muda');
  assert.equal(renderizar('[Bom dia], tudo bem? Melhora o preço?', { titulo: 'Vara', cidade: 'Florianópolis', preco: 70, agora: tarde }), 'Boa tarde, tudo bem? Melhora o preço?');
  assert.equal(renderizar('[Bom dia], tudo bem?', { titulo: 'Vara', cidade: 'Florianópolis', preco: 70 }), 'Bom dia, tudo bem?', 'sem o instante, fica como foi escrito');

  const a = sorteioFixo('1554048679');
  const b = sorteioFixo('1554048679');
  const sa = [a(), a(), a()];
  assert.deepEqual(sa, [b(), b(), b()]);
  assert.ok(sa.every((x) => x >= 0 && x < 1));
  assert.notDeepEqual(sa, [sorteioFixo('1491358316')(), 0, 0]);
});

test('buscar agora: só as buscas ligadas, e não a que acabou de ser lida', () => {
  const cfg = normalizarConfig({ buscas: [{ id: 'b1', nome: 'A', url: 'https://www.olx.com.br/estado-sc?q=a' }, { id: 'b2', nome: 'B', url: 'https://www.olx.com.br/estado-sc?q=b' }, { id: 'b3', nome: 'C', url: 'https://www.olx.com.br/estado-sc?q=c', ativa: false }] });
  const agora = Date.UTC(2026, 11, 1, 17, 0);
  const r = buscasParaAgora(cfg, { b1: agora - 30 * 60_000, b2: agora - BUSCAR_AGORA_MIN_MS + 1, b3: agora - 60 * 60_000 }, agora);
  assert.deepEqual(r.liberadas, ['b1']);
  assert.deepEqual(r.ultimaBuscaEm, { b2: agora - BUSCAR_AGORA_MIN_MS + 1, b3: agora - 60 * 60_000 });
  const t = proximaTarefa(cfg, [], { ...estadoRoboVazio(), ultimaBuscaEm: r.ultimaBuscaEm }, agora);
  assert.equal(t.tipo, 'buscar');
  if (t.tipo === 'buscar') assert.equal(t.buscaId, 'b1', 'a liberada é lida na próxima conversa da extensão');
});

test('pausa automática: sai quando a extensão sobe de versão ou quando o cliente retoma', () => {
  const agora = Date.UTC(2026, 11, 2, 16, 43);
  const pausado = { ...estadoRoboVazio(), sessao: 'verificacao' as const, pausadoAte: agora + 45 * 60_000, ultimoErro: 'A OLX respondeu "captcha na página" — pausei por 6 horas.', extensaoVersao: '0.3.2' };
  const subiu = marcarPresenca(pausado, '0.3.4', agora);
  assert.equal(subiu.pausadoAte, 0);
  assert.equal(subiu.ultimoErro, null);
  assert.equal(subiu.sessao, 'desconhecida');
  assert.equal(subiu.extensaoVersao, '0.3.4');
  assert.equal(subiu.extensaoVistaEm, agora);
  const t = proximaTarefa(configPadrao(), [], subiu, agora);
  assert.ok(!(t.tipo === 'nada' && t.motivo.startsWith('pausa automática')), 'a tarefa já não para na pausa');

  const mesma = marcarPresenca({ ...pausado, extensaoVersao: '0.3.4' }, '0.3.4', agora);
  assert.equal(mesma.pausadoAte, pausado.pausadoAte, 'mesma versão: a pausa fica');
  assert.equal(marcarPresenca(pausado, null, agora).pausadoAte, pausado.pausadoAte, 'sem versão no pedido: a pausa fica');
  assert.equal(marcarPresenca({ ...pausado, extensaoVersao: null }, '0.3.4', agora).pausadoAte, pausado.pausadoAte, 'primeira vez vista: a pausa fica');

  const retomado = soltarPausa({ ...pausado, sessao: 'expirada' });
  assert.equal(retomado.pausadoAte, 0);
  assert.equal(retomado.sessao, 'expirada', 'só a verificação vira "não conferido"');
});

test('recados: o admin escreve, o cliente vê o número dos não lidos e ao abrir eles somem', async () => {
  assert.deepEqual(lerRecado({ clienteId: 'c1', texto: '  Oi\r\nTudo certo  ' }), { clienteId: 'c1', texto: 'Oi\nTudo certo', relatoId: null });
  assert.ok('erro' in lerRecado({ clienteId: 'c1', texto: '   ' }));
  assert.ok('erro' in lerRecado({ texto: 'oi' }));
  assert.ok('erro' in lerRecado({ clienteId: 'c1', texto: 'x'.repeat(4001) }));
  assert.ok('erro' in lerRecado({ clienteId: 'c1', texto: 'oi', relatoId: 'nao-e-uuid' }));

  const dia = Date.UTC(2026, 11, 2, 15, 0); // 12h em Brasília
  assert.equal(sobreRelato({ tipo: 'bug', criadoEm: dia, texto: 'O robô  não\nliga' }), 'Seu bug de 02/12: “O robô não liga”');
  assert.equal(sobreRelato({ tipo: 'melhoria', criadoEm: dia, texto: '' }), 'Sua melhoria de 02/12 (só o print)');
  assert.ok(sobreRelato({ tipo: 'bug', criadoEm: dia, texto: 'a'.repeat(300) }).endsWith('…”'));

  const repo = new RepoMemoria();
  await repo.criarRecado({ clienteId: 'c1', criadoEm: dia, texto: 'primeiro', relatoId: null, sobre: null });
  await repo.criarRecado({ clienteId: 'c1', criadoEm: dia + 60_000, texto: 'segundo', relatoId: null, sobre: null });
  await repo.criarRecado({ clienteId: 'c2', criadoEm: dia, texto: 'de outro', relatoId: null, sobre: null });
  const doC1 = await repo.listarRecados('c1', 30);
  assert.deepEqual(doC1.map((r) => r.texto), ['segundo', 'primeiro'], 'mais novo primeiro, só do cliente');
  assert.equal(naoLidos(doC1), 2);
  assert.equal(await repo.marcarRecadosLidos('c1', dia + 120_000), 2);
  assert.equal(naoLidos(await repo.listarRecados('c1', 30)), 0);
  assert.equal(naoLidos(await repo.listarRecados('c2', 30)), 1, 'o do outro cliente continua não lido');
  assert.equal(await repo.marcarRecadosLidos('c1', dia + 180_000), 0);

  const a = avisoRecado({ nome: 'Invest <Cartas>' }, 'Tirei a <pausa>', 'Seu bug de 02/12: “x”', 'https://www.sistemaseabra.com.br/olx');
  assert.ok(a.texto.includes('Tirei a &lt;pausa&gt;') && a.texto.includes('Invest &lt;Cartas&gt;'));
  assert.equal(a.botoes[0][0].url, 'https://www.sistemaseabra.com.br/olx');
  assert.equal(avisoRecado({ nome: 'X' }, 'oi', null, 'http://localhost:3000/olx').botoes.length, 0);
});

test('configuração guiada: o robô só trabalha depois dela, o progresso volta normalizado e o teto do ritmo vale', () => {
  const agora = new Date('2026-12-03T10:00:00-03:00').getTime(); // quinta, 10h: dentro do horário
  const cfg = normalizarConfig({ buscas: [{ id: 'b1', nome: 'B1', url: 'https://www.olx.com.br/estado-sc?q=hilux' }] });
  assert.deepEqual(cfg.inicio, { passo: 0, concluidoEm: null, acompanhadoEm: null }, 'config de antes de 03/12 começa a configuração guiada');
  const t = tarefaBruta(cfg, [], estadoRoboVazio(), agora);
  assert.ok(t.tipo === 'nada' && t.motivo.startsWith('configuração inicial'));
  // O robô trabalha já nas telas da busca, do ensaio e do envio (acompanhadoEm ainda vazio).
  assert.equal(tarefaBruta({ ...cfg, inicio: { passo: 7, concluidoEm: agora, acompanhadoEm: null } }, [], estadoRoboVazio(), agora).tipo, 'buscar');
  assert.deepEqual(normalizarConfig({ inicio: { passo: 99, concluidoEm: 'ontem' } }).inicio, { passo: TELAS_CONFIGURACAO - 1, concluidoEm: null, acompanhadoEm: null }, 'sem a configuração feita, não passa da tela do resumo');
  assert.deepEqual(normalizarConfig({ inicio: { passo: 99, concluidoEm: 1764770000000, acompanhadoEm: null } }).inicio, { passo: TELAS_INICIO - 1, concluidoEm: 1764770000000, acompanhadoEm: null });
  assert.deepEqual(
    normalizarConfig({ inicio: { passo: 3.4, concluidoEm: 1764770000000 } }).inicio,
    { passo: 3, concluidoEm: 1764770000000, acompanhadoEm: 1764770000000 },
    'quem terminou antes das telas da busca, do ensaio e do envio não volta para elas',
  );
  assert.deepEqual(normalizarConfig({ inicio: { passo: 8, concluidoEm: 1764770000000, acompanhadoEm: 'x' } }).inicio, { passo: 8, concluidoEm: 1764770000000, acompanhadoEm: null });
  const r = normalizarConfig({ ritmo: { maxPorDia: 500, maxPorHora: 60, intervaloMinSeg: 30, intervaloMaxSeg: 30 } }).ritmo;
  assert.deepEqual([r.maxPorDia, r.maxPorHora, r.intervaloMinSeg, r.intervaloMaxSeg], [MAX_POR_DIA, MAX_POR_HORA, INTERVALO_MIN_SEG, INTERVALO_MIN_SEG]);
  // Os três ritmos da tela (50, 100, 200): dentro dos tetos e alcançáveis no dia de 7h às 17h pelo intervalo médio
  assert.deepEqual(RITMOS_PRONTOS.map((x) => x.maxPorDia), [50, 100, 200]);
  for (const x of RITMOS_PRONTOS) {
    assert.deepEqual(normalizarConfig({ ritmo: x }).ritmo.maxPorDia, x.maxPorDia, x.rotulo);
    const media = (x.intervaloMinSeg + x.intervaloMaxSeg) / 2;
    assert.ok((10 * 3600) / media >= x.maxPorDia, `${x.rotulo}: o intervalo deixa chegar a ${x.maxPorDia}`);
    assert.ok(3600 / media <= x.maxPorHora + 8, `${x.rotulo}: teto da hora perto do ritmo`);
  }
  assert.ok(RITMOS_PRONTOS.some((x) => x.maxPorDia === configPadrao().ritmo.maxPorDia), 'conta nova já vem num dos três');
});

/** Conta trabalhando direito na sexta 27/11 às 15h: configurada, extensão viva, OLX logada, busca lida há pouco. */
function contaSaudavel(o: { agora?: number; minSemSinal?: number } = {}): EntradaDiagnostico {
  const agora = o.agora ?? AGORA;
  const config = {
    ...configPadrao(),
    modoSimulado: false,
    inicio: { passo: TELAS_INICIO - 1, concluidoEm: agora - 24 * H, acompanhadoEm: agora - 24 * H },
    buscas: [{ id: 'b1', nome: 'B1', ativa: true, montada: null, url: 'https://www.olx.com.br/x', urls: [], maxPaginas: 1, regras: { ...REGRAS_VAZIAS }, mensagens: [] }],
  };
  const estado = {
    ...estadoRoboVazio(),
    sessao: 'ok' as const,
    extensaoVistaEm: agora - (o.minSemSinal ?? 1) * 60_000,
    extensaoVersao: VERSAO_ATUAL_EXTENSAO,
    ultimaBuscaEm: { b1: agora - 20 * 60_000 },
    leituras: { b1: { em: agora - 20 * 60_000, porPagina: [50], lidos: 50, ilegiveis: 0, sugestoes: 0, foraDoLugar: 0, jaConhecidos: 0, novos: 0, prontos: 0 } },
  };
  return { papel: 'cliente', assinaturaValida: true, extensaoPareada: true, telegram: { disponivel: true, ligado: true }, config, estado, agora };
}

test('diagnóstico: conta saudável dá tudo certo; cada defeito aparece com o que fazer e para onde ir', () => {
  const base = contaSaudavel();
  assert.deepEqual(resumirDiagnostico(diagnosticar(base)), { nivel: 'ok', problemas: [] });
  assert.equal(textoDiagnostico(diagnosticar(base)), 'Tudo certo');
  const achar = (e: EntradaDiagnostico, id: string) => diagnosticar(e).find((i) => i.id === id);

  const calada = achar(contaSaudavel({ minSemSinal: 120 }), 'sinal');
  assert.equal(calada?.nivel, 'erro');
  assert.match(calada!.titulo, /sem sinal há 2 h/);
  assert.equal(calada?.ir, 'Extensão');
  assert.equal(achar(contaSaudavel({ minSemSinal: 4 }), 'sinal')?.nivel, 'ok', 'até 5 min sem sinal é normal');

  const deslogada = achar({ ...base, estado: { ...base.estado, sessao: 'expirada' } }, 'olx');
  assert.deepEqual([deslogada?.nivel, deslogada?.ir], ['erro', 'olx']);
  assert.equal(achar({ ...base, estado: { ...base.estado, extensaoVersao: '0.3.2' } }, 'versao')?.nivel, 'erro');
  const sem = diagnosticar({ ...base, extensaoPareada: false });
  assert.equal(sem.find((i) => i.id === 'extensao')?.nivel, 'erro');
  assert.equal(sem.find((i) => i.id === 'sinal'), undefined, 'sem extensão, não fala de sinal');
  assert.equal(achar({ ...base, config: { ...base.config, modoSimulado: true } }, 'envio')?.nivel, 'aviso');
  assert.match(achar({ ...base, config: { ...base.config, inicio: { passo: 2, concluidoEm: null, acompanhadoEm: null } } }, 'configuracao')!.detalhe!, /tela 3 de 10/);
  assert.equal(achar({ ...base, papel: 'admin', config: { ...base.config, inicio: { passo: 0, concluidoEm: null, acompanhadoEm: null } } }, 'configuracao'), undefined, 'admin não passa pela configuração');
  assert.equal(achar({ ...base, estado: { ...base.estado, pausadoAte: AGORA + H } }, 'pausa')?.nivel, 'erro');
  assert.equal(achar({ ...base, config: { ...base.config, buscas: [] } }, 'buscas')?.nivel, 'erro');
  assert.equal(achar({ ...base, config: { ...base.config, mensagensPadrao: ['Oi {nome_errado}'] } }, 'mensagem')?.nivel, 'erro');
  assert.equal(achar({ ...base, telegram: { disponivel: true, ligado: false } }, 'telegram')?.nivel, 'aviso');
  assert.equal(achar({ ...base, telegram: { disponivel: false, ligado: false } }, 'telegram'), undefined, 'sem bot, nem fala de Telegram');
  const parada = { ...base, estado: { ...base.estado, ultimaBuscaEm: { b1: AGORA - 4 * H } } };
  assert.equal(achar(parada, 'buscas')?.nivel, 'aviso', 'busca sem rodar há mais de 3 rodadas no horário');
  assert.deepEqual(resumirDiagnostico(diagnosticar({ ...base, estado: { ...base.estado, sessao: 'expirada' }, config: { ...base.config, modoSimulado: true } })).problemas, ['OLX deslogada', 'Em ensaio: só mapeia, não envia'], 'erros antes dos avisos');
});

test('vigia: só avisa o que para o robô, no horário, depois de 30 min calado; avisa uma vez e quando volta', () => {
  assert.deepEqual(problemasDaVigia(contaSaudavel()), {});
  assert.deepEqual(problemasDaVigia(contaSaudavel({ minSemSinal: 10 })), {}, 'Chrome reiniciando não vira aviso');
  assert.deepEqual(Object.keys(problemasDaVigia(contaSaudavel({ minSemSinal: 45 })) ?? {}), ['sinal']);
  const base = contaSaudavel({ minSemSinal: 45 });
  assert.equal(problemasDaVigia({ ...base, agora: AGORA + 5 * H, estado: { ...base.estado, extensaoVistaEm: AGORA + 5 * H - 45 * 60_000 } }), null, '20h: fora do horário, nada a dizer');
  assert.equal(problemasDaVigia({ ...base, config: { ...base.config, pausado: true } }), null, 'pausado pelo cliente');
  assert.equal(problemasDaVigia({ ...base, config: { ...base.config, inicio: { passo: 1, concluidoEm: null, acompanhadoEm: null } } }), null, 'ainda na configuração');
  assert.equal(problemasDaVigia({ ...base, assinaturaValida: false }), null);
  assert.deepEqual(problemasDaVigia({ ...contaSaudavel(), config: { ...contaSaudavel().config, modoSimulado: true } }), {}, 'ensaio não é parada');

  let r = compararVigia({}, { c1: { sinal: 'Extensão sem sinal há 45 min' }, c2: {} });
  assert.deepEqual(r.mudancas, [{ clienteId: 'c1', novos: ['Extensão sem sinal há 45 min'], voltou: false }]);
  r = compararVigia(r.avisados, { c1: { sinal: 'Extensão sem sinal há 50 min' }, c2: {} });
  assert.deepEqual(r.mudancas, [], 'o mesmo problema não é avisado de novo');
  r = compararVigia(r.avisados, { c1: null, c2: {} });
  assert.deepEqual([r.mudancas, Object.keys(r.avisados)], [[], ['c1']], 'fora do horário: guarda o que estava, sem aviso');
  r = compararVigia(r.avisados, { c1: { sinal: 'x', olx: 'OLX deslogada' }, c2: {} });
  assert.deepEqual(r.mudancas, [{ clienteId: 'c1', novos: ['OLX deslogada'], voltou: false }]);
  r = compararVigia(r.avisados, { c1: {}, c2: {} });
  assert.deepEqual(r.mudancas, [{ clienteId: 'c1', novos: [], voltou: true }]);
  assert.deepEqual(r.avisados, {});
});

test('vigia: rodada de 5 em 5 min manda ao admin no Telegram, com o botão do painel do cliente', async () => {
  process.env.OLX_SESSION_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!!';
  delete process.env.OLX_TELEGRAM_TOKEN;
  const a = await import('@/lib/olx/armazem');
  const tg = await import('@/lib/olx/telegram');
  const contas = await import('@/lib/olx/contas');
  const { vigiar } = await import('@/lib/olx/vigia');
  const repo = new RepoMemoria();
  a.usarRepo(repo);
  tg.esquecerBot();
  const enviados: Record<string, unknown>[] = [];
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const metodo = String(url).split('/').pop() as string;
    if (metodo === 'sendMessage') enviados.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
    if (metodo === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'seabra_teste_bot', is_bot: true } }));
    return new Response(JSON.stringify({ ok: true, result: true }));
  }) as typeof fetch;
  try {
    await tg.configurarBot(`123456:${'a'.repeat(35)}`, 'https://www.sistemaseabra.com.br', AGORA);
    const adm = (await contas.criarCliente({ nome: 'Felipe', email: 'adm@exemplo.com', ativoAte: null, notas: '' }, AGORA)).cliente;
    await repo.salvarCliente({ ...adm, papel: 'admin' });
    await repo.definirTelegram(adm.id, '999', 'Felipe');
    const cli = (await contas.criarCliente({ nome: 'Corretor', email: 'cli@exemplo.com', ativoAte: null, notas: '' }, AGORA)).cliente;
    await repo.salvarCliente({ ...cli, extTokenHash: 'h' });
    const saudavel = contaSaudavel({ minSemSinal: 45 });
    await a.gravarConfig(cli.id, saudavel.config);
    await a.atualizarEstado(cli.id, () => saudavel.estado);

    await vigiar('https://www.sistemaseabra.com.br', AGORA);
    assert.equal(enviados.length, 1);
    assert.equal(enviados[0].chat_id, '999', 'vai para o admin, não para o cliente');
    assert.match(String(enviados[0].text), /Corretor<\/b>: o robô parou\n• Extensão sem sinal há 45 min/);
    assert.match(JSON.stringify(enviados[0].reply_markup), /olx\?c=/);

    await vigiar('https://www.sistemaseabra.com.br', AGORA + 60_000);
    await vigiar('https://www.sistemaseabra.com.br', AGORA + 6 * 60_000);
    assert.equal(enviados.length, 1, 'de 5 em 5 min, e o mesmo problema uma vez só');

    await a.atualizarEstado(cli.id, (e) => ({ ...e, extensaoVistaEm: AGORA + 11 * 60_000 }));
    await vigiar('https://www.sistemaseabra.com.br', AGORA + 12 * 60_000);
    assert.equal(enviados.length, 2);
    assert.match(String(enviados[1].text), /voltou a trabalhar/);
  } finally {
    globalThis.fetch = fetchOriginal;
    tg.esquecerBot();
    a.usarRepo(null);
  }
});

test('marcas de moto no endereço e de caminhão no título (conferidos na OLX em 03/12/2026)', () => {
  // motos: as 147 marcas do filtro da OLX; o nome vira o caminho, e L'Aquila perde o apóstrofo
  assert.equal(MARCAS_MOTO.length, 147);
  const slugs = new Set(MARCAS_MOTO.map((m) => m.slug));
  for (const s of ['honda', 'yamaha', 'harley-davidson', 'royal-enfield', 'cfmoto', 'mv-agusta', 'moto-chefe', 'mobilli', 'casa-do-triciclo', 'lon-v', 'laquila']) assert.ok(slugs.has(s), s);
  assert.equal(MARCAS_MOTO[0].slug, 'honda', 'as mais procuradas primeiro');

  const moto = { ...filtrosVazios('motos'), marcas: ['honda', 'yamaha'], ufs: ['sc'] };
  const urls = montarUrlsBusca(moto, { ...REGRAS_VAZIAS, anoMin: 2020 });
  assert.deepEqual(urls, [
    'https://www.olx.com.br/autos-e-pecas/motos/honda/estado-sc?rs=2020&sf=1',
    'https://www.olx.com.br/autos-e-pecas/motos/yamaha/estado-sc?rs=2020&sf=1',
  ]);
  assert.equal(rotuloEndereco(urls[1], moto), 'Yamaha · SC');
  assert.equal(nomeAutomatico(moto), 'Motos Honda, Yamaha · SC');
  assert.match(descreverBusca(moto, REGRAS_VAZIAS), /^Motos: Honda, Yamaha · SC/);

  // caminhões: a OLX ignora a marca no endereço, então ele é um só e o título decide
  const caminhao = { ...filtrosVazios('caminhoes'), marcas: ['volvo', 'mercedes-benz'], ufs: ['sc'] };
  assert.deepEqual(montarUrlsBusca(caminhao, REGRAS_VAZIAS), ['https://www.olx.com.br/autos-e-pecas/caminhoes/estado-sc?sf=1']);
  for (const t of ['Volvo FH 540 6x4', 'VOLVO FH540 GLOBETROTTER', 'ACTROS 2651', 'Mercedes bens 710', 'MB 1620 truck', 'M.Benz Atego 2426']) assert.ok(tituloDasMarcas(t, caminhao.marcas), t);
  for (const t of ['Scania R540 6x4', 'VW Constellation 24.280', 'Caminhão câmbio manual']) assert.equal(tituloDasMarcas(t, caminhao.marcas), false, t);
  assert.ok(tituloDasMarcas('MAN TGX 28.440 2018', ['man']));
  assert.equal(tituloDasMarcas('Caminhão manual toco', ['man']), false, '"manual" não é MAN');
  assert.ok(tituloDasMarcas('Qualquer caminhão', []), 'sem marca, tudo serve');

  const r = REGRAS_VAZIAS;
  assert.equal(aplicarRegras(anuncio({ titulo: 'Volvo FH 460' }), r, AGORA, caminhao).ok, true);
  assert.match(aplicarRegras(anuncio({ titulo: 'Scania R450' }), r, AGORA, caminhao).motivo!, /marcas escolhidas/);
  assert.equal(aplicarRegras(anuncio({ titulo: 'Scania R450' }), r, AGORA, moto).ok, true, 'moto não passa pelo filtro do título');

  // config: marca de caminhão desconhecida sai; moto não tem modelo
  const c = normalizarConfig({
    buscas: [
      { montada: { categoria: 'caminhoes', marcas: ['volvo', 'tesla', 'scania'], ufs: ['sc'] } },
      { montada: { categoria: 'motos', marcas: ['honda'], modelos: [{ marca: 'honda', modelo: 'cg-160' }], ufs: ['sc'] } },
    ],
  });
  assert.deepEqual(c.buscas[0].montada?.marcas, ['volvo', 'scania']);
  assert.deepEqual(c.buscas[1].montada?.modelos, []);
  assert.equal(c.buscas[1].url, 'https://www.olx.com.br/autos-e-pecas/motos/honda/estado-sc?sf=1');

  // trocar as marcas do caminhão reavalia os anúncios já achados, como uma regra nova
  const depois = { ...c, buscas: c.buscas.map((b, i) => (i === 0 ? { ...b, montada: { ...b.montada!, marcas: ['scania'] } } : b)) };
  assert.deepEqual(buscasComRegrasNovas(c, depois), [c.buscas[0].id]);
  const lead: Lead = { id: '9', url: 'https://x', titulo: 'Volvo FH 540', preco: null, cidade: 'Joinville', buscaId: c.buscas[0].id, status: 'fila', motivo: null, encontradoEm: AGORA, enviadoEm: null, respondeuEm: null, ultimaVerificacaoEm: null, mensagem: null, tentativas: 0, real: false };
  const re = reavaliarComRegrasNovas([lead], depois.buscas, AGORA);
  assert.equal(re.leads[0].status, 'ignorado');
  assert.match(re.leads[0].motivo!, /marcas escolhidas/);
});

test('janela estreita: cidade e data escondidas pela OLX chegam pelos pedaços de texto do card (Amarok SC, 03/12/2026)', () => {
  const agora = Date.UTC(2026, 11, 3, 22, 0); // 19h em Brasília
  const url = 'https://sc.olx.com.br/florianopolis-e-regiao/autos-e-pecas/carros-vans-e-utilitarios/volkswagen-amarok-high-cd-2-0-16v-tdi-4x4-dies-aut-2016-1536803400';
  // O que a janela de 520 px mostrava (sem cidade nem data): era descartado com "data de publicação não lida".
  const visivel = parseCard(url, 'Volkswagen Amarok High.cd 2.0 16V TDI 4X4 Dies. AUT 2016\n141.000 km\nAceita trocas\n\nR$ 105.900\n\nR$ 99.900\nChat\nDestaque\nAdicionar aos favoritos', agora);
  assert.equal(visivel?.publicadoEm, null);
  // Os pedaços de texto do mesmo card, na ordem da página (extensão 0.3.6).
  const pedacos = ['Volkswagen Amarok High.cd 2.0 16V TDI 4X4 Dies. AUT 2016', '141.000 km', 'Preto', '2.0 - 2.9', 'Pick-up', 'Aceita trocas', 'R$ 105.900', 'R$ 99.900', 'São José, Barreiros', 'Hoje, 18:10', 'Chat', 'Ir para o', 'slide anterior', 'Ir para o', 'próximo slide', 'Slide', '1', 'Slide', '2', 'Destaque', 'Adicionar aos favoritos'];
  const a = parseCard(url, pedacos.join('\n'), agora);
  assert.ok(a);
  assert.equal(a.titulo, 'Volkswagen Amarok High.cd 2.0 16V TDI 4X4 Dies. AUT 2016');
  assert.equal(a.preco, 99900);
  assert.equal(a.km, 141000);
  assert.equal(a.ano, 2016);
  assert.equal(a.cidade, 'São José, Barreiros');
  assert.equal(a.publicadoEm, Date.UTC(2026, 11, 3, 21, 10));
  const v = aplicarRegras(a, { ...REGRAS_VAZIAS, anoMin: 2016, anoMax: 2024, idadeMaxDias: 7, apenasParticular: true, ignorarPatrocinados: true }, agora, { categoria: 'carros', marcas: ['vw-volkswagen'] });
  assert.equal(v.ok, true, v.motivo ?? '');
});

test('card em layout que a OLX muda: selo antes do título, cidade e data na mesma linha, selo entre o preço e a cidade, e o título lido do link (0.3.7)', () => {
  const agora = Date.UTC(2026, 11, 3, 22, 0); // 19h em Brasília
  const url = 'https://sc.olx.com.br/norte-de-santa-catarina/autos-e-pecas/carros-vans-e-utilitarios/fiat-toro-freedom-2019-1557000111';
  // Como a lista aparecia no Chrome do primeiro cliente (foto de 03/12/2026): selo sobre a foto, "Festival de carros", "cidade | data".
  const texto = 'Destaque\nFiat Toro Freedom 1.8 16V Flex Aut. 2019\n88.000 km\nR$ 92.900\nFestival de carros\nOnline\nJoinville, Iririú | Hoje, 18:38\nEnviar mensagem';
  const a = parseCard(url, texto, agora)!;
  assert.equal(a.titulo, 'Fiat Toro Freedom 1.8 16V Flex Aut. 2019', 'o selo em cima não é o título');
  assert.deepEqual([a.preco, a.km, a.ano, a.cidade], [92900, 88000, 2019, 'Joinville, Iririú']);
  assert.equal(a.publicadoEm, Date.UTC(2026, 11, 3, 21, 38));
  assert.equal(a.patrocinado, false);
  assert.equal(aplicarRegras(a, { ...REGRAS_VAZIAS, idadeMaxDias: 7, apenasParticular: true }, agora).ok, true);

  // "Patrocinado" em cima do título continua contando como patrocinado.
  assert.equal(parseCard(url, `Patrocinado\n${texto}`, agora)!.patrocinado, true);
  assert.equal(parseCard(url, `Patrocinado\n${texto}`, agora)!.titulo, 'Fiat Toro Freedom 1.8 16V Flex Aut. 2019');

  // Selo que eu nunca vi, entre o preço e a cidade: a cidade é a linha logo antes da data.
  const novo = parseCard(url, 'Fiat Toro Freedom 1.8 16V Flex Aut. 2019\nR$ 92.900\nOferta relâmpago\nJoinville, Iririú\nHoje, 18:38\nChat', agora)!;
  assert.equal(novo.cidade, 'Joinville, Iririú');
  // Sem data no card, vale a regra antiga (primeira linha depois do preço que pode ser cidade).
  assert.equal(parseCard(url, 'Fiat Toro 2019\nR$ 92.900\nOnline\nJoinville, Iririú\nChat', agora)!.cidade, 'Joinville, Iririú');
  // Sem preço, a cor do carro não vira cidade.
  assert.equal(parseCard(url, 'Fiat Toro 2019\n88.000 km\nBranco\nJoinville, Iririú\nHoje, 18:38', agora)!.cidade, 'Joinville, Iririú');
  // Controles do carrossel juntos numa linha só (janela escondida, 04/12/2026) não viram cidade.
  assert.equal(parseCard(url, 'Fiat Toro 2019\nR$ 92.900\nChat\nIr para o slide anterior\nIr para o próximo slide\nSlide 1', agora)!.cidade, '');

  // O título que a extensão leu do link do anúncio vale mais que a primeira linha do card; preço ou selo no lugar dele, não.
  const bagunca = 'Oferta\nR$ 92.900\nJoinville, Iririú | Hoje, 18:38';
  assert.equal(parseCard(url, bagunca, agora, ' Fiat Toro   Freedom 2019 ')!.titulo, 'Fiat Toro Freedom 2019');
  assert.equal(parseCard(url, bagunca, agora, 'R$ 92.900')!.titulo, 'Oferta');
  assert.equal(parseCard(url, bagunca, agora, 'Destaque')!.titulo, 'Oferta');
  assert.equal(parseCard(url, bagunca, agora, '')!.titulo, 'Oferta');
  assert.equal(parseCard(url, bagunca, agora, 'Fiat Toro Freedom 2019')!.ano, 2019, 'o ano sai do título certo');
});

test('mensagem: cidade mal lida ou vazia some junto com a preposição, em vez de ir errada para o vendedor', () => {
  const tpl = 'Olá, tudo bem? Vi seu anúncio do {titulo} em {cidade}. Busca trocar de carro ou investir em imóveis?';
  assert.equal(cidadeParaMensagem('Joinville, Iririú'), 'Joinville');
  assert.equal(cidadeParaMensagem("Santa Bárbara d'Oeste, Centro"), "Santa Bárbara d'Oeste");
  assert.equal(cidadeParaMensagem('Balneário Camboriú'), 'Balneário Camboriú');
  for (const ruim of ['', null, undefined, '5.0', 'Até 10x sem juros', '2.0 - 2.9', 'R$ 92.900', 'x'.repeat(60)]) assert.equal(cidadeParaMensagem(ruim), '', String(ruim));
  assert.equal(renderizar(tpl, { titulo: 'Fiat Toro 2019', cidade: cidadeParaMensagem('Joinville, Iririú'), preco: null }, () => 0), 'Olá, tudo bem? Vi seu anúncio do Fiat Toro 2019 em Joinville. Busca trocar de carro ou investir em imóveis?');
  assert.equal(renderizar(tpl, { titulo: 'Fiat Toro 2019', cidade: '', preco: null }, () => 0), 'Olá, tudo bem? Vi seu anúncio do Fiat Toro 2019. Busca trocar de carro ou investir em imóveis?');
  assert.equal(renderizar('Vi o {titulo} por {preco} em {cidade}, ainda tem?', { titulo: 'Gol', cidade: '', preco: null }, () => 0), 'Vi o Gol, ainda tem?');
  assert.equal(renderizar('Vi o {titulo} por {preco}.', { titulo: 'Gol', cidade: 'X', preco: 45000 }, () => 0), 'Vi o Gol por R$ 45.000.');
  // a tarefa de envio usa a mesma regra
  const cfg = { ...configPadrao(), modoSimulado: false, mensagensPadrao: [tpl], buscas: [{ id: 'b', nome: 'B', ativa: true, montada: null, url: 'https://www.olx.com.br/x?q=a', urls: [], maxPaginas: 1, regras: { ...REGRAS_VAZIAS }, mensagens: [] }] };
  const t = proximaTarefa(cfg, [lead({ id: '111111', status: 'fila', enviadoEm: null, real: false, mensagem: null, titulo: 'Fiat Toro 2019', cidade: '2.0 - 2.9' })], estadoRoboVazio(), AGORA, () => 0);
  assert.equal(t.tipo, 'enviar');
  if (t.tipo === 'enviar') assert.match(t.texto, /Vi seu anúncio do Fiat Toro 2019\. Busca/);
});

test('resposta: aviso de segurança da OLX nas conversas de veículo não é resposta; com o nome de quem está do outro lado, só conta o que essa pessoa disse (0.3.7)', () => {
  const MINHA = 'Olá, tudo bem? Vi seu anúncio do Amarok 2016 em São José. Busca trocar de carro ou investir em imóveis?';
  // Conversa de veículo lida em 04/12/2026: a OLX põe o aviso com o horário da abertura, acima da minha mensagem.
  const aviso = 'Sempre solicite dados do veículo e do vendedor antes de fechar negócio.\nCompre veículos com segurança\n06:47';
  const semResposta = `Nascimento\nVolkswagen Amarok 2016\n${aviso}\nVocê\n06:47\n${MINHA}\nEnviada\nHoje, 04 de dezembro de 2026\nN\nNascimento\n3 anos na OLX`;
  assert.equal(detectarResposta(semResposta, MINHA), false, 'o aviso da OLX não é resposta');
  assert.equal(detectarResposta(semResposta, MINHA, undefined, 'Nascimento'), false);
  // Aviso que eu nunca vi, com horário: sem o nome viraria resposta; com o nome, não.
  const outroAviso = `Nascimento\nDica da OLX\n07:10\nNunca pague adiantado.\nVocê\n06:47\n${MINHA}\nNascimento\n3 anos na OLX`;
  assert.equal(detectarResposta(outroAviso, MINHA), true, 'sem o nome, vale a regra antiga');
  assert.equal(detectarResposta(outroAviso, MINHA, undefined, 'Nascimento'), false, 'com o nome, só a fala dele conta');
  const respondeu = `Nascimento\nVolkswagen Amarok 2016\nNascimento\n07:15\nBom dia! Tenho interesse sim.\n${aviso}\nVocê\n06:47\n${MINHA}`;
  assert.equal(detectarResposta(respondeu, MINHA, undefined, 'Nascimento'), true);
  assert.equal(detectarResposta(respondeu.replaceAll('Nascimento\n07:15', 'Nascimento Silva\n07:15'), MINHA, undefined, 'Nascimento'), true, 'o campo traz só o primeiro nome');
  // Nome que não aparece em linha nenhuma da conversa (a OLX mudou o rótulo do campo): vale a regra antiga.
  assert.equal(detectarResposta(respondeu, MINHA, undefined, 'mensagem'), true);
  assert.equal(detectarResposta(respondeu, MINHA, undefined, ''), true);
  // Separador de dia logo depois de um horário não vira mensagem.
  assert.equal(detectarResposta(`Qualquer coisa\n06:47\nTerça, 01 de dezembro de 2026\nVocê\n06:40\n${MINHA}`, MINHA), false);
});

test('resposta: mensagem da própria conta nunca conta, nem a do robô nem a que o corretor escreve à mão (07/12/2026)', () => {
  const MINHA = 'Olá, Vi seu anúncio do Toyota Hilux SW4 SRX 4X4 2.8 TDI 16V Dies. Aut. 2024 em Itapema. Se for vender, pretende investir em outro?';
  const eu = (autor: string, hora: string, texto: string): FalaDoChat => ({ lado: 'eu', autor, hora, texto });
  const outro = (autor: string, hora: string, texto: string): FalaDoChat => ({ lado: 'outro', autor, hora, texto });

  // Blocos lidos com o lado da tela (0.3.8). Os quatro primeiros vieram da conversa real "Som de computador" em 07/12.
  const real = [eu('Você', '09:38', 'Teste do robô 0.3.7\nLida'), outro('S Solutions', '15:58', 'Oi, tudo bem? Melhora o preço?'), eu('Você', '14:53', 'Sim, ainda está disponível.'), outro('S Solutions', '14:49', 'Olá, tudo bem? Vi seu anúncio do Som de computador. Ainda está disponível?')];
  assert.equal(acharResposta('', 'Teste do robô 0.3.7', 'S', real), null, 'a minha é a mais nova: ninguém respondeu');
  assert.deepEqual(acharResposta('S Solutions', 'Sim, ainda está disponível.', 'S', real), { autor: 'S Solutions', texto: 'Oi, tudo bem? Melhora o preço?' });

  // O Rafael escreveu à mão depois do robô; em cima da mensagem dele pode vir outro nome que não "Você": o lado manda.
  assert.equal(acharResposta('', MINHA, 'João', [eu('Admin', '11:30', 'Sou corretor de consórcio.'), eu('Você', '10:15', `${MINHA}\nLida`)]), null);
  assert.equal(acharResposta('', MINHA, 'João', [eu('Você', '11:30', `Sou corretor de consórcio.\n${MINHA}\nLida`)]), null, 'as duas juntas no mesmo bloco');
  // Vendedor respondeu e o Rafael continuou a conversa: conta a do vendedor.
  const conversa = [eu('Você', '12:00', 'Ótimo, posso te ligar?'), outro('João Silva', '11:45', 'Tenho interesse sim'), eu('Você', '10:15', MINHA)];
  assert.deepEqual(acharResposta('João Silva', MINHA, 'João', conversa), { autor: 'João Silva', texto: 'Tenho interesse sim' });
  // Fala antiga do vendedor, de antes da mensagem do robô, não conta.
  assert.equal(acharResposta('João Silva', MINHA, 'João', [eu('Você', '10:15', MINHA), outro('João Silva', '09:00', 'Ainda tenho')]), null);

  // Sem os blocos (extensão 0.3.7), pelo texto.
  const topo = 'Toyota Hilux SW4\nJoão Silva';
  assert.equal(detectarResposta(`${topo}\nVocê\n11:30\nSou corretor de consórcio.\n${MINHA}\nLida`, MINHA, undefined, 'João'), false, 'bloco com duas minhas');
  assert.equal(detectarResposta(`${topo}\nAdmin\n11:30\nSou corretor de consórcio.\nVocê\n10:15\n${MINHA}`, MINHA, undefined, 'João'), false, 'outro nome do meu lado não é o vendedor');
  assert.equal(detectarResposta(`Invest Cartas\n10:15\n${MINHA}\nLida`, MINHA), false, 'a mensagem do robô com outro nome em cima continua sendo minha');
  assert.equal(detectarResposta(`Admin\n11:30\nSou corretor.\n${MINHA}\nLida`, MINHA), false, 'bloco do robô com outro nome em cima');
  assert.deepEqual(acharResposta(`${topo}\nJoão Silva\n11:45\nTenho interesse sim\nVocê\n10:15\n${MINHA}`, MINHA, 'João'), { autor: 'João Silva', texto: 'Tenho interesse sim' });
});

test('envio: conversa que já tinha mensagem minha não recebe outra; envio sem confirmação conta; falhas seguidas desaceleram sem queimar a fila (0.3.7)', async () => {
  const a = await import('@/lib/olx/armazem');
  const ap = await import('@/lib/olx/aplicar');
  a.usarRepo(new RepoMemoria());
  const C = 'c_envio';
  await a.gravarConfig(C, { ...configPadrao(), modoSimulado: false, buscas: [{ id: 'b1', nome: 'B1', ativa: true, montada: null, url: 'https://www.olx.com.br/x', urls: [], maxPaginas: 1, regras: { ...REGRAS_VAZIAS }, mensagens: [] }] });
  const card = (id: string) => ({ url: `https://sc.olx.com.br/a/carro-teste-${id}`, texto: `Carro ${id}\nR$ 50.000\nJoinville\nHoje, 10:00`, titulo: `Carro ${id} do link` });
  await ap.aplicarBusca(C, 'b1', ['2000001', '2000002', '2000003', '2000004', '2000005', '2000006'].map(card), AGORA);
  const ver = async (id: string) => (await a.lerLeads(C)).find((x) => x.id === id)!;
  assert.equal((await ver('2000001')).titulo, 'Carro 2000001 do link', 'o título que a extensão leu do link entra no lead');

  // 1) O cliente já tinha falado com o vendedor por conta própria: sai da fila, não conta como envio do robô.
  await ap.aplicarEnvio(C, { leadId: '2000001', ok: false, simulado: false, jaHavia: true, motivo: 'a conversa já tinha mensagem sua; não escrevi de novo' }, AGORA, () => 0);
  assert.deepEqual([(await ver('2000001')).status, (await ver('2000001')).real], ['descartado', false]);
  assert.match((await ver('2000001')).motivo!, /já tinha conversa/);
  assert.equal((await a.lerEstadoRobo(C)).envios.length, 0);
  assert.equal((await a.lerEstadoRobo(C)).falhasEnvio ?? null, null, 'não é falha');

  // 2) Uma tentativa falhou sem confirmar; na seguinte a mensagem já estava no chat: foi o robô que mandou.
  await ap.aplicarEnvio(C, { leadId: '2000002', ok: false, simulado: false, motivo: 'a página não respondeu em 240 s' }, AGORA, () => 0);
  assert.deepEqual([(await ver('2000002')).status, (await ver('2000002')).tentativas], ['fila', 1]);
  assert.equal((await a.lerEstadoRobo(C)).falhasEnvio?.seguidas, 1);
  assert.equal((await a.lerEstadoRobo(C)).proximoEnvioApos, AGORA + 2 * 60_000, 'uma falha: tenta de novo em 2 minutos');
  await ap.aplicarEnvio(C, { leadId: '2000002', ok: false, simulado: false, jaHavia: true }, AGORA + 1, () => 0);
  const dois = await ver('2000002');
  assert.deepEqual([dois.status, dois.real, dois.enviadoEm, dois.mensagem], ['enviado', true, AGORA + 1, null]);
  assert.equal((await a.lerEstadoRobo(C)).envios.length, 1, 'conta no teto do dia');
  assert.equal((await a.lerEstadoRobo(C)).falhasEnvio ?? null, null, 'o chat abriu e foi lido: zera as falhas');

  // 3) Apertou enviar, a caixa esvaziou, mas a mensagem não foi vista: conta como enviada, com a ressalva.
  await ap.aplicarEnvio(C, { leadId: '2000003', ok: true, simulado: false, texto: 'msg', naoConfirmado: true, motivo: 'enviei, mas não vi a mensagem aparecer no chat' }, AGORA + 2, () => 0);
  const tres = await ver('2000003');
  assert.deepEqual([tres.status, tres.real, tres.mensagem], ['enviado', true, 'msg']);
  assert.match(tres.motivo!, /não vi a mensagem/);
  assert.equal((await a.lerEstadoRobo(C)).envios.length, 2);

  // 4) Falhas seguidas (caixa não achada): as duas primeiras gastam tentativa do anúncio; da terceira em diante o
  // defeito é da página, o anúncio fica na fila sem gastar tentativa e o próximo envio espera uma hora.
  const falha = { ok: false, simulado: false, motivo: 'caixa de mensagem não encontrada (página "Chat"; campos: nenhum)' };
  await ap.aplicarEnvio(C, { leadId: '2000004', ...falha }, AGORA + 3, () => 0);
  await ap.aplicarEnvio(C, { leadId: '2000004', ...falha }, AGORA + 4, () => 0);
  assert.deepEqual([(await ver('2000004')).status, (await ver('2000004')).tentativas], ['erro', 2]);
  assert.equal((await a.lerEstadoRobo(C)).falhasEnvio?.seguidas, 2);
  await ap.aplicarEnvio(C, { leadId: '2000005', ...falha }, AGORA + 5, () => 0);
  assert.equal(FALHAS_ENVIO_SEGUIDAS, 3);
  assert.deepEqual([(await ver('2000005')).status, (await ver('2000005')).tentativas], ['fila', 0], 'não queima o anúncio');
  const parado = await a.lerEstadoRobo(C);
  assert.equal(parado.falhasEnvio?.seguidas, 3);
  assert.equal(parado.proximoEnvioApos, AGORA + 5 + 60 * 60_000, 'espera uma hora');
  await ap.aplicarEnvio(C, { leadId: '2000005', ...falha }, AGORA + 6, () => 0);
  assert.deepEqual([(await ver('2000005')).status, (await ver('2000005')).tentativas, (await a.lerEstadoRobo(C)).falhasEnvio?.seguidas], ['fila', 0, 4]);
  // anúncio removido ou de loja no meio não zera nem soma (o chat nem foi aberto)
  await ap.aplicarEnvio(C, { leadId: '2000006', ok: false, simulado: false, definitivo: true, motivo: 'anúncio removido' }, AGORA + 7, () => 0);
  assert.equal((await ver('2000006')).status, 'descartado');
  assert.equal((await a.lerEstadoRobo(C)).falhasEnvio?.seguidas, 4);

  // o diagnóstico mostra e a vigia avisa
  const entrada = contaSaudavel({});
  const comFalhas = { ...entrada, estado: { ...entrada.estado, falhasEnvio: parado.falhasEnvio } };
  const item = diagnosticar(comFalhas).find((i) => i.id === 'envio');
  assert.equal(item?.nivel, 'erro');
  assert.match(item?.titulo ?? '', /3 envios falharam/);
  assert.match(item?.detalhe ?? '', /caixa de mensagem não encontrada/);
  assert.ok('envio' in (problemasDaVigia(comFalhas) ?? {}));
  assert.ok(!('envio' in (problemasDaVigia(entrada) ?? {})));

  // quando um envio sai, volta ao normal
  await ap.aplicarEnvio(C, { leadId: '2000005', ok: true, simulado: false, texto: 'msg' }, AGORA + 8, () => 0);
  assert.equal((await a.lerEstadoRobo(C)).falhasEnvio ?? null, null);
  assert.equal((await ver('2000005')).status, 'enviado');

  // erro da extensão numa tarefa fica à vista no painel
  await ap.aplicarErro(C, 'não consegui ler a busca: a página demorou para carregar', AGORA + 9);
  assert.match((await a.lerEstadoRobo(C)).ultimoErro!, /demorou para carregar/);
  a.usarRepo(null);
});

test('conferência do chat: no máximo 15 conversas por rodada, as mais atrasadas primeiro, e as antigas com menos frequência (0.3.7)', () => {
  const MIN = 60_000;
  assert.equal(intervaloDoChatMs(1 * H, 30), 30 * MIN);
  assert.equal(intervaloDoChatMs(10 * H, 30), 2 * H);
  assert.equal(intervaloDoChatMs(48 * H, 30), 6 * H);
  assert.equal(intervaloDoChatMs(5 * 24 * H, 30), 12 * H);
  const env = (id: string, haH: number, vistoHaH: number | null) => lead({ id, status: 'enviado', real: true, enviadoEm: AGORA - haH * H, ultimaVerificacaoEm: vistoHaH == null ? null : AGORA - vistoHaH * H });
  // recém-enviado e nunca conferido: entra depois de 30 min
  assert.deepEqual(chatsDaVez([env('a', 0.2, null)], AGORA, 30).map((l) => l.id), []);
  assert.deepEqual(chatsDaVez([env('a', 0.6, null)], AGORA, 30).map((l) => l.id), ['a']);
  // enviado há 2 dias: de 6 em 6 horas
  assert.deepEqual(chatsDaVez([env('b', 48, 5)], AGORA, 30).map((l) => l.id), []);
  assert.deepEqual(chatsDaVez([env('b', 48, 7)], AGORA, 30).map((l) => l.id), ['b']);
  // ensaio e quem já respondeu não entram
  assert.deepEqual(chatsDaVez([lead({ id: 'c', status: 'enviado', real: false, enviadoEm: AGORA - H }), lead({ id: 'd', status: 'respondeu', real: true, enviadoEm: AGORA - H })], AGORA, 30), []);
  // 40 conversas na vez: só 15 por rodada, a mais atrasada (proporcionalmente) primeiro
  const muitas = Array.from({ length: 40 }, (_, i) => env(`m${i}`, 2, 0.6 + i * 0.01));
  const vez = chatsDaVez(muitas, AGORA, 30);
  assert.equal(vez.length, MAX_CHATS_RODADA);
  assert.equal(vez[0].id, 'm39');
  // a tarefa de monitorar leva só as da vez e, sem nenhuma na vez, o robô segue para a busca
  const cfg = { ...configPadrao(), buscas: [{ id: 'b1', nome: 'B1', ativa: true, montada: null, url: 'https://www.olx.com.br/x?q=a', urls: [], maxPaginas: 1, regras: { ...REGRAS_VAZIAS }, mensagens: [] }] };
  const t = proximaTarefa(cfg, muitas, { ...estadoRoboVazio(), ultimoMonitorEm: AGORA - 31 * MIN }, AGORA);
  assert.equal(t.tipo, 'monitorar');
  if (t.tipo === 'monitorar') assert.equal(t.alvos.length, 15);
  assert.equal(proximaTarefa(cfg, [env('b', 48, 5)], { ...estadoRoboVazio(), ultimoMonitorEm: AGORA - 31 * MIN }, AGORA).tipo, 'buscar');
});

test('versão mínima 0.3.7: as anteriores travavam o envio com a janela do robô escondida', () => {
  assert.equal(VERSAO_MINIMA_EXTENSAO, '0.3.7');
  assert.equal(versaoMenor('0.3.6', VERSAO_MINIMA_EXTENSAO), true);
  assert.equal(versaoMenor(VERSAO_ATUAL_EXTENSAO, VERSAO_MINIMA_EXTENSAO), false);
});
