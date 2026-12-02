'use client';

/**
 * Modo apresentação do Fechamento 2026: slides em tela cheia para mostrar à
 * equipe num notebook ou numa TV, sem projetor. Tudo é medido em `--u`
 * (1% da largura do slide 16:9), então a letra cresce com a tela.
 * Teclas: → / espaço / PageDown avançam; ← / PageUp voltam; Home e End;
 * F liga a tela cheia; Esc sai.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { FUNIL, LEITE_ANO, MORTALIDADE, POR_FASE, RECRIA, num } from '@/lib/sanri/fechamento-2026';

const VERDE = '#3f5a4a';
const CINZA = '#b9b2a6';
const ESCURO = '#4a423a';

type Destaque = { valor: string; titulo: string; antes: string; ref?: string };
type Meta = { indicador: string; atual: string; meta: string; base: string };

/** Tamanho em unidades de slide. */
const u = (n: number): string => `calc(var(--u) * ${n})`;
const fs = (n: number): CSSProperties => ({ fontSize: u(n), lineHeight: 1.2 });
/** No slide não há lista de fontes: tira o "[n]". */
const semRef = (t: string) => t.replace(/\s*\[[\d, ]+\]/g, '');

/* ---------- peças ---------- */

function Slide({ kicker, titulo, children, tom = 'normal' }: { kicker?: string; titulo?: string; children: ReactNode; tom?: 'normal' | 'aviso' }) {
  return (
    <div
      className="flex h-full w-full flex-col"
      style={{ padding: `${u(4.5)} ${u(6)}`, gap: u(2.5), background: tom === 'aviso' ? 'var(--aviso-fundo)' : 'var(--paper-0)' }}
    >
      {(kicker || titulo) && (
        <header className="flex flex-col" style={{ gap: u(0.6) }}>
          {kicker && (
            <span className="font-semibold uppercase tracking-wide" style={{ ...fs(1.5), color: tom === 'aviso' ? 'var(--aviso)' : VERDE }}>
              {kicker}
            </span>
          )}
          {titulo && (
            <h2 className="font-bold text-ink" style={fs(3.6)}>
              {titulo}
            </h2>
          )}
        </header>
      )}
      <div className="flex min-h-0 flex-1 flex-col" style={{ gap: u(2) }}>
        {children}
      </div>
    </div>
  );
}

/** Barras horizontais com o valor escrito na ponta; `faixa` sombreia a meta. */
function Barras({
  itens,
  max,
  sufixo = '',
  casas = 1,
  faixa,
}: {
  itens: { rotulo: string; valor: number; cor: string }[];
  max: number;
  sufixo?: string;
  casas?: number;
  faixa?: { de: number; ate: number; rotulo: string };
}) {
  return (
    <div className="grid w-full items-center" style={{ gridTemplateColumns: `${u(9)} 1fr`, columnGap: u(1.5) }}>
      <div className="flex flex-col" style={{ gap: u(1.6) }}>
        {itens.map((i) => (
          <span key={i.rotulo} className="text-right font-semibold text-ink" style={{ ...fs(2.2), height: u(4.4), lineHeight: u(4.4) }}>
            {i.rotulo}
          </span>
        ))}
      </div>
      <div className="relative flex flex-col" style={{ gap: u(1.6), width: `calc(100% - ${u(11)})` }}>
        {faixa && (
          <div
            className="absolute"
            style={{
              left: `${(faixa.de / max) * 100}%`,
              width: `${((faixa.ate - faixa.de) / max) * 100}%`,
              top: u(-2.6),
              bottom: 0,
              background: 'var(--sage-100)',
              borderLeft: `2px dashed ${VERDE}`,
              borderRight: `2px dashed ${VERDE}`,
            }}
          >
            <span className="absolute left-0 right-0 text-center font-semibold" style={{ ...fs(1.4), top: u(0.2), color: VERDE }}>
              {faixa.rotulo}
            </span>
          </div>
        )}
        {itens.map((i) => (
          <div key={i.rotulo} className="relative" style={{ height: u(4.4) }}>
            <div
              className="absolute inset-y-0 left-0"
              style={{ width: `${Math.max(1, (i.valor / max) * 100)}%`, background: i.cor, borderRadius: '0 6px 6px 0' }}
            />
            <span
              className="absolute top-0 whitespace-nowrap font-bold text-ink"
              style={{ ...fs(2.6), left: `calc(${(i.valor / max) * 100}% + ${u(1)})`, lineHeight: u(4.4) }}
            >
              {num(i.valor, casas)}
              {sufixo}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Numero({
  valor,
  rotulo,
  nota,
  cor = 'var(--ink-0)',
  tamanho = 7,
}: {
  valor: string;
  rotulo: string;
  nota?: string;
  cor?: string;
  tamanho?: number;
}) {
  return (
    <div className="flex flex-col" style={{ gap: u(0.6) }}>
      <span className="whitespace-nowrap font-bold" style={{ ...fs(tamanho), color: cor, lineHeight: 1 }}>
        {valor}
      </span>
      <span className="font-semibold text-ink" style={fs(2.3)}>
        {rotulo}
      </span>
      {nota && (
        <span className="text-ink-1" style={fs(1.8)}>
          {nota}
        </span>
      )}
    </div>
  );
}

function Itens({ itens, tamanho = 2.2 }: { itens: ReactNode[]; tamanho?: number }) {
  return (
    <ul className="flex flex-col" style={{ gap: u(1.4), paddingLeft: u(2.6), listStyle: 'disc' }}>
      {itens.map((t, k) => (
        <li key={k} className="text-ink" style={fs(tamanho)}>
          {t}
        </li>
      ))}
    </ul>
  );
}

/* ---------- slides ---------- */

function montarSlides(destaques: Destaque[], metas: Meta[]): { nome: string; corpo: ReactNode }[] {
  const mortMatriz = MORTALIDADE.find((l) => l.indicador.startsWith('Matrizes'))!;
  const mortBercario = MORTALIDADE.find((l) => l.indicador.startsWith('Cabritas de 2 a 60'))!;
  const fases = POR_FASE.filter((f) => !f.fase.startsWith('até'));

  return [
    {
      nome: 'Capa',
      corpo: (
        <div className="flex h-full w-full flex-col justify-center bg-paper" style={{ padding: `${u(6)} ${u(8)}`, gap: u(2) }}>
          <span className="font-semibold uppercase tracking-wide" style={{ ...fs(2), color: VERDE }}>
            Capril Sanri
          </span>
          <h1 className="font-bold text-ink" style={{ ...fs(9), lineHeight: 1 }}>
            Fechamento 2026
          </h1>
          <span className="text-ink-1" style={fs(2.6)}>
            Indicadores de 2024 a 2026 · dados até 30/11/2026
          </span>
          <span className="mt-auto text-ink-2" style={fs(1.5)}>
            Sistema Seabra - Pequenos Ruminantes
          </span>
        </div>
      ),
    },
    {
      nome: 'Resultados',
      corpo: (
        <Slide kicker="Resultados de 2026" titulo="O que a equipe conquistou">
          <div className="grid flex-1 grid-cols-3" style={{ gap: u(1.8) }}>
            {destaques.map((d) => (
              <div
                key={d.titulo}
                className="flex flex-col justify-center rounded-card border-2"
                style={{ borderColor: VERDE, padding: u(1.8), gap: u(0.5) }}
              >
                <span className="font-bold text-ink" style={{ ...fs(4.8), lineHeight: 1 }}>
                  {d.valor}
                </span>
                <span className="font-semibold text-ink" style={fs(1.9)}>
                  {d.titulo}
                </span>
                <span className="text-ink-1" style={fs(1.6)}>
                  {d.antes}
                </span>
              </div>
            ))}
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Matrizes',
      corpo: (
        <Slide kicker="Sanidade" titulo="Morreram menos matrizes">
          <div className="grid flex-1 items-center" style={{ gridTemplateColumns: '1.5fr 1fr', gap: u(5) }}>
            <div className="flex flex-col" style={{ gap: u(1.5) }}>
              <span className="text-ink-1" style={fs(1.8)}>
                Mortalidade de matrizes no ano (%)
              </span>
              <Barras
                max={10}
                sufixo="%"
                itens={[
                  { rotulo: '2024', valor: mortMatriz.valores[2024]!, cor: CINZA },
                  { rotulo: '2025', valor: mortMatriz.valores[2025]!, cor: CINZA },
                  { rotulo: '2026', valor: mortMatriz.valores[2026]!, cor: VERDE },
                ]}
              />
            </div>
            <Numero valor="−54%" rotulo="em relação a 2025" nota="6 matrizes em 204, contra 19 em 300. Referência americana: 7,2% ao ano." cor={VERDE} />
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Reprodução',
      corpo: (
        <Slide kicker="Reprodução" titulo="As cabras emprenharam mais cedo">
          <div className="grid flex-1 grid-cols-2 items-center" style={{ gap: u(6) }}>
            <Numero valor="322 dias" rotulo="intervalo entre partos (mediana)" nota="388 dias em 2025: 66 dias a menos. A meta da literatura é de 10 a 12 meses." cor={VERDE} />
            <Numero valor="70%" rotulo="diagnósticos de gestação positivos" nota="62% em 2025: 242 positivos em 344 diagnósticos." cor={VERDE} />
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Produção',
      corpo: (
        <Slide kicker="Produção" titulo="Multíparas: mais leite a partir de 61 DEL">
          <div className="flex flex-1 flex-col justify-center" style={{ gap: u(2.5) }}>
            {fases.map((f) => (
              <div key={f.fase} className="grid items-center" style={{ gridTemplateColumns: `${u(20)} 1fr`, gap: u(1.5) }}>
                <span className="font-semibold text-ink" style={fs(2.2)}>
                  {f.fase}
                </span>
                <Barras
                  max={3.6}
                  casas={2}
                  sufixo=" L"
                  itens={[
                    { rotulo: '2025', valor: f.multi[2025]!, cor: CINZA },
                    { rotulo: '2026', valor: f.multi[2026]!, cor: VERDE },
                  ]}
                />
              </div>
            ))}
            <span className="text-ink-1" style={fs(1.7)}>
              Litros por cabra no dia do controle, comparando a mesma fase da lactação.
            </span>
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Recria',
      corpo: (
        <Slide kicker="Recria" titulo="As cabritas chegaram mais pesadas">
          <div className="grid flex-1 items-center" style={{ gridTemplateColumns: '1.5fr 1fr', gap: u(5) }}>
            <div className="flex flex-col" style={{ gap: u(1.5) }}>
              <span className="text-ink-1" style={fs(1.8)}>
                Cabritas com 30 kg ou mais aos 8 meses, por ano de nascimento (%)
              </span>
              <Barras
                max={100}
                casas={0}
                sufixo="%"
                itens={RECRIA.map((r, k) => ({ rotulo: String(r.geracao), valor: r.pct30, cor: k === RECRIA.length - 1 ? VERDE : CINZA }))}
              />
            </div>
            <div className="flex flex-col" style={{ gap: u(3) }}>
              <Numero valor="38,6 kg" rotulo="peso à primeira cobertura" nota="35,4 kg em 2025. O recomendado é 35 kg." cor={VERDE} />
              <span className="text-ink" style={fs(2)}>
                Ganho médio de {RECRIA[RECRIA.length - 1].gmd} g/dia do nascimento aos 8 meses.
              </span>
            </div>
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Leite',
      corpo: (
        <Slide kicker="Qualidade do leite" titulo="Leite do tanque mais limpo">
          <div className="grid flex-1 grid-cols-2 items-center" style={{ gap: u(6) }}>
            <Numero
              valor={LEITE_ANO[2026].cbtAte25}
              rotulo="análises de 2026 com CBT até 25 mil UFC/mL"
              nota="Higiene da ordenha: o padrão americano é 100 mil e o limite legal, 500 mil."
              cor={VERDE}
            />
            <Numero
              valor={`${num(LEITE_ANO[2026].ccs / 1000, 2)} mi`}
              rotulo="CCS do tanque em 2026 (mediana)"
              nota={`Era ${num(LEITE_ANO[2024].ccs / 1000, 1)} milhões em 2024. A meta é ficar abaixo de 1 milhão.`}
              cor={VERDE}
            />
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Melhorar',
      corpo: (
        <Slide tom="aviso" kicker="Para 2027" titulo="Onde vamos melhorar">
          <ol className="flex flex-1 flex-col justify-center" style={{ gap: u(3), paddingLeft: u(4), listStyle: 'decimal' }}>
            <li className="font-bold text-ink" style={fs(3.4)}>
              Mortalidade no berçário
            </li>
            <li className="font-bold text-ink" style={fs(3.4)}>
              Seleção nos três primeiros controles leiteiros
            </li>
          </ol>
        </Slide>
      ),
    },
    {
      nome: 'Berçário',
      corpo: (
        <Slide tom="aviso" kicker="Ponto 1" titulo="Mortalidade no berçário: meta de 7% a 10%">
          <div className="grid flex-1 items-center" style={{ gridTemplateColumns: '1.3fr 1fr', gap: u(4) }}>
            <div className="flex flex-col" style={{ gap: u(3.2) }}>
              <span className="text-ink-1" style={fs(1.8)}>
                Cabritas mortas de 2 a 60 dias de vida (%)
              </span>
              <Barras
                max={18}
                sufixo="%"
                faixa={{ de: 7, ate: 10, rotulo: 'meta' }}
                itens={[
                  { rotulo: '2024', valor: mortBercario.valores[2024]!, cor: CINZA },
                  { rotulo: '2025', valor: mortBercario.valores[2025]!, cor: CINZA },
                  { rotulo: '2026', valor: mortBercario.valores[2026]!, cor: ESCURO },
                ]}
              />
            </div>
            <div className="flex flex-col" style={{ gap: u(1.5) }}>
              <span className="font-bold text-ink" style={fs(2.3)}>
                O que faz diferença
              </span>
              <Itens
                tamanho={2}
                itens={[
                  'Colostro nas primeiras horas, conferido em cada cabrita',
                  'Higiene de mamadeiras, baldes e bicos',
                  'Maternidade e berçário secos e ventilados, sem corrente de ar',
                  'Necropsia em todo óbito, para saber a causa',
                ]}
              />
            </div>
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Funil',
      corpo: (
        <Slide tom="aviso" kicker="Ponto 2" titulo="Funil de seleção nos três primeiros controles">
          <div className="flex items-stretch" style={{ gap: u(1) }}>
            {['1º controle', '2º controle', '3º controle'].map((c) => (
              <div
                key={c}
                className="flex flex-1 items-center justify-center rounded-card bg-paper font-bold text-ink"
                style={{ ...fs(2.4), padding: `${u(1.6)} ${u(1)}`, border: `2px solid ${ESCURO}` }}
              >
                {c}
              </div>
            ))}
            <div
              className="flex flex-1 items-center justify-center rounded-card font-bold"
              style={{ ...fs(2.4), padding: `${u(1.6)} ${u(1)}`, background: ESCURO, color: '#fff' }}
            >
              Decisão
            </div>
          </div>
          <div className="rounded-card bg-paper text-ink" style={{ ...fs(2.2), padding: `${u(1.4)} ${u(2)}` }}>
            Corte: <b>{num(FUNIL.corte.primipara, 1)} L/dia</b> na primípara e <b>{num(FUNIL.corte.multipara, 1)} L/dia</b> na multípara. Abaixo do
            corte em <b>dois controles seguidos</b>, a cabra entra na lista de descarte.
          </div>
          <div className="grid flex-1 grid-cols-3 items-center" style={{ gap: u(3) }}>
            <Numero
              tamanho={5.5}
              valor={`${FUNIL.sinalizadas}`}
              rotulo={`de ${FUNIL.lactacoes} lactações`}
              nota="ficaram abaixo do corte no começo (2024 a 2026)"
            />
            <Numero
              tamanho={5.5}
              valor={`${num(FUNIL.media3.sinalizadas, 1)} L`}
              rotulo="por dia nos três primeiros controles"
              nota={`contra ${num(FUNIL.media3.demais, 1)} L das demais`}
            />
            <Numero
              tamanho={5.5}
              valor={`${FUNIL.delUltimo} dias`}
              rotulo="em ordenha, em média"
              nota={`depois do 3º controle caíram para ${num(FUNIL.depoisDo3, 1)} L/dia`}
            />
          </div>
        </Slide>
      ),
    },
    {
      nome: 'Metas',
      corpo: (
        <Slide kicker="Para 2027" titulo="Metas">
          <table className="w-full border-collapse" style={fs(1.85)}>
            <thead>
              <tr className="border-b-2 border-rule text-left text-ink-2" style={fs(1.4)}>
                <th className="font-semibold uppercase tracking-wide" style={{ paddingBottom: u(0.6) }}>
                  Indicador
                </th>
                <th className="text-right font-semibold uppercase tracking-wide">2026</th>
                <th className="text-right font-semibold uppercase tracking-wide">Meta 2027</th>
              </tr>
            </thead>
            <tbody>
              {metas.map((m) => (
                <tr key={m.indicador} className="border-b border-rule">
                  <td className="text-ink" style={{ padding: `${u(0.7)} ${u(1)} ${u(0.7)} 0` }}>
                    {semRef(m.indicador)}
                  </td>
                  <td className="text-right text-ink-1 tabular-nums" style={{ paddingRight: u(2) }}>
                    {m.atual}
                  </td>
                  <td className="text-right font-bold tabular-nums" style={{ color: VERDE }}>
                    {m.meta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Slide>
      ),
    },
    {
      nome: 'Encerramento',
      corpo: (
        <div className="flex h-full w-full flex-col justify-center bg-paper" style={{ padding: `${u(6)} ${u(8)}`, gap: u(2) }}>
          <span className="font-semibold uppercase tracking-wide" style={{ ...fs(2), color: VERDE }}>
            Capril Sanri
          </span>
          <h2 className="font-bold text-ink" style={{ ...fs(7), lineHeight: 1.05 }}>
            Obrigado pelo trabalho de 2026
          </h2>
        </div>
      ),
    },
  ];
}

/* ---------- casca: tela cheia, teclado e controles ---------- */

export function FechamentoApresentacao({ destaques, metas, onFechar }: { destaques: Destaque[]; metas: Meta[]; onFechar: () => void }) {
  const slides = montarSlides(destaques, metas);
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
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#1c1a17] outline-none [&_li]:text-justify [&_li]:hyphens-auto [&_p]:text-justify [&_p]:hyphens-auto"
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
        <div aria-live="polite" className="h-full w-full">
          {slides[i].corpo}
        </div>
        <div className="absolute bottom-0 left-0 h-[4px] bg-[#3f5a4a] transition-all" style={{ width: `${((i + 1) / total) * 100}%` }} />
        <span className="absolute text-ink-2 tabular-nums" style={{ ...fs(1.3), right: u(2), bottom: u(1.4) }}>
          {i + 1} / {total}
        </span>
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
