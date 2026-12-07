import { after, NextResponse } from 'next/server';
import { falha, SEM_CACHE, soAdmin } from '@/lib/olx/acesso';
import { lerConfig, lerEstadoRobo, lerLeads, repo } from '@/lib/olx/armazem';
import { criarCliente, editarCliente, problemaSenha, redefinirSenha } from '@/lib/olx/contas';
import { diagnosticar, resumirDiagnostico } from '@/lib/olx/diagnostico';
import { resumo } from '@/lib/olx/funil';
import { botOuNada } from '@/lib/olx/telegram';
import { assinaturaValida } from '@/lib/olx/tipos';
import { vigiar } from '@/lib/olx/vigia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BRT_MS = 3 * 3_600_000;

/** "2026-12-31" → fim desse dia em Brasília (ms). Vazio/null → sem vencimento. undefined → não mexe. */
function dataLimite(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const m = typeof v === 'string' ? v.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
  if (!m) return undefined;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59) + BRT_MS;
}

/** Lista de clientes com o pulso de cada um (extensão, envios, respostas). */
export async function GET(request: Request) {
  const ctx = await soAdmin(request, false);
  if (ctx instanceof NextResponse) return ctx;
  try {
    const agora = Date.now();
    const inicioDia = (() => {
      const d = new Date(agora - BRT_MS);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + BRT_MS;
    })();
    const [clientes, bot] = await Promise.all([repo().listarClientes(), botOuNada()]);
    const linhas = await Promise.all(
      clientes.map(async (c) => {
        const [estado, leads, cfg] = await Promise.all([lerEstadoRobo(c.id), lerLeads(c.id), lerConfig(c.id)]);
        return {
          id: c.id,
          nome: c.nome,
          email: c.email,
          papel: c.papel,
          ativo: c.ativo,
          ativoAte: c.ativoAte,
          assinaturaValida: assinaturaValida(c, agora),
          notas: c.notas,
          criadoEm: c.criadoEm,
          ultimoLoginEm: c.ultimoLoginEm,
          extensaoPareada: c.extTokenHash != null,
          telegram: c.telegramChatId != null,
          extensaoVistaEm: estado.extensaoVistaEm,
          extensaoVersao: estado.extensaoVersao,
          ultimoErro: estado.ultimoErro,
          enviadosHoje: estado.envios.filter((e) => e >= inicioDia).length,
          modo: cfg.pausado ? 'pausado' : cfg.modoSimulado ? 'ensaio' : 'real',
          buscas: cfg.buscas.filter((b) => b.ativa).length,
          inicio: cfg.inicio,
          diagnostico: resumirDiagnostico(
            diagnosticar({
              papel: c.papel,
              assinaturaValida: assinaturaValida(c, agora),
              extensaoPareada: c.extTokenHash != null,
              telegram: { disponivel: bot != null, ligado: c.telegramChatId != null },
              config: cfg,
              estado,
              agora,
            }),
          ),
          resumo: resumo(leads),
        };
      }),
    );
    const origem = new URL(request.url).origin;
    after(() => vigiar(origem));
    return NextResponse.json({ clientes: linhas, agora }, { headers: SEM_CACHE });
  } catch (e) {
    return falha(e);
  }
}

/** Novo cliente: devolve a senha provisória UMA vez, para o Felipe passar ao cliente. */
export async function POST(request: Request) {
  const ctx = await soAdmin(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const c = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const nome = typeof c?.nome === 'string' ? c.nome : '';
  const email = typeof c?.email === 'string' ? c.email : '';
  const notas = typeof c?.notas === 'string' ? c.notas : '';
  try {
    const { cliente, senha } = await criarCliente({ nome, email, notas, ativoAte: dataLimite(c?.ativoAte) ?? null });
    return NextResponse.json({ id: cliente.id, email: cliente.email, senha }, { headers: SEM_CACHE });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (/e-mail/.test(msg)) return NextResponse.json({ erro: msg }, { status: 400, headers: SEM_CACHE });
    return falha(e);
  }
}

/** Editar (nome, bloqueio, vencimento, notas), gerar senha provisória nova ou desligar a extensão. */
export async function PATCH(request: Request) {
  const ctx = await soAdmin(request, true);
  if (ctx instanceof NextResponse) return ctx;
  const c = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!c || typeof c.id !== 'string') return NextResponse.json({ erro: 'pedido inválido' }, { status: 400 });
  try {
    const cliente = await repo().clientePorId(c.id);
    if (!cliente) return NextResponse.json({ erro: 'cliente não encontrado' }, { status: 404 });
    if (cliente.papel === 'admin' && (c.acao !== 'editar' || c.ativo === false)) return NextResponse.json({ erro: 'o administrador não se bloqueia nem troca a senha aqui' }, { status: 400 });
    if (c.acao === 'redefinirSenha') {
      const escolhida = typeof c.senha === 'string' && c.senha !== '' ? c.senha : undefined;
      const motivo = escolhida != null ? problemaSenha(escolhida) : null;
      if (motivo) return NextResponse.json({ erro: motivo }, { status: 400 });
      return NextResponse.json({ senha: await redefinirSenha(cliente, escolhida) }, { headers: SEM_CACHE });
    }
    if (c.acao === 'desparear') {
      await repo().salvarCliente({ ...cliente, extTokenHash: null });
      return NextResponse.json({ ok: true }, { headers: SEM_CACHE });
    }
    if (c.acao === 'editar') {
      await editarCliente(cliente, {
        nome: typeof c.nome === 'string' ? c.nome : undefined,
        ativo: typeof c.ativo === 'boolean' ? c.ativo : undefined,
        ativoAte: dataLimite(c.ativoAte),
        notas: typeof c.notas === 'string' ? c.notas : undefined,
      });
      return NextResponse.json({ ok: true }, { headers: SEM_CACHE });
    }
    return NextResponse.json({ erro: 'ação desconhecida' }, { status: 400 });
  } catch (e) {
    return falha(e);
  }
}
