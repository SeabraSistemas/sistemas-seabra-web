import Link from 'next/link';
import { exigirSessao } from '@/lib/fi-fcg/sessao';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { lerDescarte } from '@/lib/fi-fcg/descarte/dados';
import { ALVO_ARROBAS, LIMITE_B_ARROBAS, ROTULO_MOTIVO, kgDeArrobas, resumo, type Destino, type Elegivel, type Motivo } from '@/lib/fi-fcg/descarte/modelo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Descarte de vacas' };

const n0 = (v: number) => Math.round(v).toLocaleString('pt-BR');
const n1 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dataBR = (s: string | null) => (s ? new Date(`${s.slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—');
const nomeFazenda = (id: number) => (id === 739 ? 'Inhumas' : id === 740 ? 'Campina Grande' : String(id));

const TEXTO_DESTINO: Record<Destino, string> = {
  A: 'A · venda direta',
  B: 'B · termina a pasto',
  C: 'C · semiconfinamento',
  '?': 'sem pesagem no ano',
};

function Chip({ children, tom }: { children: React.ReactNode; tom: 'forte' | 'medio' | 'leve' }) {
  const c = tom === 'forte' ? 'bg-rose-500/15 text-rose-400' : tom === 'medio' ? 'bg-amber-500/15 text-amber-400' : 'bg-muted text-muted-foreground';
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${c}`}>{children}</span>;
}

const tomMotivo = (m: Motivo): 'forte' | 'medio' | 'leve' => (m === 'vazia2' || m === 'vazia' ? 'forte' : m === 'idade' ? 'medio' : 'leve');

export default async function DescartePage({ searchParams }: { searchParams: Promise<{ f?: string; m?: string; d?: string }> }) {
  await exigirSessao();
  const sp = await searchParams;
  const r = await lerDescarte();
  if (!r.ok) return <p className="rounded-xl border border-border bg-card p-4 text-sm">Não consegui ler o rebanho agora: {r.erro}</p>;

  const { elegiveis, vacas, idadeLimite, estacao, safra } = r.dados;
  const fazenda = sp.f === '739' ? 739 : sp.f === '740' ? 740 : null;
  const motivo = (Object.keys(ROTULO_MOTIVO) as Motivo[]).includes(sp.m as Motivo) ? (sp.m as Motivo) : null;
  const dest = (['A', 'B', 'C', '?'] as Destino[]).includes(sp.d as Destino) ? (sp.d as Destino) : null;

  const daFazenda = elegiveis.filter((e) => fazenda == null || e.propriedade_id === fazenda);
  const res = resumo(daFazenda);
  const lista = daFazenda.filter((e) => (motivo == null || e.motivos.includes(motivo)) && (dest == null || (!e.depois_da_desmama && e.destino === dest)));

  const link = (o: { f?: number | null; m?: Motivo | null; d?: Destino | null }) => {
    const q = new URLSearchParams();
    const f = o.f === undefined ? fazenda : o.f;
    const m = o.m === undefined ? motivo : o.m;
    const d = o.d === undefined ? dest : o.d;
    if (f) q.set('f', String(f));
    if (m) q.set('m', m);
    if (d) q.set('d', d);
    const t = q.toString();
    return `/FI_FCG/descarte${t ? `?${t}` : ''}`;
  };
  const chip = (ativo: boolean) => `rounded-full border px-3 py-1 text-xs ${ativo ? 'border-foreground bg-foreground text-background' : 'border-border hover:bg-muted'}`;
  const rotuloMotivo = (m: Motivo) => (m === 'idade' ? `${idadeLimite} anos ou mais` : ROTULO_MOTIVO[m]);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Descarte de vacas</p>
        <h1 className="text-2xl font-semibold">Vacas elegíveis para descarte e destino de cada uma</h1>
        <p className="text-sm text-muted-foreground">
          {n0(vacas)} fêmeas com 3 anos ou mais nas duas fazendas. Toque da estação {estacao}, bezerros da safra {safra}, idade-limite gravada na Meta. Lido do
          Sistema Seabra agora; nada muda no rebanho sem você.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Link href={link({ f: null })} className={chip(fazenda == null)}>
          As duas fazendas
        </Link>
        {FAZENDAS.map((f) => (
          <Link key={f.id} href={link({ f: f.id })} className={chip(fazenda === f.id)}>
            {nomeFazenda(f.id)}
          </Link>
        ))}
      </div>

      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Elegíveis</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(res.total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {n0(res.agora)} podem sair já · {n0(res.depois)} prenhes saem depois da desmama
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 md:col-span-2">
          <p className="mb-2 text-xs text-muted-foreground">Por motivo (uma vaca pode ter mais de um)</p>
          <div className="flex flex-wrap gap-2">
            {res.porMotivo.map((x) => (
              <Link key={x.motivo} href={link({ m: motivo === x.motivo ? null : x.motivo })} className={chip(motivo === x.motivo)}>
                {rotuloMotivo(x.motivo)} <span className="tabular-nums">· {n0(x.n)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Destino das que podem sair já</h2>
        <div className="grid gap-3 md:grid-cols-4">
          {res.porDestino.map((x) => (
            <Link key={x.destino} href={link({ d: dest === x.destino ? null : x.destino })} className={`rounded-xl border p-4 ${dest === x.destino ? 'border-foreground' : 'border-border'} bg-card hover:bg-muted/40`}>
              <p className="text-xs text-muted-foreground">{TEXTO_DESTINO[x.destino]}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(x.n)}</p>
            </Link>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Rendimento de carcaça de 49%. A: {n1(ALVO_ARROBAS)} @ ou mais ({n0(kgDeArrobas(ALVO_ARROBAS))} kg), sai direto da Inhumas. B: de {n1(LIMITE_B_ARROBAS)} a{' '}
          {n1(ALVO_ARROBAS)} @ ({n0(kgDeArrobas(LIMITE_B_ARROBAS))}–{n0(kgDeArrobas(ALVO_ARROBAS) - 1)} kg), termina a pasto na Inhumas, só nas águas; na seca, só
          quem já tem cerca de 16 @. C: abaixo de {n1(LIMITE_B_ARROBAS)} @, vai para o semiconfinamento da Campina Grande. Peso: a última pesagem do ano; a
          da vaca prenhe inclui a gestação.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Lista <span className="text-sm font-normal text-muted-foreground">({n0(lista.length)})</span>
        </h2>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Nº</th>
                <th className="px-3 py-2 font-medium">Fazenda</th>
                <th className="px-3 py-2 text-right font-medium">Idade</th>
                <th className="px-3 py-2 font-medium">Último toque</th>
                <th className="px-3 py-2 font-medium">Motivos</th>
                <th className="px-3 py-2 text-right font-medium">Peso (kg)</th>
                <th className="px-3 py-2 text-right font-medium">@</th>
                <th className="px-3 py-2 text-right font-medium">Escore</th>
                <th className="px-3 py-2 font-medium">Destino</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((e: Elegivel) => (
                <tr key={e.id} className="border-t border-border align-top">
                  <td className="px-3 py-2 font-medium">{e.numero}</td>
                  <td className="px-3 py-2">{nomeFazenda(e.propriedade_id)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{e.idade ?? '—'}</td>
                  <td className="px-3 py-2">{e.toque === 'positivo' ? 'prenhe' : e.toque === 'negativo' ? 'vazia' : 'sem toque'}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {e.motivos.map((m) => (
                        <Chip key={m} tom={tomMotivo(m)}>
                          {rotuloMotivo(m)}
                        </Chip>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {e.peso != null ? n0(e.peso) : '—'}
                    <div className="text-[11px] text-muted-foreground">{dataBR(e.peso_data)}</div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{e.arrobas != null ? n1(e.arrobas) : '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{e.escore != null ? n1(e.escore) : '—'}</td>
                  <td className="px-3 py-2">{e.depois_da_desmama ? <span className="text-muted-foreground">depois da desmama</span> : TEXTO_DESTINO[e.destino]}</td>
                </tr>
              ))}
              {!lista.length && (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                    Nenhuma vaca com esse filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Aborto, problema no parto e vaca peituda ainda não são lançados no sistema, então não aparecem como motivo. Bezerro entre os 10% mais leves: peso
          ajustado a 205 dias do último bezerro, comparado com os da mesma fazenda e safra. A decisão do destino considera também custo de transporte e de cocho.
        </p>
      </section>
    </div>
  );
}
