'use client';

/**
 * Modo apresentação do Fechamento 2026: slides em tela cheia para mostrar à
 * equipe num notebook, sem projetor. Só indicadores e quase nenhum texto:
 * cada slide tem um título curto e um gráfico ou um número grande.
 * Tudo é medido em `--u` (1% da largura do slide 16:9), então a letra cresce
 * com a tela. Teclas: → / espaço / PageDown avançam; ← / PageUp voltam;
 * Home e End; F liga a tela cheia; Esc sai.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { COMPOSICAO, FUNIL, LEITE_ANO, MORTALIDADE, POR_FASE, RECRIA, REPRODUCAO, num, type Linha } from '@/lib/sanri/fechamento-2026';

const TINTA = '#14100d';
const TINTA_1 = '#4a423a';
const TINTA_2 = '#6e655b';
const VERDE = '#3f5a4a';
const VERDE_FUNDO = '#e4ebe5';
const VERDE_CAPA = '#26382e';
const CINZA = '#b3ab9e';
const REGUA = '#e4e0d9';
const AMBAR = '#7a5212';
const AMBAR_FUNDO = '#f7efdc';

/** Tamanho em unidades de slide. */
const u = (n: number): string => `calc(var(--u) * ${n})`;
const fs = (n: number, altura = 1.15): CSSProperties => ({ fontSize: u(n), lineHeight: altura });
const pct = (v: number | null, casas = 1) => `${num(v, casas)}%`;
const acha = (lista: Linha[], inicio: string) => lista.find((l) => l.indicador.startsWith(inicio))!;

/* ---------- peças ---------- */

function Quadro({ area, titulo, tom = 'claro', children }: { area: string; titulo: string; tom?: 'claro' | 'atencao'; children: ReactNode }) {
  const atencao = tom === 'atencao';
  return (
    <div className="flex h-full w-full flex-col" style={{ padding: `${u(4.2)} ${u(6)} ${u(4.8)}`, background: atencao ? AMBAR_FUNDO : '#ffffff' }}>
      <header className="flex flex-col" style={{ gap: u(0.8) }}>
        <span className="flex items-center font-bold uppercase" style={{ ...fs(1.7, 1), letterSpacing: '0.14em', color: atencao ? AMBAR : VERDE, gap: u(1) }}>
          <i aria-hidden style={{ width: u(2.6), height: u(0.45), background: 'currentColor', borderRadius: 99 }} />
          {area}
        </span>
        <h2 className="font-bold" style={{ ...fs(4.6, 1.08), letterSpacing: '-0.015em', color: TINTA }}>
          {titulo}
        </h2>
      </header>
      <div className="flex min-h-0 flex-1 flex-col justify-center" style={{ paddingTop: u(1.6) }}>
        {children}
      </div>
    </div>
  );
}

/** Etiqueta com a comparação: seta e poucas palavras. */
function Selo({ children, tom = 'bom' }: { children: ReactNode; tom?: 'bom' | 'neutro' | 'atencao' }) {
  const [fundo, cor] = { bom: [VERDE_FUNDO, VERDE], neutro: ['#eeece7', TINTA_1], atencao: ['#f0dfb6', AMBAR] }[tom];
  return (
    <span
      className="inline-flex items-center whitespace-nowrap font-bold"
      style={{ ...fs(2.15, 1), background: fundo, color: cor, padding: `${u(0.85)} ${u(1.5)}`, borderRadius: 999, gap: u(0.7) }}
    >
      {children}
    </span>
  );
}

type Coluna = { rotulo: string; valor: number; texto: string; cor?: string; forte?: boolean };

/**
 * Colunas por ano com o valor escrito em cima. `faixa` sombreia a meta;
 * `meta` risca uma linha. A coluna `forte` é a do ano que se quer mostrar.
 */
function Colunas({
  legenda,
  itens,
  max,
  altura = 21,
  largura = 10.5,
  vao = 3.4,
  folga = 15,
  faixa,
  meta,
}: {
  legenda?: string;
  itens: Coluna[];
  max: number;
  altura?: number;
  largura?: number;
  vao?: number;
  folga?: number;
  faixa?: { de: number; ate: number; rotulo: string };
  meta?: { valor: number; rotulo: string };
}) {
  const y = (v: number) => u((v / max) * altura);
  const sobra = faixa || meta ? folga : 0;
  return (
    <figure className="flex shrink-0 flex-col" style={{ gap: u(1.1), width: u(itens.length * (largura + vao) + sobra) }}>
      {legenda && (
        <figcaption className="font-semibold" style={{ ...fs(2.05, 1.2), color: TINTA_1 }}>
          {legenda}
        </figcaption>
      )}
      <div
        className="relative flex items-end"
        style={{ height: u(altura + 5.8), gap: u(vao), paddingInline: u(vao / 2), borderBottom: `${u(0.22)} solid ${TINTA}` }}
      >
        {faixa && (
          <div
            className="absolute right-0 left-0 flex items-center justify-end"
            style={{
              bottom: y(faixa.de),
              height: y(faixa.ate - faixa.de),
              background: 'rgb(63 90 74 / 0.16)',
              borderTop: `${u(0.2)} dashed ${VERDE}`,
              borderBottom: `${u(0.2)} dashed ${VERDE}`,
              paddingRight: u(1),
            }}
          >
            <span className="font-bold" style={{ ...fs(1.9, 1), color: VERDE }}>
              {faixa.rotulo}
            </span>
          </div>
        )}
        {meta && (
          <div className="absolute right-0 left-0 flex justify-end" style={{ bottom: y(meta.valor), borderBottom: `${u(0.25)} dashed ${VERDE}` }}>
            <span className="font-bold" style={{ ...fs(1.9, 1), color: VERDE, padding: `0 ${u(0.6)} ${u(0.5)} 0` }}>
              {meta.rotulo}
            </span>
          </div>
        )}
        {itens.map((c) => (
          <div key={c.rotulo} className="relative z-[1] flex h-full flex-col items-center justify-end" style={{ width: u(largura) }}>
            <span className="font-bold whitespace-nowrap" style={{ ...fs(c.forte ? 4.2 : 3.1, 1), color: c.forte ? TINTA : TINTA_1, marginBottom: u(0.8) }}>
              {c.texto}
            </span>
            <div className="sl-cresce-y w-full" style={{ height: y(c.valor), background: c.cor ?? CINZA, borderRadius: `${u(0.6)} ${u(0.6)} 0 0` }} />
          </div>
        ))}
      </div>
      <div className="flex" style={{ gap: u(vao), paddingInline: u(vao / 2) }}>
        {itens.map((c) => (
          <span key={c.rotulo} className="text-center font-semibold" style={{ ...fs(2.4, 1), width: u(largura), color: c.forte ? TINTA : TINTA_1 }}>
            {c.rotulo}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Três anos de um indicador, com 2026 em destaque. */
function porAno(l: Linha, texto: (v: number) => string, cor = VERDE): Coluna[] {
  return ([2024, 2025, 2026] as const)
    .filter((a) => l.valores[a] != null)
    .map((a) => ({ rotulo: String(a), valor: l.valores[a]!, texto: texto(l.valores[a]!), cor: a === 2026 ? cor : CINZA, forte: a === 2026 }));
}

function Heroi({ valor, rotulo, selo, tamanho = 12, cor = TINTA }: { valor: string; rotulo: string; selo?: ReactNode; tamanho?: number; cor?: string }) {
  return (
    <div className="flex flex-col items-start" style={{ gap: u(1.3) }}>
      <span className="font-bold whitespace-nowrap" style={{ ...fs(tamanho, 0.95), letterSpacing: '-0.03em', color: cor }}>
        {valor}
      </span>
      <span className="font-semibold" style={{ ...fs(2.7, 1.2), color: TINTA }}>
        {rotulo}
      </span>
      {selo}
    </div>
  );
}

function Certo({ tamanho = 5 }: { tamanho?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center" style={{ width: u(tamanho), height: u(tamanho), borderRadius: '50%', background: VERDE }}>
      <svg viewBox="0 0 24 24" style={{ width: '58%', height: '58%' }} fill="none" stroke="#ffffff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** Barra deitada com o rótulo e o valor na linha de cima. */
function BarraDeitada({ rotulo, texto, fracao, cor }: { rotulo: string; texto: string; fracao: number; cor: string }) {
  return (
    <div className="flex flex-col" style={{ gap: u(0.6) }}>
      <div className="flex items-baseline justify-between" style={{ gap: u(1) }}>
        <span className="font-semibold" style={{ ...fs(1.95, 1.1), color: TINTA_1 }}>
          {rotulo}
        </span>
        <span className="font-bold whitespace-nowrap" style={{ ...fs(3, 1), color: TINTA }}>
          {texto}
        </span>
      </div>
      <div style={{ height: u(2.6), background: 'rgb(20 16 13 / 0.07)', borderRadius: u(0.5) }}>
        <div className="sl-cresce-x h-full" style={{ width: `${fracao * 100}%`, background: cor, borderRadius: u(0.5) }} />
      </div>
    </div>
  );
}

function Cartao({ titulo, conclusao, children }: { titulo: string; conclusao: string; children: ReactNode }) {
  return (
    <div className="flex flex-col justify-between" style={{ background: '#ffffff', borderRadius: u(1.4), padding: u(2.4), gap: u(2), minHeight: u(29) }}>
      <span className="font-bold uppercase" style={{ ...fs(1.6, 1.15), letterSpacing: '0.1em', color: AMBAR }}>
        {titulo}
      </span>
      {children}
      <span className="font-bold" style={{ ...fs(2.9, 1.1), color: TINTA }}>
        {conclusao}
      </span>
    </div>
  );
}

/* ---------- slides ---------- */

function montarSlides(): { nome: string; corpo: ReactNode }[] {
  const matriz = acha(MORTALIDADE, 'Matrizes');
  const bercario = acha(MORTALIDADE, 'Cabritas de 2 a 60');
  const recria61 = acha(MORTALIDADE, 'Cabritas de 61');
  const natimorto = acha(MORTALIDADE, 'Natimortos');
  const iep = acha(REPRODUCAO, 'Intervalo entre partos');
  const dg = acha(REPRODUCAO, 'Diagnósticos de gestação');
  const pesoCobertura = acha(REPRODUCAO, 'Peso à primeira cobertura');
  const fases = POR_FASE.filter((f) => !f.fase.startsWith('até'));
  const pico = fases[0];
  const ultimaRecria = RECRIA[RECRIA.length - 1];
  const penultimaRecria = RECRIA[RECRIA.length - 2];

  const placar: { rotulo: string; valor: string; antes: string; seta: '▲' | '▼' }[] = [
    { rotulo: 'Mortalidade de matrizes', valor: pct(matriz.valores[2026]), antes: `era ${pct(matriz.valores[2025])}`, seta: '▼' },
    { rotulo: 'Intervalo entre partos', valor: `${num(iep.valores[2026], 0)} dias`, antes: `era ${num(iep.valores[2025], 0)}`, seta: '▼' },
    { rotulo: 'Prenhez no diagnóstico', valor: pct(dg.valores[2026], 0), antes: `era ${pct(dg.valores[2025], 0)}`, seta: '▲' },
    { rotulo: 'Leite das multíparas', valor: `${num(pico.multi[2026], 2)} L`, antes: `era ${num(pico.multi[2025], 2)}`, seta: '▲' },
    { rotulo: 'Cabritas com 30 kg ou mais', valor: `${ultimaRecria.pct30}%`, antes: `era ${penultimaRecria.pct30}%`, seta: '▲' },
    {
      rotulo: 'Peso à primeira cobertura',
      valor: `${num(pesoCobertura.valores[2026], 1)} kg`,
      antes: `era ${num(pesoCobertura.valores[2025], 1)}`,
      seta: '▲',
    },
  ];

  const metas: [string, string, string][] = [
    ['Mortalidade no berçário', pct(bercario.valores[2026]), '7% a 10%'],
    ['Cabras abaixo do corte', `saem com ${FUNIL.delUltimo} dias`, 'saem no 3º controle'],
    ['Idade ao primeiro parto', '17,5 meses', '15 meses'],
    ['Leite: primípara × multípara', '13% a 16% abaixo', 'até 8% abaixo'],
    ['CCS do tanque', `${num(LEITE_ANO[2026].ccs / 1000, 2)} milhão`, 'abaixo de 1 milhão'],
    ['Pesagem na desmama', 'nenhuma', 'todas as cabritas'],
  ];

  return [
    {
      nome: 'Capa',
      corpo: (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden" style={{ background: VERDE_CAPA, padding: `${u(5.5)} ${u(7)}`, color: '#ffffff' }}>
          {[62, 46, 30].map((d) => (
            <i
              key={d}
              aria-hidden
              className="absolute"
              style={{ width: u(d), height: u(d), right: u(-d / 3.2), top: '50%', marginTop: u(-d / 2), borderRadius: '50%', border: `${u(0.5)} solid rgb(255 255 255 / 0.07)` }}
            />
          ))}
          <span className="relative font-bold uppercase" style={{ ...fs(2.1, 1), letterSpacing: '0.22em', color: '#a9c7b3' }}>
            Capril Sanri
          </span>
          <div className="relative flex flex-col" style={{ gap: u(2.4) }}>
            <h1 className="font-bold" style={{ ...fs(12.5, 0.95), letterSpacing: '-0.035em' }}>
              Fechamento
              <br />
              <span style={{ color: '#a9c7b3' }}>2026</span>
            </h1>
            <span style={{ ...fs(2.9, 1.2), color: 'rgb(255 255 255 / 0.86)' }}>Indicadores do rebanho · 2024 a 2026</span>
          </div>
          <span className="relative" style={{ ...fs(1.6, 1), color: 'rgb(255 255 255 / 0.6)' }}>
            Sistema Seabra - Pequenos Ruminantes · dados até 30/11/2026
          </span>
        </div>
      ),
    },
    {
      nome: 'Placar',
      corpo: (
        <Quadro area="Resumo · comparado com 2025" titulo="2026 em números">
          <div className="grid grid-cols-3" style={{ gap: u(1.6) }}>
            {placar.map((p) => (
              <div
                key={p.rotulo}
                className="flex flex-col"
                style={{ border: `${u(0.18)} solid ${REGUA}`, borderTop: `${u(0.55)} solid ${VERDE}`, borderRadius: u(1.2), padding: `${u(1.4)} ${u(1.8)}`, gap: u(0.9) }}
              >
                <span className="font-semibold whitespace-nowrap" style={{ ...fs(1.8, 1.15), color: TINTA_1 }}>
                  {p.rotulo}
                </span>
                <span className="font-bold whitespace-nowrap" style={{ ...fs(6, 1), letterSpacing: '-0.025em', color: TINTA }}>
                  {p.valor}
                </span>
                <span>
                  <Selo>
                    {p.seta} {p.antes}
                  </Selo>
                </span>
              </div>
            ))}
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Matrizes',
      corpo: (
        <Quadro area="Sanidade" titulo="Morreram menos matrizes">
          <div className="grid items-center" style={{ gridTemplateColumns: 'auto 1fr', gap: u(6) }}>
            <Colunas legenda="Matrizes que morreram no ano" max={9} itens={porAno(matriz, (v) => pct(v))} />
            <Heroi
              valor="−54%"
              cor={VERDE}
              tamanho={12}
              rotulo="contra 2025"
              selo={
                <Selo>
                  {matriz.detalhe?.[2026]} matrizes · eram {matriz.detalhe?.[2025]}
                </Selo>
              }
            />
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Reprodução',
      corpo: (
        <Quadro area="Reprodução" titulo="As cabras emprenharam mais cedo">
          <div className="flex items-end justify-center" style={{ gap: u(8) }}>
            <div className="flex flex-col items-start" style={{ gap: u(1.5) }}>
              <Colunas legenda="Intervalo entre partos (dias)" max={440} altura={16.5} largura={10} vao={3} itens={porAno(iep, (v) => num(v, 0))} />
              <Selo>▼ {num(iep.valores[2025]! - iep.valores[2026]!, 0)} dias contra 2025</Selo>
            </div>
            <div className="flex flex-col items-start" style={{ gap: u(1.5) }}>
              <Colunas legenda="Prenhez no diagnóstico" max={100} altura={16.5} largura={10} vao={3} itens={porAno(dg, (v) => pct(v, 0))} />
              <Selo>▲ {num(dg.valores[2026]! - dg.valores[2025]!, 0)} pontos contra 2025</Selo>
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Produção',
      corpo: (
        <Quadro area="Produção" titulo="As multíparas deram mais leite">
          <div className="flex flex-col" style={{ gap: u(1.2) }}>
            <div className="flex items-center justify-between">
              <span className="font-semibold" style={{ ...fs(2.05, 1.2), color: TINTA_1 }}>
                Litros por cabra no dia do controle, por dias de lactação
              </span>
              <span className="flex items-center" style={{ gap: u(2.4) }}>
                {(
                  [
                    ['2025', CINZA],
                    ['2026', VERDE],
                  ] as const
                ).map(([ano, cor]) => (
                  <span key={ano} className="flex items-center font-bold" style={{ ...fs(2.1, 1), gap: u(0.8), color: TINTA }}>
                    <i aria-hidden style={{ width: u(2), height: u(2), background: cor, borderRadius: u(0.35) }} />
                    {ano}
                  </span>
                ))}
              </span>
            </div>
            <div className="flex items-end justify-around" style={{ height: u(24.5), borderBottom: `${u(0.22)} solid ${TINTA}` }}>
              {fases.map((f) => (
                <div key={f.fase} className="flex h-full items-end" style={{ gap: u(1) }}>
                  {([2025, 2026] as const).map((a) => (
                    <div key={a} className="flex h-full flex-col items-center justify-end" style={{ width: u(8.6) }}>
                      <span className="font-bold whitespace-nowrap" style={{ ...fs(a === 2026 ? 3.9 : 2.9, 1), color: a === 2026 ? TINTA : TINTA_1, marginBottom: u(0.8) }}>
                        {num(f.multi[a], 2)}
                      </span>
                      <div
                        className="sl-cresce-y w-full"
                        style={{ height: u((f.multi[a]! / 3.6) * 19), background: a === 2026 ? VERDE : CINZA, borderRadius: `${u(0.6)} ${u(0.6)} 0 0` }}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex justify-around">
              {fases.map((f) => (
                <div key={f.fase} className="flex flex-col items-center" style={{ width: u(18.2), gap: u(1) }}>
                  <span className="font-semibold" style={{ ...fs(2.3, 1), color: TINTA }}>
                    {f.fase.replace(' DEL', ' dias')}
                  </span>
                  <Selo>▲ {num((f.multi[2026]! / f.multi[2025]! - 1) * 100, 0)}%</Selo>
                </div>
              ))}
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Recria',
      corpo: (
        <Quadro area="Recria" titulo="Cabritas mais pesadas aos 8 meses">
          <div className="grid items-center" style={{ gridTemplateColumns: 'auto 1fr', gap: u(9) }}>
            <Colunas
              legenda="Com 30 kg ou mais aos 8 meses, por ano de nascimento"
              max={100}
              altura={19.5}
              itens={RECRIA.map((r, k) => ({
                rotulo: String(r.geracao),
                valor: r.pct30,
                texto: `${r.pct30}%`,
                cor: k === RECRIA.length - 1 ? VERDE : CINZA,
                forte: k === RECRIA.length - 1,
              }))}
            />
            <Heroi
              valor={`${num(pesoCobertura.valores[2026], 1)} kg`}
              tamanho={10.5}
              cor={VERDE}
              rotulo="peso à primeira cobertura"
              selo={<Selo>▲ era {num(pesoCobertura.valores[2025], 1)} kg</Selo>}
            />
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Crias',
      corpo: (
        <Quadro area="Crias" titulo="Menos perdas de crias">
          <div className="flex items-end justify-center" style={{ gap: u(8) }}>
            <div className="flex flex-col items-start" style={{ gap: u(1.5) }}>
              <Colunas legenda="Natimortos (% das crias)" max={10} altura={16.5} largura={10} vao={3} itens={porAno(natimorto, (v) => pct(v))} />
              <Selo>▼ um terço de 2025</Selo>
            </div>
            <div className="flex flex-col items-start" style={{ gap: u(1.5) }}>
              <Colunas legenda="Cabritas mortas de 61 a 120 dias" max={10} altura={16.5} largura={10} vao={3} itens={porAno(recria61, (v) => pct(v))} />
              <Selo>▼ metade de 2024</Selo>
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Leite',
      corpo: (
        <Quadro area="Leite do tanque" titulo="Higiene da ordenha e saúde do úbere">
          <div className="grid items-end" style={{ gridTemplateColumns: '1fr auto', gap: u(5) }}>
            <div className="flex flex-col items-start" style={{ gap: u(1.6) }}>
              <span className="font-semibold" style={{ ...fs(2.05, 1.2), color: TINTA_1 }}>
                CBT · higiene da ordenha
              </span>
              <span className="font-bold whitespace-nowrap" style={{ ...fs(10, 0.95), letterSpacing: '-0.03em', color: VERDE }}>
                {LEITE_ANO[2026].cbtAte25}
              </span>
              <span className="flex" style={{ gap: u(1.1) }}>
                {Array.from({ length: LEITE_ANO[2026].n }, (_, k) => (
                  <Certo key={k} tamanho={4.4} />
                ))}
              </span>
              <span className="font-semibold" style={{ ...fs(2.5, 1.2), color: TINTA }}>
                análises de 2026 com CBT até 25 mil
              </span>
              <Selo tom="neutro">limite legal: 500 mil</Selo>
            </div>
            <div className="flex flex-col items-start" style={{ gap: u(1.5) }}>
              <Colunas
                legenda="CCS · saúde do úbere (milhões por mL)"
                max={2.4}
                altura={17}
                largura={9.5}
                vao={3}
                meta={{ valor: 1, rotulo: 'meta: 1 milhão' }}
                itens={([2024, 2025, 2026] as const).map((a) => ({
                  rotulo: String(a),
                  valor: LEITE_ANO[a].ccs / 1000,
                  texto: num(LEITE_ANO[a].ccs / 1000, 2),
                  cor: a === 2026 ? VERDE : CINZA,
                  forte: a === 2026,
                }))}
              />
              <Selo>▼ {num((1 - LEITE_ANO[2026].ccs / LEITE_ANO[2024].ccs) * 100, 0)}% contra 2024</Selo>
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Composição',
      corpo: (
        <Quadro area="Leite do tanque" titulo="Composição do leite em 2026">
          <div className="flex flex-col" style={{ gap: u(2.2) }}>
            <div className="grid grid-cols-4" style={{ gap: u(1.5) }}>
              {COMPOSICAO.map((c) => {
                const atende = c.valores[2026] >= c.referencia;
                return (
                  <div
                    key={c.item}
                    className="flex flex-col justify-between"
                    style={{ border: `${u(0.18)} solid ${REGUA}`, borderTop: `${u(0.55)} solid ${atende ? VERDE : CINZA}`, borderRadius: u(1.2), padding: `${u(1.8)} ${u(1.5)}`, gap: u(1.5), minHeight: u(24) }}
                  >
                    <span className="font-semibold" style={{ ...fs(2.4, 1.1), color: TINTA }}>
                      {c.item}
                    </span>
                    <span className="font-bold whitespace-nowrap" style={{ ...fs(5.8, 1), letterSpacing: '-0.025em', color: TINTA }}>
                      {num(c.valores[2026], 2)}
                      <span style={{ ...fs(2.8, 1), letterSpacing: 0, marginLeft: u(0.3) }}>%</span>
                    </span>
                    <span className="font-semibold" style={{ ...fs(1.9, 1.25), color: TINTA_1 }}>
                      2024: {num(c.valores[2024], 2)}
                      <br />
                      2025: {num(c.valores[2025], 2)}
                    </span>
                    <span
                      className="flex items-center font-bold whitespace-nowrap"
                      style={{ ...fs(1.9, 1), gap: u(0.7), height: u(2.6), color: atende ? VERDE : TINTA_2, borderTop: `${u(0.15)} solid ${REGUA}`, paddingTop: u(1.3), boxSizing: 'content-box' }}
                    >
                      {atende && <Certo tamanho={2.4} />}
                      referência {num(c.referencia, 1)}
                    </span>
                  </div>
                );
              })}
            </div>
            <span className="font-semibold" style={{ ...fs(1.8, 1.2), color: TINTA_2 }}>
              Mediana das análises do tanque em cada ano. Em 2026 foram {LEITE_ANO[2026].n} análises, de janeiro a julho.
            </span>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Melhorar',
      corpo: (
        <Quadro tom="atencao" area="Para 2027" titulo="Dois pontos para melhorar">
          <ol className="flex flex-col" style={{ gap: u(3.4) }}>
            {[
              ['Mortalidade no berçário', 'Meta de 7% a 10% de 2 a 60 dias de vida'],
              ['Funil nos três primeiros controles', 'Decidir cedo o descarte da cabra de produção baixa'],
            ].map(([ponto, apoio], k) => (
              <li key={ponto} className="flex items-center" style={{ gap: u(3), textAlign: 'left', hyphens: 'manual' }}>
                <span
                  aria-hidden
                  className="grid shrink-0 place-items-center font-bold"
                  style={{ ...fs(4.6, 1), width: u(9), height: u(9), borderRadius: '50%', background: AMBAR, color: '#ffffff' }}
                >
                  {k + 1}
                </span>
                <span className="flex flex-col" style={{ gap: u(0.9) }}>
                  <span className="font-bold" style={{ ...fs(4.4, 1.05), letterSpacing: '-0.015em', color: TINTA }}>
                    {ponto}
                  </span>
                  <span className="font-semibold" style={{ ...fs(2.4, 1.2), color: TINTA_1 }}>
                    {apoio}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Quadro>
      ),
    },
    {
      nome: 'Berçário',
      corpo: (
        <Quadro tom="atencao" area="Ponto 1 · berçário" titulo="Mortalidade de 2 a 60 dias de vida">
          <div className="grid items-center" style={{ gridTemplateColumns: 'auto 1fr', gap: u(5) }}>
            <Colunas
              legenda="Cabritas que morreram no berçário"
              max={18}
              altura={19.5}
              largura={8.6}
              vao={2.6}
              faixa={{ de: 7, ate: 10, rotulo: 'meta 7% a 10%' }}
              itens={porAno(bercario, (v) => pct(v), AMBAR)}
            />
            <div className="flex flex-col" style={{ gap: u(2.4) }}>
              <Heroi valor="7% a 10%" tamanho={7} cor={VERDE} rotulo="meta para 2027" />
              <ul className="flex flex-col" style={{ gap: u(1.2) }}>
                {['Colostro logo ao nascer', 'Higiene no aleitamento', 'Berçário seco e ventilado', 'Necropsia em todo óbito'].map((t) => (
                  <li key={t} className="flex items-center font-semibold whitespace-nowrap" style={{ ...fs(2.25, 1.1), gap: u(1.2), color: TINTA, textAlign: 'left', hyphens: 'manual' }}>
                    <Certo tamanho={3} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Funil',
      corpo: (
        <Quadro tom="atencao" area="Ponto 2 · seleção" titulo="Funil nos três primeiros controles">
          <div className="flex flex-col" style={{ gap: u(3) }}>
            <div className="flex items-stretch">
              {['1º controle', '2º controle', '3º controle', 'Decisão'].map((c, k) => (
                <div
                  key={c}
                  className="flex flex-1 items-center justify-center font-bold"
                  style={{
                    ...fs(3, 1),
                    height: u(8.4),
                    marginLeft: k === 0 ? 0 : u(-1.4),
                    paddingLeft: k === 0 ? 0 : u(2),
                    background: ['#ead7a8', '#dcc284', '#cbaa5d', TINTA_1][k],
                    color: k === 3 ? '#ffffff' : TINTA,
                    clipPath:
                      k === 3
                        ? `polygon(0 0, 100% 0, 100% 100%, 0 100%, ${u(2.6)} 50%)`
                        : `polygon(0 0, calc(100% - ${u(2.6)}) 0, 100% 50%, calc(100% - ${u(2.6)}) 100%, 0 100%${k === 0 ? '' : `, ${u(2.6)} 50%`})`,
                  }}
                >
                  {c}
                </div>
              ))}
            </div>
            <div className="grid items-stretch" style={{ gridTemplateColumns: '1fr 1fr auto 1.35fr', gap: u(2) }}>
              {(
                [
                  ['Corte da primípara', FUNIL.corte.primipara],
                  ['Corte da multípara', FUNIL.corte.multipara],
                ] as const
              ).map(([quem, corte]) => (
                <div key={quem} className="flex flex-col justify-center" style={{ background: '#ffffff', borderRadius: u(1.4), padding: `${u(2)} ${u(2.4)}`, gap: u(0.8) }}>
                  <span className="font-semibold" style={{ ...fs(2.2, 1.1), color: TINTA_1 }}>
                    {quem}
                  </span>
                  <span className="font-bold whitespace-nowrap" style={{ ...fs(7.4, 1), letterSpacing: '-0.025em', color: TINTA }}>
                    {num(corte, 1)}
                    <span style={{ ...fs(2.8, 1), letterSpacing: 0, marginLeft: u(0.8) }}>L/dia</span>
                  </span>
                </div>
              ))}
              <span aria-hidden className="self-center font-bold" style={{ ...fs(5.5, 1), color: AMBAR }}>
                →
              </span>
              <div className="flex flex-col justify-center" style={{ background: TINTA_1, borderRadius: u(1.4), padding: `${u(2)} ${u(2.6)}`, gap: u(1), color: '#ffffff' }}>
                <span className="font-semibold" style={{ ...fs(2.3, 1.15), color: 'rgb(255 255 255 / 0.85)' }}>
                  2 controles seguidos abaixo do corte
                </span>
                <span className="font-bold" style={{ ...fs(4.2, 1.05), letterSpacing: '-0.015em' }}>
                  Lista de descarte
                </span>
              </div>
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Funil em números',
      corpo: (
        <Quadro tom="atencao" area="Ponto 2 · seleção" titulo="Por que decidir no 3º controle">
          <div className="grid grid-cols-3" style={{ gap: u(2) }}>
            <Cartao titulo="Quantas ficam abaixo do corte" conclusao="1 em cada 8 lactações">
              <div className="flex flex-col" style={{ gap: u(1.4) }}>
                <div className="grid grid-cols-4" style={{ gap: u(1), width: u(19) }}>
                  {Array.from({ length: 8 }, (_, k) => (
                    <i key={k} aria-hidden style={{ aspectRatio: '1', borderRadius: '50%', background: k === 0 ? AMBAR : 'rgb(20 16 13 / 0.12)' }} />
                  ))}
                </div>
                <span className="font-semibold" style={{ ...fs(1.9, 1.2), color: TINTA_1 }}>
                  {FUNIL.sinalizadas} de {FUNIL.lactacoes} lactações, de 2024 a 2026
                </span>
              </div>
            </Cartao>
            <Cartao titulo="Quanto produzem no começo" conclusao={`${num(FUNIL.media3.demais - FUNIL.media3.sinalizadas, 1)} L a menos por dia`}>
              <div className="flex flex-col" style={{ gap: u(1.6) }}>
                <BarraDeitada rotulo="Abaixo do corte" texto={`${num(FUNIL.media3.sinalizadas, 1)} L`} fracao={FUNIL.media3.sinalizadas / FUNIL.media3.demais} cor={AMBAR} />
                <BarraDeitada rotulo="Demais cabras" texto={`${num(FUNIL.media3.demais, 1)} L`} fracao={1} cor={VERDE} />
              </div>
            </Cartao>
            <Cartao titulo="Quanto tempo ficam em ordenha" conclusao={`${FUNIL.delUltimo - FUNIL.delNo3} dias a menos por cabra`}>
              <div className="flex flex-col" style={{ gap: u(1.6) }}>
                <BarraDeitada rotulo="Hoje" texto={`${FUNIL.delUltimo} dias`} fracao={1} cor={CINZA} />
                <BarraDeitada rotulo="Com o funil" texto={`${FUNIL.delNo3} dias`} fracao={FUNIL.delNo3 / FUNIL.delUltimo} cor={VERDE} />
              </div>
            </Cartao>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Metas',
      corpo: (
        <Quadro area="Para 2027" titulo="Metas">
          <div className="flex flex-col" style={{ gap: u(1.6) }}>
            <div className="grid whitespace-nowrap" style={{ gridTemplateColumns: `minmax(0, 1fr) auto ${u(3.5)} ${u(25)}`, columnGap: u(1.4) }}>
              <span />
              <span className="text-right font-bold uppercase" style={{ ...fs(1.5, 1), letterSpacing: '0.12em', color: TINTA_2, paddingBottom: u(0.8) }}>
                2026
              </span>
              <span />
              <span className="font-bold uppercase" style={{ ...fs(1.5, 1), letterSpacing: '0.12em', color: VERDE, paddingBottom: u(0.8) }}>
                Meta 2027
              </span>
              {metas.map(([indicador, atual, meta]) => {
                const celula: CSSProperties = { padding: `${u(1.15)} 0`, borderTop: `${u(0.15)} solid ${REGUA}`, display: 'grid', alignItems: 'center' };
                return (
                  <div key={indicador} className="contents">
                    <span className="font-semibold" style={{ ...fs(2.4, 1.1), ...celula, color: TINTA }}>
                      {indicador}
                    </span>
                    <span className="font-semibold" style={{ ...fs(2.2, 1.1), ...celula, color: TINTA_1, justifyItems: 'end' }}>
                      {atual}
                    </span>
                    <span aria-hidden className="font-bold" style={{ ...fs(2.6, 1), ...celula, color: VERDE, justifyItems: 'center' }}>
                      →
                    </span>
                    <span className="font-bold" style={{ ...fs(2.45, 1.1), ...celula, color: VERDE }}>
                      {meta}
                    </span>
                  </div>
                );
              })}
            </div>
            <span className="font-semibold whitespace-nowrap" style={{ ...fs(1.85, 1.25), color: TINTA_1 }}>
              <b style={{ color: VERDE }}>Manter:</b> matrizes abaixo de 5% · intervalo entre partos até 365 dias · CBT até 25 mil
            </span>
          </div>
        </Quadro>
      ),
    },
  ];
}

/* ---------- casca: tela cheia, teclado e controles ---------- */

export function FechamentoApresentacao({ onFechar }: { onFechar: () => void }) {
  const slides = montarSlides();
  const total = slides.length;
  const [i, setI] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  // Os botões e o cursor somem 2,5 s depois do último movimento do mouse,
  // para não cobrirem o rodapé do slide durante a apresentação.
  const [controles, setControles] = useState(true);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mexeu = useCallback(() => {
    setControles(true);
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => setControles(false), 2500);
  }, []);
  useEffect(() => {
    relogio.current = setTimeout(() => setControles(false), 2500);
    return () => {
      if (relogio.current) clearTimeout(relogio.current);
    };
  }, []);

  const ir = useCallback((n: number) => setI(Math.min(total - 1, Math.max(0, n))), [total]);

  const alternarTelaCheia = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void raiz.current?.requestFullscreen?.().catch(() => {});
  }, []);

  const sair = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    onFechar();
  }, [onFechar]);

  useEffect(() => {
    raiz.current?.focus();
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        setI((n) => Math.min(total - 1, n + 1));
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        setI((n) => Math.max(0, n - 1));
      } else if (e.key === 'Home') setI(0);
      else if (e.key === 'End') setI(total - 1);
      else if (e.key === 'f' || e.key === 'F') alternarTelaCheia();
      else if (e.key === 'Escape' && !document.fullscreenElement) onFechar();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [total, alternarTelaCheia, onFechar]);

  const botao = 'rounded-pill border border-rule-strong bg-paper px-3 py-1.5 text-sm font-semibold text-ink hover:bg-paper-2';

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-modal="true"
      aria-label="Apresentação do Fechamento 2026"
      tabIndex={-1}
      lang="pt-BR"
      onMouseMove={mexeu}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#1c1a17] outline-none"
      style={{ '--u': 'min(1vw, 1.7778vh)', cursor: controles ? undefined : 'none' } as CSSProperties}
    >
      <div
        className="relative overflow-hidden bg-paper font-sans shadow-card"
        style={{ width: u(100), height: u(56.25) }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          ir(e.clientX - r.left < r.width / 3 ? i - 1 : i + 1);
        }}
      >
        <div key={i} aria-live="polite" className="sl-entra h-full w-full">
          {slides[i].corpo}
        </div>
        {i > 0 && (
          <>
            <div className="absolute bottom-0 left-0 transition-all" style={{ height: u(0.35), width: `${(i / (total - 1)) * 100}%`, background: VERDE }} />
            <span className="absolute font-semibold tabular-nums" style={{ ...fs(1.4, 1), right: u(2.2), bottom: u(1.6), color: TINTA_2 }}>
              {i + 1} / {total}
            </span>
            <span className="absolute font-semibold" style={{ ...fs(1.4, 1), left: u(6), bottom: u(1.6), color: TINTA_2 }}>
              Capril Sanri · Fechamento 2026
            </span>
          </>
        )}
      </div>

      <div
        className={`fixed bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 transition-opacity duration-300 ${
          controles ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button type="button" className={botao} onClick={() => ir(i - 1)} disabled={i === 0} aria-label="Slide anterior">
          ‹ Anterior
        </button>
        <button type="button" className={botao} onClick={() => ir(i + 1)} disabled={i === total - 1} aria-label="Próximo slide">
          Próximo ›
        </button>
        <button type="button" className={botao} onClick={alternarTelaCheia}>
          Tela cheia
        </button>
        <button type="button" className={botao} onClick={sair}>
          Sair
        </button>
      </div>
    </div>
  );
}
