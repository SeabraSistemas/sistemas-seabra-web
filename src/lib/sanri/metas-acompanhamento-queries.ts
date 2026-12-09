import 'server-only';
import { publicClient } from '@/lib/adm/supabase-admin';
import { propriedadeApp } from './config';
import {
  CANAIS,
  limitesPeriodo,
  mapResultado,
  TIPOS_LANCAMENTO,
  type Canal,
  type CanalEnvio,
  type EnvioMetas,
  type Lancamento,
  type NovoLancamento,
  type Periodo,
  type ResultadoMetas,
  type TipoLancamento,
} from './metas-acompanhamento';

export interface LeituraMetas {
  configurado: boolean;
  ok: boolean;
  carregadoEm: number | null;
  resultado: ResultadoMetas | null;
  /** Mensagem do WhatsApp do semestre, igual à que o robô mandaria. */
  texto: string | null;
  /** Corpo do e-mail do semestre. */
  html: string | null;
  canais: CanalEnvio[];
  /** Nome do grupo de resumos do robô (destino do WhatsApp). */
  grupoNome: string | null;
  lancamentos: Lancamento[];
  envios: EnvioMetas[];
}

export type Falha = { ok: false; status: number; erro: string };
const SEM_BANCO: Falha = { ok: false, status: 503, erro: 'banco do app não configurado' };

interface LinhaCanal {
  canal: string;
  ativo: boolean;
  destino: string | null;
  frequencia: string;
  dia_mes: number;
}

interface LinhaLancamento {
  id: number;
  meta_id: string;
  data_referencia: string;
  valor: number | string;
  numerador: number | null;
  denominador: number | null;
  nota: string | null;
  lancado_por: string | null;
}

interface LinhaEnvio {
  canal: string;
  referencia: string;
  enviado_em: string;
  tentativas: number;
  status_http: number | null;
  erro: string | null;
}

/** Resultado do semestre, as duas prévias (WhatsApp e e-mail), os canais e os lançamentos. */
export async function getMetas(p: Periodo): Promise<LeituraMetas> {
  const supa = publicClient();
  const vazio = { resultado: null, texto: null, html: null, canais: [], grupoNome: null, lancamentos: [], envios: [] };
  if (!supa) return { configurado: false, ok: false, carregadoEm: null, ...vazio };
  const propriedade = propriedadeApp();
  const { inicio, fim } = limitesPeriodo(p);

  try {
    const [res, canais, grupo, lanc, envios] = await Promise.all([
      supa.rpc('metas_premio_resultado', { p_propriedade: propriedade, p_ano: p.ano, p_semestre: p.semestre }),
      supa.from('metas_premio_canal').select('canal, ativo, destino, frequencia, dia_mes').eq('propriedade_id', propriedade),
      supa.from('aviso_grupo_whatsapp').select('grupo_resumo_nome').eq('propriedade_id', propriedade).maybeSingle(),
      supa
        .from('metas_premio_lancamento')
        .select('id, meta_id, data_referencia, valor, numerador, denominador, nota, lancado_por')
        .eq('propriedade_id', propriedade)
        .gte('data_referencia', inicio)
        .lte('data_referencia', fim)
        .order('data_referencia', { ascending: false })
        .order('id', { ascending: false }),
      supa
        .from('metas_premio_envio')
        .select('canal, referencia, enviado_em, tentativas, status_http, erro')
        .eq('propriedade_id', propriedade)
        .order('enviado_em', { ascending: false })
        .limit(12),
    ]);
    if (res.error) throw new Error(res.error.message);
    if (canais.error) throw new Error(canais.error.message);
    if (grupo.error) throw new Error(grupo.error.message);
    if (lanc.error) throw new Error(lanc.error.message);
    if (envios.error) throw new Error(envios.error.message);

    // Texto e e-mail saem do MESMO jsonb: o que a tela mostra é o que o robô mandaria.
    const [texto, html] = await Promise.all([
      supa.rpc('metas_premio_texto', { p_res: res.data }),
      supa.rpc('metas_premio_html', { p_res: res.data }),
    ]);
    if (texto.error) throw new Error(texto.error.message);
    if (html.error) throw new Error(html.error.message);

    const linhasCanal = (canais.data ?? []) as LinhaCanal[];
    const listaCanais: CanalEnvio[] = CANAIS.flatMap((c) => {
      const l = linhasCanal.find((x) => x.canal === c);
      return l
        ? [{ canal: c, ativo: l.ativo, destino: l.destino, frequencia: l.frequencia === 'semestral' ? 'semestral' : 'mensal', diaMes: l.dia_mes } as CanalEnvio]
        : [];
    });

    return {
      configurado: true,
      ok: true,
      carregadoEm: Date.now(),
      resultado: mapResultado(res.data),
      texto: typeof texto.data === 'string' ? texto.data : null,
      html: typeof html.data === 'string' ? html.data : null,
      canais: listaCanais,
      grupoNome: (grupo.data as { grupo_resumo_nome: string | null } | null)?.grupo_resumo_nome ?? null,
      lancamentos: ((lanc.data ?? []) as LinhaLancamento[])
        .filter((l) => (TIPOS_LANCAMENTO as readonly string[]).includes(l.meta_id))
        .map((l) => ({
          id: l.id,
          metaId: l.meta_id as TipoLancamento,
          dataReferencia: l.data_referencia,
          valor: Number(l.valor),
          numerador: l.numerador,
          denominador: l.denominador,
          nota: l.nota,
          lancadoPor: l.lancado_por,
        })),
      envios: ((envios.data ?? []) as LinhaEnvio[])
        .filter((e) => (CANAIS as string[]).includes(e.canal))
        .map((e) => ({
          canal: e.canal as Canal,
          referencia: e.referencia,
          enviadoEm: e.enviado_em,
          tentativas: e.tentativas,
          statusHttp: e.status_http,
          erro: e.erro,
        })),
    };
  } catch (err) {
    console.error('[sanri] falha ao ler as metas', err);
    return { configurado: true, ok: false, carregadoEm: Date.now(), ...vazio };
  }
}

/** Grava um lançamento (vistoria, escritório, CBT, CCS individual, contagem). */
export async function lancar(l: NovoLancamento, email: string): Promise<{ ok: true; id: number } | Falha> {
  const supa = publicClient();
  if (!supa) return SEM_BANCO;
  const { data, error } = await supa
    .from('metas_premio_lancamento')
    .insert({
      propriedade_id: propriedadeApp(),
      meta_id: l.metaId,
      data_referencia: l.dataReferencia,
      valor: l.valor,
      numerador: l.numerador,
      denominador: l.denominador,
      nota: l.nota,
      lancado_por: email,
    })
    .select('id')
    .single();
  if (error) {
    console.error('[sanri] lançamento de meta recusado', error);
    return { ok: false, status: 400, erro: 'o banco recusou o lançamento' };
  }
  return { ok: true, id: (data as { id: number }).id };
}

/** Exclui um lançamento — sempre dentro da Sanri. */
export async function excluirLancamento(id: number): Promise<{ ok: true } | Falha> {
  const supa = publicClient();
  if (!supa) return SEM_BANCO;
  const { data, error } = await supa
    .from('metas_premio_lancamento')
    .delete()
    .eq('id', id)
    .eq('propriedade_id', propriedadeApp())
    .select('id');
  if (error) return { ok: false, status: 400, erro: 'não foi possível excluir' };
  if (!data || data.length === 0) return { ok: false, status: 404, erro: 'lançamento não encontrado' };
  return { ok: true };
}
