import { after, NextResponse } from 'next/server';
import { clienteDaExtensao, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { aplicarAlerta, aplicarBusca, aplicarEnvio, aplicarErro, aplicarMonitor, aplicarSessao } from '@/lib/olx/aplicar';
import { urlDeBuscaValida } from '@/lib/olx/config';
import type { FalaDoChat } from '@/lib/olx/resposta';
import { avisar, avisoBloqueio, avisoResposta, avisoSaiuDaOlx } from '@/lib/olx/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '');
const lista = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
/** Blocos do chat com o lado da tela (extensão 0.3.8+). */
const falasDoChat = (v: unknown): FalaDoChat[] =>
  lista(v, 200)
    .map((x) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {}))
    .filter((x) => x.lado === 'eu' || x.lado === 'outro')
    .map((x) => ({ lado: x.lado as FalaDoChat['lado'], autor: str(x.autor, 80), hora: str(x.hora, 10), texto: str(x.texto, 2000) }));

/** O que a extensão achou ao cumprir a tarefa. Tudo é validado: o corpo vem de fora do servidor. */
export async function POST(request: Request) {
  const cliente = await clienteDaExtensao(request);
  if (cliente instanceof NextResponse) return cliente;
  const texto = await request.text();
  if (texto.length > 2_000_000) return NextResponse.json({ erro: 'grande demais' }, { status: 413 });
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(texto);
  } catch {
    return NextResponse.json({ erro: 'json inválido' }, { status: 400 });
  }
  const resp = (o: unknown) => NextResponse.json({ ok: true, ...(o as object) }, { headers: SEM_CACHE });
  const id = cliente.id;

  try {
    switch (c.tipo) {
      case 'buscar': {
        const cards = lista(c.cards, 200).map((x) => x as { url?: unknown; texto?: unknown; titulo?: unknown }).filter((x) => typeof x.url === 'string' && typeof x.texto === 'string').map((x) => ({ url: x.url as string, texto: x.texto as string, titulo: str(x.titulo, 200) }));
        // Endereço da página lida (extensão 0.2.2+): só vale se for da OLX.
        const pagina = str(c.url, 600);
        return resp(await aplicarBusca(id, str(c.buscaId, 40), cards, Date.now(), urlDeBuscaValida(pagina) ? pagina : null));
      }
      case 'enviar':
        await aplicarEnvio(id, { leadId: str(c.leadId, 30), ok: c.ok === true, simulado: c.simulado === true, texto: str(c.texto, 2000), motivo: str(c.motivo), definitivo: c.definitivo === true, jaHavia: c.jaHavia === true, naoConfirmado: c.naoConfirmado === true });
        return resp({});
      case 'monitorar': {
        const itens = lista(c.itens, 100)
          .map((x) => x as { leadId?: unknown; texto?: unknown; nome?: unknown; falas?: unknown })
          .filter((x) => typeof x.leadId === 'string' && typeof x.texto === 'string')
          .map((x) => ({ leadId: x.leadId as string, texto: x.texto as string, nome: str(x.nome, 60), falas: falasDoChat(x.falas) }));
        const r = await aplicarMonitor(id, itens);
        // Telegram depois de responder à extensão: o aviso não atrasa o robô.
        if (r.respondeu.length > 0 && cliente.telegramChatId) {
          after(async () => {
            for (const l of r.respondeu) {
              const a = avisoResposta(cliente, l);
              await avisar(cliente, a.texto, a.botoes);
            }
          });
        }
        return resp(r);
      }
      case 'alerta': {
        const motivo = str(c.motivo) || 'a OLX bloqueou ou pediu verificação';
        await aplicarAlerta(id, motivo);
        if (cliente.telegramChatId) after(() => avisar(cliente, avisoBloqueio(cliente, motivo)).then(() => undefined));
        return resp({});
      }
      case 'erro':
        await aplicarErro(id, str(c.motivo, 500) || 'a extensão teve um erro sem detalhe');
        return resp({});
      case 'sessao': {
        const { caiu } = await aplicarSessao(id, c.logado === true);
        if (caiu && cliente.telegramChatId) after(() => avisar(cliente, avisoSaiuDaOlx(cliente)).then(() => undefined));
        return resp({});
      }
      default:
        return NextResponse.json({ erro: 'tipo desconhecido' }, { status: 400 });
    }
  } catch (e) {
    return falha(e);
  }
}
