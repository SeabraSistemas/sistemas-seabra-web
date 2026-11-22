import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { publicClient } from '@/lib/adm/supabase-admin';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { emBlocos, numeroAnimal, todas } from '@/lib/fi-fcg/banco';
import { lerParametros } from '@/lib/fi-fcg/meta/dados';
import { p205 } from '@/lib/fi-fcg/touros/modelo';
import { classificar, percentis, type Elegivel, type Vaca } from './modelo';

const IDS = FAZENDAS.map((f) => f.id);

export interface DadosDescarte {
  elegiveis: Elegivel[];
  vacas: number;
  idadeLimite: number;
  estacao: string;
  safra: string;
}

type Toque = { animal_id: number; data_toque: string; resultado: string };

async function ler(supa: SupabaseClient, hoje: Date): Promise<DadosDescarte> {
  const y = hoje.getUTCFullYear();
  // Estação que terminou no toque deste ano: de novembro do ano anterior a outubro deste.
  const ini = `${y - 1}-11-01`;
  const iniAnt = `${y - 2}-11-01`;
  const tresAnos = `${y - 3}-${String(hoje.getUTCMonth() + 1).padStart(2, '0')}-01`;

  const vacasBrutas = await todas<{
    id: number;
    numero_manejo: string | null;
    numero_provisorio: string | null;
    nome: string | null;
    propriedade_id: number;
    data_de_nascimento: string | null;
    peso_atual: number | null;
    ultima_pesagem_data: string | null;
    escore_atual: number | null;
  }>((de, ate) =>
    supa
      .from('rebanho_bovino')
      .select('id, numero_manejo, numero_provisorio, nome, propriedade_id, data_de_nascimento, peso_atual, ultima_pesagem_data, escore_atual')
      .in('propriedade_id', IDS)
      .eq('status', 'ativo')
      .eq('sexo', 'femea')
      .lte('data_de_nascimento', tresAnos)
      .order('id')
      .range(de, ate),
  );

  const toques = await todas<Toque>((de, ate) =>
    supa
      .from('diagnostico_gestacao_bovino')
      .select('animal_id, data_toque, resultado')
      .in('propriedade_id', IDS)
      .gte('data_toque', iniAnt)
      .order('data_toque')
      .order('id')
      .range(de, ate),
  );
  const ultimo = new Map<number, string>();
  const anterior = new Map<number, string>();
  for (const t of toques) {
    const r = String(t.resultado);
    if (t.data_toque >= ini) ultimo.set(t.animal_id, r);
    else anterior.set(t.animal_id, r);
  }

  // Bezerros da última safra (julho a junho): os ativos e os que saíram.
  const safraDe = `${y - 1}-07-01`;
  const safraAte = `${y}-06-30`;
  const crias = await todas<{ id: number; mae_id: number; propriedade_id: number; data_de_nascimento: string | null; status: string | null; causa_baixa: string | null }>((de, ate) =>
    supa
      .from('rebanho_bovino')
      .select('id, mae_id, propriedade_id, data_de_nascimento, status, causa_baixa')
      .in('propriedade_id', IDS)
      .not('mae_id', 'is', null)
      .gte('data_de_nascimento', safraDe)
      .lte('data_de_nascimento', safraAte)
      .order('id')
      .range(de, ate),
  );
  const pesos = await emBlocos<{ animal_id: number; data_pesagem: string; peso_kg: number }>(
    crias.map((c) => c.id),
    (b, de, ate) => supa.from('pesagem_bovino').select('animal_id, data_pesagem, peso_kg').in('animal_id', b).order('id').range(de, ate),
  );
  const pesosPor = new Map<number, { data: string; kg: number }[]>();
  for (const p of pesos) pesosPor.set(p.animal_id, [...(pesosPor.get(p.animal_id) ?? []), { data: p.data_pesagem.slice(0, 10), kg: Number(p.peso_kg) }]);

  const perdido = new Set<number>();
  const percentilDaMae = new Map<number, number>();
  for (const f of IDS) {
    const daFazenda = crias.filter((c) => c.propriedade_id === f);
    const comPeso: { id: number; v: number }[] = [];
    for (const c of daFazenda) {
      if (String(c.status) !== 'ativo' && String(c.causa_baixa ?? '') === 'morte') perdido.add(c.mae_id);
      const v = p205({ nascimento: c.data_de_nascimento, pesagens: pesosPor.get(c.id) ?? [] });
      if (v != null) comPeso.push({ id: c.id, v });
    }
    const pct = percentis(comPeso);
    for (const c of daFazenda) {
      const v = pct.get(c.id);
      if (v != null) percentilDaMae.set(c.mae_id, v);
    }
  }

  const vacas: Vaca[] = vacasBrutas.map((v) => ({
    id: v.id,
    numero: numeroAnimal(v),
    propriedade_id: v.propriedade_id,
    nascimento: v.data_de_nascimento,
    peso: v.peso_atual != null ? Number(v.peso_atual) : null,
    peso_data: v.ultima_pesagem_data ? v.ultima_pesagem_data.slice(0, 10) : null,
    escore: v.escore_atual != null ? Number(v.escore_atual) : null,
    toque: (ultimo.get(v.id) as Vaca['toque']) ?? null,
    toque_anterior: (anterior.get(v.id) as Vaca['toque']) ?? null,
    bezerro_perdido: perdido.has(v.id),
    bezerro_percentil: percentilDaMae.get(v.id) ?? null,
  }));

  const g = await lerParametros();
  const lim = g.ok ? Number(g.parametros['idade_limite']) : NaN;
  const idadeLimite = Number.isFinite(lim) && lim > 0 ? lim : 13;

  return {
    elegiveis: classificar(vacas, hoje, idadeLimite),
    vacas: vacas.length,
    idadeLimite,
    estacao: `${y - 1}/${String(y).slice(2)}`,
    safra: `${y - 1}/${String(y).slice(2)}`,
  };
}

/** Só leitura. */
export async function lerDescarte(): Promise<{ ok: true; dados: DadosDescarte } | { ok: false; erro: string }> {
  const supa = publicClient();
  if (!supa) return { ok: false, erro: 'Falta configurar o acesso ao banco neste servidor.' };
  try {
    return { ok: true, dados: await ler(supa, new Date()) };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}
