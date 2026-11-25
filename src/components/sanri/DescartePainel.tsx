'use client';

import { useMemo, useState } from 'react';
import {
  CENARIOS,
  MEDIA_POR_ORDEM,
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

/* Cores das seleções: só nesta aba. Laranja e azul se distinguem também para daltônico; o roxo é "as duas". */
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

/* ---------- distribuição: produção de cada animal das seleções no controle de 11/11 ---------- */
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
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Produção de cada animal das duas seleções no controle de 11/11">
      <rect x={x(0)} y={6} width={x(2.3) - x(0)} height={H - 36} fill="#f6ebe6" />
      <text x={x(0) + 4} y={18} fontSize={10} fill={VERMELHO}>
        abaixo do ponto de corte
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
        média do controle {litros(DESCARTE.mediaControle, 2)} L/dia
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
        <span className={cn('font-mono text-sm font-semibold', v >= ref ? 'text-sage' : 'text-erro')}>{litros(v, 2)}</span>
      )}
      <span className="text-[10px] text-ink-2">{v == null ? extra : `L/dia · ${extra}`}</span>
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
            {a.dela ? `Maria Pia: ${a.dela.destino}${a.dela.motivo ? ` · ${a.dela.motivo}` : ''}` : ROTULO_LISTA[a.lista]}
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
                média da lactação atual <b className="text-ink">{litros(a.mediaLactacaoAtual, 2)} L/dia</b>
              </span>
            )}
            <span>nº {a.numero}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="t-mono text-ink-2">Média das lactações encerradas · L/dia</span>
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
          <span className="t-mono mt-1 text-ink-2">Ascendência e progênie</span>
          <div className="grid grid-cols-3 gap-1.5">
            <Genetica rotulo={`Pai ${nomeCurto(a.pai.nome)}`} v={a.pai.mediaFilhas} extra={`média de ${a.pai.filhas} filhas`} />
            <Genetica rotulo={`Mãe ${nomeCurto(a.mae.nome)}`} v={a.mae.media} extra={`${a.mae.lactacoes} lactações`} />
            <Genetica rotulo="Progênie" v={a.filhas.media} extra={`média de ${a.filhas.n} filhas`} />
          </div>
          {a.dela && (
            <p className="mt-1 rounded-campo px-2 py-1.5 text-sm text-ink" style={{ boxShadow: `inset 3px 0 0 ${COR.dela}`, background: '#fbf3ea' }}>
              <span className="t-mono block text-ink-2">Seleção Maria Pia</span>
              {a.dela.destino === 'venda' ? 'Venda' : 'Descarte'}
              {a.dela.motivo ? ` · ${a.dela.motivo}` : ' · motivo não informado'}
            </p>
          )}
          <p className="text-sm text-ink">
            <span className="t-mono block text-ink-2">Avaliação Seabra · ponto de corte {litros(a.corte)} L/dia</span>
            {a.motivo}
          </p>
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
    { f: 'dela', r: 'Só na Seleção Maria Pia', cor: COR.dela },
    { f: 'minha', r: 'Só na Seleção Seabra', cor: COR.minha },
    { f: 'ambas', r: 'Nas duas seleções', cor: COR.ambas },
    { f: 'sai', r: `Saída (${conta('sai')})` },
    { f: 'fica', r: `Manter (${conta('fica')})` },
    { f: 'ctrl', r: `Reavaliar (${conta('ctrl')})` },
  ];

  return (
    <div lang="pt-BR" className="flex flex-col gap-6 [&_li]:text-justify [&_li]:hyphens-auto [&_p]:text-justify [&_p]:hyphens-auto">
      <header className="flex flex-col gap-1">
        <span className="t-mono text-ink-2">Capril Sanri · controle leiteiro até 11/11/2026</span>
        <h1 className="text-2xl font-bold text-ink">Seleção de matrizes para descarte · dezembro/2026</h1>
      </header>

      <section className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 text-ink shadow-card">
        <p>
          Este painel, desenvolvido pela Seabra para o Capril Sanri, compara duas seleções de matrizes para descarte: a <b>Seleção Seabra</b>, feita pela
          consultoria a partir da produção leiteira, e a <b>Seleção Maria Pia</b>, feita pela proprietária. Cada animal aparece com a cor da seleção em que
          está; os que constam nas duas aparecem em roxo.
        </p>
        <p>
          A Seleção Maria Pia indica, para cada animal, o destino (descarte ou venda) e o motivo: sanitário, de conformação, de desenvolvimento,
          reprodutivo ou de produção. Motivos sanitários e de conformação do úbere e dos membros prevalecem sobre a produção: esses animais saem mesmo
          quando produzem bem.
        </p>
        <p>
          O critério da Seleção Seabra é elevar a produção média por animal em lactação. Matrizes abaixo do ponto de corte reduzem a eficiência produtiva do
          rebanho e são indicadas para saída. Matrizes com média de lactação acima da média do capril são mantidas, mesmo com pendência de registro
          genealógico, padrão racial ou verificação de parentesco, porque sustentam a eficiência leiteira e o resultado econômico da atividade.
        </p>
        <p>
          Cada animal foi avaliado pelo controle leiteiro atual, pelo histórico de lactações e, na falta de produção própria, pelo desempenho da
          ascendência.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {CENARIOS.map((c) => (
          <div
            key={c.titulo}
            className={cn('flex flex-col gap-1 rounded-card border bg-paper p-4 shadow-card', c.destaque ? 'border-sage ring-1 ring-sage' : 'border-rule')}
          >
            <span className="text-sm font-semibold text-ink">{c.titulo}</span>
            <span className="text-3xl font-bold text-ink">{litros(c.media, 2)} L/dia</span>
            <span className="text-xs text-ink-2">{c.rotulo}</span>
            <span className="text-sm text-ink-1">
              {c.cabras} matrizes · {litros(c.litros)} L/dia no total
            </span>
            <span className="text-sm text-ink-1">
              ordem de parto média {litros(c.ordem, 2)} · {c.primiparas}% primíparas
            </span>
          </div>
        ))}
      </section>
      <section className="-mt-3 flex flex-col gap-3 rounded-card border border-rule bg-paper p-4 text-sm text-ink shadow-card">
        <p>
          As médias estimadas usam o controle leiteiro de 11/11, retirando os animais indicados para descarte ou venda em cada seleção. Com a Seleção
          Seabra, o rebanho mantém sete matrizes a mais, tem média por animal maior e produz 24,5 L/dia a mais do que com a Seleção Maria Pia. As 11
          matrizes em lactação da Seleção Maria Pia que a Seabra mantém ou reavalia somam 31,4 L/dia; dez delas produziram 2,2 L/dia ou mais em 11/11.
        </p>
        <p>
          O rebanho em lactação é jovem: ordem de parto média de 2,0 e 38% de primíparas. Nas 89 matrizes mantidas pela Seleção Seabra, a produção sobe com
          a ordem de parto, e a média estimada de 2,81 L/dia é compatível com essa estrutura de rebanho:
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MEDIA_POR_ORDEM.map((o) => (
            <div key={o.ordem} className="flex flex-col rounded-campo bg-paper-1 px-3 py-2">
              <span className="text-xs text-ink-2">ordem de parto {o.ordem}</span>
              <span className="text-lg font-bold">{litros(o.media, 2)} L/dia</span>
              <span className="text-xs text-ink-2">{o.matrizes} matrizes</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-ink">Distribuição da produção no controle de 11/11</h2>
          <Info>
            Cada ponto é um animal das duas seleções, com a produção do controle de 11/11 (soma das duas ordenhas). A faixa vermelha está abaixo do ponto de
            corte de 2,3 L/dia para multíparas; para primíparas o ponto de corte é 2,0 L/dia. A linha pontilhada é a média de todos os animais controlados
            em 11/11.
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
              <span className="text-xl font-bold text-ink">{litros(m, 2)} L/dia</span>
              <span className="text-xs text-ink-2">
                média em 11/11 dos {n} animais {l === 'ambas' ? 'presentes nas duas seleções' : l === 'minha' ? 'só na Seleção Seabra' : 'só na Seleção Maria Pia'}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-ink">Avaliação individual</h2>
          <Info>
            Toque no animal para ver a curva de lactação (nov/2024 a nov/2026), a média de cada lactação encerrada e o desempenho da ascendência e da
            progênie. Em verde, média acima de 2,75 L/dia, a média das lactações encerradas do capril. * = lactação sem data de encerramento registrada, com
            média estimada pelos controles.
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
            <span>Animal</span>
            <span className="text-right">Controle (L/dia)</span>
            <span>Curva de lactação</span>
            <span className="text-center">Decisão</span>
          </div>
          {visiveis.map((a) => (
            <Linha key={a.numero} a={a} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 text-sm text-ink shadow-card">
        <h2 className="text-lg font-bold">Antes do descarte</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Oito animais têm sinais compatíveis com artrite-encefalite caprina (CAE): joelho inchado (Beta, Columéia, Filosofia, Lilica), úbere endurecido
            (Trofa) e CAE aparente (Vespa, Bica, Alga). Indico sorologia (IDGA ou ELISA) de todo o rebanho. Animal positivo com sinal clínico vai para
            descarte, não para venda: a venda leva a doença ao rebanho comprador.
          </li>
          <li>Cera e Vanda (enfermaria) e Angra (não se levanta): a decisão depende do diagnóstico clínico.</li>
          <li>Parte das matrizes foi coberta em setembro e outubro e está com diagnóstico de gestação pendente. Fazer o diagnóstico antes do descarte.</li>
          <li>
            Para a estação de 2027, fazer a seleção antes da formação dos lotes de monta, para não cobrir matrizes já indicadas para saída. Zeus e Hércules
            já estão inativos no sistema.
          </li>
        </ul>
      </section>
    </div>
  );
}
