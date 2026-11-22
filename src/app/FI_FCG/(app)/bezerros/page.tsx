import Link from 'next/link';
import { exigirSessao } from '@/lib/fi-fcg/sessao';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { lerBezerros } from '@/lib/fi-fcg/bezerros/dados';
import { CREEP_CERTO, CREEP_OLHAR, PESO_DESMAMA_MINIMO, type NoCreep } from '@/lib/fi-fcg/bezerros/modelo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bezerros' };

const n0 = (v: number) => Math.round(v).toLocaleString('pt-BR');
const dataBR = (s: string | null) => (s ? new Date(`${s.slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—');
const nomeFazenda = (id: number) => (id === 739 ? 'Inhumas' : id === 740 ? 'Campina Grande' : String(id));
const RETER_PADRAO = 740;

function Pill({ f }: { f: NoCreep['faixa'] | 'reter' | 'vender' }) {
  const m: Record<string, [string, string]> = {
    creep: ['creep', 'bg-rose-500/15 text-rose-400'],
    olhar: ['repesar aos 5 meses', 'bg-amber-500/15 text-amber-400'],
    ok: ['no ritmo', 'bg-emerald-500/15 text-emerald-400'],
    'sem peso': ['sem pesagem aos 3–5 meses', 'bg-muted text-muted-foreground'],
    reter: ['reter', 'bg-emerald-500/15 text-emerald-400'],
    vender: ['vender', 'bg-muted text-muted-foreground'],
  };
  const [t, c] = m[f];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${c}`}>{t}</span>;
}

export default async function BezerrosPage({ searchParams }: { searchParams: Promise<{ f?: string; r?: string; todas?: string }> }) {
  await exigirSessao();
  const sp = await searchParams;
  const reterPedido = Number(sp.r);
  const reter = Number.isFinite(reterPedido) && reterPedido > 0 && reterPedido < 5000 ? Math.round(reterPedido) : RETER_PADRAO;
  const r = await lerBezerros(reter);
  if (!r.ok) return <p className="rounded-xl border border-border bg-card p-4 text-sm">Não consegui ler o rebanho agora: {r.erro}</p>;

  const fazenda = sp.f === '739' ? 739 : sp.f === '740' ? 740 : null;
  const verTodas = sp.todas === '1';
  const creep = r.dados.creep.filter((b) => fazenda == null || b.propriedade_id === fazenda);
  const noLote = creep.filter((b) => b.faixa === 'creep');
  const olhar = creep.filter((b) => b.faixa === 'olhar');
  const bezerras = r.dados.bezerras;
  const retidas = bezerras.filter((b) => b.faixa === 'reter');
  const mostradas = bezerras.filter((b) => (fazenda == null || b.propriedade_id === fazenda) && (verTodas || b.faixa === 'reter' || b.posicao == null || (b.posicao ?? 0) <= reter + 60));

  const link = (o: { f?: number | null; r?: number; todas?: boolean }) => {
    const q = new URLSearchParams();
    const f = o.f === undefined ? fazenda : o.f;
    if (f) q.set('f', String(f));
    const rr = o.r ?? reter;
    if (rr !== RETER_PADRAO) q.set('r', String(rr));
    if (o.todas ?? verTodas) q.set('todas', '1');
    const t = q.toString();
    return `/FI_FCG/bezerros${t ? `?${t}` : ''}`;
  };
  const chip = (ativo: boolean) => `rounded-full border px-3 py-1 text-xs ${ativo ? 'border-foreground bg-foreground text-background' : 'border-border hover:bg-muted'}`;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Bezerros</p>
        <h1 className="text-2xl font-semibold">Lote do creep e seleção das bezerras</h1>
        <p className="text-sm text-muted-foreground">Lido do Sistema Seabra agora. Nada muda no rebanho sem você.</p>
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

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Creep: quem não chega a {PESO_DESMAMA_MINIMO} kg na desmama</h2>
        <p className="text-sm text-muted-foreground">
          Bezerros de 3 a 8 meses, ainda ao pé da vaca, pelo peso ajustado a 120 dias. Na safra 2025/26, abaixo de {CREEP_CERTO} kg aos 4 meses, 85–100% ficaram
          abaixo de {PESO_DESMAMA_MINIMO} kg aos 8 meses; de {CREEP_CERTO} a {CREEP_OLHAR} kg, 55%. O macho do lote vai para o grupo do leilão; a fêmea que cumprir
          os critérios entra na seleção.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Bezerros de 3 a 8 meses</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(creep.length)}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Para o lote do creep</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(noLote.length)}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Repesar aos 5 meses</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(olhar.length)}</p>
          </div>
        </div>
        {creep.length ? (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Nº</th>
                  <th className="px-3 py-2 font-medium">Fazenda</th>
                  <th className="px-3 py-2 font-medium">Sexo</th>
                  <th className="px-3 py-2 font-medium">Nascimento</th>
                  <th className="px-3 py-2 text-right font-medium">Idade (dias)</th>
                  <th className="px-3 py-2 text-right font-medium">P120 (kg)</th>
                  <th className="px-3 py-2 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody>
                {creep
                  .filter((b) => verTodas || b.faixa !== 'ok')
                  .map((b) => (
                    <tr key={b.id} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{b.numero}</td>
                      <td className="px-3 py-2">{nomeFazenda(b.propriedade_id)}</td>
                      <td className="px-3 py-2">{b.sexo === 'femea' ? 'fêmea' : 'macho'}</td>
                      <td className="px-3 py-2">{dataBR(b.nascimento)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{b.idade_dias ?? '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{b.p120 != null ? n0(b.p120) : '—'}</td>
                      <td className="px-3 py-2">
                        <Pill f={b.faixa} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            Nenhum bezerro com 3 a 8 meses agora. Os da safra 2026/27 nasceram de outubro em diante: a primeira lista sai quando eles chegarem aos 3 meses, a
            partir de janeiro, com uma pesagem.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Bezerras da safra {r.dados.safra}: quem fica para a reposição</h2>
        <p className="text-sm text-muted-foreground">
          As duas fazendas juntas, pelo peso ajustado a 205 dias. A reposição pede de 600 a 740 (relatório, seção 5); aqui ficam as {n0(reter)} melhores. A idade
          da mãe não tira a filha: a filha de vaca de 13 anos ou mais entra pelo próprio peso. Antes do peso, olhar genealogia, histórico da mãe e
          desenvolvimento.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {[600, 650, 740].map((v) => (
            <Link key={v} href={link({ r: v })} className={chip(reter === v)}>
              reter {v}
            </Link>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          <Link href={link({ todas: !verTodas })} className={chip(verTodas)}>
            {verTodas ? 'Mostrando todas' : 'Mostrar todas'}
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Bezerras ativas da safra</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(bezerras.length)}</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Ficam</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(retidas.length)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {n0(retidas.filter((b) => b.propriedade_id === 739).length)} Inhumas · {n0(retidas.filter((b) => b.propriedade_id === 740).length)} Campina Grande
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Filhas de vaca de 13 anos ou mais entre as que ficam</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{n0(retidas.filter((b) => b.filha_de_vaca_velha).length)}</p>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-right font-medium">Posição</th>
                <th className="px-3 py-2 font-medium">Nº</th>
                <th className="px-3 py-2 font-medium">Fazenda</th>
                <th className="px-3 py-2 text-right font-medium">P205 (kg)</th>
                <th className="px-3 py-2 font-medium">Mãe</th>
                <th className="px-3 py-2 font-medium">Pai</th>
                <th className="px-3 py-2 font-medium">Avô materno</th>
                <th className="px-3 py-2 font-medium">Faixa</th>
              </tr>
            </thead>
            <tbody>
              {mostradas.map((b) => (
                <tr key={b.id} className="border-t border-border">
                  <td className="px-3 py-2 text-right tabular-nums">{b.posicao ?? '—'}</td>
                  <td className="px-3 py-2 font-medium">{b.numero}</td>
                  <td className="px-3 py-2">{nomeFazenda(b.propriedade_id)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{b.p205 != null ? n0(b.p205) : '—'}</td>
                  <td className="px-3 py-2">
                    {b.mae ? (
                      <span>
                        {b.mae.numero}
                        <span className="text-muted-foreground">
                          {b.mae.idade != null ? ` · ${b.mae.idade} anos` : ''} · {b.mae.partos} parto{b.mae.partos === 1 ? '' : 's'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-amber-400">falta</span>
                    )}
                  </td>
                  <td className="px-3 py-2">{b.pai ?? <span className="text-amber-400">falta</span>}</td>
                  <td className="px-3 py-2">{b.avo_materno ?? <span className="text-amber-400">falta</span>}</td>
                  <td className="px-3 py-2">{b.posicao == null ? <Pill f="sem peso" /> : <Pill f={b.faixa === 'reter' ? 'reter' : 'vender'} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Sem a opção “mostrar todas”, a lista vai até 60 posições abaixo do corte, onde a decisão fica mais apertada. P205: peso ajustado a 205 dias com 30 kg
          ao nascer, pela pesagem mais próxima. Partos da mãe: os lançados no sistema.
        </p>
      </section>
    </div>
  );
}
