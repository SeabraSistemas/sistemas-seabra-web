'use client';

/**
 * Modo apresentação do Fechamento 2026: slides em tela cheia para mostrar à
 * equipe num notebook, sem projetor. Só indicadores e quase nenhum texto:
 * cada slide tem um título curto e um gráfico ou um número grande.
 */
import type { CSSProperties } from 'react';
import { COMPOSICAO, FUNIL, LEITE_ANO, MORTALIDADE, POR_FASE, RECRIA, REPRODUCAO, num } from '@/lib/sanri/fechamento-2026';
import {
  AMBAR,
  Apresentacao,
  BarraDeitada,
  CINZA,
  Cartao,
  Certo,
  Colunas,
  Heroi,
  Quadro,
  REGUA,
  Selo,
  TINTA,
  TINTA_1,
  TINTA_2,
  VERDE,
  VERDE_CAPA,
  acha,
  fs,
  pct,
  porAno,
  u,
  type Slide,
} from './slides';

/* ---------- slides ---------- */

function montarSlides(): Slide[] {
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

export function FechamentoApresentacao({ onFechar }: { onFechar: () => void }) {
  return <Apresentacao slides={montarSlides()} rotulo="Apresentação do Fechamento 2026" rodape="Capril Sanri · Fechamento 2026" onFechar={onFechar} />;
}
