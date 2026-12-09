import { NextResponse } from 'next/server';
import { contexto, falha, SEM_CACHE } from '@/lib/olx/acesso';
import { lerConfig, lerEstadoRobo, lerLeads, repo } from '@/lib/olx/armazem';
import { RECADOS_NO_PAINEL } from '@/lib/olx/recados';
import { resumo } from '@/lib/olx/funil';
import { foraDoExpediente } from '@/lib/olx/ritmo';
import { botOuNada, linkLigacao } from '@/lib/olx/telegram';
import { assinaturaValida } from '@/lib/olx/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Tudo que a tela do cliente mostra, numa chamada só. */
export async function GET(request: Request) {
  const ctx = await contexto(request, false);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const { dono } = ctx;
    const agora = Date.now();
    const [config, estado, leads, bot, recados] = await Promise.all([lerConfig(dono.id), lerEstadoRobo(dono.id), lerLeads(dono.id), botOuNada(), repo().listarRecados(dono.id, RECADOS_NO_PAINEL)]);
    // Todo anúncio que recebeu mensagem vai inteiro (a lista de enviados é o histórico do cliente);
    // do resto (fila, ignorados, erros), só os 600 mais recentes.
    const comEnvio = leads.filter((l) => l.enviadoEm != null);
    const semEnvio = leads.filter((l) => l.enviadoEm == null).sort((a, b) => b.encontradoEm - a.encontradoEm).slice(0, 600);
    const ligado = dono.telegramChatId != null;
    return NextResponse.json(
      {
        cliente: {
          id: dono.id,
          nome: dono.nome,
          email: dono.email,
          papel: dono.papel,
          ativoAte: dono.ativoAte,
          assinaturaValida: assinaturaValida(dono, agora),
          extensaoPareada: dono.extTokenHash != null,
          telegram: { disponivel: bot != null, ligado, nome: ligado ? dono.telegramNome : null, link: !ligado && bot ? linkLigacao(bot, dono.id, agora) : null, bot: bot?.usuario ?? null },
        },
        config,
        estado,
        leads: [...comEnvio, ...semEnvio],
        resumo: resumo(leads),
        recados,
        /** null = o robô pode trabalhar agora; senão, por que está parado (horário, dia). */
        expediente: foraDoExpediente(agora, config.ritmo),
        agora,
      },
      { headers: SEM_CACHE },
    );
  } catch (e) {
    return falha(e);
  }
}
