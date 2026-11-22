import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { publicClient } from '@/lib/adm/supabase-admin';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { emBlocos, numeroAnimal as numero, todas } from '@/lib/fi-fcg/banco';
import { ranquear, repasseDosToques, plantel, type Candidato, type Macho, type Mae, type Pesagem, type Plantel } from './modelo';

const IDS = FAZENDAS.map((f) => f.id);

export interface Safra {
  rotulo: string;
  de: string;
  ate: string;
}

/** Safra de nascimento: julho a junho. A atual é a que já tem bezerro desmamado. */
export function safras(hoje = new Date()): Safra[] {
  const y = hoje.getUTCFullYear();
  const ultima = hoje.getUTCMonth() >= 6 ? y - 1 : y - 2;
  return [ultima, ultima - 1].map((a) => ({ rotulo: `${a}/${String(a + 1).slice(2)}`, de: `${a}-07-01`, ate: `${a + 1}-06-30` }));
}

export interface TouroAtual {
  id: number;
  numero: string;
  propriedade_id: number;
  nascimento: string | null;
  peso: number | null;
}

export interface DadosTouros {
  safra: Safra;
  candidatos: Candidato[];
  touros: TouroAtual[];
  plantel: Plantel;
  lido_em: string;
}

type Linha = { id: number; numero_manejo: string | null; numero_provisorio: string | null; nome: string | null };

async function ler(supa: SupabaseClient, safra: Safra): Promise<DadosTouros> {
  const machosBrutos = await todas<Linha & { propriedade_id: number; data_de_nascimento: string | null; pai_id: number | null; mae_id: number | null }>((de, ate) =>
    supa
      .from('rebanho_bovino')
      .select('id, numero_manejo, numero_provisorio, nome, propriedade_id, data_de_nascimento, pai_id, mae_id')
      .in('propriedade_id', IDS)
      .eq('status', 'ativo')
      .eq('sexo', 'macho')
      .gte('data_de_nascimento', safra.de)
      .lte('data_de_nascimento', safra.ate)
      .order('id')
      .range(de, ate),
  );
  const idsMachos = machosBrutos.map((m) => m.id);

  const pesos = await emBlocos<{ animal_id: number; data_pesagem: string; peso_kg: number }>(idsMachos, (b, de, ate) =>
    supa.from('pesagem_bovino').select('animal_id, data_pesagem, peso_kg').in('animal_id', b).order('id').range(de, ate),
  );
  const pesagensPor = new Map<number, Pesagem[]>();
  for (const p of pesos) pesagensPor.set(p.animal_id, [...(pesagensPor.get(p.animal_id) ?? []), { data: p.data_pesagem.slice(0, 10), kg: Number(p.peso_kg) }]);

  const machos: Macho[] = machosBrutos.map((m) => ({
    id: m.id,
    numero: numero(m),
    propriedade_id: m.propriedade_id,
    nascimento: m.data_de_nascimento,
    pai_id: m.pai_id,
    mae_id: m.mae_id,
    pesagens: pesagensPor.get(m.id) ?? [],
  }));

  const idsMaes = [...new Set(machos.map((m) => m.mae_id).filter((x): x is number => x != null))];
  const maesBrutas = await emBlocos<Linha & { data_de_nascimento: string | null; pai_id: number | null }>(idsMaes, (b, de, ate) =>
    supa.from('rebanho_bovino').select('id, numero_manejo, numero_provisorio, nome, data_de_nascimento, pai_id').in('id', b).order('id').range(de, ate),
  );
  const partos = await emBlocos<{ mae_id: number }>(idsMaes, (b, de, ate) => supa.from('parto_bovino').select('mae_id').in('mae_id', b).order('id').range(de, ate));
  const partosPor = new Map<number, number>();
  for (const p of partos) partosPor.set(p.mae_id, (partosPor.get(p.mae_id) ?? 0) + 1);

  const maes = new Map<number, Mae>();
  const paiDaMae = new Map<number, number | null>();
  for (const m of maesBrutas) {
    maes.set(m.id, { id: m.id, numero: numero(m), nascimento: m.data_de_nascimento, pai_id: m.pai_id, partos: partosPor.get(m.id) ?? 0, p205_filhos: null, filhos_pesados: 0 });
    paiDaMae.set(m.id, m.pai_id);
  }

  const idsPais = [...new Set([...machos.map((m) => m.pai_id), ...maesBrutas.map((m) => m.pai_id)].filter((x): x is number => x != null))];
  const pais = await emBlocos<Linha>(idsPais, (b, de, ate) =>
    supa.from('rebanho_bovino').select('id, numero_manejo, numero_provisorio, nome').in('id', b).order('id').range(de, ate),
  );
  const nomes = new Map(pais.map((p) => [p.id, numero(p)]));

  const filhas = await emBlocos<{ pai_id: number }>(idsPais, (b, de, ate) =>
    supa.from('rebanho_bovino').select('pai_id').in('pai_id', b).in('propriedade_id', IDS).eq('status', 'ativo').eq('sexo', 'femea').order('id').range(de, ate),
  );
  const filhasPorPai = new Map<number, number>();
  for (const f of filhas) filhasPorPai.set(f.pai_id, (filhasPorPai.get(f.pai_id) ?? 0) + 1);

  const cats = await todas<{ id: number }>((de, ate) => supa.from('categorias_bovino').select('id').eq('nome', 'Touro').order('id').range(de, ate));
  const tourosBrutos = await todas<Linha & { propriedade_id: number; data_de_nascimento: string | null; peso_atual: number | null }>((de, ate) =>
    supa
      .from('rebanho_bovino')
      .select('id, numero_manejo, numero_provisorio, nome, propriedade_id, data_de_nascimento, peso_atual')
      .in('propriedade_id', IDS)
      .eq('status', 'ativo')
      .in('categoria_id', cats.map((c) => c.id))
      .order('id')
      .range(de, ate),
  );

  // Toques da última estação: de novembro do ano da safra até hoje. IATF = toques até abril.
  const anoEstacao = Number(safra.ate.slice(0, 4));
  const toques = await todas<{ animal_id: number; data_toque: string; resultado: string }>((de, ate) =>
    supa
      .from('diagnostico_gestacao_bovino')
      .select('animal_id, data_toque, resultado')
      .in('propriedade_id', IDS)
      .gte('data_toque', `${anoEstacao - 1}-11-01`)
      .lte('data_toque', `${anoEstacao}-10-31`)
      .order('id')
      .range(de, ate),
  );
  const repasse = repasseDosToques(
    toques.map((t) => ({ animal_id: t.animal_id, data: t.data_toque.slice(0, 10), positivo: String(t.resultado) === 'positivo' })),
    `${anoEstacao}-05-01`,
  );

  return {
    safra,
    candidatos: ranquear(machos, maes, nomes, paiDaMae, filhasPorPai),
    touros: tourosBrutos.map((t) => ({ id: t.id, numero: numero(t), propriedade_id: t.propriedade_id, nascimento: t.data_de_nascimento, peso: t.peso_atual })),
    plantel: plantel(repasse),
    lido_em: new Date().toISOString(),
  };
}

/** Só leitura. */
export async function lerTouros(safra: Safra): Promise<{ ok: true; dados: DadosTouros } | { ok: false; erro: string }> {
  const supa = publicClient();
  if (!supa) return { ok: false, erro: 'Falta configurar o acesso ao banco neste servidor.' };
  try {
    return { ok: true, dados: await ler(supa, safra) };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}
