/**
 * Vigia: de 5 em 5 minutos, confere todas as contas e avisa o administrador no Telegram quando o robô de alguém
 * para no horário de trabalho (extensão calada, OLX deslogada, pausa por bloqueio, extensão velha) e quando volta.
 * Não há agendador frequente no plano da Vercel, então quem dispara é a própria conversa das extensões com o
 * painel (a de qualquer conta, a cada minuto) e a lista de clientes do admin. Cada problema é avisado uma vez.
 */
import { lerConfig, lerEstadoRobo, repo } from '@/lib/olx/armazem';
import { problemasDaVigia } from '@/lib/olx/diagnostico';
import { avisar, botOuNada, html } from '@/lib/olx/telegram';
import { assinaturaValida, type Cliente } from '@/lib/olx/tipos';

export const CHAVE_VIGIA = 'vigia';
export const VIGIA_INTERVALO_MS = 5 * 60_000;

export interface EstadoVigia {
  rodadaEm: number;
  /** Por cliente, o que já foi avisado e ainda não voltou ao normal (id do problema → título). */
  avisados: Record<string, Record<string, string>>;
}

export interface MudancaVigia {
  clienteId: string;
  /** Problemas que apareceram desde a última rodada (títulos). */
  novos: string[];
  /** Tinha problema avisado e agora está tudo certo. */
  voltou: boolean;
}

/**
 * Compara o que já foi avisado com o que a rodada achou. `null` numa conta = não era para estar trabalhando agora
 * (fora do horário, pausada, em configuração): fica o que estava, sem aviso.
 */
export function compararVigia(antes: EstadoVigia['avisados'], agora: Record<string, Record<string, string> | null>): { mudancas: MudancaVigia[]; avisados: EstadoVigia['avisados'] } {
  const avisados: EstadoVigia['avisados'] = {};
  const mudancas: MudancaVigia[] = [];
  for (const [id, atuais] of Object.entries(agora)) {
    const velhos = antes[id] ?? {};
    if (atuais == null) {
      if (Object.keys(velhos).length) avisados[id] = velhos;
      continue;
    }
    const novos = Object.keys(atuais).filter((k) => !(k in velhos));
    const voltou = Object.keys(velhos).length > 0 && Object.keys(atuais).length === 0;
    if (novos.length || voltou) mudancas.push({ clienteId: id, novos: novos.map((k) => atuais[k]), voltou });
    if (Object.keys(atuais).length) avisados[id] = atuais;
  }
  return { mudancas, avisados };
}

export function textoVigia(c: Pick<Cliente, 'nome'>, m: MudancaVigia): string {
  if (m.voltou) return `✅ <b>${html(c.nome)}</b>: o robô voltou a trabalhar.`;
  return `⚠️ <b>${html(c.nome)}</b>: o robô parou\n${m.novos.map((t) => `• ${html(t)}`).join('\n')}`;
}

/** Uma rodada, se a última foi há mais de 5 minutos. Nunca lança (roda depois da resposta à extensão). */
export async function vigiar(origem: string, agora = Date.now()): Promise<void> {
  try {
    const r = repo();
    const antes = (await r.lerAjuste<EstadoVigia>(CHAVE_VIGIA)) ?? { rodadaEm: 0, avisados: {} };
    if (agora - antes.rodadaEm < VIGIA_INTERVALO_MS) return;
    // Marca a rodada antes do trabalho, para duas extensões chegando juntas não avisarem duas vezes.
    await r.gravarAjuste<EstadoVigia>(CHAVE_VIGIA, { ...antes, rodadaEm: agora });

    const [clientes, bot] = await Promise.all([r.listarClientes(), botOuNada()]);
    const atuais: Record<string, Record<string, string> | null> = {};
    await Promise.all(
      clientes
        .filter((c) => c.ativo)
        .map(async (c) => {
          const [config, estado] = await Promise.all([lerConfig(c.id), lerEstadoRobo(c.id)]);
          const p = problemasDaVigia({
            papel: c.papel,
            assinaturaValida: assinaturaValida(c, agora),
            extensaoPareada: c.extTokenHash != null,
            telegram: { disponivel: bot != null, ligado: c.telegramChatId != null },
            config,
            estado,
            agora,
          });
          atuais[c.id] = p;
        }),
    );
    const { mudancas, avisados } = compararVigia(antes.avisados, atuais);
    await r.gravarAjuste<EstadoVigia>(CHAVE_VIGIA, { rodadaEm: agora, avisados });

    const admins = clientes.filter((c) => c.papel === 'admin' && c.telegramChatId);
    for (const m of mudancas) {
      const c = clientes.find((x) => x.id === m.clienteId);
      if (!c) continue;
      const link = `${origem}${c.papel === 'admin' ? '/olx' : `/olx?c=${encodeURIComponent(c.id)}`}`;
      const botoes = link.startsWith('https://') ? [[{ text: 'Abrir o painel', url: link }]] : [];
      await Promise.all(admins.map((a) => avisar(a, textoVigia(c, m), botoes)));
    }
  } catch (e) {
    console.warn('[olx] vigia falhou:', e instanceof Error ? e.message : e);
  }
}
