'use client';

/**
 * Apresentação das Metas 2027 para a equipe: como o prêmio do semestre é
 * calculado e a meta de cada indicador. Pouco texto: cada slide mostra o
 * número de 2026, a meta de 2027 e quantos pontos ela vale.
 */
import type { ReactNode } from 'react';
import { GRUPOS, METAS, PREMIO_CHEIO, REGRA_DE_OURO, textoFaixa, type Grupo, type Meta } from '@/lib/sanri/metas-2027';
import {
  AMBAR,
  Apresentacao,
  Certo,
  Quadro,
  REGUA,
  Selo,
  TINTA,
  TINTA_1,
  TINTA_2,
  VERDE,
  VERDE_CAPA,
  VERDE_FUNDO,
  fs,
  u,
  type Slide,
} from './slides';

const COR_GRUPO: Record<Grupo, string> = {
  Crias: '#7a5212',
  Recria: '#a9824a',
  'Matrizes e reprodução': '#3f5a4a',
  'Leite do tanque': '#6f8f7b',
  Produção: '#4a423a',
};

/** Itens de cada grupo em poucas palavras, para o slide dos 100 pontos. */
const RESUMO_GRUPO: Record<Grupo, string> = {
  Crias: 'berçário · colostro · desmama',
  Recria: '30 kg aos 8 meses',
  'Matrizes e reprodução': 'mortalidade de matrizes · prenhez',
  'Leite do tanque': 'CBT · CCS',
  Produção: 'leite das multíparas',
};

/** Nome curto de cada meta, para a tabela do resumo. */
const CURTO: Record<string, string> = {
  bercario: 'Mortalidade no berçário',
  brix: 'Brix do colostro',
  desmama: 'Pesagem na desmama',
  recria: '30 kg aos 8 meses',
  matrizes: 'Mortalidade de matrizes',
  prenhez: 'Prenhez na monta',
  cbt: 'CBT acima de 25 mil',
  ccs: 'CCS do tanque',
  producao: 'Leite das multíparas',
};
const faixaCurta = (m: Meta, limite: number) => (m.id === 'cbt' ? (limite === 0 ? 'nenhuma' : `no máximo ${limite}`) : textoFaixa(m, limite));

const meta = (id: string) => METAS.find((m) => m.id === id)!;
const pontosGrupo = (g: Grupo) => METAS.filter((m) => m.grupo === g).reduce((s, m) => s + m.pontos, 0);
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** Valor de 2026 nos dois semestres, ou um texto fixo. */
function hoje2026(m: Meta): [string, string] {
  const f = m.id === 'cbt' ? (v: number) => (v === 0 ? 'nenhuma' : String(v)) : m.fmt;
  const [a, b] = [m.historico[4], m.historico[5]];
  return [a == null ? '—' : f(a), b == null ? '—' : f(b)];
}

function metaTexto(m: Meta): [string, string] | string {
  if (m.id === 'cbt') return 'nenhuma';
  const a = textoFaixa(m, m.s1.cheio);
  const b = textoFaixa(m, m.s2.cheio);
  return a === b ? a : [a, b];
}

function DoisSemestres({ v, tamanho, cor, peso = 700 }: { v: [string, string] | string; tamanho: number; cor: string; peso?: number }) {
  if (typeof v === 'string')
    return (
      <span className="whitespace-nowrap" style={{ ...fs(tamanho, 1.05), color: cor, fontWeight: peso }}>
        {v}
      </span>
    );
  return (
    <span className="flex flex-col" style={{ gap: u(0.5) }}>
      {v.map((t, k) => (
        <span key={k} className="flex items-baseline whitespace-nowrap" style={{ gap: u(0.8) }}>
          <span className="font-semibold" style={{ ...fs(1.5, 1), color: TINTA_2, width: u(4.4) }}>
            {k + 1}º sem
          </span>
          <span style={{ ...fs(tamanho, 1.05), color: cor, fontWeight: peso }}>{t}</span>
        </span>
      ))}
    </span>
  );
}

/** Uma meta: nome, 2026, meta de 2027 e os pontos. */
function LinhasDeMeta({ itens, notas = {} }: { itens: Meta[]; notas?: Record<string, string> }) {
  const col = `minmax(0, 1fr) ${u(19)} ${u(3)} ${u(27)} ${u(10)}`;
  return (
    <div className="grid" style={{ gridTemplateColumns: col, columnGap: u(1.4) }}>
      {['', '2026', '', 'Meta 2027', 'Pontos'].map((t, k) => (
        <span
          key={k}
          className="font-bold uppercase"
          style={{ ...fs(1.45, 1), letterSpacing: '0.12em', color: k === 3 ? VERDE : TINTA_2, paddingBottom: u(1), textAlign: k === 4 ? 'center' : 'left' }}
        >
          {t}
        </span>
      ))}
      {itens.map((m) => {
        const celula = { borderTop: `${u(0.15)} solid ${REGUA}`, padding: `${u(1.7)} 0`, display: 'flex', alignItems: 'center' } as const;
        return (
          <div key={m.id} className="contents">
            <span className="flex flex-col justify-center" style={{ ...celula, gap: u(0.5), alignItems: 'flex-start' }}>
              <span className="font-bold" style={{ ...fs(2.7, 1.1), color: TINTA }}>
                {m.item}
              </span>
              {notas[m.id] && (
                <span className="font-semibold" style={{ ...fs(1.7, 1.15), color: TINTA_2 }}>
                  {notas[m.id]}
                </span>
              )}
            </span>
            <span style={celula}>
              <DoisSemestres v={hoje2026(m)} tamanho={2.5} cor={TINTA_1} peso={600} />
            </span>
            <span aria-hidden className="font-bold" style={{ ...celula, ...fs(2.6, 1), color: VERDE }}>
              →
            </span>
            <span style={celula}>
              <DoisSemestres v={metaTexto(m)} tamanho={2.9} cor={VERDE} />
            </span>
            <span style={{ ...celula, justifyContent: 'center' }}>
              <span className="grid place-items-center font-bold" style={{ ...fs(2.4, 1), width: u(7.4), height: u(4.6), borderRadius: 999, background: VERDE_FUNDO, color: VERDE }}>
                {m.pontos}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Passo({ numero, titulo, children }: { numero: string; titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col" style={{ gap: u(1.2), background: '#ffffff', border: `${u(0.18)} solid ${REGUA}`, borderRadius: u(1.4), padding: u(2.4) }}>
      <span className="font-bold" style={{ ...fs(6.4, 1), letterSpacing: '-0.03em', color: VERDE }}>
        {numero}
      </span>
      <span className="font-bold" style={{ ...fs(2.6, 1.15), color: TINTA }}>
        {titulo}
      </span>
      {children}
    </div>
  );
}

function montarSlides(): Slide[] {
  const bercario = meta('bercario');
  const regra = REGRA_DE_OURO.partosEmDia['2026 · 2º'];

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
              Metas
              <br />
              <span style={{ color: '#a9c7b3' }}>2027</span>
            </h1>
            <span style={{ ...fs(2.9, 1.2), color: 'rgb(255 255 255 / 0.86)' }}>Prêmio por semestre para a equipe</span>
          </div>
          <span className="relative" style={{ ...fs(1.6, 1), color: 'rgb(255 255 255 / 0.6)' }}>
            Sistema Seabra - Pequenos Ruminantes
          </span>
        </div>
      ),
    },
    {
      nome: 'Como funciona',
      corpo: (
        <Quadro area="Prêmio por semestre" titulo="Como funciona">
          <div className="flex flex-col" style={{ gap: u(2.6) }}>
            <div className="grid grid-cols-3" style={{ gap: u(1.8) }}>
              <Passo numero="100" titulo="pontos em jogo a cada semestre" />
              <Passo numero="= %" titulo={PREMIO_CHEIO ? `dos pontos = % do prêmio de ${reais(PREMIO_CHEIO)}` : 'dos pontos = % do prêmio'} />
              <Passo numero="1" titulo="resultado para toda a equipe" />
            </div>
            <div className="grid grid-cols-2" style={{ gap: u(1.8) }}>
              {[
                ['Janeiro a junho', 'resultado em julho'],
                ['Julho a dezembro', 'resultado em janeiro'],
              ].map(([periodo, quando]) => (
                <div key={periodo} className="flex items-center justify-between" style={{ background: VERDE_FUNDO, borderRadius: u(1.4), padding: `${u(1.8)} ${u(2.4)}` }}>
                  <span className="font-bold" style={{ ...fs(2.6, 1.1), color: TINTA }}>
                    {periodo}
                  </span>
                  <span className="font-bold" style={{ ...fs(2.4, 1.1), color: VERDE }}>
                    {quando}
                  </span>
                </div>
              ))}
            </div>
            <span className="flex items-center font-bold" style={{ ...fs(2.4, 1.1), gap: u(1.2), color: TINTA }}>
              <Certo tamanho={3.4} />O 14º salário continua
            </span>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Os 100 pontos',
      corpo: (
        <Quadro area="Prêmio por semestre" titulo="Onde estão os 100 pontos">
          <div className="flex flex-col" style={{ gap: u(2.4) }}>
            <div className="flex overflow-hidden" style={{ height: u(8.5), borderRadius: u(1.4), gap: u(0.4) }}>
              {GRUPOS.map((g) => (
                <div
                  key={g}
                  className="sl-cresce-x grid place-items-center font-bold"
                  style={{ flex: pontosGrupo(g), background: COR_GRUPO[g], color: '#ffffff', ...fs(4.6, 1) }}
                >
                  {pontosGrupo(g)}
                </div>
              ))}
            </div>
            <div className="grid items-center" style={{ gridTemplateColumns: `${u(1.8)} ${u(5)} ${u(27)} minmax(0, 1fr)`, columnGap: u(1.4) }}>
              {GRUPOS.map((g) => (
                <div key={g} className="contents">
                  <i aria-hidden style={{ width: u(1.8), height: u(1.8), borderRadius: u(0.4), background: COR_GRUPO[g] }} />
                  <span className="text-right font-bold tabular-nums" style={{ ...fs(2.6, 1), color: TINTA, padding: `${u(0.85)} 0` }}>
                    {pontosGrupo(g)}
                  </span>
                  <span className="font-bold" style={{ ...fs(2.4, 1.1), color: TINTA }}>
                    {g}
                  </span>
                  <span className="truncate font-semibold" style={{ ...fs(2.1, 1.1), color: TINTA_2 }}>
                    {RESUMO_GRUPO[g]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Crias',
      corpo: (
        <Quadro area={`Crias · ${pontosGrupo('Crias')} pontos`} titulo="Cabritas vivas, pesadas e com colostro">
          <LinhasDeMeta itens={METAS.filter((m) => m.grupo === 'Crias')} notas={{ brix: 'em todo parto', desmama: 'entre 45 e 90 dias' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Recria',
      corpo: (
        <Quadro area={`Recria · ${pontosGrupo('Recria')} pontos`} titulo="Cabritas prontas para a cobertura">
          <div className="flex flex-col" style={{ gap: u(2.4) }}>
            <LinhasDeMeta itens={METAS.filter((m) => m.grupo === 'Recria')} notas={{ recria: 'pesadas entre 7 e 9 meses' }} />
            <span>
              <Selo tom="neutro">A cabrita que não for pesada conta como abaixo de 30 kg</Selo>
            </span>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Matrizes e reprodução',
      corpo: (
        <Quadro area={`Matrizes e reprodução · ${pontosGrupo('Matrizes e reprodução')} pontos`} titulo="Cabras vivas e prenhes">
          <LinhasDeMeta itens={METAS.filter((m) => m.grupo === 'Matrizes e reprodução')} notas={{ prenhez: 'diagnóstico de gestação' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Leite do tanque',
      corpo: (
        <Quadro area={`Leite do tanque · ${pontosGrupo('Leite do tanque')} pontos`} titulo="Higiene da ordenha e saúde do úbere">
          <LinhasDeMeta itens={METAS.filter((m) => m.grupo === 'Leite do tanque')} notas={{ cbt: 'análises acima de 25 mil', ccs: 'mediana das análises' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Produção',
      corpo: (
        <Quadro area={`Produção · ${pontosGrupo('Produção')} pontos`} titulo="Leite por cabra no controle">
          <LinhasDeMeta itens={METAS.filter((m) => m.grupo === 'Produção')} notas={{ producao: '2ª lactação ou mais' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Meta e meia meta',
      corpo: (
        <Quadro area="Exemplo · berçário no 2º semestre" titulo="Meta cheia, meia meta">
          <div className="flex flex-col" style={{ gap: u(1.6) }}>
            {(
              [
                [`até ${bercario.fmt(bercario.s2.cheio)}`, `${bercario.pontos} pontos`, VERDE, '#ffffff'],
                [`até ${bercario.fmt(bercario.s2.metade)}`, `${bercario.pontos / 2} pontos`.replace('.', ','), '#cfe0d4', TINTA],
                [`acima de ${bercario.fmt(bercario.s2.metade)}`, 'zero', '#eeece7', TINTA_1],
              ] as const
            ).map(([faixa, vale, fundo, cor]) => (
              <div key={faixa} className="flex items-center justify-between" style={{ background: fundo, color: cor, borderRadius: u(1.4), padding: `${u(2.2)} ${u(3)}` }}>
                <span className="font-bold" style={fs(3.6, 1)}>
                  {faixa}
                </span>
                <span className="font-bold" style={fs(3.6, 1)}>
                  {vale}
                </span>
              </div>
            ))}
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Regra de ouro',
      corpo: (
        <Quadro tom="atencao" area="Regra de ouro" titulo="Tudo lançado no sistema">
          <div className="grid items-stretch" style={{ gridTemplateColumns: '1fr 1fr', gap: u(2) }}>
            {[
              ['Parto e óbito', 'no sistema em até 2 dias', `hoje: ${regra} dos partos`],
              ['Contagem do rebanho', 'no fim do semestre, igual ao sistema', 'animal sumido conta como morto'],
            ].map(([t, regraTxt, obs]) => (
              <div key={t} className="flex flex-col justify-between" style={{ background: '#ffffff', borderRadius: u(1.4), padding: u(2.6), gap: u(1.6) }}>
                <span className="font-bold" style={{ ...fs(3.8, 1.05), letterSpacing: '-0.015em', color: TINTA }}>
                  {t}
                </span>
                <span className="font-bold" style={{ ...fs(2.6, 1.15), color: AMBAR }}>
                  {regraTxt}
                </span>
                <span className="font-semibold" style={{ ...fs(1.9, 1.2), color: TINTA_2 }}>
                  {obs}
                </span>
              </div>
            ))}
          </div>
          <span className="font-bold" style={{ ...fs(2.6, 1.15), color: TINTA, marginTop: u(2.4) }}>
            Sem isso, os pontos de mortalidade não valem no semestre.
          </span>
        </Quadro>
      ),
    },
    {
      nome: 'Resumo',
      corpo: (
        <Quadro area="Metas 2027" titulo="Resumo">
          <div className="grid whitespace-nowrap" style={{ gridTemplateColumns: `minmax(0, 1fr) ${u(20)} ${u(20)} ${u(8)}`, columnGap: u(1.4) }}>
            {['', '1º semestre', '2º semestre', 'Pontos'].map((t, k) => (
              <span
                key={k}
                className="font-bold uppercase"
                style={{ ...fs(1.4, 1), letterSpacing: '0.12em', color: k === 0 ? TINTA_2 : VERDE, paddingBottom: u(0.7), textAlign: k === 3 ? 'right' : 'left' }}
              >
                {t}
              </span>
            ))}
            {METAS.map((m) => {
              const c = { ...fs(1.9, 1.1), padding: `${u(0.5)} 0`, borderTop: `${u(0.15)} solid ${REGUA}` };
              return (
                <div key={m.id} className="contents">
                  <span className="flex items-center font-semibold" style={{ ...c, gap: u(0.9), color: TINTA }}>
                    <i aria-hidden style={{ width: u(1.2), height: u(1.2), borderRadius: 99, background: COR_GRUPO[m.grupo], flexShrink: 0 }} />
                    {CURTO[m.id] ?? m.item}
                  </span>
                  <span className="font-bold" style={{ ...c, color: VERDE }}>
                    {faixaCurta(m, m.s1.cheio)}
                  </span>
                  <span className="font-bold" style={{ ...c, color: VERDE }}>
                    {faixaCurta(m, m.s2.cheio)}
                  </span>
                  <span className="text-right font-bold" style={{ ...c, color: TINTA }}>
                    {m.pontos}
                  </span>
                </div>
              );
            })}
            <span className="font-bold" style={{ ...fs(2.1, 1), paddingTop: u(0.6), borderTop: `${u(0.25)} solid ${TINTA}`, color: TINTA }}>
              Total
            </span>
            <span style={{ borderTop: `${u(0.25)} solid ${TINTA}` }} />
            <span style={{ borderTop: `${u(0.25)} solid ${TINTA}` }} />
            <span className="text-right font-bold" style={{ ...fs(2.1, 1), paddingTop: u(0.6), borderTop: `${u(0.25)} solid ${TINTA}`, color: TINTA }}>
              {METAS.reduce((s, m) => s + m.pontos, 0)}
            </span>
          </div>
        </Quadro>
      ),
    },
  ];
}

export function MetasApresentacao({ onFechar }: { onFechar: () => void }) {
  return <Apresentacao slides={montarSlides()} rotulo="Apresentação das Metas 2027" rodape="Capril Sanri · Metas 2027" onFechar={onFechar} />;
}

