'use client';

import { useMemo, useState } from 'react';
import {
  CENARIOS,
  DESCARTE,
  ROTULO_DECISAO,
  ROTULO_LISTA,
  controleDoMes,
  lactacoesDosControles,
  litros,
  type AnimalDescarte,
  type Controle,
  type Decisao,
  type Lista,
} from '@/lib/sanri/descarte';
import { cn } from '@/lib/utils';
import { Info } from './Info';

/* Cores das listas: só nesta aba. Laranja e azul se distinguem também para daltônico; o roxo é "as duas". */
const COR: Record<Lista, string> = { dela: '#c2650a', minha: '#2b5fae', ambas: '#7a3e9d' };
const VERDE = '#3f5a4a';
const VERMELHO = '#93392a';
const CORTE_COR = '#93392a';

const nomeCurto = (s: string | null) =>
  s ? s.replace(/ SANRI$/i, '').toLowerCase().replace(/(^|\s)\S/g, (l) => l.toUpperCase()) : '—';

const ORDEM: Record<Decisao, number> = { sai: 0, ctrl: 1, fica: 2 };

/* ---------- curva de leite (controle a controle, de nov/2024 a nov/2026) ---------- */
const X0 = Date.parse('2024-11-01');
const X1 = Date.parse('2026-12-01');
const YMAX = 6.5;

function Curva({ controles, corte, mini = false }: { controles: Controle[]; corte: number; mini?: boolean }) {
  const W = mini ? 120 : 320;
  const H = mini ? 34 : 112;
  const base = mini ? 4 : 14;
  const x = (d: string) => 4 + ((Date.parse(d) - X0) / (X1 - X0)) * (W - 8);
  const y = (v: number) => H - base - (Math.min(v, YMAX) / YMAX) * (H - base - 4);
  if (!controles.length) {
    return mini ? (
      <span className="text-xs text-ink-2">sem controle</span>
    ) : (
      <div className="rounded-campo border border-dashed border-rule px-3 py-8 text-center text-sm text-ink-2">Sem controle leiteiro no sistema</div>
    );
  }
  const ult = controles[controles.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
      {!mini &&
        [2, 4, 6].map((v) => (
          <g key={v}>
            <line x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="#e4e0d9" />
            <text x={W - 2} y={y(v) - 2} textAnchor="end" fontSize={8} fill="#6e655b">{`${v} L`}</text>
          </g>
        ))}
      {!mini &&
        ['2025', '2026'].map((a) => (
          <g key={a}>
            <line x1={x(`${a}-01-01`)} x2={x(`${a}-01-01`)} y1={2} y2={H - 12} stroke="#e4e0d9" />
            <text x={x(`${a}-01-01`) + 2} y={H - 2} fontSize={8} fill="#6e655b">
              {a}
            </text>
          </g>
        ))}
      <line x1={0} x2={W} y1={y(corte)} y2={y(corte)} stroke={CORTE_COR} strokeDasharray="4 3" strokeWidth={1} opacity={0.8} />
      {lactacoesDosControles(controles).map((s, i) => {
        const pts = s.map((p) => `${x(p.data).toFixed(1)},${y(p.litros).toFixed(1)}`).join(' ');
        return (
          <g key={i}>
            <polygon
              points={`${x(s[0].data).toFixed(1)},${y(0)} ${pts} ${x(s[s.length - 1].data).toFixed(1)},${y(0)}`}
              fill="rgb(63 90 74 / 0.13)"
            />
            <polyline points={pts} fill="none" stroke={VERDE} strokeWidth={1.6} strokeLinejoin="round" />
            {!mini && s.map((p) => <circle key={p.data} cx={x(p.data)} cy={y(p.litros)} r={2} fill={p.litros < corte ? VERMELHO : VERDE} />)}
          </g>
        );
      })}
      <circle cx={x(ult.data)} cy={y(ult.litros)} r={mini ? 2.6 : 3.6} fill="#fff" stroke={ult.litros < corte ? VERMELHO : VERDE} strokeWidth={2} />
    </svg>
  );
}

/* ---------- bolinhas: onde cada cabra das listas está no balde ---------- */
function Distribuicao({ animais }: { animais: AnimalDescarte[] }) {
  const W = 640;
  const H = 220;
  const XM = 4.6;
  const R = 6;
  const BW = 0.2;
  const x = (v: number) => 24 + (v / XM) * (W - 34);
  const y = (k: number) => H - 30 - k * (2 * R + 1.5) - R;
  const ord: Record<Lista, number> = { ambas: 0, minha: 1, dela: 2 };
  const pontos = animais
    .map((a) => ({ a, t: controleDoMes(a, '2026-11') }))
    .filter((p): p is { a: AnimalDescarte; t: number } => p.t != null)
    .sort((p, q) => Math.round(p.t / BW) - Math.round(q.t / BW) || ord[p.a.lista] - ord[q.a.lista]);
  const pilha = new Map<number, number>();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Leite de cada cabra das duas listas no controle de 11/11">
      <rect x={x(0)} y={6} width={x(2.3) - x(0)} height={H - 36} fill="#f6ebe6" />
      <text x={x(0) + 4} y={18} fontSize={10} fill={VERMELHO}>
        abaixo do corte
      </text>
      <line x1={x(0)} x2={x(XM)} y1={H - 28} y2={H - 28} stroke="#7e7568" />
      {[0, 1, 2, 3, 4].map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={H - 28} y2={H - 24} stroke="#7e7568" />
          <text x={x(v)} y={H - 10} fontSize={10} textAnchor="middle" fill="#6e655b">{`${v} L`}</text>
        </g>
      ))}
      <line x1={x(DESCARTE.mediaControle)} x2={x(DESCARTE.mediaControle)} y1={26} y2={H - 28} stroke="#14100d" strokeDasharray="2 3" opacity={0.6} />
      <text x={x(DESCARTE.mediaControle) + 4} y={34} fontSize={10} fill="#4a423a">
        média do controle {litros(DESCARTE.mediaControle, 2)} L
      </text>
      {pontos.map(({ a, t }) => {
        const b = Math.round(t / BW);
        const k = pilha.get(b) ?? 0;
        pilha.set(b, k + 1);
        return (
          <circle key={a.numero} cx={x(b * BW)} cy={y(k)} r={R} fill={COR[a.lista]} stroke="#fff" strokeWidth={1.2}>
            <title>{`${nomeCurto(a.nome)} ${litros(t)} L`}</title>
          </circle>
        );
      })}
    </svg>
  );
}

function Pilula({ d }: { d: Decisao }) {
  return (
    <span
      className={cn(
        'rounded-pill px-2 py-0.5 text-center text-xs font-semibold',
        d === 'sai' && 'bg-erro-fundo text-erro',
        d === 'fica' && 'bg-sage-100 text-sage',
        d === 'ctrl' && 'bg-paper-2 text-ink-1',
      )}
    >
      {ROTULO_DECISAO[d]}
    </span>
  );
}

function Num({ v, corte, rotulo }: { v: number | null; corte: number; rotulo: string }) {
  return (
    <span className="flex flex-col items-end leading-tight">
      <span className="text-[10px] uppercase tracking-wide text-ink-2">{rotulo}</span>
      <span className={cn('font-mono text-sm tabular-nums', v == null ? 'text-ink-2' : v < corte ? 'font-semibold text-erro' : 'text-ink')}>{litros(v)}</span>
    </span>
  );
}

function Genetica({ rotulo, v, extra }: { rotulo: string; v: number | null; extra: string }) {
  const ref = DESCARTE.mediaLactacoesCapril;
  return (
    <div className="flex min-w-0 flex-col rounded-campo bg-paper-1 px-2 py-1.5">
      <span className="truncate text-[11px] text-ink-2">{rotulo}</span>
      {v == null ? (
        <span className="text-xs text-ink-2">sem medida</span>
      ) : (
        <span className={cn('font-mono text-sm font-semibold', v >= ref ? 'text-sage' : 'text-erro')}>{litros(v, 2)} L</span>
      )}
      <span className="text-[10px] text-ink-2">{extra}</span>
    </div>
  );
}

function Linha({ a }: { a: AnimalDescarte }) {
  const set = controleDoMes(a, '2026-09');
  const out = controleDoMes(a, '2026-10');
  const nov = controleDoMes(a, '2026-11');
  return (
    <details className="group border-b border-rule last:border-b-0" style={{ boxShadow: `inset 4px 0 0 ${COR[a.lista]}` }}>
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5 pl-4 pr-3 group-open:bg-paper-1 sm:grid-cols-[minmax(0,1fr)_150px_120px_80px] [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold text-ink">{nomeCurto(a.nome)}</span>
          <span className="truncate text-xs text-ink-2">
            {ROTULO_LISTA[a.lista]} · corte {litros(a.corte)} L
          </span>
        </span>
        <span className="order-2 col-span-2 grid grid-cols-3 gap-2 sm:order-none sm:col-span-1">
          <Num v={set} corte={a.corte} rotulo="set" />
          <Num v={out} corte={a.corte} rotulo="out" />
          <Num v={nov} corte={a.corte} rotulo="nov" />
        </span>
        <span className="hidden sm:block">
          <Curva controles={a.controles} corte={a.corte} mini />
        </span>
        <span className="justify-self-end sm:justify-self-stretch">
          <Pilula d={a.decisao} />
        </span>
      </summary>
      <div className="grid gap-4 px-4 pb-4 pt-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-1">
          <Curva controles={a.controles} corte={a.corte} />
          <div className="flex flex-wrap justify-between gap-x-3 text-xs text-ink-2">
            {a.mediaLactacaoAtual != null && (
              <span>
                média desta lactação <b className="text-ink">{litros(a.mediaLactacaoAtual, 2)} L</b>
              </span>
            )}
            <span>nº {a.numero}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="t-mono text-ink-2">Lactações encerradas · L/dia</span>
          {a.lactacoes.length ? (
            a.lactacoes.map((l) => (
              <div key={l.inicio} className="grid grid-cols-[40px_minmax(0,1fr)_48px] items-center gap-2 font-mono text-xs">
                <span className="text-ink-2">{l.ano}</span>
                <span className="h-2.5 overflow-hidden rounded bg-paper-2">
                  <span
                    className="block h-full"
                    style={{
                      width: `${Math.min(l.media, 5) * 20}%`,
                      background: l.media < 2.3 ? VERMELHO : l.media >= DESCARTE.mediaLactacoesCapril ? VERDE : '#7e7568',
                    }}
                  />
                </span>
                <span className="text-right tabular-nums">
                  {litros(l.media, 2)}
                  {l.estimada ? '*' : ''}
                </span>
              </div>
            ))
          ) : (
            <span className="text-xs text-ink-2">Nenhuma lactação encerrada.</span>
          )}
          <span className="t-mono mt-1 text-ink-2">Genética</span>
          <div className="grid grid-cols-3 gap-1.5">
            <Genetica rotulo={`Pai ${nomeCurto(a.pai.nome)}`} v={a.pai.mediaFilhas} extra={`${a.pai.filhas} filhas`} />
            <Genetica rotulo={`Mãe ${nomeCurto(a.mae.nome)}`} v={a.mae.media} extra={`${a.mae.lactacoes} lact.`} />
            <Genetica rotulo="Filhas dela" v={a.filhas.media} extra={`${a.filhas.n} filhas`} />
          </div>
          <p className="mt-1 text-sm text-ink">{a.motivo}</p>
        </div>
      </div>
    </details>
  );
}

type Filtro = 'todas' | Lista | Decisao;

export function DescartePainel() {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const animais = useMemo(
    () =>
      [...DESCARTE.animais].sort(
        (p, q) => ORDEM[p.decisao] - ORDEM[q.decisao] || (controleDoMes(p, '2026-11') ?? 99) - (controleDoMes(q, '2026-11') ?? 99),
      ),
    [],
  );
  const medias = (['ambas', 'minha', 'dela'] as Lista[]).map((l) => {
    const v = animais.filter((a) => a.lista === l).map((a) => controleDoMes(a, '2026-11')).filter((x): x is number => x != null);
    return { l, n: v.length, m: v.reduce((s, x) => s + x, 0) / v.length };
  });
  const conta = (d: Decisao) => animais.filter((a) => a.decisao === d).length;
  const visiveis = animais.filter((a) => filtro === 'todas' || a.lista === filtro || a.decisao === filtro);
  const filtros: { f: Filtro; r: string; cor?: string }[] = [
    { f: 'todas', r: `Todas (${animais.length})` },
    { f: 'dela', r: 'Só da Maria Pia', cor: COR.dela },
    { f: 'minha', r: 'Só do Felipe', cor: COR.minha },
    { f: 'ambas', r: 'Nas duas', cor: COR.ambas },
    { f: 'sai', r: `Sai (${conta('sai')})` },
    { f: 'fica', r: `Fica (${conta('fica')})` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <span className="t-mono text-ink-2">Descarte de dezembro · controle até 11/11/2026</span>
        <h1 className="text-2xl font-bold text-ink">Quem paga a conta é o leite</h1>
      </header>

      <section className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 text-ink shadow-card">
        <p>
          O objetivo é subir a média de leite por cabra. Cabra abaixo do corte não pode ficar no rebanho. Cabra de média alta tem que ficar: é ela que dá a
          eficiência leiteira e segura a conta do capril, mesmo quando tem algum problema de registro, pelagem ou DNA.
        </p>
        <p>Juntei as duas listas, a da Maria Pia e a minha, e olhei uma por uma com o último controle e as lactações anteriores.</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {CENARIOS.map((c) => (
          <div
            key={c.titulo}
            className={cn('flex flex-col gap-1 rounded-card border bg-paper p-4 shadow-card', c.destaque ? 'border-sage ring-1 ring-sage' : 'border-rule')}
          >
            <span className="text-sm font-semibold text-ink">{c.titulo}</span>
            <span className="text-3xl font-bold text-ink">{litros(c.media, 2)} L</span>
            <span className="text-xs text-ink-2">média por cabra</span>
            <span className="text-sm text-ink-1">
              {c.cabras} cabras · {litros(c.litros)} L no dia
            </span>
          </div>
        ))}
      </section>
      <p className="-mt-3 text-sm text-ink-1">
        Pelo leite o capril fica com mais cabras, média maior e 17 L a mais por dia do que com a lista da Maria Pia. As sete boas produtoras que estavam na
        lista dela dão 20 L por dia.
      </p>

      <section className="flex flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-ink">Onde cada cabra das listas está no balde</h2>
          <Info>
            Cada bolinha é uma cabra no controle de 11/11, somando as duas ordenhas. A faixa vermelha fica abaixo do corte de 2,3 L; para a 1ª cria o corte é
            2,0 L. A linha pontilhada é a média do controle de 11/11.
          </Info>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-1">
          {(['dela', 'minha', 'ambas'] as Lista[]).map((l) => (
            <span key={l} className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-full" style={{ background: COR[l] }} />
              {ROTULO_LISTA[l]}
            </span>
          ))}
        </div>
        <Distribuicao animais={animais} />
        <div className="grid gap-2 sm:grid-cols-3">
          {medias.map(({ l, n, m }) => (
            <div key={l} className="flex flex-col rounded-campo bg-paper-1 px-3 py-2" style={{ boxShadow: `inset 3px 0 0 ${COR[l]}` }}>
              <span className="text-xl font-bold text-ink">{litros(m, 2)} L</span>
              <span className="text-xs text-ink-2">
                média em 11/11 das {n} {l === 'ambas' ? 'que estão nas duas listas' : l === 'minha' ? 'só da minha lista' : 'só da lista da Maria Pia'}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-ink">Uma a uma</h2>
          <Info>
            Toque na cabra para abrir a curva de leite, a média de cada lactação encerrada e a genética. Na genética, verde é acima de 2,75 L, a média das
            lactações do capril. * = lactação sem data de encerramento lançada, média calculada pelos controles.
          </Info>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar">
          {filtros.map(({ f, r, cor }) => (
            <button
              key={f}
              type="button"
              aria-pressed={filtro === f}
              onClick={() => setFiltro(f)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold',
                filtro === f ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-paper text-ink hover:bg-paper-2',
              )}
            >
              {cor && <span className="size-2.5 rounded-full" style={{ background: cor }} />}
              {r}
            </button>
          ))}
        </div>
        <div className="overflow-hidden rounded-card border border-rule bg-paper shadow-card">
          <div className="hidden grid-cols-[minmax(0,1fr)_150px_120px_80px] gap-3 border-b border-rule py-2 pl-4 pr-3 text-[11px] uppercase tracking-wide text-ink-2 sm:grid">
            <span>Cabra</span>
            <span className="text-right">Controle (L)</span>
            <span>Curva</span>
            <span className="text-center">Decisão</span>
          </div>
          {visiveis.map((a) => (
            <Linha key={a.numero} a={a} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 text-sm text-ink shadow-card">
        <h2 className="text-lg font-bold">Antes do abate</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Várias cabras foram cobertas em setembro e outubro e estão com DG a confirmar. O DG vem antes, para não abater cabra prenhe.</li>
          <li>A Floral aparece duas vezes na lista da Maria Pia. O Zeus já está inativo no sistema.</li>
        </ul>
      </section>
    </div>
  );
}
