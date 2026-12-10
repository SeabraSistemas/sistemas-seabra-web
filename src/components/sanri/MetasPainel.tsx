'use client';

import { useState } from 'react';
import {
  GRUPOS_CAMPO,
  METAS_CAMPO,
  METAS_DE_MANEJO,
  METAS_ESCRITORIO,
  REGRA_DE_OURO,
  SEMESTRES,
  TOTAL_CAMPO,
  TOTAL_ESCRITORIO,
  VALORES,
  faixaAtingida,
  fmt,
  mesmaFaixa,
  textoLimite,
  type Meta,
} from '@/lib/sanri/metas-2027';
import { MetasApresentacao } from './MetasApresentacao';
import { cn } from '@/lib/utils';

const card = 'flex min-w-0 flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card';
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** Cor de cada faixa no histórico: 0 = abaixo, 1 a 3 = da primeira à mais alta. */
const COR_FAIXA = ['text-ink-1', 'font-bold text-[#7a5212]', 'font-bold text-[#5d7d68]', 'font-bold text-[#3f5a4a]'] as const;
const COR_VALOR = ['text-[#7a5212]', 'text-[#5d7d68]', 'text-[#3f5a4a]'] as const;

function Etiquetas({ m }: { m: Meta }) {
  if (!m.regraDeOuro && !m.aDefinir) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {m.regraDeOuro && <span className="rounded-pill bg-[#f7efdc] px-2 py-0.5 text-[11px] font-semibold text-[#7a5212]">regra de ouro</span>}
      {m.aDefinir && <span className="rounded-pill bg-paper-2 px-2 py-0.5 text-[11px] font-semibold text-ink-2">a definir</span>}
    </span>
  );
}

/** Limite de uma faixa: um texto só, ou um por semestre quando mudam. */
function Limite({ m, k }: { m: Meta; k: 0 | 1 | 2 }) {
  if (mesmaFaixa(m, k)) return <span className="font-semibold text-ink">{textoLimite(m, m.faixas.s1[k])}</span>;
  return (
    <span className="flex flex-col">
      <span className="font-semibold text-ink">
        <span className="text-xs font-normal text-ink-2">1º sem </span>
        {textoLimite(m, m.faixas.s1[k])}
      </span>
      <span className="font-semibold text-ink">
        <span className="text-xs font-normal text-ink-2">2º sem </span>
        {textoLimite(m, m.faixas.s2[k])}
      </span>
    </span>
  );
}

function TabelaDeFaixas({ metas, porGrupo }: { metas: Meta[]; porGrupo: boolean }) {
  const linhas = (lista: Meta[]) =>
    lista.map((m) => (
      <tr key={m.id} className="border-b border-rule align-top">
        <td className="py-2 pr-3">
          <span className="font-semibold text-ink">{m.item}</span>
          <span className="block text-xs text-ink-2">{m.medida}</span>
          <Etiquetas m={m} />
        </td>
        {([0, 1, 2] as const).map((k) => (
          <td key={k} className="py-2 pr-3 text-sm">
            <Limite m={m} k={k} />
          </td>
        ))}
      </tr>
    ));

  return (
    <div className="relative -mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[760px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide">
            <th className="py-2 pr-3 font-semibold text-ink-2">Meta</th>
            {VALORES.map((v, k) => (
              <th key={v} className={cn('w-[150px] py-2 pr-3 font-bold', COR_VALOR[k])}>
                {reais(v)}
              </th>
            ))}
          </tr>
        </thead>
        {porGrupo ? (
          GRUPOS_CAMPO.map((g) => (
            <tbody key={g}>
              <tr>
                <td colSpan={4} className="pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-[#3f5a4a]">
                  {g}
                </td>
              </tr>
              {linhas(metas.filter((m) => m.grupo === g))}
            </tbody>
          ))
        ) : (
          <tbody>{linhas(metas)}</tbody>
        )}
      </table>
    </div>
  );
}

export function MetasPainel() {
  const [apresentando, setApresentando] = useState(false);

  return (
    <div lang="pt-BR" className="flex min-w-0 flex-col gap-6 [&_li]:text-justify [&_li]:hyphens-auto [&_p]:text-justify [&_p]:hyphens-auto">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="t-mono text-ink-2">Capril Sanri · proposta para 2027 · histórico até 04/12/2026</span>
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
          No relatório de 04/12/2024 (item 11, Bonificação), recomendei esperar para criar um prêmio por desempenho até que os indicadores fossem
          confiáveis, porque meta sem medida firme desmotiva a equipe e pode levar a esconder perdas. Dois anos depois, partos, óbitos, controles leiteiros,
          diagnósticos de gestação e pesagens estão no sistema, e o fechamento de 2026 mostrou indicadores que a equipe consegue mover.
        </p>
        <p>
          Montei as metas com a Maria. Cada meta vale R$ 25, R$ 50 ou R$ 75 por pessoa no semestre, conforme a faixa atingida, e cada uma tem os três
          números escritos, para o resultado não virar discussão. As faixas partem do que o capril fez em cada semestre de 2024 a 2026 e levam em conta a
          época do ano: a mortalidade de 2 a 60 dias é pior no primeiro semestre, por isso a meta dela muda de um semestre para o outro.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Como funciona</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            ['R$ 25, R$ 50 ou R$ 75 por meta', 'Conforme a faixa que a meta atingiu no semestre. Abaixo da primeira faixa, a meta não paga.'],
            [`Até ${reais(TOTAL_CAMPO)} por pessoa no semestre`, `São ${METAS_CAMPO.length} metas da equipe de campo, o que dá até ${reais(TOTAL_CAMPO / 6)} por mês.`],
            ['Resultado da equipe', 'O valor é o mesmo para todos: as crias dependem da ordenha, do trato e do berçário ao mesmo tempo.'],
            ['Dois resultados por ano', 'Janeiro a junho, com resultado em julho; julho a dezembro, com resultado em janeiro.'],
            [
              'Regra de ouro',
              `Partos (com natimortos) e óbitos lançados no sistema em até 2 dias, em pelo menos ${REGRA_DE_OURO.minimoEmDia}% dos casos, e a contagem do rebanho igual ao sistema. Sem isso, as três metas de mortalidade ficam sem prêmio no semestre.`,
            ],
            ['Baia certa, todo mês', 'A Késia confere as baias uma vez por mês. Animal trocado sem lançar no sistema: a equipe perde o prêmio daquele mês.'],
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">Metas da equipe de campo</h2>
          <span className="text-sm font-semibold text-ink-1">até {reais(TOTAL_CAMPO)} por pessoa no semestre</span>
        </div>
        <TabelaDeFaixas metas={METAS_CAMPO} porGrupo />
      </section>

      <section className="flex min-w-0 flex-col gap-3 rounded-card border border-rule bg-aviso-fundo p-4 text-ink shadow-card">
        <h2 className="text-lg font-bold">Regra de ouro</h2>
        <p>
          Quem lança partos e óbitos no sistema é a equipe de campo. Para as metas de mortalidade valerem no semestre, pelo menos{' '}
          {REGRA_DE_OURO.minimoEmDia}% dos partos (com os natimortos) e dos óbitos precisam estar no sistema em até 2 dias, e a contagem do rebanho precisa
          bater com o sistema. Animal que some sem lançamento conta como morto.
        </p>
        <div className="relative -mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-[11px] uppercase tracking-wide text-ink-2">
                <th className="py-2 pr-3 font-semibold">Lançados em até 2 dias</th>
                {Object.keys(REGRA_DE_OURO.partosEmDia).map((s) => (
                  <th key={s} className="py-2 pr-3 text-right font-semibold">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Partos', REGRA_DE_OURO.partosEmDia],
                  ['Óbitos', REGRA_DE_OURO.obitosEmDia],
                ] as const
              ).map(([rotulo, valores]) => (
                <tr key={rotulo} className="border-b border-rule last:border-0">
                  <td className="py-1.5 pr-3 font-semibold">{rotulo}</td>
                  {Object.values(valores).map((v, k) => (
                    <td key={k} className="py-1.5 pr-3 text-right tabular-nums">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Histórico por semestre</h2>
        <p className="text-sm text-ink-1">
          Os mesmos indicadores, medidos do jeito que vão ser medidos em 2027. O 2º semestre de 2026 vai até 04/12. A cor mostra a faixa de 2027 em que o
          semestre ficaria: verde-escuro, a mais alta; verde-claro, a do meio; âmbar, a primeira. Em 2026 o prêmio é um valor fixo para cada um, por isso o
          histórico não vira valor.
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
              {METAS_CAMPO.filter((m) => m.historico.some((v) => v != null)).map((m) => (
                <tr key={m.id} className="border-b border-rule align-top last:border-0">
                  <td className="py-2 pr-3 text-ink">{m.item}</td>
                  {m.historico.map((v, k) => (
                    <td key={k} className={cn('py-2 pr-3 text-right tabular-nums', v == null ? 'text-ink-2' : COR_FAIXA[faixaAtingida(m, k % 2 === 0 ? 1 : 2, v)])}>
                      {v == null ? '—' : fmt(m, v)}
                      <span className="block text-[11px] font-normal text-ink-2">{m.detalhe[k]}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">Metas do escritório (Kesia)</h2>
          <span className="text-sm font-semibold text-ink-1">até {reais(TOTAL_ESCRITORIO)} por semestre · a definir</span>
        </div>
        <p className="text-sm text-ink-1">
          Os critérios das três metas ficam a definir pela Maria. Por enquanto deixei cada uma com a nota de uma avaliação no semestre e o mesmo valor por
          faixa da equipe de campo.
        </p>
        <TabelaDeFaixas metas={METAS_ESCRITORIO} porGrupo={false} />
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Como o resultado chega</h2>
        <p className="text-sm text-ink-1">
          O sistema calcula as metas sozinho, com os números lançados, sem ninguém precisar conferir à mão. Deixei três caminhos prontos e a escolha fica com
          a Maria.
        </p>
        <ul className="grid gap-3 sm:grid-cols-3">
          {[
            ['Painel', 'Em tempo real, nesta página do site, com o parcial do semestre.'],
            ['WhatsApp', 'Resumo no grupo todo dia 1º e o resultado no fim do semestre.'],
            ['E-mail', 'O mesmo resumo, na mesma data.'],
          ].map(([t, d]) => (
            <li key={t} className="flex flex-col gap-1 rounded-card border border-rule p-3">
              <span className="font-bold text-ink">{t}</span>
              <span className="text-sm text-ink-1">{d}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold text-ink">Metas de manejo, sem prêmio</h2>
        <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {METAS_DE_MANEJO.map(([t, d]) => (
            <li key={t} className="text-ink-1">
              <span className="font-semibold text-ink">{t}</span>: {d}.
            </li>
          ))}
        </ul>
      </section>

      <section className="flex min-w-0 flex-col gap-2 rounded-card border border-rule bg-aviso-fundo p-4 text-ink shadow-card">
        <h2 className="text-lg font-bold">O que cabe ao capril</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Pesagem semanal dos animais que estão completando o desmame. O desmame só acontece com o peso combinado, que fica a definir pela Maria.</li>
          <li>Análise individual de CCS a cada dois meses, em data fixa: três por semestre.</li>
          <li>Análise do tanque todo mês, pelo laticínio. De agosto a novembro de 2026 não houve análise do tanque.</li>
          <li>Lista de quesitos da vistoria de limpeza e organização, a definir pela Maria, com a nota de cada vistoria.</li>
          <li>Meta que ficar sem dado no semestre (por exemplo, sem análise do laboratório) fica fora daquele semestre, e o valor máximo cai junto.</li>
          <li>Resultado do semestre apresentado à equipe na primeira quinzena de julho e de janeiro, com os números do sistema.</li>
          <li>
            Antes do primeiro pagamento, conferir com o contador como lançar o prêmio na folha (prêmio por desempenho, art. 457 da CLT, ou participação nos
            resultados, Lei 10.101/2000, que permite até dois pagamentos por ano).
          </li>
        </ul>
      </section>
    </div>
  );
}
