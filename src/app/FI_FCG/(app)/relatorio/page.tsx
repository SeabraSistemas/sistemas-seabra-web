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

const P = ({ children }: { children: React.ReactNode }) => <p className="text-sm leading-relaxed">{children}</p>;
const L = ({ children }: { children: React.ReactNode }) => (
  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">{children}</ul>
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
      <p className="mb-4 text-xs text-muted-foreground">Prenhez no toque de 2026 por idade da vaca, em %; embaixo, vacas tocadas. Idade em 20/11/2026; no toque de julho, cada vaca tinha um ano a menos. Linha: 82%, média das vacas de 4 a 11 anos.</p>
      <div className="relative flex h-48 items-end gap-1.5 sm:gap-2">
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/60" style={{ bottom: '82%' }} />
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
    { titulo: 'Literatura técnica levantada em 20 e 22/11/2026', prefixo: 'N' },
    { titulo: 'Mercado, lido em 20 e 22/11/2026', prefixo: 'M' },
  ];

  return (
    <div className="space-y-10">
      <AbrirReferencias />
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Relatório técnico · novembro de 2026</p>
        <h1 className="text-2xl font-semibold">Diagnóstico do rebanho e plano de manejo</h1>
        <p className="text-sm text-muted-foreground">
          Fazenda Inhumas e Fazenda Campina Grande · cria extensiva em braquiária humidícola · dados do Sistema Seabra em 20/11/2026 · revisado em 22/11/2026
          com as respostas do questionário, os áudios e o documento de organização do rebanho
        </p>
      </header>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">Resumo</h2>
        <P>
          O rebanho tem reprodução e peso de desmama no nível das boas fazendas de cria. O que segura o resultado é a estação de monta longa, a estrutura das
          categorias, com vacas velhas na Inhumas e excesso de recria na Campina Grande, a falta de touro na Inhumas e um pasto que ainda não foi medido.
        </P>
        <L>
          <li>
            <strong>Lotação:</strong> 1,10 UA/ha no grupo e 1,47 UA/ha na Campina Grande, acima da referência da humidícola sem adubo (0,95 nas águas, 0,52
            na seca). Mas as vacas passaram a seca de 2026 perdendo só 6 a 14 kg: o pasto real sustenta mais que a referência, e só a medição diz quanto
            (seção 2). A previsão do El Niño é de chuva acima da média em MS nas águas e de neutralidade na seca de 2027.
          </li>
          <li>
            <strong>Reprodução:</strong> prenhez de 80% na Inhumas e 68% na Campina Grande em 2025/26; a da Campina cai pelas novilhas. Com parto de novembro a
            janeiro, as vacas da Inhumas emprenharam 10 a 12 pontos menos que as da Campina; com parto em fevereiro, 26 pontos menos (seções 3 e 4).
          </li>
          <li>
            <strong>Bezerras:</strong> sem entourar a vaca de 13 anos, a reposição pede de 600 a 740 das 1.022 bezerras. Dá para vender cerca de 280 já; o resto
            depende do toque de janeiro das 218 novilhas reinseminadas na Campina Grande (seção 5).
          </li>
          <li>
            <strong>Vaca vazia ou bezerra:</strong> com a vaca gorda a R$ 361–366/@, vender a vaca vazia e segurar a bezerra rende mais e tira mais pasto por
            cabeça (seção 6).
          </li>
          <li>
            <strong>Touros:</strong> 26 para 780 a 1.900 fêmeas no touro. Com exame andrológico e 1:40, que funcionou na Campina Grande, são 20 a 48. O primeiro
            touro criado em casa fica pronto em 2028/29 (seção 8).
          </li>
        </L>
        <P>
          <strong>O que recomendo</strong> está na seção 11: vender as vazias, os machos e o excedente de bezerras, encurtar a estação de monta, concentrar a
          vaca prenhe na Inhumas e a recria na Campina Grande, começar a seleção de touros e medir o pasto.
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
            ['Novilhas que deram vazias no toque de junho/2026 (218 reinseminadas em out–nov/2026)', '—', '228', '228'],
            ['Bezerras da safra 2025/26 (já desmamadas)', '72 (56)', '950 (949)', '1.022 (1.005)'],
            ['Bezerros machos da safra 2025/26 (já desmamados)', '126 (105)', '447 (442)', '573 (547)'],
            ['Machos de recria da safra 2024/25', '62', '111', '173'],
            ['Crias ao pé da safra 2026/27', '374', '308', '682'],
            ['Touros', '16', '10', '26'],
          ]}
        />
        <P>Fêmeas por idade, que é o inventário pedido no questionário:</P>
        <Tabela
          cab={['Fêmeas por idade', 'Inhumas', 'prenhe / vazia / sem toque', 'Campina Grande', 'prenhe / vazia / sem toque']}
          linhas={[
            ['0–12 meses', '242', '—', '767', '—'],
            ['12–24 meses', '41', '9 / 0 / 32', '569', '1 / 19 / 549'],
            ['24–36 meses', '180', '171 / 0 / 9', '449', '15 / 216 / 218'],
            ['3–4 anos', '290', '193 / 79 / 18', '214', '173 / 22 / 19'],
            ['5–12 anos', '856', '704 / 115 / 37', '949', '628 / 50 / 271'],
            ['13 anos ou mais', '161', '82 / 62 / 17', '24', '1 / 2 / 21'],
          ]}
        />
        <L>
          <li>
            <strong>A Inhumas tem o rebanho de vacas e a Campina Grande, a recria.</strong> A Inhumas tem 0,35 fêmea jovem por vaca; a Campina Grande, 1,50; o
            grupo, 0,90. É o desenho que o documento de organização propõe, e as decisões valem para o grupo.
          </li>
          <li>
            <strong>A cria pura não mantém macho depois da desmama</strong> <F c={[['R2', 'p.5'], ['R52', 'p.17–18']]} />. Ainda há 573 bezerros machos da safra 2025/26, 547 deles já desmamados, e
            173 machos de recria nas fazendas. A exceção são os candidatos a touro (seção 8).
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
            ['Depois do plano da seção 11: cerca de 3.550 UA (0,89 UA/ha)', '93%', '171%', '122%'],
            ['… e sem as 310 vacas sem toque: cerca de 3.215 UA (0,80 UA/ha)', '85%', '155%', '110%'],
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
            <strong>As vacas não mostram falta de pasto.</strong> Pela referência do Pantanal, o rebanho de hoje passa o dobro do que a seca sustenta. Mas,
            pesando a mesma vaca duas vezes, a perda na seca foi pequena: em 2026, 969 vacas foram de 502 para 496 kg e 233 de 495 para 481 kg; em 2025, de
            julho a setembro, de 471 para 464 kg. Com cerca de 500 kg e 84% de prenhez a 1,10 UA/ha, o pasto real sustenta mais que a referência sem adubo, ou
            houve suplemento. A referência serve de piso, não de teto.
          </li>
          <li>
            <strong>El Niño.</strong> O evento deve ser muito forte, com pico em novembro–janeiro <F c={[['N15'], ['N16']]} />. Para MS, a previsão é de chuva
            acima da média nas águas, com risco de encharcamento e de cheia no alto Paraguai <F c={[['N17', 'p.13, 15, 20']]} />. Para a seca de 2027, a chance
            de neutralidade é de 61% em abril–junho e 75% em maio–julho, sem previsão de La Niña <F c={[['N16']]} />, e o Centro-Oeste não tem correlação forte
            com o fenômeno <F c={[['N18', 'p.14']]} />. Não há base para vender bezerra por medo de seca extra; há base para ajustar a lotação à seca de todo
            ano.
          </li>
          <li>
            <strong>A capacidade real está entre as duas referências.</strong> A do Pantanal é de solo arenoso e sem adubo; a de Campo Grande, de pasto adubado.
            Só a medição fecha a meta de matrizes: abaixo de 10 cm de altura na humidícola, o gado tem de sair; com 15 cm, mantém; com 20 cm, cabe mais
            <F c={[['N9', 'p.6']]} />.
          </li>
          <li>
            <strong>Na seca falta proteína, não só pasto.</strong> A humidícola tem 5,1–6,1% de proteína bruta na seca, abaixo dos 7% mínimos
            <F c={[['N8', 'p.1406–1407'], ['N10', 'p.2']]} />. O sal proteico a 0,1% do peso vivo, cerca de 450 g/dia para uma vaca de 450 kg, segura a perda
            ou dá até 200 g/dia de ganho <F c={[['N40', 'p.8, 10']]} />. Vaca que mantém o peso no fim da gestação emprenha 13% mais, e a reconcepção da
            primípara cai de 62% para 25–38% em seca severa <F c={[['N41', 'p.12, 14']]} />.
          </li>
          <li>
            <strong>Quantas matrizes cabem:</strong> cada matriz carrega 1,57 UA com a recria de reposição e os touros. Na seca, que é quando o pasto aperta,
            cabem cerca de 1.325 pela referência do Pantanal e cerca de 3.050 pela humidícola adubada. O rebanho de hoje equivale a cerca de 2.800 e passou a
            seca de 2026 sem perda de peso relevante. As cerca de 2.000 matrizes do plano ficam no meio da faixa; as 2.400 da meta pedem a medição do pasto
            antes. A Embrapa Pantanal mede a forragem de setembro 6,6 vezes menor que a de fevereiro <F c={[['N11', 'p.4']]} />, o que deixaria a seca ainda
            mais curta que a divisão que usei.
          </li>
        </L>
      </Secao>

      <Secao n="3" titulo="Reprodução ano a ano">
        <P>
          Prenhez no último toque de cada estação (de janeiro a outubro), uma vez por fêmea, pela idade no dia do toque. O Sérgio pediu os anos separados: 2024
          teve seca severa, e em 2025 a Inhumas teve problema de cerca e de manejo.
        </P>
        <Tabela
          cab={['Prenhez no toque final', 'Inhumas 23/24', '24/25', '25/26', 'Campina 23/24', '24/25', '25/26']}
          linhas={[
            ['Todas as fêmeas tocadas', '93%', '82%', '80%', '94%', '79%', '68%'],
            ['Novilhas (menos de 3 anos)', '—', '84%', '100%*', '98%', '76%', '7%'],
            ['Primíparas e jovens (3–4 anos)', '90%', '80%', '68%', '98%', '85%', '85%'],
            ['Vacas de 5 a 12 anos', '95%', '82%', '84%', '98%', '76%', '85%'],
            ['Vacas de 13 anos ou mais', '70%', '42%', '27%', '30%', '20%', '17%'],
            ['Fêmeas tocadas', '1.290', '1.570', '1.458', '620', '1.269', '1.216'],
          ]}
          destaque={[2]}
        />
        <p className="text-xs text-muted-foreground">
          Estação 2023/24: só o toque de junho–agosto de 2024 está no sistema, e parte dele foi lançada só com as prenhes; a prenhez desse ano está
          superestimada. *Inhumas 2025/26: só as novilhas prenhes foram lançadas. Campina 2025/26: entram como vazias 79 fêmeas que deram vazias na IATF e
          saíram antes do repasse; só com o toque final, a Campina fica em 73% no total e 92% nas vacas.
        </p>
        <GraficoPrenhez />
        <L>
          <li>
            <strong>2024/25, o ano depois da seca:</strong> a prenhez caiu nas duas fazendas; o tamanho da queda é incerto, porque 2023/24 está superestimado. É
            o que a literatura mostra: a reconcepção da primípara cai de 62% para 25–38% em seca severa <F c={[['N41', 'p.14']]} />.
          </li>
          <li>
            <strong>2025/26 na Inhumas:</strong> as primíparas e jovens emprenharam 68%, contra 85% na Campina Grande. Com parto de novembro a janeiro, a
            Inhumas ficou 10 a 12 pontos abaixo, e 26 com parto em fevereiro (seção 4). Isso bate com o problema de cerca e de manejo que o Sérgio relatou, e com
            menos touro por vaca no repasse (seção 8).
          </li>
          <li>
            <strong>2025/26 na Campina Grande:</strong> a queda para 68% vem das novilhas: 7% num lote inseminado em abril de 2026 com cerca de 18 meses, abaixo
            dos 24–30 meses de referência. As vacas de 5 a 12 anos ficaram em 85%.
          </li>
          <li>
            <strong>Idade:</strong> pela idade de hoje, a prenhez na Inhumas fica em 80–91% até os 13 anos e cai para 29–30% aos 14; no toque, essas vacas
            tinham um ano a menos. A literatura mostra a mesma queda: natalidade de 41% aos 12 anos <F c={[['R11', 'p.4']]} />, desgaste completo aos 14
            <F c={[['R5', 'p.29–30']]} />. Não entourar a vaca que chega aos 13 anos tira a vaca antes da queda e fica com a última cria dela. Cuidado: todas
            as vacas de 4 anos aparecem nascidas em outubro e todas as de 5, em dezembro; parece data estimada na importação, e as decisões por idade dependem
            dela.
          </li>
          <li>
            <strong>A vaca velha ainda faz bezerro bom.</strong> O bezerro da vaca de 13 anos ou mais desmamou com 198 kg de peso ajustado a 205 dias, contra
            201 kg da vaca de 5 a 9 anos e 187–192 kg da primípara. A literatura aponta bezerro mais leve a partir dos 8 anos da vaca <F c={[['N1', 'p.24']]} />;
            aqui a diferença é de 1,5%. A filha dessa vaca pode entrar na seleção pelo próprio desempenho.
          </li>
          <li>
            <strong>Novilhas:</strong> a referência é entourar aos 24–30 meses, com 1º parto aos 37,5 meses <F c={[['R20', 'p.7']]} />, e com 230–270 kg
            <F c={[['R57', 'p.29–30']]} />. A condição corporal no início do protocolo afeta a prenhez de novilhas e primíparas, e não a de multíparas
            <F c={[['N42', 'p.1']]} />.
          </li>
        </L>
      </Secao>

      <Secao n="4" titulo="Estação de monta e mês do parto">
        <P>A estação dura cerca de 180 dias. Os partos de 2025/26 se espalharam de outubro a março, e a vaca parida tarde ficou vazia:</P>
        <Tabela
          cab={['Mês do parto em 2025/26', 'Inhumas: partos', 'prenhez em 2026', 'Campina: partos', 'prenhez em 2026']}
          linhas={[
            ['Outubro', '82', '89%', '22', '89%'],
            ['Novembro', '390', '84%', '371', '96%'],
            ['Dezembro', '291', '80%', '216', '92%'],
            ['Janeiro', '288', '78%', '146', '88%'],
            ['Fevereiro', '107', '59%', '72', '85%'],
            ['Março', '30', '54%', '13', '55%'],
          ]}
          destaque={[4, 5]}
        />
        <L>
          <li>
            <strong>Vaca parida tarde emprenha menos.</strong> A primípara parida tarde emprenhou 37,7%, contra mais de 80% das paridas no início
            <F c={[['N4', 'p.2408']]} />. A vaca parida em outubro emprenhou 82%, contra 69% da parida em novembro, e o bezerro de outubro desmamou 12,75% mais
            pesado <F c={[['N36', 'p.5–6']]} />. Na Inhumas a queda começa em fevereiro; na Campina Grande, só em março. A diferença entre as fazendas com o mesmo
            mês de parto aponta para manejo e touro na Inhumas, e a parida em março fica vazia nas duas.
          </li>
          <li>
            <strong>A referência é 90 dias para vacas e 45 para novilhas</strong> <F c={[['N27', 'p.12']]} />. A Embrapa recomenda começar com 6 meses e
            encurtar 15 a 20 dias por ano, chegando a 90 dias em cerca de 3 anos <F c={[['N27', 'p.19, 41']]} />.
          </li>
          <li>
            <strong>Retorno de cio por lote.</strong> A IATF emprenha cerca de 50% <F c={[['N27', 'p.41']]} />; a outra metade volta ao cio uns 21 dias depois.
            Com o lote marcado por cor de brinco, a semana do retorno de cada lote é conhecida, e é nela que se concentra touro e se faz rodeio. Um touro
            avaliado como superior cobre até 3 fêmeas em cio por dia <F c={[['N28', 'p.5']]} />: um lote de 300 vacas, com 150 voltando ao cio em 7 dias, pede
            cerca de 7 touros naquela semana.
          </li>
        </L>
      </Secao>

      <Secao n="5" titulo="Reposição e venda de bezerras">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>
            <strong>Matrizes na estação 2026/27:</strong> 2.494 − 330 vazias − 310 sem registro + 198 primíparas − 83 prenhes de 13 anos ou mais, que saem
            depois da desmama = <strong>1.969</strong>, mais cerca de 465 novilhas servidas.
          </li>
          <li>
            <strong>Reposição de 21% ao ano.</strong> É a conta de coortes do Gerenpec <F c={[['R51', 'p.21']]} /> com vaca vazia saindo na 1ª falha, saída
            aos 13 anos, prenhez de 84% e mortalidade de vaca de 3% <F c={[['R4', 'p.24']]} />. Fica na faixa de 20–30% <F c={[['N2', 'p.45']]} />.
          </li>
          <li>
            <strong>Novilhas desta estação, na Campina Grande:</strong> das nascidas em 2024, 218 que deram vazias em junho foram inseminadas de novo em
            out–nov/2026, agora com 23–26 meses e 395 kg; outras 336, com cerca de 330 kg, ainda não têm serviço lançado. A conta usa 465 servidas: as 218 e
            parte das 336. Falta confirmar se as 336 vão ao touro nesta estação.
          </li>
          <li>
            <strong>2027:</strong> as 465 novilhas dão cerca de 391 primíparas. Saem cerca de 375 vazias e mortes e 75 vacas que fazem 13 anos. Ficam
            <strong> cerca de 1.910 matrizes em dez/2027</strong>.
          </li>
          <li>
            <strong>2028/29:</strong> voltar a cerca de 2.000 matrizes pede 527 primíparas. Com 25% a mais de novilhas do que a reposição pede
            <F c={[['N1', 'p.22']]} />, 1% de mortalidade na recria <F c={[['R2', 'p.4']]} /> e 10% de bezerras descartadas na seleção
            <F c={[['R57', 'p.84']]} />, <strong>são cerca de 740 das 1.022 bezerras</strong>. Sobram cerca de 280 para venda.
          </li>
          <li>
            <strong>O número muda com as novilhas desta estação.</strong> Se todas as 336 forem servidas agora e emprenharem 84%, entram cerca de 75 primíparas a
            mais em 2027 e a reposição pede cerca de 650 bezerras. Se ficarem para a estação que vem, entram no lugar das bezerras, e o número fica perto de 600.
            Por isso: vender as cerca de 280 bezerras de menor peso agora e decidir o resto, até cerca de 140, depois do toque de janeiro.
          </li>
          <li>
            <strong>Quem sai das bezerras:</strong> as de menor peso ajustado a 205 dias, não as mais leves no peso bruto, para não reter só as mais velhas.
            Antes do peso, os critérios do Sérgio: genealogia, histórico da mãe, desenvolvimento e fertilidade. A idade da mãe não tira a filha sozinha.
          </li>
          <li>
            <strong>Vender mais bezerras para aliviar o pasto custa matriz.</strong> Cada 100 bezerras a mais vendidas hoje são cerca de 75 primíparas a menos em
            2028/29. No peso de hoje, as mesmas 40 UA saem do pasto vendendo 36 vacas vazias.
          </li>
          <li>
            <strong>Novilha vazia sai</strong> quando foi entourada na idade e no peso certos: a Embrapa tira a novilha que não emprenha, sem segunda chance
            <F c={[['N1', 'p.22–23'], ['N2', 'p.45']]} />. As 228 da Campina Grande foram à IATF com cerca de 18 meses; a reinseminação delas nesta estação faz
            sentido, e a que der vazia em janeiro sai.
          </li>
        </ol>
      </Secao>

      <Secao n="6" titulo="Vaca vazia gorda ou bezerra">
        <P>
          É a dúvida do Sérgio: para aliviar o pasto, vender uma vaca vazia gorda ou uma bezerra? Comparei os dois caminhos em dois anos. Quem segura a vaca e
          vende a bezerra recebe R$ 3.400 hoje (200 kg a R$ 17), paga mais dois anos de vaca no pasto e, se a vaca emprenhar, desmama um bezerro em 2028. Quem
          vende a vaca e segura a bezerra recebe o valor da vaca hoje e paga dois anos de recria. No fim, os dois têm uma fêmea de cria.
        </P>
        <Tabela
          cab={['Vaca de 500 kg vendida a', 'R$ 10/kg', 'R$ 11/kg', 'R$ 12/kg (hoje)']}
          linhas={[
            ['Chance mínima de emprenhar para valer segurar, custo de R$ 989/UA/ano', '74%', '89%', 'nenhuma'],
            ['Idem, custo da CNA de R$ 385 por vaca por ano (R$ 347/UA)', '57%', '72%', '87%'],
          ]}
          destaque={[0]}
        />
        <p className="text-xs text-muted-foreground">
          Vaca gorda em MS: R$ 361–366/@ <F c={[['M7']]} />; 500 kg com 49% de rendimento dão 16,3 @, cerca de R$ 5.970, ou R$ 12/kg vivo. Custo de R$ 989/UA/ano:
          custo do ano gravado no painel ÷ UA do rebanho. Custo de R$ 385/ano: o que a CNA mede para manter uma vaca solteira <F c={[['N5', 'p.3']]} />. Vaca
          1,11 UA; bezerra em recria 0,67 UA; parto 90% e desmama 95%; bezerro de 220 kg a R$ 20 e bezerra de 200 kg a R$ 17.
        </p>
        <L>
          <li>
            <strong>Ao preço de hoje, vender a vaca vazia gorda e segurar a bezerra.</strong> Para valer segurar a vaca, ela teria de emprenhar 87% ou mais, acima
            da prenhez das vacas boas do rebanho (84–85%). A conta ainda favorece a vaca, porque trata como iguais, no fim, uma vaca dois anos mais velha e uma
            novilha nova.
          </li>
          <li>
            <strong>O pasto confirma:</strong> a vaca vazia ocupa 1,11 UA sem produzir até 2028; a bezerra, 0,4 UA hoje e 0,67 na média da recria. Vender uma
            vaca vazia tira do pasto o mesmo que 2,5 bezerras hoje, ou 1,7 na média dos dois anos.
          </li>
          <li>
            <strong>As fazendas que descartam a vazia têm margem maior:</strong> R$ 959/ha nas que seguram até 10% das vazias, contra R$ 528/ha nas que seguram
            mais de 60%, com desmama de 76% contra 62% <F c={[['N5', 'p.8']]} />. É associação entre fazendas, não prova de causa. A Embrapa não dá segunda
            chance à vaca solteira; a multípara com bezerro ao pé pode ter uma, na primeira falha <F c={[['N2', 'p.45']]} />.
          </li>
          <li>
            <strong>Quando segurar faz sentido:</strong> se a vaca gorda cair para perto de R$ 10/kg, a vaca vazia de 3 a 9 anos que pariu em outubro–dezembro
            passa a valer a pena. São 213 vazias de 3 a 9 anos, 143 na Inhumas e 70 na Campina Grande; a maioria pariu na safra passada.
          </li>
          <li>
            <strong>Vender como reposição pode pagar mais que o abate.</strong> Em 19/11/2026 a vaca magra de reposição valia R$ 12,64/kg em MS, e a vaca
            boiadeira de 330 kg, R$ 4.264 <F c={[['M7']]} />. Para a vazia nova e magra, vale cotar as duas saídas.
          </li>
        </L>
      </Secao>

      <Secao n="7" titulo="Desenho das duas fazendas">
        <P>
          O documento de organização do Sérgio dá uma função a cada fazenda: a Inhumas com a vaca prenhe e a produção de bezerros; a Campina Grande com a
          recria, o desafio das nulíparas e o semiconfinamento, que só existe lá.
        </P>
        <Tabela
          cab={['Com o desenho e o plano da seção 11', 'Inhumas', 'Campina Grande']}
          linhas={[
            ['Rebanho', 'vacas prenhes, novilhas prenhes que descem, crias', 'vacas da fazenda, novilhas, bezerras, semiconfinamento'],
            ['UA estimadas', 'cerca de 1.285', '1.775 a 2.070'],
            ['UA/ha', '0,58', '0,99 a 1,15'],
            ['Uso da referência do Pantanal: águas / seca / ano', '61% / 112% / 80%', '104–121% / 190–221% / 135–158%'],
          ]}
          destaque={[3]}
        />
        <p className="text-xs text-muted-foreground">
          A Campina Grande conta as vacas prenhes da fazenda, as 465 novilhas servidas, as 228 novilhas em reinseminação e cerca de 740 bezerras. A faixa depende
          das 269 vacas sem toque e sem parto: se ainda estão lá ou se já saíram sem baixa. As vacas em semiconfinamento ficam fora da conta de pasto.
        </p>
        <L>
          <li>
            <strong>A Inhumas fica mais folgada que a Campina Grande.</strong> Na média do ano sobram cerca de 320 UA na Inhumas; na seca ela também passa da
            referência (112%), mas bem menos que a Campina. Se faltar pasto na Campina, vale deixar a bezerra desmamada da Inhumas lá até subir para o desafio,
            ou descer parte das vacas prenhes da Campina.
          </li>
          <li>
            <strong>Nulíparas:</strong> para cerca de 2.000 matrizes, a Campina Grande desafia cerca de 500 por ano e confirma cerca de 420 prenhes. Pela divisão
            das matrizes, cerca de 245 descem para a Inhumas e 175 ficam. Hoje só 133 das cerca de 550 nulíparas sem toque de 12–24 meses da Campina Grande
            têm 300 kg ou mais.
          </li>
          <li>
            <strong>Destino da vaca de descarte.</strong> Rendimento de 49%: 16,5 @ = 505 kg.
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>A, venda direta da Inhumas: 505 kg ou mais.</li>
              <li>
                B, terminação a pasto na Inhumas: de 444 a 504 kg (14,5 a 16,5 @), só nas águas. Na seca, só quem já tem cerca de 16 @. Segurar a vaca na seca
                só mantendo peso deu prejuízo; com ganho compensatório nos últimos 60 dias e carne paga a preço de boi, deu lucro, com preços de 2008
                <F c={[['N25', 'p.1']]} />.
              </li>
              <li>
                C, semiconfinamento na Campina Grande: abaixo de 444 kg. Em confinamento total, a vaca de descarte ganhou 1,8–2,0 kg/dia em 55 dias
                <F c={[['N23', 'p.399, 401']]} />, e a Nelore foi de 400 para 531 kg em 74 dias <F c={[['N24', 'p.34']]} />. Para semiconfinamento não achei
                dado: o ganho do lote da Campina precisa ser medido na balança.
              </li>
            </ul>
            Das candidatas a descarte da Inhumas (vazias de 10 anos ou mais, vazias dois anos seguidos e prenhes de 13 anos ou mais), 64 caem em A, 75 em B e 49
            em C; 8 não têm pesagem de 2026. As prenhes de 13 anos precisam ser repesadas na desmama, sem a gestação.
          </li>
          <li>
            <strong>Creep dos bezerros na Inhumas.</strong> É a única ração que o Sérgio quer lá. Na safra 2025/26, o peso ajustado aos 4 meses separou bem quem
            não chega a 210 kg aos 8 meses:
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>abaixo de 130 kg aos 4 meses: 85–100% ficaram abaixo de 210 kg;</li>
              <li>de 130 a 140 kg: 55%;</li>
              <li>de 140 a 150 kg: 29%;</li>
              <li>150 kg ou mais: 11% ou menos.</li>
            </ul>
            O creep deu 8,7 kg a mais na desmama em Nelore <F c={[['N19', 'p.607']]} /> e 14,7 kg em ½ Angus <F c={[['N21', 'p.35']]} />, e cerca de 30 kg na
            meta-análise de Carvalho et al. (2019), citada em <F c={[['N22', 'p.21']]} />, sem diferença estatística na prenhez da mãe
            <F c={[['N19', 'p.611']]} />. No Pantanal, com consumo baixo, a vantagem sumiu aos 8 meses
            <F c={[['N20', 'p.1']]} />, e num estudo em MS o creep não se pagou <F c={[['N21', 'p.37']]} />. Por isso: lote só com os bezerros abaixo da curva,
            consumo medido e pesagem na desmama, para ver se o kg a mais paga o suplemento.
          </li>
        </L>
      </Secao>

      <Secao n="8" titulo="Touros próprios">
        <Tabela
          cab={['Repasse', 'Hoje', 'Necessário']}
          linhas={[
            ['Fêmeas no touro na estação 2025/26', '780 a 1.900', '—'],
            ['Touros', '26', <span key="t">20 a 48 com andrológico e 1:40; 32 a 76 na relação de monta natural, 1:25<F c={[['N27', 'p.26']]} /></span>],
            ['Fêmeas por touro', '1:30 a 1:73', <span key="r">1:20 a 1:30 (meta do Sérgio)</span>],
            ['Touros novos por ano', '—', <span key="d">5 a 10: descarte de 15% ao ano na simulação da Embrapa<F c={[['N41', 'p.16']]} />, mais a reprovação no andrológico (premissa minha: até 25%)</span>],
          ]}
          destaque={[1]}
        />
        <L>
          <li>
            <strong>A Inhumas está no limite de touro.</strong> Na IATF, 54% das vacas da Inhumas e 36% das da Campina Grande ficaram vazias e foram ao repasse:
            são 780 fêmeas. Outras 1.120 não tiveram toque cedo; se foram direto ao touro, a carga sobe para 1.900, e isso precisa ser confirmado.
            A Campina foi ao repasse com cerca de 1 touro para 40 vacas e fechou com 92% nas vacas; a Inhumas, com cerca de 1:49, ficou abaixo. Com touro
            avaliado, Nelore emprenhou bem até 1:40–1:80 <F c={[['N28', 'p.6']]} />, mas sem exame andrológico 20% ou mais dos touros são reprovados, e no Brasil
            53% de 628 touros em serviço tinham baixa fertilidade <F c={[['N29', 'p.1–2']]} />. A relação de 1:25–30 vem de monta natural; para o repasse depois
            da IATF não achei estudo. O exame é feito 60 dias antes da estação, todo ano <F c={[['N27', 'p.26']]} />. Os 26 touros são todos comprados, e só 4 têm
            pesagem em 2026.
          </li>
          <li>
            <strong>Seleção na desmama e no sobreano.</strong> Dos cerca de 880 bezerros machos por safra, reter 70 a 90 na desmama, os 8–10% melhores em peso
            ajustado a 205 dias (222 kg ou mais na Inhumas e 237 kg ou mais na Campina Grande, em 2025/26). No sobreano ficam 30 a 40 pelo peso, perímetro
            escrotal e exame andrológico. Entram em serviço 5 a 10 por ano, com 24–30 meses. O primeiro touro próprio trabalha em 2028/29; até lá, ainda é preciso comprar ou alugar.
          </li>
          <li>
            <strong>Genealogia.</strong> O bezerro tem a mãe registrada em 95–99% dos casos e o pai em 61–80%. Nenhuma vaca tem o pai registrado, então o avô
            materno, que o Sérgio quer na seleção, hoje não existe no sistema. É preciso lançar o touro de cada vaca a partir da IA ou do lote de repasse.
          </li>
          <li>
            <strong>Consanguinidade.</strong> Os 5 pais mais usados respondem por 39% das crias. Cada 1% de endogamia tira 0,38 kg do peso à desmama
            <F c={[['N32', 'p.1']]} />, e o peso cai a partir de 8% <F c={[['N33', 'p.3']]} />. Em rebanho fechado de Nelore, 62% dos animais tinham algum grau
            de endogamia <F c={[['N34', 'p.639']]} />. Regra mínima: o touro da casa não serve filhas do próprio pai nem da própria mãe. Nas fêmeas nascidas
            desde 2024 o pai está lançado em 68–80% dos casos, e dá para aplicar a regra; nas vacas antigas, sem o pai lançado, só dá para evitar as filhas da
            mesma mãe.
          </li>
          <li>
            <strong>Setor de touros.</strong> Touros demais juntos brigam e se machucam. Com o calendário de retorno de cio por lote (seção 4), o touro entra no
            lote na semana em que é preciso e descansa no resto. Touro é 15% do custo direto da cria, e touro de valor genético duvidoso é um ponto de
            ineficiência <F c={[['N31', 'p.20–21']]} />.
          </li>
        </L>
      </Secao>

      <Secao n="9" titulo="Projeção e cenários">
        <Tabela
          cab={['IATF de', 'Matrizes', 'Novilhas', 'Prenhes', 'Nascem na safra', 'Desmamados', 'Machos', 'kg desm./ha', 'UA no ano seguinte']}
          linhas={[
            ['dez/2024 (real)', '2.839 tocadas', '—', '2.284', '2.061 (2025/26)', '—', '—', '—', '—'],
            ['dez/2025 (real)', '2.544 tocadas', '—', '1.979', '1.781 (2026/27)', '1.656', '828', '89', '4.384 hoje'],
            ['dez/2026', '1.969', '465', '2.045', '1.840 (2027/28)', '1.711', '856', '92', '3.000'],
            ['dez/2027', '1.910', '660', '2.159', '1.943 (2028/29)', '1.807', '904', '98', '3.190'],
            ['dez/2028', '2.030', '620', '2.226', '2.003 (2029/30)', '1.863', '931', '101', '3.150'],
            ['dez/2029', '2.005', '620', '2.205', '1.985 (2030/31)', '1.846', '923', '100', '3.140'],
          ]}
        />
        <p className="text-xs text-muted-foreground">
          Premissas: prenhez de 84% <F c={[['R20', 'p.7'], ['R13', 'p.13']]} />; parto de 90% das prenhes, o histórico de 2025; mortalidade até a desmama de 7%
          <F c={[['R2', 'p.4']]} />; bezerro de 216 kg na desmama, a média do banco aos 8 meses (macho 224, fêmea 207); saída aos 13 anos; UA do sistema =
          matrizes × 1,57.
        </p>
        <Tabela
          cab={['Resultado por ano, a partir de 2027/28', 'Receita', 'Resultado', 'por ha']}
          linhas={[
            ['Base: preços do painel, vaca a R$ 366/@, sal proteico na seca', 'R$ 7,3 mi', 'R$ 2,5 mi', 'R$ 620'],
            ['Bezerro e bezerra 20% mais baratos', 'R$ 6,4 mi', 'R$ 1,6 mi', 'R$ 390'],
            ['Seca severa: prenhez 10 pontos menor e o dobro de suplemento', 'R$ 6,4 mi', 'R$ 1,2 mi', 'R$ 300'],
            ['As duas coisas juntas', 'R$ 5,7 mi', 'R$ 0,5 mi', 'R$ 120'],
          ]}
          destaque={[3]}
        />
        <L>
          <li>
            <strong>Receita da base:</strong> 885 machos de 220 kg a R$ 20, R$ 3,9 mi; 185 bezerras de 200 kg a R$ 17, R$ 0,6 mi; cerca de 405 vacas de descarte
            com 15,5 @ a R$ 366, R$ 2,3 mi; 96 novilhas vazias, R$ 0,4 mi. A vaca de descarte é perto de um terço da receita; a Embrapa fala em até um quarto
            <F c={[['N25', 'p.1']]} />. Custo: R$ 4,34 mi gravados no painel, sem depreciação nem custo do capital, como o Sérgio pediu, mais cerca de R$ 0,45
            mi de sal proteico. Os preços do painel estão acima do mercado citado aqui (bezerro R$ 20 contra R$ 18,85–19,18; bezerra R$ 17 contra R$ 15,30):
            a preço de mercado, a receita cai cerca de R$ 0,25 mi.
          </li>
          <li>
            <strong>Indicadores econômicos da base:</strong> custo de cerca de R$ 2.650 por bezerro desmamado e de R$ 315 por arroba vendida. A CNA mede margem de
            R$ 959/ha nas fazendas de cria que descartam a vazia, já com depreciação <F c={[['N5', 'p.8']]} />.
          </li>
          <li>
            <strong>Seca severa:</strong> a reconcepção cai <F c={[['N41', 'p.14']]} />: 10 pontos de prenhez são cerca de 210 bezerros a menos. O sal proteico a
            0,1% do peso vivo <F c={[['N40', 'p.10']]} /> dá, pela minha conta, cerca de 150 t para 2.000 vacas em 150 dias; usei R$ 3/kg, preço a confirmar.
          </li>
          <li>
            <strong>Nenhuma venda tem peso ou valor lançado no sistema.</strong> Estas receitas saem de cabeças × preço do painel. Com o valor real lançado na
            baixa, a receita por fazenda e por categoria passa a sair do sistema.
          </li>
        </L>
      </Secao>

      <Secao n="10" titulo="Indicadores">
        <Tabela
          cab={['Indicador', 'Grupo', 'Meta do Sérgio', 'Referência']}
          linhas={[
            ['Prenhez das vacas, toque de 2026', '84%', '92% com IA e repasse', <span key="a">81–97% no Pantanal com tecnologia<F c={[['R20', 'p.7'], ['R13', 'p.13']]} /></span>],
            ['Natalidade, safra 2025/26', '73%', '85–87%', <span key="b">65–70% no Pantanal com tecnologia<F c={[['R4', 'p.24']]} /></span>],
            ['Desmama', 'estimada, sem peso', '80–85%', <span key="c">76% nas fazendas de melhor margem<F c={[['N5', 'p.8']]} /></span>],
            ['Mortalidade até a desmama', '1,4–1,8% registrada', '5%', <span key="h">5–10% com tecnologia<F c={[['R4', 'p.24']]} />: falta anotar</span>],
            ['kg de bezerro desmamado por vaca exposta', '≈ 146 kg', '171 kg (painel)', <span key="d">138 kg em quem descarta vazia<F c={[['N5', 'p.8']]} /></span>],
            ['kg de bezerro desmamado por ha por ano', '≈ 104 kg', '123 kg (painel)', <span key="e">65,5 kg no sistema melhorado da Embrapa<F c={[['N1', 'p.50–51']]} /></span>],
            ['Peso do bezerro ÷ peso da vaca', '44%', '—', <span key="f">acima de 40%<F c={[['N14', 'p.3–5']]} /></span>],
            ['Intervalo entre partos', '12,2–12,8 meses', '—', <span key="g">meta de 12 meses<F c={[['R1', 'p.12']]} /></span>],
            ['Idade ao primeiro parto', '38–39 meses', '33–40 meses', <span key="i">36–40 meses com tecnologia<F c={[['R4', 'p.24']]} /></span>],
            ['Fêmeas por touro no repasse', '1:30 a 1:73', '1:20–30', <span key="j">1:25–30<F c={[['N27', 'p.26']]} /></span>],
            ['Duração da estação de monta', '≈ 180 dias', '≈ 180 dias', <span key="k">90 dias; novilhas 45<F c={[['N27', 'p.12']]} /></span>],
            ['Vida útil da vaca', 'sai aos 13–14 anos', '13 anos', <span key="l">12–13,5 anos<F c={[['R2', 'p.4'], ['R3', 'p.3'], ['R19', 'p.18']]} /></span>],
            ['Custo por bezerro desmamado, safra 2025/26', '≈ R$ 2.620', '—', <span key="m">bezerro de 224 kg vale ≈ R$ 4.250<F c={[['M1']]} /></span>],
          ]}
        />
        <p className="text-xs text-muted-foreground">
          kg por vaca e por ha: 2.061 nascidos na safra 2025/26, 7% de mortalidade até a desmama <F c={[['R2', 'p.4']]} />, porque a desmama foi lançada por estimativa (nascimento + 270 dias, sem pesagem) e não mede perda, e 216
          kg na desmama; vaca exposta = 2.839 tocadas. Custo do ano gravado no painel:
          R$ 1,62 mi na Inhumas e R$ 2,71 mi na Campina Grande.
        </p>
      </Secao>

      <Secao n="11" titulo="Plano de manejo">
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed">
          <li>
            <strong>Ajustar a lotação antes da seca de 2027.</strong> Saem as categorias que não produzem bezerro ou que sobram na reposição:
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>
                330 vacas vazias do toque de 2026, pelos destinos A, B e C (seção 7). Pelo peso de hoje, cerca de R$ 1,9 mi a R$ 366/@ <F c={[['M7']]} />; só
                parte delas já está no ponto de abate.
              </li>
              <li>
                Cerca de 490 bezerros machos desmamados, os 573 menos os 70–90 candidatos a touro: cerca de R$ 2,15 mi a R$ 18,85–19,18/kg
                <F c={[['M1'], ['M2']]} />. O bezerro vale 9,2 arrobas de boi, acima da média de 8,7 desde 2010 <F c={[['M1'], ['M5']]} />.
              </li>
              <li>173 machos de recria, que não são categoria de cria pura <F c={[['R52', 'p.17–18']]} />.</li>
              <li>Cerca de 280 bezerras de menor peso ajustado a 205 dias, 172 kg em média: cerca de R$ 0,74 mi a R$ 15,30/kg <F c={[['M7']]} />.</li>
            </ul>
            Saem cerca de 830 UA, e o grupo vai de 1,10 para 0,89 UA/ha; para 0,80, se as 310 vacas sem toque já saíram ou saírem.
          </li>
          <li>
            <strong>Reter as outras bezerras até o toque de janeiro e as novilhas desta estação.</strong> As 228 novilhas vazias da Campina Grande ficam até o
            toque da reinseminação; a que der vazia sai. As novilhas confirmadas prenhes descem para a Inhumas conforme a reposição de cada fazenda.
          </li>
          <li>
            <strong>Vacas de 13 anos:</strong> as 83 prenhes ficam com a última cria e saem depois da desmama, pelos destinos A, B ou C, pesadas sem a gestação.
            A filha entra na seleção pelo próprio desempenho.
          </li>
          <li>
            <strong>Encurtar a estação de monta</strong> 15 a 20 dias por ano, até 90 dias <F c={[['N27', 'p.19, 41']]} />. Marcar os lotes de IATF por cor de
            brinco e concentrar touro e rodeio na semana do retorno de cio de cada lote.
          </li>
          <li>
            <strong>Touros:</strong> exame andrológico em todos 60 dias antes da estação <F c={[['N27', 'p.26']]} />; levar a Inhumas para perto de 1:40, como a
            Campina, até ter os touros da casa; reter 70–90 machos nesta desmama para a seleção; começar a lançar o pai de cada vaca.
          </li>
          <li>
            <strong>Creep na Inhumas:</strong> pesar os bezerros aos 4 meses e formar o lote com os que estão abaixo de 130 kg ajustados, e repesar aos 5 meses os de 130 a 140 kg. Medir o consumo e
            pesar na desmama.
          </li>
          <li>
            <strong>Medir o pasto e preparar a seca.</strong> Medir a altura do pasto por piquete e tirar gado abaixo de 10 cm <F c={[['N9', 'p.6']]} />: é o que
            separa a referência da capacidade real. Sal proteico para as vacas, de 0,1% a 0,3% do peso vivo <F c={[['N40', 'p.8']]} />. Vedar pasto para o fim da
            seca <F c={[['R25', 'p.27']]} />.
          </li>
          <li>
            <strong>Não crescer o rebanho até medir o pasto.</strong> O ciclo é de retenção de fêmeas em 2026 <F c={[['N12', 'p.1–2']]} />, com pico do bezerro
            esperado para novembro de 2027 <F c={[['M6']]} />. Mas uma bezerra retida hoje só dá cria em 2028/29, e produzir a própria novilha só empata com
            comprá-la quando ela emprenha cedo <F c={[['N7', 'p.8']]} />.
          </li>
        </ol>
      </Secao>

      <Secao n="12" titulo="Para conferir">
        <L>
          <li>
            <strong>310 vacas sem toque e sem parto desde 2025</strong> (269 na Campina Grande e 41 na Inhumas). Se estão no pasto, são improdutivas há duas
            estações; se já saíram, falta a baixa.
          </li>
          <li>
            <strong>180 novilhas prenhes na Inhumas</strong> sem nenhuma transferência lançada entre as fazendas. Foram desafiadas lá?
          </li>
          <li>
            <strong>336 novilhas de 2024 na Campina Grande sem serviço lançado nesta estação</strong>, com cerca de 330 kg. Vão ao touro agora ou ficam para a
            estação que vem?
          </li>
          <li>
            <strong>IATF de abril de 2026 das novilhas da Campina Grande:</strong> 15 prenhes em 250, com cerca de 18 meses. Foi uma IATF fora da estação, ou
            exame lançado como diagnóstico?
          </li>
          <li>
            <strong>1.120 fêmeas sem toque cedo na estação 2025/26:</strong> foram direto ao touro, sem IATF? Disso depende quantos touros faltam.
          </li>
          <li>
            <strong>Peso-alvo da bezerra:</strong> 200 kg na resposta do questionário e 220 kg no painel.
          </li>
          <li>
            <strong>Data de nascimento das vacas:</strong> todas as de 4 anos aparecem nascidas em outubro e todas as de 5, em dezembro. Se for data estimada,
            as contas por idade têm essa folga.
          </li>
          <li>
            <strong>Área útil e capim:</strong> 2.200 ha e 1.800 ha, toda humidícola. Toda a conta de lotação depende disso.
          </li>
          <li>
            <strong>Desmama, morte de bezerro, peso e valor de venda:</strong> não são lançados. Sem isso, desmama, mortalidade e receita saem de premissas.
          </li>
          <li>
            <strong>Pai das vacas e transferência entre fazendas:</strong> sem o pai da vaca não há avô materno; sem a transferência lançada, o fluxo entre as
            fazendas não aparece no sistema.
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
            Cada número citado foi conferido na página indicada. Os preços (M) foram lidos em 20 e 22/11/2026 e mudam todo dia.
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
