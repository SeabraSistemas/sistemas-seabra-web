'use client';

import { useState } from 'react';
import {
  ALERTA_CRIAS,
  ANALISES_LEITE,
  ANOS,
  CAUSAS_CRIAS_2026,
  CONTROLES,
  META_LEITE,
  MORTALIDADE,
  PESO_NASCER,
  POR_FASE,
  PRODUCAO,
  RECRIA,
  REPRODUCAO,
  num,
  type Linha,
} from '@/lib/sanri/fechamento-2026';
import { REFERENCIAS, REF_TEXTO } from '@/lib/sanri/fechamento-referencias';
import { cn } from '@/lib/utils';

const VERDE = '#3f5a4a';
const VERMELHO = '#93392a';

const card = 'flex min-w-0 flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card';

/* ---------- seta de tendência: 2026 contra 2025 ---------- */
function Tendencia({ l }: { l: Linha }) {
  const a = l.valores[2025];
  const b = l.valores[2026];
  // Variação menor que 3% é oscilação normal entre anos: sem seta.
  if (l.melhor == null || a == null || b == null || Math.abs(b - a) < Math.abs(a) * 0.03) return null;
  const subiu = b > a;
  const bom = (subiu && l.melhor === 'maior') || (!subiu && l.melhor === 'menor');
  return (
    <span className="ml-1 text-xs font-bold" style={{ color: bom ? VERDE : VERMELHO }} title={bom ? 'melhor que 2025' : 'pior que 2025'}>
      {subiu ? '▲' : '▼'}
      <span className="sr-only">{bom ? ' melhor que 2025' : ' pior que 2025'}</span>
    </span>
  );
}

function Tabela({ linhas }: { linhas: Linha[] }) {
  return (
    <div className="relative -mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
            <th className="py-2 pr-3 font-semibold">Indicador</th>
            {ANOS.map((a) => (
              <th key={a} className="w-[92px] py-2 pr-3 text-right font-semibold">
                {a}
              </th>
            ))}
            <th className="py-2 font-semibold">Referência</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.indicador} className="border-b border-rule align-top last:border-0">
              <td className="py-2 pr-3 text-ink">
                {l.indicador}
                {l.unidade && <span className="text-ink-2"> ({l.unidade})</span>}
              </td>
              {ANOS.map((a) => (
                <td key={a} className={cn('py-2 pr-3 text-right tabular-nums', a === 2026 ? 'font-bold text-ink' : 'text-ink-1')}>
                  {num(l.valores[a], l.casas ?? 1)}
                  {a === 2026 && <Tendencia l={l} />}
                  {l.detalhe?.[a] && <span className="block text-[11px] font-normal text-ink-2">{l.detalhe[a]}</span>}
                </td>
              ))}
              <td className="py-2 text-xs text-ink-2">{l.referencia ? REF_TEXTO[l.referencia] : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- gráfico: média por cabra em cada controle ---------- */
function GraficoControles() {
  const [sel, setSel] = useState<number | null>(null);
  const W = 640;
  const H = 200;
  const L = 34;
  const R = 8;
  const T = 12;
  const B = 26;
  const t0 = Date.parse('2024-01-01');
  const t1 = Date.parse('2026-12-31');
  const y0 = 1.5;
  const y1 = 3.5;
  const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const pts = CONTROLES.map((c) => `${x(c.data).toFixed(1)},${y(c.media).toFixed(1)}`).join(' ');
  const s = sel == null ? null : CONTROLES[sel];

  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-sm font-semibold text-ink">Produção média por cabra em cada controle leiteiro (L/dia)</figcaption>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Média por cabra nos controles de 2024 a 2026" onMouseLeave={() => setSel(null)}>
          {[1.5, 2, 2.5, 3, 3.5].map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e4e0d9" />
              <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize={10} fill="#6e655b">
                {num(v, 1)}
              </text>
            </g>
          ))}
          {['2024', '2025', '2026'].map((a) => (
            <g key={a}>
              <line x1={x(`${a}-01-01`)} x2={x(`${a}-01-01`)} y1={T} y2={H - B} stroke="#d8d3ca" strokeDasharray="2 3" />
              <text x={x(`${a}-07-01`)} y={H - 8} textAnchor="middle" fontSize={11} fill="#4a423a" fontWeight={600}>
                {a}
              </text>
            </g>
          ))}
          <polyline points={pts} fill="none" stroke={VERDE} strokeWidth={2} strokeLinejoin="round" />
          {CONTROLES.map((c, i) => (
            <g key={c.data}>
              <circle cx={x(c.data)} cy={y(c.media)} r={sel === i ? 5 : 3.5} fill={sel === i ? '#ffffff' : VERDE} stroke={VERDE} strokeWidth={2} />
              <rect
                x={x(c.data) - 10}
                y={T}
                width={20}
                height={H - T - B}
                fill="transparent"
                onMouseEnter={() => setSel(i)}
                onClick={() => setSel(i)}
              />
            </g>
          ))}
        </svg>
        {s && (
          <div
            className="pointer-events-none absolute top-0 rounded-campo border border-rule bg-paper px-2 py-1 text-xs text-ink shadow-card"
            style={{ left: `${Math.min(78, (x(s.data) / W) * 100)}%` }}
          >
            <b>{s.data.split('-').reverse().join('/')}</b>
            <br />
            {num(s.media, 2)} L/dia · {s.cabras} cabras
          </div>
        )}
      </div>
    </figure>
  );
}

/* ---------- destaques ---------- */
const DESTAQUES: { valor: string; titulo: string; antes: string; ref?: string }[] = [
  { valor: '2,9%', titulo: 'mortalidade de matrizes no ano', antes: '6,3% em 2025 e 7,3% em 2024', ref: 'EUA: 7,2% ao ano [15]' },
  {
    valor: '322 dias',
    titulo: 'intervalo entre partos (mediana)',
    antes: '388 dias em 2025',
    ref: 'Meta de 10 a 12 meses [4]; Capragene, Saanen: 414 dias [2]',
  },
  { valor: '70%', titulo: 'diagnósticos de gestação positivos', antes: '62% em 2025' },
  { valor: '3,11 L/dia', titulo: 'multíparas entre 61 e 120 DEL', antes: '2,66 L/dia em 2025 (+17%)' },
  {
    valor: '95%',
    titulo: 'cabritas com 30 kg ou mais aos 8 meses',
    antes: '81% na geração 2024 e 68% na 2023',
    ref: 'Ganho de 132 g/dia, dentro dos 120 a 150 g/dia necessários [6]',
  },
  { valor: '38,6 kg', titulo: 'peso à primeira cobertura', antes: '35,4 kg em 2025', ref: 'Aconselhado: 35 kg [6]' },
];

/* ---------- metas propostas para 2027 ---------- */
const METAS: { indicador: string; atual: string; meta: string; base: string }[] = [
  { indicador: 'Mortalidade de cabritas de 2 a 60 dias', atual: '11,8%', meta: 'até 7%', base: 'Nível brasileiro até a desmama [11]' },
  { indicador: 'Inseminação artificial: prenhez no DG', atual: '26%', meta: '45% ou mais', base: 'Piso da IA cervical no Brasil [8]' },
  { indicador: 'Idade ao primeiro parto (mediana)', atual: '17,5 meses', meta: 'até 15 meses', base: 'Cobrir com 35 kg aos 8–9 meses [6]' },
  {
    indicador: 'Produção das primíparas em relação às multíparas',
    atual: '13% a 16% abaixo',
    meta: 'até 8% abaixo',
    base: 'Diferença média no Capragene [1]',
  },
  { indicador: 'Mortalidade de matrizes', atual: '2,9%', meta: 'manter abaixo de 5%', base: 'EUA: 7,2% ao ano [15]' },
  { indicador: 'Intervalo entre partos (mediana)', atual: '322 dias', meta: 'manter até 365 dias', base: 'Meta de 10 a 12 meses [4]' },
  { indicador: 'CCS do tanque', atual: '692 mil (nov/2025)', meta: 'abaixo de 750 mil', base: 'Faixa boa para tanque [16]' },
  { indicador: 'Gordura do leite', atual: '2,75% (nov/2025)', meta: '3,0% ou mais', base: 'Mínimo da IN 37/2000 [17]' },
  { indicador: 'Cabritas pesadas na desmama', atual: 'nenhuma até 76 dias', meta: 'todas', base: 'Medir o ganho no aleitamento' },
];

export function FechamentoPainel() {
  return (
    <div lang="pt-BR" className="flex min-w-0 flex-col gap-6 [&_li]:text-justify [&_li]:hyphens-auto [&_p]:text-justify [&_p]:hyphens-auto">
      <header className="flex flex-col gap-1">
        <span className="t-mono text-ink-2">Capril Sanri · indicadores de 2024 a 2026 · dados até 30/11/2026</span>
        <h1 className="text-2xl font-bold text-ink">Fechamento do ano · 2026</h1>
      </header>

      <section className={card}>
        <p>
          Este fechamento reúne os indicadores zootécnicos do Capril Sanri em 2026, comparados com 2024 e 2025: produção de leite, reprodução, crescimento
          das cabritas, mortalidade e qualidade do leite. Todos os números saem dos registros do sistema (controle leiteiro, partos, diagnósticos de gestação,
          inseminações, pesagens e óbitos), calculados a partir do histórico de cada animal. Ao lado de cada indicador está a referência da literatura técnica para caprinos
          leiteiros; o número entre colchetes indica a fonte na lista do fim da página.
        </p>
        <p>
          O ano teve menos matrizes em lactação que 2025, por causa do descarte e da concentração dos partos no segundo semestre. Mesmo assim, os indicadores
          que dependem do manejo diário da equipe melhoraram: morreram menos matrizes, as cabras emprenharam mais cedo e com mais acerto, as multíparas
          produziram mais na mesma fase da lactação e as cabritas chegaram à cobertura mais pesadas.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Resultados de 2026</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DESTAQUES.map((d) => (
            <div key={d.titulo} className="flex flex-col gap-1 rounded-card border border-sage bg-paper p-4 shadow-card ring-1 ring-sage">
              <span className="text-3xl font-bold text-ink">{d.valor}</span>
              <span className="text-sm font-semibold text-ink">{d.titulo}</span>
              <span className="text-xs text-ink-2">{d.antes}</span>
              {d.ref && <span className="mt-1 border-t border-rule pt-1 text-xs text-ink-2">{d.ref}</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-2 rounded-card border border-rule bg-aviso-fundo p-4 text-ink shadow-card">
        <h2 className="text-lg font-bold">Pontos para discutir com a equipe</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <b>Mortalidade das cabritas no aleitamento.</b> De 2 a 60 dias morreram 11,8% das cabritas de 2026 e 15,7% das de 2025, contra 9,9% em 2024. O
            quadro piorou nas últimas semanas: das {ALERTA_CRIAS.nascidas} cabritas nascidas desde {ALERTA_CRIAS.nascidasDesde}, {ALERTA_CRIAS.mortas}{' '}
            morreram, e {ALERTA_CRIAS.clostridiose} dos {ALERTA_CRIAS.mortasDesde1510} óbitos de cabritas desde 15/10 têm suspeita de clostridiose. A última
            vacinação contra clostridioses registrada no sistema é de {ALERTA_CRIAS.ultimaVacinaClostridiose}. A literatura trata perdas acima de 10% na recria
            como sinal de alerta [10, 12], e no Brasil já se registrou 6,9% do nascimento à desmama [11]. Conferir a vacinação das matrizes no pré-parto, a
            colostragem nas primeiras horas, a vacinação das cabritas e confirmar a causa por necropsia. Em fazendas leiteiras da Alemanha, morreram menos
            cabritos onde se confere a ingestão de colostro e se suplementa vitamina E e selênio [13].
          </li>
          <li>
            <b>Produção das primíparas.</b> As multíparas melhoraram em todas as fases da lactação; as primíparas caíram, principalmente depois de 120 DEL
            (2,35 L/dia contra 2,65 em 2025). No Capragene, a primípara produz de 7% a 8% menos que a cabra de segunda lactação [1]; na Sanri, em 2026, a
            diferença ficou entre 13% e 16% em todas as fases. Como 38% do rebanho em lactação é de primeira cria (a referência francesa é 20% [10]), isso
            segura a média do capril. Vale revisar a dieta e o agrupamento das primíparas e o peso delas ao parto.
          </li>
          <li>
            <b>Distribuição dos partos.</b> De fevereiro a abril de 2026 foram 20 partos, contra 70 no mesmo período de 2025. Por isso o controle de julho teve
            só 37 cabras e o volume de leite caiu no meio do ano. Esses partos vêm de coberturas de setembro a novembro, época em que a Saanen do Sudeste fica
            em anestro estacional [9], e só acontecem com indução de cio. Planejar as estações de monta e a indução distribui os partos ao longo do ano e
            estabiliza a entrega ao laticínio.
          </li>
          <li>
            <b>Inseminação artificial.</b> Em 2026 foram 43 inseminações, com 10 prenhezes confirmadas no DG (26%) e 6 partos até agora. Em 2025 nenhuma
            inseminação resultou em prenhez. A IA cervical no Brasil vai de 46% a 90% de prenhez [8], e mesmo a IATF fora da estação fica perto de 40% [21].
            Revisar o protocolo de sincronização, o manejo do sêmen e o momento da inseminação; na França, a fertilidade à IA é melhor entre 180 e 240 dias
            depois do parto [7].
          </li>
          <li>
            <b>Registros.</b> Em 2026 não há pesagem de cabritas antes dos 76 dias, os casos clínicos registrados caíram de 100 para 16 e as análises de
            leite do ano ainda não estão no sistema. Sem esses registros não dá para medir o aleitamento, a mastite nem a CCS.
          </li>
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Produção de leite</h2>
        <GraficoControles />
        <p className="text-sm text-ink-1">
          A média por cabra ficou estável (2,75 L/dia em 2026 e 2,73 em 2025), com menos cabras por controle. A queda de maio a julho coincide com o período de
          poucos partos e lactações avançadas. A literatura mede o leite em kg: 2,75 L equivalem a cerca de 2,8 kg/dia, acima da média das quatro raças do
          Capragene (2,61 kg) e abaixo da Saanen do Sudeste (3,13 kg) [1]. A comparação é aproximada, porque o Capragene usa a média da lactação inteira e o
          controle mede o dia da pesagem.
        </p>
        <Tabela linhas={PRODUCAO} />
        <h3 className="mt-2 text-base font-bold text-ink">Produção por fase da lactação (L/dia no controle)</h3>
        <p className="text-sm text-ink-1">
          Comparar a mesma fase da lactação tira o efeito de o rebanho estar com mais ou menos cabras recém-paridas. As multíparas de 2026 produziram mais que
          as de 2025 em todas as fases a partir de 61 DEL; as primíparas produziram menos.
        </p>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Fase</th>
                {ANOS.map((a) => (
                  <th key={`p${a}`} className="py-2 pr-3 text-right font-semibold">
                    Primíparas {a}
                  </th>
                ))}
                {ANOS.map((a) => (
                  <th key={`m${a}`} className="py-2 pr-3 text-right font-semibold">
                    Multíparas {a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {POR_FASE.map((f) => (
                <tr key={f.fase} className="border-b border-rule last:border-0">
                  <td className="py-2 pr-3 text-ink">{f.fase}</td>
                  {ANOS.map((a) => (
                    <td key={`p${a}`} className={cn('py-2 pr-3 text-right tabular-nums', a === 2026 ? 'font-bold text-ink' : 'text-ink-1')}>
                      {num(f.prim[a], 2)}
                    </td>
                  ))}
                  {ANOS.map((a) => (
                    <td key={`m${a}`} className={cn('py-2 pr-3 text-right tabular-nums', a === 2026 ? 'font-bold text-ink' : 'text-ink-1')}>
                      {num(f.multi[a], 2)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Reprodução</h2>
        <p className="text-sm text-ink-1">
          O intervalo entre partos caiu 66 dias e ficou dentro da meta de 10 a 12 meses [4], bem abaixo dos 414 dias da Saanen no Capragene [2]. A proporção
          de diagnósticos positivos subiu oito pontos. A prolificidade ficou em 1,6 cria por parto, acima da Saanen do Capragene (1,5) [3], e os abortos e
          natimortos ficaram no nível da referência nacional. A idade ao primeiro parto, de 17,5 meses, está abaixo da média do Capragene (19 meses na
          Saanen) [2], mas a cabrita cobre aos 10,8 meses com 38,6 kg, quando já poderia cobrir aos 8–9 meses com 35 kg [6].
        </p>
        <Tabela linhas={REPRODUCAO} />
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Crescimento das cabritas</h2>
        <p className="text-sm text-ink-1">
          Cada geração chegou aos 8 meses mais pesada que a anterior. Na geração de 2025, 95% das cabritas passaram de 30 kg aos 8 meses, e o ganho médio desde
          o nascimento subiu de 120 para 132 g/dia, dentro da faixa de 120 a 150 g/dia que leva a cabrita ao peso de cobertura aos 7–8 meses [6]. O peso ao
          nascer foi de {num(PESO_NASCER[2025], 2)} kg em 2025 e {num(PESO_NASCER[2026], 2)} kg em 2026, igual ao da Saanen na literatura [11].
        </p>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Geração</th>
                <th className="py-2 pr-3 text-right font-semibold">Cabritas pesadas</th>
                <th className="py-2 pr-3 text-right font-semibold">Peso aos 8 meses (kg)</th>
                <th className="py-2 pr-3 text-right font-semibold">Ganho desde o nascimento (g/dia)</th>
                <th className="py-2 pr-3 text-right font-semibold">30 kg ou mais</th>
                <th className="py-2 text-right font-semibold">35 kg ou mais</th>
              </tr>
            </thead>
            <tbody>
              {RECRIA.map((r) => (
                <tr key={r.geracao} className="border-b border-rule last:border-0">
                  <td className="py-2 pr-3 text-ink">{r.geracao}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{r.n}</td>
                  <td className="py-2 pr-3 text-right font-bold tabular-nums text-ink">{num(r.peso8m, 1)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{r.gmd}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{r.pct30}%</td>
                  <td className="py-2 text-right tabular-nums text-ink-1">{r.pct35}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-2">{REF_TEXTO['ref.recria']}</p>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Mortalidade</h2>
        <p className="text-sm text-ink-1">
          A mortalidade de matrizes caiu para menos da metade de 2025 e ficou abaixo da referência americana de 7,2% ao ano [15]; a de cabritas de 61 a 120
          dias também caiu ano a ano. O ponto fraco continua sendo o aleitamento, de 2 a 60 dias, acima do alerta de 10% [10, 12]. Em 2026 só entram na taxa
          as cabritas que já completaram a idade da faixa.
        </p>
        <Tabela linhas={MORTALIDADE} />
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-bold text-ink">Causas informadas nos óbitos de crias em 2026</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {CAUSAS_CRIAS_2026.map((c) => (
              <li key={c.causa} className="rounded-pill border border-rule px-3 py-1 text-ink-1">
                {c.causa} <b className="text-ink">{c.n}</b>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-2">
            Referência: pneumonia é a primeira causa de morte de cabritos em fazendas leiteiras do Canadá, com 36% das necropsias, seguida de diarreia [14]. A
            enterotoxemia por Clostridium perfringens tipo D responde por 12% das mortes de caprinos com diagnóstico no Rio Grande do Sul [22].
          </p>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Qualidade do leite do tanque</h2>
        <p className="text-sm text-ink-1">
          A última análise registrada, de novembro de 2025, trouxe a CCS do tanque para {num(692, 0)} mil células/mL, abaixo da meta de {num(META_LEITE.ccs, 0)}{' '}
          mil pela primeira vez e dentro da faixa considerada boa para tanque, abaixo de 750 mil [16]; até outubro de 2025 todas estavam acima de 1,6
          milhão. A CBT ficou abaixo de 100 mil UFC/mL em seis das oito análises e sempre longe do limite legal de 500 mil [17]. A gordura ficou abaixo do
          mínimo de 3,0% em sete das oito análises e abaixo da média da Saanen do Capragene (3,65%) [1], o que puxa os sólidos totais para baixo; vale
          revisar a fibra da dieta. A lactose abaixo de 4,3% é comum nos rebanhos brasileiros [18]. Os laudos de 2026 ainda não estão no sistema.
        </p>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[600px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Análise</th>
                <th className="py-2 pr-3 text-right font-semibold">CCS (mil/mL)</th>
                <th className="py-2 pr-3 text-right font-semibold">CBT (mil UFC/mL)</th>
                <th className="py-2 pr-3 text-right font-semibold">Gordura (%)</th>
                <th className="py-2 pr-3 text-right font-semibold">Proteína (%)</th>
                <th className="py-2 pr-3 text-right font-semibold">Lactose (%)</th>
                <th className="py-2 text-right font-semibold">Sólidos totais (%)</th>
              </tr>
            </thead>
            <tbody>
              {ANALISES_LEITE.map((a) => (
                <tr key={a.data} className="border-b border-rule">
                  <td className="py-2 pr-3 text-ink">{a.data}</td>
                  <td className="py-2 pr-3 text-right tabular-nums" style={{ color: a.ccs <= META_LEITE.ccs ? VERDE : undefined }}>
                    {num(a.ccs, 0)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{num(a.cbt, 0)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{num(a.gordura, 2)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{num(a.proteina, 2)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{num(a.lactose, 2)}</td>
                  <td className="py-2 text-right tabular-nums text-ink-1">{num(a.solidos, 2)}</td>
                </tr>
              ))}
              <tr className="text-ink-2">
                <td className="py-2 pr-3">Meta do laudo</td>
                <td className="py-2 pr-3 text-right tabular-nums">{num(META_LEITE.ccs, 0)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{num(META_LEITE.cbt, 0)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{num(META_LEITE.gordura, 2)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{num(META_LEITE.proteina, 2)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{num(META_LEITE.lactose, 2)}</td>
                <td className="py-2 text-right tabular-nums">{num(META_LEITE.solidos, 2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-2">{REF_TEXTO['ref.ccs']}</p>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Metas propostas para 2027</h2>
        <p className="text-sm text-ink-1">
          Proponho estas metas a partir da literatura e do que o capril já mostrou que alcança. Os indicadores que melhoraram em 2026 entram para ser
          mantidos; os outros têm meta de melhora.
        </p>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Indicador</th>
                <th className="py-2 pr-3 text-right font-semibold">2026</th>
                <th className="py-2 pr-3 text-right font-semibold">Meta 2027</th>
                <th className="py-2 font-semibold">Base</th>
              </tr>
            </thead>
            <tbody>
              {METAS.map((m) => (
                <tr key={m.indicador} className="border-b border-rule align-top last:border-0">
                  <td className="py-2 pr-3 text-ink">{m.indicador}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink-1">{m.atual}</td>
                  <td className="py-2 pr-3 text-right font-bold tabular-nums text-ink">{m.meta}</td>
                  <td className="py-2 text-xs text-ink-2">{m.base}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Referências</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-1">
          {REFERENCIAS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
