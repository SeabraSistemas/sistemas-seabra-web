import 'server-only';

type Resposta<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Lê todas as páginas (teto de 1000 linhas do PostgREST). */
export async function todas<T>(q: (de: number, ate: number) => Resposta<T>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await q(de, de + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Consulta com `in (...)` em blocos de 150 ids, para não estourar a URL. */
export async function emBlocos<T>(ids: number[], q: (bloco: number[], de: number, ate: number) => Resposta<T>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    const bloco = ids.slice(i, i + 150);
    out.push(...(await todas<T>((de, ate) => q(bloco, de, ate))));
  }
  return out;
}

/** Número do animal como o produtor vê: manejo, provisório, nome ou o id. */
export const numeroAnimal = (r: { numero_manejo?: string | null; numero_provisorio?: string | null; nome?: string | null; id: number }) =>
  (r.numero_manejo ?? '').trim() || (r.numero_provisorio ?? '').trim() || (r.nome ?? '').trim() || `#${r.id}`;
