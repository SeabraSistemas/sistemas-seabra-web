import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { publicClient } from '@/lib/adm/supabase-admin';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { emBlocos, numeroAnimal, todas } from '@/lib/fi-fcg/banco';
import type { Pesagem } from '@/lib/fi-fcg/touros/modelo';
import { listaCreep, selecionarBezerras, type Bezerra, type Bezerro, type MaeInfo, type NoCreep } from './modelo';

const IDS = FAZENDAS.map((f) => f.id);

type Linha = {
  id: number;
  numero_manejo: string | null;
  numero_provisorio: string | null;
  nome: string | null;
  propriedade_id: number;
  sexo: string;
  data_de_nascimento: string | null;
  mae_id: number | null;
  pai_id: number | null;
};

async function bezerrosDe(supa: SupabaseClient, filtro: { de: string; ate: string; sexo?: 'femea' }): Promise<Bezerro[]> {
  const linhas = await todas<Linha>((de, ate) => {
    let q = supa
      .from('rebanho_bovino')
      .select('id, numero_manejo, numero_provisorio, nome, propriedade_id, sexo, data_de_nascimento, mae_id, pai_id')
      .in('propriedade_id', IDS)
      .eq('status', 'ativo')
      .gte('data_de_nascimento', filtro.de)
      .lte('data_de_nascimento', filtro.ate);
    if (filtro.sexo) q = q.eq('sexo', filtro.sexo);
    return q.order('id').range(de, ate);
  });
  const pesos = await emBlocos<{ animal_id: number; data_pesagem: string; peso_kg: number }>(
    linhas.map((l) => l.id),
    (b, de, ate) => supa.from('pesagem_bovino').select('animal_id, data_pesagem, peso_kg').in('animal_id', b).order('id').range(de, ate),
  );
  const por = new Map<number, Pesagem[]>();
  for (const p of pesos) por.set(p.animal_id, [...(por.get(p.animal_id) ?? []), { data: p.data_pesagem.slice(0, 10), kg: Number(p.peso_kg) }]);
  return linhas.map((l) => ({
    id: l.id,
    numero: numeroAnimal(l),
    propriedade_id: l.propriedade_id,
    sexo: String(l.sexo) === 'femea' ? 'femea' : 'macho',
    nascimento: l.data_de_nascimento,
    pesagens: por.get(l.id) ?? [],
    mae_id: l.mae_id,
    pai_id: l.pai_id,
  }));
}

export interface DadosBezerros {
  creep: NoCreep[];
  bezerras: Bezerra[];
  safra: string;
  reter: number;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

async function ler(supa: SupabaseClient, hoje: Date, reter: number): Promise<DadosBezerros> {
  const de = new Date(hoje.getTime() - 250 * 86_400_000);
  const novos = await bezerrosDe(supa, { de: iso(de), ate: iso(hoje) });

  const y = hoje.getUTCMonth() >= 6 ? hoje.getUTCFullYear() - 1 : hoje.getUTCFullYear() - 2;
  const bezerras = await bezerrosDe(supa, { de: `${y}-07-01`, ate: `${y + 1}-06-30`, sexo: 'femea' });

  const idsMaes = [...new Set(bezerras.map((b) => b.mae_id).filter((x): x is number => x != null))];
  const maesBrutas = await emBlocos<{ id: number; numero_manejo: string | null; numero_provisorio: string | null; nome: string | null; data_de_nascimento: string | null; pai_id: number | null }>(
    idsMaes,
    (b, d, a) => supa.from('rebanho_bovino').select('id, numero_manejo, numero_provisorio, nome, data_de_nascimento, pai_id').in('id', b).order('id').range(d, a),
  );
  const partos = await emBlocos<{ mae_id: number }>(idsMaes, (b, d, a) => supa.from('parto_bovino').select('mae_id').in('mae_id', b).order('id').range(d, a));
  const nPartos = new Map<number, number>();
  for (const p of partos) nPartos.set(p.mae_id, (nPartos.get(p.mae_id) ?? 0) + 1);
  const maes = new Map<number, MaeInfo>();
  const paiDaMae = new Map<number, number | null>();
  for (const m of maesBrutas) {
    const idade = m.data_de_nascimento ? Math.floor((hoje.getTime() - Date.parse(`${m.data_de_nascimento}T12:00:00Z`)) / (365.25 * 86_400_000)) : null;
    maes.set(m.id, { numero: numeroAnimal(m), idade, partos: nPartos.get(m.id) ?? 0 });
    paiDaMae.set(m.id, m.pai_id);
  }
  const idsPais = [...new Set([...bezerras.map((b) => b.pai_id), ...maesBrutas.map((m) => m.pai_id)].filter((x): x is number => x != null))];
  const pais = await emBlocos<{ id: number; numero_manejo: string | null; numero_provisorio: string | null; nome: string | null }>(idsPais, (b, d, a) =>
    supa.from('rebanho_bovino').select('id, numero_manejo, numero_provisorio, nome').in('id', b).order('id').range(d, a),
  );
  const nomes = new Map(pais.map((p) => [p.id, numeroAnimal(p)]));

  return {
    creep: listaCreep(novos, hoje),
    bezerras: selecionarBezerras(bezerras, reter, maes, nomes, paiDaMae),
    safra: `${y}/${String(y + 1).slice(2)}`,
    reter,
  };
}

/** Só leitura. `reter`: quantas bezerras a reposição pede (relatório, seção 5). */
export async function lerBezerros(reter: number): Promise<{ ok: true; dados: DadosBezerros } | { ok: false; erro: string }> {
  const supa = publicClient();
  if (!supa) return { ok: false, erro: 'Falta configurar o acesso ao banco neste servidor.' };
  try {
    return { ok: true, dados: await ler(supa, new Date(), reter) };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}
