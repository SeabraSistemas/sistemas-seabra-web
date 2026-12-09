import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { lerConfig, lerEstadoRobo, repo } from '@/lib/olx/armazem';
import { lerRelato, MAX_RELATOS_DIA } from '@/lib/olx/relatos';
import { diagnosticar, textoDiagnostico } from '@/lib/olx/diagnostico';
import { avisar, avisoRelato, botOuNada } from '@/lib/olx/telegram';
import { assinaturaValida } from '@/lib/olx/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const quando = (ms: number | null) =>
  ms == null ? 'nunca' : new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * "Bugs / melhorias": guarda o que o cliente contou (bug ou melhoria, texto e print) junto com o retrato do robô
 * naquele momento, e avisa o administrador no Telegram. O print chega pronto do navegador (data URL reduzida).
 */
export async function POST(request: Request) {
  const ctx = await contexto(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const lido = lerRelato(await request.json().catch(() => null));
  if ('erro' in lido) return NextResponse.json({ erro: lido.erro }, { status: 400, headers: SEM_CACHE });
  const { eu, dono } = ctx;
  const agora = Date.now();
  try {
    if ((await repo().contarRelatosDesde(dono.id, agora - 86_400_000)) >= MAX_RELATOS_DIA) {
      return NextResponse.json({ erro: 'Já recebi muitos relatos seus hoje. Me chame direto que eu olho.' }, { status: 429, headers: SEM_CACHE });
    }
    const [config, estado, bot] = await Promise.all([lerConfig(dono.id), lerEstadoRobo(dono.id), botOuNada()]);
    const diagnostico = diagnosticar({
      papel: dono.papel,
      assinaturaValida: assinaturaValida(dono, agora),
      extensaoPareada: dono.extTokenHash != null,
      telegram: { disponivel: bot != null, ligado: dono.telegramChatId != null },
      config,
      estado,
      agora,
    });
    const contextoFinal: Record<string, string> = {
      ...lido.contexto,
      diagnostico: textoDiagnostico(diagnostico).slice(0, 600),
      modo: config.pausado ? 'pausado' : config.modoSimulado ? 'ensaio (só mapeia)' : 'enviando',
      extensao: dono.extTokenHash ? `conectada, versão ${estado.extensaoVersao ?? '?'}` : 'não conectada',
      extensaoVista: quando(estado.extensaoVistaEm),
      olx: estado.sessao,
      buscas: String(config.buscas.filter((b) => b.ativa).length),
      navegador: (request.headers.get('user-agent') ?? '').slice(0, 300),
      ...(estado.ultimoErro ? { ultimoErro: estado.ultimoErro.slice(0, 300) } : {}),
      ...(eu.id !== dono.id ? { relatadoPor: eu.email } : {}),
    };
    const id = await repo().criarRelato({ clienteId: dono.id, criadoEm: agora, tipo: lido.tipo, texto: lido.texto, contexto: contextoFinal, imagem: lido.imagem });

    // Aviso para cada administrador que ligou o Telegram (falha aqui não desfaz o relato).
    const admins = (await repo().listarClientes()).filter((c) => c.papel === 'admin' && c.telegramChatId);
    const { texto, botoes } = avisoRelato(dono, lido.texto, lido.imagem != null, lido.contexto.aba ?? null, `${new URL(request.url).origin}/olx/admin#relatos`, lido.tipo);
    await Promise.all(admins.map((a) => avisar(a, texto, botoes)));

    return NextResponse.json({ ok: true, id }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}
