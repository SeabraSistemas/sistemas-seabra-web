'use client';

import { useMemo, useState } from 'react';
import {
  GRUPOS,
  METAS,
  PREMIO_CHEIO,
  REGRA_DE_OURO,
  SEMESTRES,
  pontosDe,
  resultado,
  textoFaixa,
  totalDoSemestre,
  type Resultado,
} from '@/lib/sanri/metas-2027';
import { MetasApresentacao } from './MetasApresentacao';
import { cn } from '@/lib/utils';

const card = 'flex min-w-0 flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card';
const num = (v: number, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const ROTULO: Record<Resultado, string> = { cheio: 'Meta cheia', metade: 'Meia meta', nao: 'Não atingiu', sem_dado: 'Sem dado' };
const COR: Record<Resultado, string> = { cheio: 'text-[#3f5a4a]', metade: 'text-[#7a5212]', nao: 'text-[#93392a]', sem_dado: 'text-ink-2' };

/** Resultado de cada meta num semestre do histórico, pelas faixas de 2027. */
function doHistorico(indice: number): Record<string, Resultado> {
  const sem = indice % 2 === 0 ? 1 : 2;
  return Object.fromEntries(METAS.map((m) => [m.id, resultado(m, sem, m.historico[indice])]));
}

function Simulador() {
  const [res, setRes] = useState<Record<string, Resultado>>(() => doHistorico(5));
  const [ouro, setOuro] = useState(true);
  const [premio, setPremio] = useState<string>(PREMIO_CHEIO ? String(PREMIO_CHEIO) : '');
  const total = useMemo(() => totalDoSemestre(res, ouro), [res, ouro]);
  const valorPremio = Number(premio.replace(/\./g, '').replace(',', '.'));

  return (
    <section className={card}>
      <h2 className="text-lg font-bold text-ink">Simulador do semestre</h2>
      <p className="text-sm text-ink-1">
        Escolha o resultado de cada meta para ver os pontos do semestre. Os botões carregam o que a equipe teria feito em 2026 se as regras de 2027 já
        valessem.
      </p>
      <div className="flex flex-wrap gap-2">
        {[4, 5].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setRes(doHistorico(k))}
            className="rounded-pill border border-rule-strong bg-paper px-3 py-1.5 text-sm font-semibold text-ink hover:bg-paper-2"
          >
            Carregar {SEMESTRES[k]} semestre
          </button>
        ))}
      </div>
      <div className="relative">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
              <th className="py-2 pr-3 font-semibold">Meta</th>
              <th className="py-2 pr-3 font-semibold">Resultado</th>
              <th className="w-[64px] py-2 text-right font-semibold">Pontos</th>
            </tr>
          </thead>
          <tbody>
            {METAS.map((m) => {
              const r = res[m.id] ?? 'sem_dado';
              const vale = r === 'sem_dado' ? null : m.mortalidade && !ouro ? 0 : pontosDe(m, r);
              return (
                <tr key={m.id} className="border-b border-rule last:border-0">
                  <td className="py-1.5 pr-3 text-ink">
                    {m.item}
                    {m.mortalidade && <span className="ml-1 text-xs text-ink-2">(regra de ouro)</span>}
                  </td>
                  <td className="py-1.5 pr-3">
                    <select
                      value={r}
                      onChange={(e) => setRes((s) => ({ ...s, [m.id]: e.target.value as Resultado }))}
                      className={cn('rounded-md border border-rule bg-paper px-2 py-1 text-sm font-semibold', COR[r])}
                      aria-label={`Resultado de ${m.item}`}
                    >
                      {(['cheio', 'metade', 'nao', 'sem_dado'] as Resultado[]).map((o) => (
                        <option key={o} value={o}>
                          {ROTULO[o]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 text-right font-semibold tabular-nums text-ink">
                    {vale == null ? '—' : num(vale)} <span className="text-xs font-normal text-ink-2">de {m.pontos}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold text-ink">
        <input type="checkbox" checked={ouro} onChange={(e) => setOuro(e.target.checked)} className="size-4" />
        Regra de ouro cumprida (partos e óbitos lançados em até 2 dias e contagem do rebanho igual ao sistema)
      </label>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-rule pt-3">
        <div className="flex flex-col">
          <span className="text-xs text-ink-2">Pontos do semestre</span>
          <span className="text-3xl font-bold text-ink">
            {num(total.nota)} <span className="text-base font-semibold text-ink-2">de 100</span>
          </span>
          {total.medidos < 100 && (
            <span className="text-xs text-ink-2">
              {num(total.pontos)} de {total.medidos} pontos medidos; o que ficou sem dado saiu da conta.
            </span>
          )}
        </div>
        <label className="flex flex-col gap-1 text-xs text-ink-2">
          Prêmio cheio por pessoa (R$)
          <input
            inputMode="decimal"
            value={premio}
            onChange={(e) => setPremio(e.target.value)}
            placeholder="valor do proprietário"
            className="w-44 rounded-md border border-rule bg-paper px-2 py-1.5 text-base font-semibold text-ink"
          />
        </label>
        {valorPremio > 0 && (
          <div className="flex flex-col">
            <span className="text-xs text-ink-2">Prêmio de cada pessoa no semestre</span>
            <span className="text-3xl font-bold text-[#3f5a4a]">{reais((valorPremio * total.nota) / 100)}</span>
          </div>
        )}
      </div>
    </section>
  );
}

export function MetasPainel() {
  const [apresentando, setApresentando] = useState(false);
  const simulacao2026 = [4, 5].map((k) => {
    const r = doHistorico(k);
    return { semestre: SEMESTRES[k], r, com: totalDoSemestre(r, true), sem: totalDoSemestre(r, false) };
  });

  return (
    <div lang="pt-BR" className="flex min-w-0 flex-col gap-6 [&_li]:text-justify [&_li]:hyphens-auto [&_p]:text-justify [&_p]:hyphens-auto">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="t-mono text-ink-2">Capril Sanri · proposta para 2027 · histórico até 02/12/2026</span>
          <h1 className="text-2xl font-bold text-ink">Metas 2027 · prêmio por semestre</h1>
        </div>
        <button
          type="button"
          onClick={(e) => {
            setApresentando(true);
            const alvo = e.currentTarget.ownerDocument.documentElement;
            void alvo.requestFullscreen?.().catch(() => {});
          }}
          className="rounded-pill bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:opacity-90"
        >
          ▶ Apresentar
        </button>
      </header>
      {apresentando && <MetasApresentacao onFechar={() => setApresentando(false)} />}

      <section className={card}>
        <p>
          No relatório de 04/12/2024 (item 11, Bonificação), recomendei manter o 14º salário e esperar para criar um prêmio por desempenho até que os
          indicadores fossem confiáveis, porque meta sem medida firme desmotiva a equipe e pode levar a esconder perdas. Dois anos depois, partos, óbitos,
          controles leiteiros, diagnósticos de gestação e pesagens estão no sistema, e o fechamento de 2026 mostrou indicadores que a equipe consegue mover.
        </p>
        <p>
          Montei a proposta em cima desses indicadores: nove metas que somam 100 pontos por semestre, com o 14º salário mantido. As metas partem do que o
          capril fez em cada semestre de 2024 a 2026 e levam em conta a época do ano: a mortalidade no berçário e a prenhez são piores no primeiro semestre,
          por isso a meta de cada semestre é diferente. Somadas no ano, as duas metas do berçário dão perto de 9%, dentro da meta de 7% a 10% que mostrei no
          fechamento.
        </p>
        <p>
          As outras metas do fechamento (idade ao primeiro parto, funil nos três primeiros controles e diferença entre primíparas e multíparas) seguem como
          metas de manejo, sem prêmio: dependem de decisão do proprietário ou levam mais de um semestre para aparecer no número.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Como funciona</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            ['100 pontos por semestre', 'Meta cheia vale todos os pontos do item; meia meta vale a metade; abaixo disso, zero.'],
            ['Prêmio proporcional', 'O prêmio de cada pessoa é o prêmio cheio vezes os pontos do semestre, divididos por 100.'],
            ['Resultado da equipe', 'O percentual é o mesmo para todos: o berçário depende da ordenha, do trato e do escritório ao mesmo tempo.'],
            ['Dois resultados por ano', 'Janeiro a junho, com resultado em julho; julho a dezembro, com resultado em janeiro.'],
            ['Regra de ouro', `Partos (com natimortos) e óbitos lançados no sistema em até 2 dias, em pelo menos ${REGRA_DE_OURO.minimoEmDia}% dos casos, e a contagem do rebanho no fim do semestre igual ao sistema. Sem isso, os pontos de mortalidade não valem no semestre.`],
            ['O 14º salário continua', 'O prêmio do semestre vem por cima do que a equipe já recebe.'],
          ].map(([t, d]) => (
            <li key={t} className="flex flex-col gap-1 rounded-card border border-rule bg-paper p-4 shadow-card">
              <span className="font-bold text-ink">{t}</span>
              <span className="text-sm text-ink-1">{d}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">As nove metas</h2>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Meta</th>
                <th className="py-2 pr-3 font-semibold">1º semestre</th>
                <th className="py-2 pr-3 font-semibold">2º semestre</th>
                <th className="w-[64px] py-2 text-right font-semibold">Pontos</th>
              </tr>
            </thead>
            {GRUPOS.map((g) => (
              <tbody key={g}>
                <tr>
                  <td colSpan={4} className="pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-[#3f5a4a]">
                    {g} · {METAS.filter((m) => m.grupo === g).reduce((s, m) => s + m.pontos, 0)} pontos
                  </td>
                </tr>
                {METAS.filter((m) => m.grupo === g).map((m) => (
                  <tr key={m.id} className="border-b border-rule align-top">
                    <td className="py-2 pr-3">
                      <span className="font-semibold text-ink">{m.item}</span>
                      <span className="block text-xs text-ink-2">{m.medida}</span>
                    </td>
                    {[m.s1, m.s2].map((f, k) => (
                      <td key={k} className="py-2 pr-3 text-ink-1">
                        <span className="block font-semibold text-ink">{textoFaixa(m, f.cheio)}</span>
                        <span className="block text-xs">meia meta: {textoFaixa(m, f.metade)}</span>
                      </td>
                    ))}
                    <td className="py-2 text-right font-bold tabular-nums text-ink">{m.pontos}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Histórico por semestre</h2>
        <p className="text-sm text-ink-1">
          Os mesmos indicadores medidos do jeito que vão ser medidos em 2027. O 2º semestre de 2026 vai até 02/12. Em verde, o semestre que já teria batido
          a meta cheia de 2027; em âmbar, a meia meta.
        </p>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Meta</th>
                {SEMESTRES.map((s) => (
                  <th key={s} className="w-[96px] py-2 pr-3 text-right font-semibold">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {METAS.map((m) => (
                <tr key={m.id} className="border-b border-rule align-top last:border-0">
                  <td className="py-2 pr-3 text-ink">{m.item}</td>
                  {m.historico.map((v, k) => {
                    const r = resultado(m, k % 2 === 0 ? 1 : 2, v);
                    return (
                      <td key={k} className={cn('py-2 pr-3 text-right tabular-nums', r === 'cheio' || r === 'metade' ? COR[r] + ' font-bold' : 'text-ink-1')}>
                        {v == null ? '—' : m.fmt(v)}
                        <span className="block text-[11px] font-normal text-ink-2">{m.detalhe[k]}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Se as regras valessem em 2026</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {simulacao2026.map((s) => (
            <div key={s.semestre} className="flex flex-col gap-1 rounded-card border border-rule p-3">
              <span className="text-sm font-semibold text-ink">{s.semestre} semestre</span>
              <span className="text-3xl font-bold text-ink">
                {num(s.com.nota)} <span className="text-base font-semibold text-ink-2">pontos com a regra de ouro</span>
              </span>
              <span className="text-sm text-ink-1">
                {num(s.sem.nota)} pontos sem ela (partos lançados em até 2 dias: {REGRA_DE_OURO.partosEmDia[s.semestre]})
              </span>
            </div>
          ))}
        </div>
        <p className="text-sm text-ink-1">
          No 2º semestre de 2026 a equipe teria feito 70 pontos: berçário, matrizes, prenhez e leite do tanque bateram a meta cheia. Ficaram de fora o Brix do
          colostro e a pesagem na desmama, que dependem só de registro, as cabritas com 30 kg aos 8 meses e a produção das multíparas. Hoje só{' '}
          {REGRA_DE_OURO.partosEmDia['2026 · 2º']} dos partos entram no sistema em até 2 dias; sem a regra de ouro cumprida, o semestre cairia para 35 pontos.
        </p>
      </section>

      <Simulador />

      <section className="flex min-w-0 flex-col gap-2 rounded-card border border-rule bg-aviso-fundo p-4 text-ink shadow-card">
        <h2 className="text-lg font-bold">O que cabe ao capril</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Análise do tanque todo mês, no mesmo laboratório. De agosto a novembro de 2026 não houve análise do tanque.</li>
          <li>Balança e refratômetro de Brix disponíveis para a equipe pesar as cabritas e medir o colostro.</li>
          <li>Item que ficar sem dado por falta do capril sai da conta: os pontos do semestre são calculados sobre o que pôde ser medido.</li>
          <li>Resultado do semestre apresentado à equipe na primeira quinzena de julho e de janeiro, com os números do sistema.</li>
          <li>Antes do primeiro pagamento, conferir com o contador como lançar o prêmio na folha (prêmio por desempenho, art. 457 da CLT, ou participação nos resultados, Lei 10.101/2000, que permite até dois pagamentos por ano).</li>
        </ul>
      </section>
    </div>
  );
}
