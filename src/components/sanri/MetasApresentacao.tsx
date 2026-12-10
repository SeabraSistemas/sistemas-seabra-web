'use client';

/**
 * Apresentação das Metas 2027 para a equipe: quanto vale cada meta (R$ 25,
 * R$ 50 ou R$ 75 por pessoa no semestre) e as três faixas de cada indicador.
 * Pouco texto: cada slide mostra o número de 2026 e as faixas de 2027. O ano
 * de 2026 não aparece em R$ (o prêmio deste ano é um valor fixo).
 */
import type { ReactNode } from 'react';
import {
  GRUPOS_CAMPO,
  METAS,
  METAS_CAMPO,
  METAS_ESCRITORIO,
  REGRA_DE_OURO,
  TOTAL_CAMPO,
  VALORES,
  limiteCurto,
  mesmaFaixa,
  type Grupo,
  type Meta,
} from '@/lib/sanri/metas-2027';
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

const VERDE_MEIO = '#5d7d68';
/** Cor de cada faixa: R$ 25, R$ 50, R$ 75. */
const COR_FAIXA = [AMBAR, VERDE_MEIO, VERDE] as const;

const COR_GRUPO: Record<Grupo, string> = {
  Crias: '#7a5212',
  Recria: '#a9824a',
  'Matrizes e reprodução': '#3f5a4a',
  Leite: '#6f8f7b',
  Produção: '#4a423a',
  Instalações: '#8a7f72',
  Escritório: '#b3ab9e',
};

/** Nome curto de cada meta, para a tabela do resumo. */
const CURTO: Record<string, string> = {
  bercario: 'Mortalidade de 2 a 60 dias',
  cria_61_180: 'Mortalidade de 61 a 180 dias',
  ganho_desmame: 'Ganho de peso até o desmame',
  recria_30kg: '30 kg aos 8 meses',
  matrizes: 'Mortalidade de matrizes',
  prenhez_ia: 'Prenhez na inseminação',
  ccs_individual: 'Cabras com CCS até 1 milhão',
  cbt: 'CBT acima de 25 mil',
  producao: 'Leite das multíparas',
  limpeza: 'Limpeza e organização',
};

const meta = (id: string) => METAS.find((m) => m.id === id)!;
const doGrupo = (g: Grupo) => METAS_CAMPO.filter((m) => m.grupo === g);
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const ateGrupo = (...g: Grupo[]) => reais(g.reduce((s, x) => s + doGrupo(x).length, 0) * VALORES[2]);

/** Valor de 2026 em poucas letras (o slide não tem espaço para "nenhuma acima"). */
function valor2026(m: Meta, v: number | null): string {
  if (v == null) return '—';
  if (m.unidade === 'contagem') return v === 0 ? 'nenhuma' : `${v} acima`;
  if (m.unidade === 'pct') return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  if (m.unidade === 'g_dia') return `${v} g/dia`;
  if (m.unidade === 'litros') return `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`;
  return String(v);
}

/** Dois valores, um por semestre, com "1º" e "2º" na frente. */
function PorSemestre({ v, tamanho, cor, peso = 700 }: { v: [string, string]; tamanho: number; cor: string; peso?: number }) {
  return (
    <span className="flex flex-col" style={{ gap: u(0.45) }}>
      {v.map((t, k) => (
        <span key={k} className="flex items-baseline whitespace-nowrap" style={{ gap: u(0.6) }}>
          <span className="font-semibold" style={{ ...fs(1.35, 1), color: TINTA_2, width: u(2.2) }}>
            {k + 1}º
          </span>
          <span style={{ ...fs(tamanho, 1.05), color: cor, fontWeight: peso }}>{t}</span>
        </span>
      ))}
    </span>
  );
}

/** Uma meta por linha: nome, 2026 e as três faixas. */
function LinhasDeMeta({ itens, notas = {} }: { itens: Meta[]; notas?: Record<string, string> }) {
  const col = `minmax(0, 1fr) ${u(14)} ${u(15)} ${u(15)} ${u(15)}`;
  return (
    <div className="grid" style={{ gridTemplateColumns: col, columnGap: u(1.3) }}>
      {['', '2026', ...VALORES.map(reais)].map((t, k) => (
        <span
          key={k}
          className="font-bold uppercase"
          style={{ ...fs(1.45, 1), letterSpacing: '0.12em', color: k < 2 ? TINTA_2 : COR_FAIXA[k - 2], paddingBottom: u(1) }}
        >
          {t}
        </span>
      ))}
      {itens.map((m) => {
        const celula = { borderTop: `${u(0.15)} solid ${REGUA}`, padding: `${u(1.5)} 0`, display: 'flex', alignItems: 'center' } as const;
        return (
          <div key={m.id} className="contents">
            <span className="flex flex-col justify-center" style={{ ...celula, gap: u(0.5), alignItems: 'flex-start' }}>
              <span className="font-bold" style={{ ...fs(2.5, 1.1), color: TINTA }}>
                {m.item}
              </span>
              {notas[m.id] && (
                <span className="font-semibold" style={{ ...fs(1.6, 1.15), color: TINTA_2 }}>
                  {notas[m.id]}
                </span>
              )}
            </span>
            <span style={celula}>
              <PorSemestre v={[valor2026(m, m.historico[4]), valor2026(m, m.historico[5])]} tamanho={2.1} cor={TINTA_1} peso={600} />
            </span>
            {([0, 1, 2] as const).map((k) => (
              <span key={k} style={celula}>
                {mesmaFaixa(m, k) ? (
                  <span className="whitespace-nowrap font-bold" style={{ ...fs(2.35, 1.05), color: COR_FAIXA[k] }}>
                    {limiteCurto(m, m.faixas.s1[k])}
                  </span>
                ) : (
                  <PorSemestre v={[limiteCurto(m, m.faixas.s1[k]), limiteCurto(m, m.faixas.s2[k])]} tamanho={2.1} cor={COR_FAIXA[k]} />
                )}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** `caixa` = altura reservada para o número (em u), para os títulos dos cartões ficarem alinhados mesmo com números de tamanhos diferentes. */
function Passo({ numero, titulo, tamanho = 6.4, caixa, children }: { numero: string; titulo: string; tamanho?: number; caixa?: number; children?: ReactNode }) {
  return (
    <div className="flex flex-col" style={{ gap: u(1.2), background: '#ffffff', border: `${u(0.18)} solid ${REGUA}`, borderRadius: u(1.4), padding: u(2.4) }}>
      <span className="flex items-end whitespace-nowrap font-bold" style={{ ...fs(tamanho, 1), minHeight: u(caixa ?? tamanho), letterSpacing: '-0.03em', color: VERDE }}>
        {numero}
      </span>
      <span className="font-bold" style={{ ...fs(2.4, 1.15), color: TINTA }}>
        {titulo}
      </span>
      {children}
    </div>
  );
}

/** Exemplo da mensagem do robô no grupo. Sem emoji: o grupo da Sanri recebe texto puro desde 15/10/2026. */
const MENSAGEM_EXEMPLO = [
  '*Metas 2027 · 1º semestre*',
  'Parcial até 28/02',
  '',
  '*Regra de ouro: cumprida*',
  'Partos em até 2 dias: 92% (23 de 25)',
  'Óbitos em até 2 dias: 100% (4 de 4)',
  '',
  'Mortalidade de 2 a 60 dias: 6,5% · R$ 75',
  'Ganho de peso até o desmame: 138 g/dia · R$ 25',
  'Cabritas com 30 kg aos 8 meses: 70% · abaixo da meta',
  'Cabras com CCS até 1 milhão: sem dado ainda',
  '',
  '*Prêmio parcial por pessoa: R$ 425 de R$ 600 possíveis*',
];

function MensagemWhatsapp() {
  return (
    <div className="flex flex-col" style={{ background: '#efeae2', borderRadius: u(1.6), padding: u(1.6) }}>
      <div
        className="flex flex-col"
        style={{ background: '#ffffff', borderRadius: u(1.1), padding: `${u(1.5)} ${u(1.8)}`, boxShadow: `0 ${u(0.15)} ${u(0.3)} rgb(0 0 0 / 0.12)`, fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }}
      >
        {MENSAGEM_EXEMPLO.map((linha, k) => {
          if (!linha) return <span key={k} style={{ height: u(0.85) }} />;
          const negrito = linha.startsWith('*') && linha.endsWith('*');
          return (
            <span key={k} className="whitespace-nowrap" style={{ ...fs(1.32, 1.35), color: '#111b21', fontWeight: negrito ? 700 : 400 }}>
              {negrito ? linha.slice(1, -1) : linha}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function montarSlides(): Slide[] {
  const bercario = meta('bercario');
  const [b25, b50, b75] = bercario.faixas.s2;
  const pctTxt = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  const partosHoje = REGRA_DE_OURO.partosEmDia['2026 · 2º'].split(' ')[0];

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
          <div className="flex flex-col" style={{ gap: u(2.4) }}>
            <div className="grid grid-cols-3" style={{ gap: u(1.8) }}>
              <Passo numero="R$ 25 · 50 · 75" titulo="por meta, conforme a faixa atingida" tamanho={3.5} caixa={5.6} />
              <Passo numero={String(METAS_CAMPO.length)} titulo="metas da equipe de campo" tamanho={5.6} />
              <Passo numero={reais(TOTAL_CAMPO)} titulo="por pessoa no semestre, no máximo" tamanho={5.6} />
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
            <div className="flex flex-wrap items-center" style={{ gap: `${u(1.2)} ${u(4)}` }}>
              <span className="flex items-center font-bold" style={{ ...fs(2.4, 1.1), gap: u(1.2), color: TINTA }}>
                <Certo tamanho={3.4} />O mesmo valor para toda a equipe
              </span>
              <span className="flex items-center font-bold" style={{ ...fs(2.4, 1.1), gap: u(1.2), color: TINTA }}>
                <Certo tamanho={3.4} />O 14º salário continua
              </span>
            </div>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'As três faixas',
      corpo: (
        <Quadro area="Exemplo · mortalidade de 2 a 60 dias no 2º semestre" titulo="Três números escritos em cada meta">
          <div className="flex flex-col" style={{ gap: u(1.3) }}>
            {(
              [
                [`até ${pctTxt(b75)}`, reais(VALORES[2]), VERDE, '#ffffff'],
                [`até ${pctTxt(b50)}`, reais(VALORES[1]), '#cfe0d4', TINTA],
                [`até ${pctTxt(b25)}`, reais(VALORES[0]), '#f0dfb6', AMBAR],
                [`acima de ${pctTxt(b25)}`, reais(0), '#eeece7', TINTA_1],
              ] as const
            ).map(([faixa, vale, fundo, cor]) => (
              <div key={faixa} className="flex items-center justify-between" style={{ background: fundo, color: cor, borderRadius: u(1.4), padding: `${u(1.8)} ${u(3)}` }}>
                <span className="font-bold" style={fs(3.3, 1)}>
                  {faixa}
                </span>
                <span className="font-bold" style={fs(3.3, 1)}>
                  {vale}
                </span>
              </div>
            ))}
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Baias',
      corpo: (
        <Quadro tom="atencao" area="Conferência das baias" titulo="Cada animal na baia certa">
          <div className="grid items-stretch" style={{ gridTemplateColumns: '1fr 1fr', gap: u(2) }}>
            {[
              ['Trocou de baia', 'lança no sistema', 'a Késia confere uma vez por mês'],
              ['Achou erro', 'sem prêmio naquele mês', 'os outros meses continuam valendo'],
            ].map(([t, regraTxt, obs]) => (
              <div key={t} className="flex flex-col justify-between" style={{ background: '#ffffff', borderRadius: u(1.4), padding: u(2.4), gap: u(1.4) }}>
                <span className="font-bold" style={{ ...fs(3.6, 1.05), letterSpacing: '-0.015em', color: TINTA }}>
                  {t}
                </span>
                <span className="font-bold" style={{ ...fs(2.5, 1.15), color: AMBAR }}>
                  {regraTxt}
                </span>
                <span className="font-semibold" style={{ ...fs(1.9, 1.2), color: TINTA_2 }}>
                  {obs}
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
              ['Parto e óbito', `no sistema em até 2 dias, em ${REGRA_DE_OURO.minimoEmDia}% dos casos`, `hoje: ${partosHoje} dos partos`],
              ['Contagem do rebanho', 'no fim do semestre, igual ao sistema', 'animal sumido conta como morto'],
            ].map(([t, regraTxt, obs]) => (
              <div key={t} className="flex flex-col justify-between" style={{ background: '#ffffff', borderRadius: u(1.4), padding: u(2.4), gap: u(1.4) }}>
                <span className="font-bold" style={{ ...fs(3.6, 1.05), letterSpacing: '-0.015em', color: TINTA }}>
                  {t}
                </span>
                <span className="font-bold" style={{ ...fs(2.5, 1.15), color: AMBAR }}>
                  {regraTxt}
                </span>
                <span className="font-semibold" style={{ ...fs(1.9, 1.2), color: TINTA_2 }}>
                  {obs}
                </span>
              </div>
            ))}
          </div>
          <span className="font-bold" style={{ ...fs(2.6, 1.15), color: TINTA, marginTop: u(2.2) }}>
            Sem isso, as três metas de mortalidade ficam sem prêmio no semestre.
          </span>
          <span className="font-semibold" style={{ ...fs(2, 1.15), color: TINTA_2, marginTop: u(0.8) }}>
            Quem lança partos e óbitos é a equipe de campo.
          </span>
        </Quadro>
      ),
    },
    {
      nome: 'Crias',
      corpo: (
        <Quadro area={`Crias · até ${ateGrupo('Crias')}`} titulo="Cabritas vivas e crescendo">
          <LinhasDeMeta itens={doGrupo('Crias')} notas={{ bercario: 'regra de ouro', cria_61_180: 'regra de ouro', ganho_desmame: 'pesagem semanal · desmame no peso combinado' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Recria',
      corpo: (
        <Quadro area={`Recria · até ${ateGrupo('Recria')}`} titulo="Cabritas prontas para a cobertura">
          <div className="flex flex-col" style={{ gap: u(2.4) }}>
            <LinhasDeMeta itens={doGrupo('Recria')} notas={{ recria_30kg: 'pesadas entre 7 e 9 meses' }} />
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
        <Quadro area={`Matrizes e reprodução · até ${ateGrupo('Matrizes e reprodução')}`} titulo="Cabras vivas e prenhes">
          <LinhasDeMeta itens={doGrupo('Matrizes e reprodução')} notas={{ matrizes: 'regra de ouro', prenhez_ia: 'diagnóstico de 25 a 100 dias depois da IA' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Leite',
      corpo: (
        <Quadro area={`Leite · até ${ateGrupo('Leite')}`} titulo="Saúde do úbere e higiene da ordenha">
          <LinhasDeMeta itens={doGrupo('Leite')} notas={{ ccs_individual: 'CCS individual · 3 análises por semestre, a cada 2 meses', cbt: 'análises acima de 25 mil · uma por mês' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Produção e instalações',
      corpo: (
        <Quadro area={`Produção · Instalações · até ${ateGrupo('Produção', 'Instalações')}`} titulo="Leite no controle e capril em ordem">
          <LinhasDeMeta itens={[...doGrupo('Produção'), ...doGrupo('Instalações')]} notas={{ producao: '2ª lactação ou mais', limpeza: 'nota da vistoria · quesitos a definir pela Maria' }} />
        </Quadro>
      ),
    },
    {
      nome: 'Escritório',
      corpo: (
        <Quadro area="Escritório · Kesia" titulo="Três metas, critérios a definir">
          <div className="flex flex-col" style={{ gap: u(2.4) }}>
            <div className="grid grid-cols-3" style={{ gap: u(1.8) }}>
              {METAS_ESCRITORIO.map((m) => (
                <div key={m.id} className="flex flex-col justify-between" style={{ gap: u(1.6), background: '#ffffff', border: `${u(0.18)} solid ${REGUA}`, borderRadius: u(1.4), padding: u(2.4), minHeight: u(18) }}>
                  <span className="font-bold" style={{ ...fs(2.6, 1.15), color: TINTA }}>
                    {m.item}
                  </span>
                  <span className="flex flex-col" style={{ gap: u(0.6) }}>
                    <span className="font-bold" style={{ ...fs(2.2, 1.1), color: VERDE }}>
                      R$ 25 · R$ 50 · R$ 75
                    </span>
                    <span className="font-semibold" style={{ ...fs(1.7, 1.15), color: TINTA_2 }}>
                      critério a definir pela Maria
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <span>
              <Selo tom="neutro">Partos e óbitos no sistema ficam com a equipe de campo</Selo>
            </span>
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Resumo',
      corpo: (
        <Quadro area="Resumo · faixa de R$ 75" titulo={`Até ${reais(TOTAL_CAMPO)} por pessoa no semestre`}>
          <div className="grid whitespace-nowrap" style={{ gridTemplateColumns: `minmax(0, 1fr) ${u(20)} ${u(20)}`, columnGap: u(1.4) }}>
            {['', '1º semestre', '2º semestre'].map((t, k) => (
              <span
                key={k}
                className="font-bold uppercase"
                style={{ ...fs(1.4, 1), letterSpacing: '0.12em', color: k === 0 ? TINTA_2 : VERDE, paddingBottom: u(0.7) }}
              >
                {t}
              </span>
            ))}
            {METAS_CAMPO.map((m) => {
              const c = { ...fs(1.85, 1.1), padding: `${u(0.5)} 0`, borderTop: `${u(0.15)} solid ${REGUA}` };
              return (
                <div key={m.id} className="contents">
                  <span className="flex items-center font-semibold" style={{ ...c, gap: u(0.9), color: TINTA }}>
                    <i aria-hidden style={{ width: u(1.2), height: u(1.2), borderRadius: 99, background: COR_GRUPO[m.grupo], flexShrink: 0 }} />
                    {CURTO[m.id] ?? m.item}
                  </span>
                  <span className="font-bold" style={{ ...c, color: VERDE }}>
                    {limiteCurto(m, m.faixas.s1[2])}
                  </span>
                  <span className="font-bold" style={{ ...c, color: VERDE }}>
                    {limiteCurto(m, m.faixas.s2[2])}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center" style={{ gap: `${u(0.8)} ${u(3)}`, marginTop: u(1.4) }}>
            {GRUPOS_CAMPO.map((g) => (
              <span key={g} className="flex items-center font-semibold" style={{ ...fs(1.5, 1), gap: u(0.7), color: TINTA_2 }}>
                <i aria-hidden style={{ width: u(1.1), height: u(1.1), borderRadius: 99, background: COR_GRUPO[g] }} />
                {g}
              </span>
            ))}
          </div>
        </Quadro>
      ),
    },
    {
      nome: 'Como o resultado chega',
      corpo: (
        <Quadro area="Resultado automático" titulo="Como o resultado chega">
          <div className="grid items-center" style={{ gridTemplateColumns: `minmax(0, 1fr) ${u(46)}`, gap: u(2.6) }}>
            <div className="flex flex-col" style={{ gap: u(1.4) }}>
              {[
                ['Painel', 'em tempo real, no site'],
                ['WhatsApp', 'resumo no grupo todo dia 1º e o resultado no fim do semestre'],
                ['E-mail', 'o mesmo resumo, na mesma data'],
              ].map(([t, d]) => (
                <div key={t} className="flex flex-col" style={{ gap: u(0.5), background: '#ffffff', border: `${u(0.18)} solid ${REGUA}`, borderRadius: u(1.4), padding: `${u(1.5)} ${u(2)}` }}>
                  <span className="font-bold" style={{ ...fs(2.6, 1.1), color: TINTA }}>
                    {t}
                  </span>
                  <span className="font-semibold" style={{ ...fs(1.8, 1.2), color: TINTA_1 }}>
                    {d}
                  </span>
                </div>
              ))}
              <span>
                <Selo tom="neutro">A escolha do canal fica com a Maria</Selo>
              </span>
            </div>
            <MensagemWhatsapp />
          </div>
        </Quadro>
      ),
    },
  ];
}

export function MetasApresentacao({ onFechar }: { onFechar: () => void }) {
  return <Apresentacao slides={montarSlides()} rotulo="Apresentação das Metas 2027" rodape="Capril Sanri · Metas 2027" onFechar={onFechar} />;
}
