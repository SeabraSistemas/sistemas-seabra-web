import Link from 'next/link';
import { exigirSessao } from '@/lib/fi-fcg/sessao';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { lerTouros, safras } from '@/lib/fi-fcg/touros/dados';
import { cobertura, FRACAO_RETER, type Candidato } from '@/lib/fi-fcg/touros/modelo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Touros próprios' };

const n0 = (v: number) => Math.round(v).toLocaleString('pt-BR');
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const dataBR = (s: string | null) => (s ? new Date(`${s.slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—');
const anos = (s: string | null) => (s ? Math.floor((Date.now() - Date.parse(`${s}T12:00:00Z`)) / (365.25 * 86_400_000)) : null);
const nomeFazenda = (id: number) => (id === 739 ? 'Inhumas' : id === 740 ? 'Campina Grande' : String(id));

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
      {nota && <p className="mt-1 text-xs text-muted-foreground">{nota}</p>}
    </div>
  );
}

function Faixa({ f }: { f: Candidato['faixa'] }) {
  const estilo =
    f === 'reter' ? 'bg-emerald-500/15 text-emerald-400' : f === 'avaliar' ? 'bg-amber-500/15 text-amber-400' : 'bg-muted text-muted-foreground';
  const texto = f === 'reter' ? 'reter' : f === 'avaliar' ? 'avaliar' : f === 'mercado' ? 'mercado' : 'sem peso';
  return <span className={`rounded-full px-2 py-0.5 text-xs ${estilo}`}>{texto}</span>;
}

export default async function TourosPage({ searchParams }: { searchParams: Promise<{ f?: string; s?: string; todos?: string }> }) {
  await exigirSessao();
  const sp = await searchParams;
  const lista = safras();
  const safra = lista[sp.s === '1' ? 1 : 0];
  const fazenda = sp.f === '739' ? 739 : sp.f === '740' ? 740 : null;
  const verTodos = sp.todos === '1';

  const r = await lerTouros(safra);
  if (!r.ok) {
    return <p className="rounded-xl border border-border bg-card p-4 text-sm">Não consegui ler o rebanho agora: {r.erro}</p>;
  }
  const { candidatos, touros, plantel } = r.dados;
  const doFiltro = candidatos.filter((c) => fazenda == null || c.propriedade_id === fazenda);
  const mostrados = doFiltro.filter((c) => verTodos || c.faixa === 'reter' || c.faixa === 'avaliar');
  const cob = cobertura(doFiltro);
  const reter = doFiltro.filter((c) => c.faixa === 'reter').length;
  const comMeiasIrmas = doFiltro.filter((c) => c.faixa === 'reter' && c.meias_irmas > 0).length;

  const link = (o: { f?: number | null; s?: number; todos?: boolean }) => {
    const q = new URLSearchParams();
    const f = o.f === undefined ? fazenda : o.f;
    if (f) q.set('f', String(f));
    const s = o.s ?? (sp.s === '1' ? 1 : 0);
    if (s) q.set('s', String(s));
    if (o.todos ?? verTodos) q.set('todos', '1');
    const t = q.toString();
    return `/FI_FCG/touros${t ? `?${t}` : ''}`;
  };
  const chip = (ativo: boolean) => `rounded-full border px-3 py-1 text-xs ${ativo ? 'border-foreground bg-foreground text-background' : 'border-border hover:bg-muted'}`;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Seleção de touros próprios</p>
        <h1 className="text-2xl font-semibold">Touros de repasse criados em casa</h1>
        <p className="text-sm text-muted-foreground">
          Machos da safra {safra.rotulo} ranqueados pelo peso ajustado a 205 dias dentro de cada fazenda, com pai, mãe e avô materno. Os {Math.round(FRACAO_RETER * 100)}%
          melhores ficam para a seleção no sobreano. Lido do Sistema Seabra agora.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Numero rotulo="Touros hoje" valor={n0(touros.length)} nota={`${touros.filter((t) => t.propriedade_id === 739).length} Inhumas · ${touros.filter((t) => t.propriedade_id === 740).length} Campina Grande`} />
        <Numero rotulo="Fêmeas no repasse, última estação" valor={`${n0(plantel.femeasRepasse[0])}–${n0(plantel.femeasRepasse[1])}`} nota="vazias na IATF, mais as sem toque cedo" />
        <Numero rotulo="Touros necessários" valor={`${plantel.necessarios[0]}–${plantel.necessarios[1]}`} nota="1:40 com andrológico até 1:25" />
        <Numero rotulo="Touros novos por ano" valor={`${plantel.reposicaoAno[0]}–${plantel.reposicaoAno[1]}`} nota="descarte de 15–25% ao ano" />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={link({ f: null })} className={chip(fazenda == null)}>
            As duas fazendas
          </Link>
          {FAZENDAS.map((f) => (
            <Link key={f.id} href={link({ f: f.id })} className={chip(fazenda === f.id)}>
              {nomeFazenda(f.id)}
            </Link>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {lista.map((s, i) => (
            <Link key={s.rotulo} href={link({ s: i })} className={chip(safra.rotulo === s.rotulo)}>
              Safra {s.rotulo}
            </Link>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          <Link href={link({ todos: !verTodos })} className={chip(verTodos)}>
            {verTodos ? 'Mostrando todos' : 'Mostrar todos os machos'}
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Numero rotulo="Machos ativos da safra" valor={n0(cob.total)} nota={`${n0(doFiltro.filter((c) => c.p205 != null).length)} com pesagem na desmama`} />
          <Numero rotulo="Para reter na desmama" valor={n0(reter)} nota={comMeiasIrmas ? `${comMeiasIrmas} têm meias-irmãs no rebanho` : undefined} />
          <Numero rotulo="Genealogia registrada" valor={`pai ${pct(cob.pai, cob.total)} · mãe ${pct(cob.mae, cob.total)}`} nota={`avô materno ${pct(cob.avo, cob.total)}`} />
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Nº</th>
                <th className="px-3 py-2 font-medium">Fazenda</th>
                <th className="px-3 py-2 text-right font-medium">Posição</th>
                <th className="px-3 py-2 text-right font-medium">P205 (kg)</th>
                <th className="px-3 py-2 text-right font-medium">% do grupo</th>
                <th className="px-3 py-2 text-right font-medium">P120 (kg)</th>
                <th className="px-3 py-2 font-medium">Pai</th>
                <th className="px-3 py-2 font-medium">Mãe</th>
                <th className="px-3 py-2 font-medium">Avô materno</th>
                <th className="px-3 py-2 text-right font-medium">Meias-irmãs</th>
                <th className="px-3 py-2 font-medium">Faixa</th>
              </tr>
            </thead>
            <tbody>
              {mostrados.map((c) => {
                const idadeMae = c.mae ? anos(c.mae.nascimento) : null;
                return (
                  <tr key={c.id} className="border-t border-border">
                    <td className="px-3 py-2 font-medium">{c.numero}</td>
                    <td className="px-3 py-2">{nomeFazenda(c.propriedade_id)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.posicao ?? '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.p205 != null ? n0(c.p205) : '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.indice != null ? `${Math.round(c.indice)}%` : '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.p120 != null ? n0(c.p120) : '—'}</td>
                    <td className="px-3 py-2">{c.pai ?? <span className="text-amber-400">falta</span>}</td>
                    <td className="px-3 py-2">
                      {c.mae ? (
                        <span>
                          {c.mae.numero}
                          <span className="text-muted-foreground">
                            {idadeMae != null ? ` · ${idadeMae} anos` : ''}
                            {` · ${c.mae.partos} parto${c.mae.partos === 1 ? '' : 's'}`}
                          </span>
                        </span>
                      ) : (
                        <span className="text-amber-400">falta</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{c.avo_materno ?? <span className="text-amber-400">falta</span>}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.pai_id != null ? n0(c.meias_irmas) : '—'}</td>
                    <td className="px-3 py-2">
                      <Faixa f={c.faixa} />
                    </td>
                  </tr>
                );
              })}
              {!mostrados.length && (
                <tr>
                  <td colSpan={11} className="px-3 py-6 text-center text-muted-foreground">
                    Nenhum macho ativo desta safra com pesagem na desmama.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          P205 e P120: peso ajustado a 205 e a 120 dias, com 30 kg ao nascer, pela pesagem mais próxima. Grupo: machos da mesma fazenda e safra. Meias-irmãs:
          fêmeas ativas do rebanho filhas do mesmo pai, que o touro não deve servir. Partos da mãe: os lançados no sistema.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Como a seleção segue</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>
            <strong>Desmama:</strong> reter os {Math.round(FRACAO_RETER * 100)}% melhores de cada fazenda pelo P205. Tirar quem tem defeito de aprumo, de umbigo ou
            de temperamento.
          </li>
          <li>
            <strong>Sobreano:</strong> ficar com 30 a 40 pelo peso, perímetro escrotal e exame andrológico. Sem exame, 20% ou mais dos touros são reprovados.
          </li>
          <li>
            <strong>Genealogia:</strong> preferir filho de mãe que pariu cedo, todo ano, e desmamou bezerro pesado. Com o pai da vaca lançado, o avô materno
            aparece aqui.
          </li>
          <li>
            <strong>Consanguinidade:</strong> o touro da casa não serve filhas do próprio pai nem da própria mãe. Cada 1% de endogamia tira 0,38 kg do peso à
            desmama.
          </li>
          <li>
            <strong>Serviço:</strong> exame andrológico 60 dias antes de cada estação; o touro entra no lote na semana do retorno de cio e descansa no resto.
          </li>
        </ol>
        <p className="text-xs text-muted-foreground">
          As fontes estão no <Link href="/FI_FCG/relatorio#s8" className="underline underline-offset-2">relatório, seção 8</Link>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Touros de hoje</h2>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Nº</th>
                <th className="px-3 py-2 font-medium">Fazenda</th>
                <th className="px-3 py-2 font-medium">Nascimento</th>
                <th className="px-3 py-2 text-right font-medium">Idade</th>
                <th className="px-3 py-2 text-right font-medium">Peso (kg)</th>
              </tr>
            </thead>
            <tbody>
              {touros.map((t) => (
                <tr key={t.id} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{t.numero}</td>
                  <td className="px-3 py-2">{nomeFazenda(t.propriedade_id)}</td>
                  <td className="px-3 py-2">{dataBR(t.nascimento)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{anos(t.nascimento) ?? '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{t.peso != null ? n0(Number(t.peso)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
