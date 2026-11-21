import { exigirSessao } from '@/lib/fi-fcg/sessao';
import { TODAS_REFERENCIAS, CITADAS } from '@/lib/fi-fcg/relatorio/referencias';
import { AbrirReferencias } from '@/components/fi-fcg/relatorio/AbrirReferencias';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Diagnóstico do rebanho' };

type Id = (typeof CITADAS)[number];

/** Citação curta: [R29 p.141; N8 p.1407]. */
function F({ c }: { c: [Id, string?][] }) {
  return (
    <span className="whitespace-nowrap text-muted-foreground">
      {' ['}
      {c.map(([id, p], i) => (
        <span key={`${id}-${i}`}>
          {i > 0 && '; '}
          <a href={`#ref-${id}`} className="underline underline-offset-2 hover:text-foreground">
            {id}
          </a>
          {p ? ` ${p}` : ''}
        </span>
      ))}
      {']'}
    </span>
  );
}

function Secao({ n, titulo, children }: { n: string; titulo: string; children: React.ReactNode }) {
  return (
    <section id={`s${n}`} className="scroll-mt-4 space-y-3">
      <h2 className="text-lg font-semibold">
        <span className="mr-2 tabular-nums text-muted-foreground">{n}.</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Tabela({ cab, linhas, destaque }: { cab: string[]; linhas: React.ReactNode[][]; destaque?: number[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            {cab.map((c, i) => (
              <th key={i} className={`px-3 py-2 font-medium ${i > 0 ? 'text-right' : ''}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} className={`border-t border-border ${destaque?.includes(i) ? 'bg-amber-500/10' : ''}`}>
              {l.map((v, j) => (
                <td key={j} className={`px-3 py-2 align-top ${j > 0 ? 'text-right tabular-nums' : ''}`}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <p className="max-w-prose text-sm leading-relaxed">{children}</p>;
const L = ({ children }: { children: React.ReactNode }) => (
  <ul className="max-w-prose list-disc space-y-1.5 pl-5 text-sm leading-relaxed">{children}</ul>
);

/** Prenhez no toque de 2026 por idade da vaca, Inhumas (último toque de maio a outubro). */
const PRENHEZ_IDADE = [
  { idade: '4', prenhe: 192, vazia: 76 },
  { idade: '5', prenhe: 25, vazia: 3 },
  { idade: '6', prenhe: 198, vazia: 38 },
  { idade: '7', prenhe: 113, vazia: 13 },
  { idade: '8', prenhe: 39, vazia: 7 },
  { idade: '9', prenhe: 21, vazia: 2 },
  { idade: '10', prenhe: 152, vazia: 27 },
  { idade: '11', prenhe: 78, vazia: 9 },
  { idade: '12', prenhe: 72, vazia: 11 },
  { idade: '13', prenhe: 64, vazia: 16 },
  { idade: '14', prenhe: 15, vazia: 36 },
  { idade: '15+', prenhe: 3, vazia: 7 },
];

function GraficoPrenhez() {
  return (
    <figure className="rounded-xl border border-border bg-card p-4">
      <figcaption className="mb-1 text-sm font-medium">Inhumas: a vaca com 14 anos ou mais emprenhou 3 em cada 10</figcaption>
      <p className="mb-4 text-xs text-muted-foreground">Prenhez no toque de 2026 por idade da vaca, em %; embaixo, vacas tocadas. Linha: 84%, média das vacas de 4 a 11 anos.</p>
      <div className="relative flex h-48 items-end gap-1.5 sm:gap-2">
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/60" style={{ bottom: '84%' }} />
        {PRENHEZ_IDADE.map((r) => {
          const n = r.prenhe + r.vazia;
          const pct = Math.round((r.prenhe / n) * 100);
          const velha = r.idade === '14' || r.idade === '15+';
          return (
            <div key={r.idade} className="flex h-full flex-1 flex-col items-center justify-end" title={`${r.idade} anos: ${pct}% (${r.prenhe} de ${n})`}>
              <span className="mb-1 text-[11px] tabular-nums">{pct}%</span>
              <div className={`w-full rounded-t ${velha ? 'bg-sky-500' : 'bg-muted-foreground/35'}`} style={{ height: `${pct}%` }} />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-1.5 sm:gap-2">
        {PRENHEZ_IDADE.map((r) => (
          <div key={r.idade} className="flex-1 text-center">
            <div className="text-xs">{r.idade}</div>
            <div className="text-[10px] text-muted-foreground tabular-nums">{r.prenhe + r.vazia}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Idade da vaca (anos). Fonte: Sistema Seabra, fêmeas ativas da Inhumas em 20/11/2026.</p>
    </figure>
  );
}

export default async function RelatorioPage() {
  await exigirSessao();
  const citadas = new Set<string>(CITADAS);
  const refs = TODAS_REFERENCIAS.filter((r) => citadas.has(r.id));
  const grupos: { titulo: string; prefixo: string }[] = [
    { titulo: 'Literatura técnica levantada em 17–18/11/2026', prefixo: 'R' },
    { titulo: 'Literatura técnica levantada em 20/11/2026', prefixo: 'N' },
    { titulo: 'Mercado, lido em 20/11/2026', prefixo: 'M' },
  ];

  return (
    <div className="space-y-10">
      <AbrirReferencias />
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Relatório técnico · novembro de 2026</p>
        <h1 className="text-2xl font-semibold">Diagnóstico do rebanho e plano de manejo</h1>
        <p className="text-sm text-muted-foreground">
          Fazenda Inhumas e Fazenda Campina Grande · cria extensiva em braquiária humidícola · dados do Sistema Seabra em 20/11/2026
        </p>
      </header>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Resumo</h2>
        <P>
          O rebanho tem reprodução e peso de desmama no nível das melhores fazendas de cria. O limite hoje não é a vaca: é o pasto na seca e a estrutura
          das categorias, com vacas velhas concentradas na Inhumas e excesso de recria na Campina Grande.
        </P>
        <L>
          <li>
            <strong>Lotação:</strong> 1,10 UA/ha no grupo e 1,47 UA/ha na Campina Grande. Pela literatura, a humidícola sustenta cerca de 0,95 UA/ha nas
            águas e 0,52 na seca (seção 2).
          </li>
          <li>
            <strong>Reprodução:</strong> 84% de prenhez nas vacas em 2026 e 12,2–12,8 meses entre partos. A queda está nas vacas com 14 anos ou mais (29–30%)
            e num lote de novilhas inseminado cedo demais (7%).
          </li>
          <li>
            <strong>Reposição:</strong> as 465 novilhas aptas de 2024/25 cobrem 2027. Das 1.022 bezerras desmamadas, cerca de 690 bastam para 2028/29.
          </li>
          <li>
            <strong>Tamanho do rebanho:</strong> as 2.052 matrizes produtivas de hoje já estão no teto do pasto. A meta de 2.400 só cabe se a medição do pasto
            mostrar capacidade acima da referência.
          </li>
        </L>
        <P>
          <strong>O que recomendo</strong> está na seção 7: ajustar a lotação antes da próxima seca, tirando do pasto as categorias que não produzem ou que
          sobram na reposição, renovar as vacas velhas da Inhumas, conferir os touros e medir o pasto.
        </P>
      </section>

      <Secao n="1" titulo="Estrutura do rebanho">
        <Tabela
          cab={['Categoria em 20/11/2026', 'Inhumas', 'Campina Grande', 'Grupo']}
          linhas={[
            ['Vacas (3 anos ou mais)', '1.307', '1.187', '2.494'],
            ['… prenhes no toque de 2026', '979', '802', '1.781'],
            ['… vazias no toque de 2026', '256', '74', '330'],
            ['… sem toque e sem parto desde 2025', '41', '269', '310'],
            ['Novilhas prenhes (parem nesta safra)', '180', '18', '198'],
            ['Novilhas de 2024/25 aptas, sem toque', '32', '433', '465'],
            ['Novilhas de 2024/25 que deram vazias aos 14–22 meses', '—', '228', '228'],
            ['Bezerras desmamadas da safra 2025/26', '72', '950', '1.022'],
            ['Bezerros machos da safra 2025/26', '126', '447', '573'],
            ['Machos de recria da safra 2024/25', '62', '111', '173'],
            ['Crias ao pé da safra 2026/27', '374', '308', '682'],
          ]}
        />
        <L>
          <li>
            <strong>A Inhumas tem o rebanho de vacas e a Campina Grande, a recria.</strong> A Inhumas tem 0,34 fêmea jovem por vaca; a Campina Grande, 1,50; o
            grupo, 0,89. As fêmeas jovens que faltam numa sobram na outra, e as decisões valem para o grupo.
          </li>
          <li>
            <strong>A cria pura não mantém macho depois da desmama</strong> [R2 p.5; R52 p.17–18]. Ainda há 573 bezerros desmamados e 173 machos de recria nas
            fazendas.
          </li>
        </L>
      </Secao>

      <Secao n="2" titulo="Pasto e lotação por estação">
        <P>
          Fiz o orçamento forrageiro pelo método da Embrapa Pantanal. A humidícola produz cerca de 5.000 kg de matéria seca por ha no ano
          <F c={[['R33', 'p.5']]} />. O gado colhe 48% disso
          <F c={[['R25', 'p.20']]} /> e come 2% do peso vivo por dia, 9 kg para 1 UA de 450 kg
          <F c={[['R25', 'p.16']]} />. Dividi a produção entre águas e seca pela taxa de crescimento da humidícola: 15,0 kg de MS/ha/dia nas águas e 8,2 na
          seca
          <F c={[['N8', 'p.1406']]} />. No Pantanal, a forragem disponível em setembro é 6,6 vezes menor que em fevereiro
          <F c={[['N11', 'p.4']]} />.
        </P>
        <Tabela
          cab={['', 'Águas (out–mar)', 'Seca (abr–set)', 'Média do ano']}
          linhas={[
            ['Capacidade, referência do Pantanal (UA/ha)', '0,95', '0,52', '0,73'],
            ['Capacidade nos 4.000 ha (UA)', '3.800', '2.080', '2.920'],
            ['Humidícola adubada, Campo Grande (UA/ha)', '2,0', '1,2', '—'],
            ['Rebanho hoje: 4.384 UA (1,10 UA/ha)', '115%', '211%', '150%'],
            ['Depois do plano da seção 7: 3.273 UA (0,82 UA/ha)', '86%', '157%', '112%'],
          ]}
          destaque={[3]}
        />
        <p className="text-xs text-muted-foreground">
          UA = peso da última pesagem ÷ 450 kg <F c={[['R51', 'p.19']]} />, sem as crias ao pé, que contam com a mãe <F c={[['R44']]} />. Animal sem pesagem
          entra com o peso médio da categoria. Área útil gravada no painel: 2.200 ha na Inhumas e 1.800 ha na Campina Grande. Humidícola adubada:{' '}
          <F c={[['N8', 'p.1407']]} />.
        </p>
        <L>
          <li>
            <strong>A seca é o limite.</strong> Pela referência do Pantanal, o rebanho de hoje passa o dobro do que a seca sustenta. As vacas mostram isso:
            pesavam 535 kg em maio de 2025 e 454 kg em agosto, uma perda de 81 kg. Em 2026, foram de 535 kg em abril para 503 kg em julho.
          </li>
          <li>
            <strong>A capacidade real está entre as duas referências.</strong> A do Pantanal é de solo arenoso e sem adubo; a de Campo Grande, de pasto adubado.
            O rebanho atravessou a seca com 1,10 UA/ha, perdendo peso. Por isso, a meta de matrizes só fecha com a medição do pasto: abaixo de 10 cm de altura
            na humidícola, o gado tem de sair; com 15 cm, mantém; com 20 cm, cabe mais <F c={[['N9', 'p.6']]} />.
          </li>
          <li>
            <strong>Na seca falta proteína, não só pasto.</strong> A humidícola tem 5,1–6,1% de proteína bruta na seca, abaixo dos 7% mínimos
            <F c={[['N8', 'p.1406–1407'], ['N10', 'p.2']]} />. Para cheia longa ou seca extrema, a Embrapa recomenda suplementar e vedar e, se não bastar,
            transferir ou vender <F c={[['R25', 'p.27']]} />.
          </li>
          <li>
            <strong>Quantas matrizes cabem:</strong> cada matriz carrega 1,57 UA com a recria de reposição e os touros. Pela referência do Pantanal cabem cerca de
            1.860 na média do ano e 2.420 nas águas; pela humidícola adubada, cerca de 3.000 na seca. As 2.052 matrizes produtivas de hoje ficam dentro dessa
            faixa; as 2.400 da meta, só no cenário de pasto melhor.
          </li>
        </L>
      </Secao>

      <Secao n="3" titulo="Reprodução e idade das vacas">
        <GraficoPrenhez />
        <L>
          <li>
            <strong>Dos 5 aos 13 anos a prenhez fica em 80–91%; aos 14 ou mais, cai para 29–30%.</strong> A literatura mostra a mesma queda: natalidade de 41% aos
            12 anos <F c={[['R11', 'p.4']]} />, desgaste completo aos 14 <F c={[['R5', 'p.29–30']]} /> e bezerro mais leve a partir dos 8 anos da vaca
            <F c={[['N1', 'p.24']]} />.
          </li>
          <li>
            <strong>A queda pode ser também magreza.</strong> Com condição corporal 3,5 ou mais, a prenhez passa de 80% em qualquer idade; com condição 2, fica
            abaixo de 70% <F c={[['N3', 'p.25']]} />. Isso conversa com a perda de peso na seca (seção 2).
          </li>
          <li>
            <strong>As vacas de 4 anos emprenharam 72%.</strong> São as primíparas, que emprenham menos: 69% na 1ª cria contra 90% da 5ª à 8ª
            <F c={[['N4', 'p.2408']]} />.
          </li>
          <li>
            <strong>Vida útil:</strong> nos painéis da Embrapa as vacas saem com 12 a 13,5 anos <F c={[['R2', 'p.4'], ['R3', 'p.3'], ['R19', 'p.18']]} />; quem
            descarta aos 10 anos perde a vaca na fase mais produtiva <F c={[['R5', 'p.30']]} />. A vaca velha está quase toda na Inhumas: 251 com 12 anos ou
            mais. Os picos aos 4, 6 e 10 anos devem ser idades estimadas na entrada do rebanho.
          </li>
          <li>
            <strong>Novilhas:</strong> o lote de 2024/25 da Campina Grande foi à IATF aos 14–22 meses e emprenhou 7% (16 de 244 tocadas). A referência é
            entourar aos 24–30 meses, com 1º parto aos 37,5 meses <F c={[['R20', 'p.7']]} />, e com 230–270 kg <F c={[['R57', 'p.29–30']]} />. As novilhas da
            Inhumas, entouradas mais tarde, emprenharam 84% em 2025.
          </li>
        </L>
      </Secao>

      <Secao n="4" titulo="Reposição">
        <ol className="max-w-prose list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>
            <strong>Matrizes na estação 2026/27:</strong> 2.494 − 330 vazias − 310 sem registro + 198 primíparas = <strong>2.052</strong>.
          </li>
          <li>
            <strong>Reposição de 21% ao ano.</strong> É a conta de coortes do Gerenpec <F c={[['R51', 'p.21']]} /> com a política gravada no painel (vaca vazia
            sai na 1ª falha; idade-limite de 13 anos), prenhez de 84% e mortalidade de vaca de 3% <F c={[['R4', 'p.24']]} />. Fica na faixa de 20–30%
            recomendada <F c={[['N2', 'p.45']]} />.
          </li>
          <li>
            <strong>2027:</strong> as 465 novilhas aptas, com 84% de prenhez, dão cerca de 391 primíparas. Saem cerca de 328 vazias, 83 velhas e 62 mortes.
            Ficam <strong>cerca de 1.970 matrizes em 2028</strong>.
          </li>
          <li>
            <strong>2028/29:</strong> voltar a cerca de 2.040 matrizes, perto do rebanho produtivo de hoje, pede 484 primíparas. Com 25% a mais de novilhas do que a reposição pede
            <F c={[['N1', 'p.22']]} />, são 605 na IATF de dez/2027. Com 1% de mortalidade na recria <F c={[['R2', 'p.4']]} /> e cerca de 10% de bezerras
            descartadas na seleção da desmama <F c={[['R57', 'p.84']]} />, <strong>bastam cerca de 690 das 1.022 bezerras</strong>.
          </li>
          <li>
            <strong>Novilha vazia sai.</strong> A regra do painel não dá segunda chance à novilha, e a Embrapa também tira a novilha que não emprenha
            <F c={[['N1', 'p.22–23']]} />. A exceção é o ano em que as novilhas aptas e as bezerras retidas não cobrem a reposição de 20–30% e o pasto tem
            folga. Não é o caso de 2026.
          </li>
        </ol>
      </Secao>

      <Secao n="5" titulo="Projeção">
        <Tabela
          cab={['IATF de', 'Matrizes', 'Novilhas', 'Prenhes', 'Nascem na safra', 'Desmamados', 'Machos', 'kg desm./ha', 'UA no ano seguinte']}
          linhas={[
            ['dez/2024 (real)', '2.839 tocadas', '—', '2.284', '2.061 (2025/26)', '—', '—', '—', '—'],
            ['dez/2025 (real)', '2.544 tocadas', '—', '1.979', '1.781 (2026/27)', '1.656', '828', '95', '4.384 hoje'],
            ['dez/2026', '2.052', '465', '2.115', '1.903 (2027/28)', '1.770', '885', '102', '3.222'],
            ['dez/2027', '1.970', '605', '2.163', '1.947 (2028/29)', '1.811', '905', '104', '3.093'],
          ]}
        />
        <L>
          <li>
            <strong>Em 2026/27 nascem 14% menos bezerros</strong> que em 2025/26, por causa das 330 vazias e do lote de novilhas inseminado cedo. A produção volta
            a cerca de 1.900 bezerros por ano a partir de 2027/28.
          </li>
          <li>
            Premissas: prenhez de 84%, a das fazendas, dentro dos 81–97% do Pantanal com tecnologia <F c={[['R20', 'p.7'], ['R13', 'p.13']]} />; parto de 90%
            das prenhes, o histórico de 2025; mortalidade até a desmama de 7% <F c={[['R2', 'p.4']]} />; bezerro de 230 kg na venda; UA do sistema = matrizes ×
            1,57.
          </li>
        </L>
      </Secao>

      <Secao n="6" titulo="Indicadores">
        <Tabela
          cab={['Indicador', 'Grupo', 'Referência']}
          linhas={[
            ['Prenhez das vacas, toque de 2026', '84%', <span key="a">81–97% no Pantanal com tecnologia<F c={[['R20', 'p.7'], ['R13', 'p.13']]} /></span>],
            ['Natalidade, safra 2025/26', '73%', <span key="b">65–70% no Pantanal com tecnologia<F c={[['R4', 'p.24']]} /></span>],
            ['kg de bezerro desmamado por vaca exposta', '≈ 155 kg', <span key="c">138 kg em quem descarta vazia; 105 kg em quem segura<F c={[['N5', 'p.8']]} /></span>],
            ['Peso do bezerro ÷ peso da vaca', '46%', <span key="d">acima de 40%<F c={[['N14', 'p.3–5']]} /></span>],
            ['kg de bezerro desmamado por ha por ano', '≈ 110 kg', <span key="e">65,5 kg no sistema melhorado da Embrapa<F c={[['N1', 'p.50–51']]} /></span>],
            ['Intervalo entre partos', '12,2–12,8 meses', <span key="f">meta de 12 meses<F c={[['R1', 'p.12']]} /></span>],
            ['Idade ao primeiro parto', '38–39 meses', <span key="g">36–40 meses com tecnologia<F c={[['R4', 'p.24']]} /></span>],
            ['Mortalidade de bezerro registrada', '1,4–1,8%', <span key="h">5–10% com tecnologia<F c={[['R4', 'p.24']]} />: falta anotar</span>],
            ['Custo por bezerro nascido', '≈ R$ 2.100', <span key="i">bezerro de 230 kg vale ≈ R$ 4.400<F c={[['M1']]} /></span>],
          ]}
        />
        <p className="text-xs text-muted-foreground">
          kg por vaca e por ha supõem 7% de mortalidade até a desmama <F c={[['R2', 'p.4']]} />, porque a desmama não é lançada. Custo do ano gravado no painel:
          R$ 1,62 mi na Inhumas e R$ 2,71 mi na Campina Grande.
        </p>
      </Secao>

      <Secao n="7" titulo="Plano de manejo">
        <ol className="max-w-prose list-decimal space-y-3 pl-5 text-sm leading-relaxed">
          <li>
            <strong>Ajustar a lotação antes da seca de 2027.</strong> As categorias que saem são as que não produzem bezerro ou que sobram na reposição:
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>
                330 vacas vazias do toque de 2026, cerca de R$ 2,0 mi a R$ 12/kg. Quem segura até 10% das vazias tem margem de R$ 959/ha, contra R$ 528/ha de
                quem segura mais de 60% <F c={[['N5', 'p.8']]} />. A literatura dá uma chance à multípara com bezerro <F c={[['N2', 'p.45']]} /> e tira a solteira
                em dois trabalhos seguidos <F c={[['R57', 'p.38']]} />; com o pasto cheio, vale a regra do painel.
              </li>
              <li>
                573 bezerros machos desmamados, cerca de R$ 2,5 mi a R$ 18,85–19,18/kg <F c={[['M1'], ['M2']]} />. O bezerro vale 9,2 arrobas de boi, acima da
                média de 8,7 desde 2010 <F c={[['M1'], ['M5']]} />.
              </li>
              <li>173 machos de recria, que não são categoria de cria pura <F c={[['R52', 'p.17–18']]} />.</li>
              <li>
                228 novilhas vazias da Campina Grande, 395 kg, cerca de R$ 1,1–1,4 mi <F c={[['M3']]} />. Ficar com elas daria até cerca de 190 primíparas a
                mais em 2027, sem garantia, e manteria 200 UA no pasto.
              </li>
              <li>
                332 bezerras de menor ganho desde o nascimento (peso ajustado a 205 dias abaixo de 155 kg, mais 45 sem pesagem), cerca de R$ 1,0 mi a
                R$ 17,13 <F c={[['M3']]} />.
              </li>
            </ul>
            Com isso saem cerca de 1.110 UA, e o grupo vai de 1,10 para 0,82 UA/ha.
          </li>
          <li>
            <strong>Reter 690 bezerras e as 465 novilhas aptas.</strong> As bezerras ficam pelo maior ganho desde o nascimento, não pelo peso bruto, para não
            reter só as mais velhas. As novilhas entram na IATF de dezembro já acima do peso de entoure <F c={[['R57', 'p.29–30']]} />.
          </li>
          <li>
            <strong>Renovar as vacas velhas da Inhumas.</strong> As 19 prenhes com 14 anos ou mais saem depois da desmama. As 64 prenhes de 13 anos ficam
            conforme a condição corporal <F c={[['N3', 'p.25']]} />.
          </li>
          <li>
            <strong>Preparar a seca.</strong> Medir a altura do pasto por piquete e tirar gado abaixo de 10 cm <F c={[['N9', 'p.6']]} />. Planejar suplemento
            proteico para as vacas na seca <F c={[['N8', 'p.1406–1407'], ['N10', 'p.2']]} />. Vedar pasto para o fim da seca <F c={[['R25', 'p.27']]} />.
          </li>
          <li>
            <strong>Conferir os touros.</strong> São 26 para cerca de 2.700 fêmeas no repasse. A referência é 1:25, ou mais de 1:40 com exame andrológico
            <F c={[['R21', 'p.17']]} />. Sem seleção, 20–40% dos touros são subférteis <F c={[['R9', 'p.1811']]} />. A Inhumas teve 21% de vazias e a Campina
            Grande, 8%: antes de descartar vaca vazia, vale conferir o touro <F c={[['N1', 'p.23']]} />.
          </li>
          <li>
            <strong>Não crescer o rebanho até medir o pasto.</strong> O ciclo é de retenção de fêmeas em 2026 <F c={[['N12', 'p.1–2']]} />, com pico do bezerro
            esperado para novembro de 2027 <F c={[['M6']]} />. Mas uma bezerra retida hoje só dá cria em 2028/29, e produzir a própria novilha só empata com
            comprá-la quando ela emprenha cedo <F c={[['N7', 'p.8']]} />.
          </li>
        </ol>
      </Secao>

      <Secao n="8" titulo="Para conferir">
        <L>
          <li>
            <strong>310 vacas sem toque e sem parto desde 2025</strong> (269 na Campina Grande e 41 na Inhumas). Se estão no pasto, são improdutivas há duas
            estações; se já saíram, falta a baixa. 266 delas nunca foram pesadas.
          </li>
          <li>
            <strong>Área útil e capim:</strong> 2.200 ha e 1.800 ha, toda humidícola, como está no painel. Toda a conta de lotação depende disso.
          </li>
          <li>
            <strong>Desmama e morte de bezerro:</strong> a desmama não é lançada, e a mortalidade registrada (1,4–1,8%) está abaixo do possível.
          </li>
          <li>
            <strong>Reserva de pasto gravada em 1%</strong> no painel: não deixa folga para a seca.
          </li>
        </L>
      </Secao>

      <section id="referencias" className="space-y-3">
        <details className="group rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer list-none text-lg font-semibold">
            <span className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>
            Referências ({refs.length})
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">
            Cada número citado foi conferido na página indicada. Os preços (M) foram lidos em 20/11/2026.
          </p>
          <div className="mt-4 space-y-5">
            {grupos.map((g) => (
              <div key={g.prefixo}>
                <h3 className="mb-2 text-sm font-medium">{g.titulo}</h3>
                <ol className="space-y-1.5 text-xs leading-relaxed">
                  {refs
                    .filter((r) => r.id.startsWith(g.prefixo))
                    .map((r) => (
                      <li key={r.id} id={`ref-${r.id}`} className="scroll-mt-4">
                        <span className="mr-1.5 font-semibold">[{r.id}]</span>
                        {r.texto}{' '}
                        {r.url && (
                          <a href={r.url} target="_blank" rel="noreferrer" className="break-all text-sky-400 underline underline-offset-2">
                            link
                          </a>
                        )}
                      </li>
                    ))}
                </ol>
              </div>
            ))}
          </div>
        </details>
      </section>
    </div>
  );
}
