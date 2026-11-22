/**
 * Seleção de touros próprios (pedido do Sérgio, 22/11/2026): reter os melhores
 * machos de cada safra pelo desempenho e pela genealogia, para parar de
 * comprar touro de repasse. Funções puras; a leitura do banco fica em dados.ts.
 */

export interface Pesagem {
  data: string; // AAAA-MM-DD
  kg: number;
}

export interface Macho {
  id: number;
  numero: string;
  propriedade_id: number;
  nascimento: string | null;
  pai_id: number | null;
  mae_id: number | null;
  pesagens: Pesagem[];
}

export interface Mae {
  id: number;
  numero: string;
  nascimento: string | null;
  pai_id: number | null;
  partos: number;
  /** Média do peso ajustado a 205 dias dos outros filhos com pesagem. */
  p205_filhos: number | null;
  filhos_pesados: number;
}

export interface Candidato {
  id: number;
  numero: string;
  propriedade_id: number;
  nascimento: string | null;
  p205: number | null;
  p120: number | null;
  /** P205 ÷ média do grupo (mesma fazenda e safra), em %. */
  indice: number | null;
  posicao: number | null;
  pai_id: number | null;
  pai: string | null;
  mae: Mae | null;
  avo_materno: string | null;
  /** Fêmeas ativas do rebanho filhas do mesmo pai: o touro não deve servi-las. */
  meias_irmas: number;
  faixa: 'reter' | 'avaliar' | 'mercado' | 'sem peso';
}

/** Peso ao nascer usado quando não há pesagem ao nascer, como no relatório. */
export const PESO_NASCER = 30;

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/**
 * Peso ajustado a uma idade alvo: PN + (peso − PN) × alvo ÷ idade, usando a
 * pesagem mais próxima do alvo dentro da janela. null se não houver pesagem na janela.
 */
export function pesoAjustado(nascimento: string | null, pesagens: Pesagem[], alvo: number, janela: [number, number]): number | null {
  if (!nascimento) return null;
  let melhor: { idade: number; kg: number } | null = null;
  for (const p of pesagens) {
    const idade = dias(nascimento, p.data);
    if (idade < janela[0] || idade > janela[1] || p.kg <= 0) continue;
    if (!melhor || Math.abs(idade - alvo) < Math.abs(melhor.idade - alvo)) melhor = { idade, kg: p.kg };
  }
  if (!melhor) return null;
  return PESO_NASCER + ((melhor.kg - PESO_NASCER) * alvo) / melhor.idade;
}

export const p205 = (m: { nascimento: string | null; pesagens: Pesagem[] }) => pesoAjustado(m.nascimento, m.pesagens, 205, [150, 300]);
export const p120 = (m: { nascimento: string | null; pesagens: Pesagem[] }) => pesoAjustado(m.nascimento, m.pesagens, 120, [90, 160]);

/** Fração retida na desmama para a seleção: os 10% melhores do grupo. */
export const FRACAO_RETER = 0.1;
/** Faixa seguinte, para olhar de novo no sobreano se faltar candidato. */
export const FRACAO_AVALIAR = 0.2;

/**
 * Ranqueia os machos dentro do grupo contemporâneo (mesma fazenda) pelo P205.
 * Os 10% melhores ficam em "reter", os próximos 10% em "avaliar", o resto vai ao mercado.
 */
export function ranquear(
  machos: Macho[],
  maes: Map<number, Mae>,
  nomes: Map<number, string>,
  paiDaMae: Map<number, number | null>,
  filhasPorPai: Map<number, number>,
): Candidato[] {
  const porFazenda = new Map<number, Macho[]>();
  for (const m of machos) porFazenda.set(m.propriedade_id, [...(porFazenda.get(m.propriedade_id) ?? []), m]);

  const out: Candidato[] = [];
  for (const grupo of porFazenda.values()) {
    const comPeso = grupo.map((m) => ({ m, p: p205(m) }));
    const validos = comPeso.filter((x) => x.p != null).sort((a, b) => (b.p as number) - (a.p as number));
    const media = validos.length ? validos.reduce((s, x) => s + (x.p as number), 0) / validos.length : null;
    const nReter = Math.max(1, Math.round(validos.length * FRACAO_RETER));
    const nAvaliar = Math.round(validos.length * FRACAO_AVALIAR);
    const posicao = new Map(validos.map((x, i) => [x.m.id, i + 1]));

    for (const { m, p } of comPeso) {
      const pos = posicao.get(m.id) ?? null;
      const mae = m.mae_id != null ? maes.get(m.mae_id) ?? null : null;
      const avoId = m.mae_id != null ? paiDaMae.get(m.mae_id) ?? null : null;
      out.push({
        id: m.id,
        numero: m.numero,
        propriedade_id: m.propriedade_id,
        nascimento: m.nascimento,
        p205: p,
        p120: p120(m),
        indice: p != null && media ? (p / media) * 100 : null,
        posicao: pos,
        pai_id: m.pai_id,
        pai: m.pai_id != null ? nomes.get(m.pai_id) ?? `#${m.pai_id}` : null,
        mae,
        avo_materno: avoId != null ? nomes.get(avoId) ?? `#${avoId}` : null,
        meias_irmas: m.pai_id != null ? filhasPorPai.get(m.pai_id) ?? 0 : 0,
        faixa: pos == null ? 'sem peso' : pos <= nReter ? 'reter' : pos <= nAvaliar ? 'avaliar' : 'mercado',
      });
    }
  }
  return out.sort((a, b) => (b.indice ?? -1) - (a.indice ?? -1));
}

export interface Plantel {
  femeasRepasse: [number, number];
  necessarios: [number, number];
  reposicaoAno: [number, number];
}

/**
 * Touros de repasse necessários. Fêmeas no repasse: as que deram vazias no toque
 * da IATF (mínimo) até essas mais as que não tiveram toque cedo (máximo). Relação
 * de 1:40, com exame andrológico, como funcionou na Campina Grande (N28 p.6), a
 * 1:25 da monta natural (N27 p.26); descarte anual de 15% (N41 p.16) a 25%.
 */
export function plantel(repasse: [number, number]): Plantel {
  const necessarios: [number, number] = [Math.ceil(repasse[0] / 40), Math.ceil(repasse[1] / 25)];
  return {
    femeasRepasse: repasse,
    necessarios,
    reposicaoAno: [Math.round(necessarios[0] * 0.15), Math.round(necessarios[1] * 0.25)],
  };
}

/** Fêmeas no repasse a partir dos toques da estação (último toque desde `inicio`). */
export function repasseDosToques(toques: { animal_id: number; data: string; positivo: boolean }[], fimIatf: string): [number, number] {
  const porAnimal = new Map<number, { data: string; positivo: boolean }[]>();
  for (const t of toques) porAnimal.set(t.animal_id, [...(porAnimal.get(t.animal_id) ?? []), t]);
  let vaziasIatf = 0;
  let semToqueCedo = 0;
  for (const lista of porAnimal.values()) {
    const cedo = lista.filter((t) => t.data < fimIatf).sort((x, y) => x.data.localeCompare(y.data));
    if (!cedo.length) semToqueCedo++;
    else if (!cedo[0].positivo) vaziasIatf++;
  }
  return [vaziasIatf, vaziasIatf + semToqueCedo];
}

/** Cobertura da genealogia dos candidatos: pai, mãe e avô materno registrados. */
export function cobertura(c: Candidato[]): { total: number; pai: number; mae: number; avo: number } {
  return {
    total: c.length,
    pai: c.filter((x) => x.pai_id != null).length,
    mae: c.filter((x) => x.mae != null).length,
    avo: c.filter((x) => x.avo_materno != null).length,
  };
}
