'use client';

import { type DetalheAnimal, type Par, controlesDa, diaNumero, formatarData, formatarNumero, partosDa } from '@/lib/bianchi/pares';

const L = 900;
const A = 250;
const M = { esq: 40, dir: 12, topo: 44, base: 28 };

function mesAno(data: string): string {
  const [a, m] = data.slice(0, 10).split('-');
  return `${m}/${a.slice(2)}`;
}

/**
 * Linha do tempo do animal. Faixa = lactação; pontos = controles (litros).
 * Os PARTOS da própria ovelha ficam numa linha acima do gráfico, com a data
 * (crias de transferência de embrião não entram: ela foi só doadora).
 * No par em conferência, um colchete mostra o intervalo sem controle entre
 * as duas lactações.
 */
export function GraficoLactacoes({ det, par }: { det: DetalheAnimal; par?: Par | null }) {
  const lacts = [...det.lactacoes].sort((a, b) => diaNumero(a.inicio) - diaNumero(b.inicio));
  const partos = partosDa(det.crias);
  const hoje = new Date().toISOString().slice(0, 10);
  const datas = [
    ...lacts.flatMap((l) => [l.inicio, l.fim ?? hoje]),
    ...det.controles.map((c) => c.data),
  ];
  if (!datas.length) return null;
  const x0 = Math.min(...datas.map(diaNumero)) - 20;
  const x1 = Math.max(...datas.map(diaNumero)) + 20;
  const yMax = Math.max(1, ...det.controles.map((c) => Number(c.litros ?? 0))) * 1.15;
  const px = (d: string) => M.esq + ((diaNumero(d) - x0) / (x1 - x0)) * (L - M.esq - M.dir);
  const py = (v: number) => A - M.base - (v / yMax) * (A - M.base - M.topo);
  const visiveis = partos.filter((p) => diaNumero(p.data) >= x0 && diaNumero(p.data) <= x1);

  const anos: number[] = [];
  for (let a = new Date(x0 * 864e5).getUTCFullYear() + 1; a <= new Date(x1 * 864e5).getUTCFullYear(); a++) anos.push(a);

  const emPar = (id: number) => (par ? par.atual.id === id || par.proxima.id === id : false);
  const temParto = par ? par.partosEntre.length > 0 : false;
  const corPar = temParto ? 'var(--sage-700)' : 'var(--aviso)';

  return (
    <div>
      <svg viewBox={`0 0 ${L} ${A}`} className="h-auto w-full" role="img" aria-label="Lactações, controles e partos do animal">
        {anos.map((a) => {
          const x = px(`${a}-01-01`);
          return (
            <g key={a}>
              <line x1={x} x2={x} y1={M.topo} y2={A - M.base} stroke="var(--rule-hair)" />
              <text x={x + 3} y={A - 10} fontSize="11" fill="var(--ink-2)">{a}</text>
            </g>
          );
        })}
        {(!anos.length || px(`${anos[0]}-01-01`) - M.esq > 45) && (
          <text x={M.esq + 3} y={A - 10} fontSize="11" fill="var(--ink-2)">{new Date(x0 * 864e5).getUTCFullYear()}</text>
        )}
        {[0, yMax / 2, yMax].map((v) => (
          <text key={v} x={4} y={py(v) + 4} fontSize="10" fill="var(--ink-2)">{formatarNumero(v, 1)}</text>
        ))}
        <text x={4} y={M.topo - 30} fontSize="10" fill="var(--ink-2)">Partos</text>

        {lacts.map((l, i) => {
          const destaque = emPar(l.id);
          const xa = px(l.inicio);
          const cs = controlesDa(l, det.controles);
          const fimFaixa = l.fim ?? cs[cs.length - 1]?.data ?? hoje;
          const xb = px(fimFaixa);
          return (
            <g key={l.id}>
              <rect
                x={xa}
                y={M.topo}
                width={Math.max(2, xb - xa)}
                height={A - M.base - M.topo}
                fill={destaque ? 'var(--sage-100)' : 'var(--paper-2)'}
                stroke={destaque ? 'var(--sage-700)' : 'none'}
                strokeWidth={1.5}
                rx={4}
              />
              <text x={xa + 4} y={M.topo + 14} fontSize="12" fontWeight={700} fill="var(--ink-0)">L{i + 1}</text>
              {cs.length > 1 && (
                <polyline
                  points={cs.map((c) => `${px(c.data)},${py(Number(c.litros ?? 0))}`).join(' ')}
                  fill="none"
                  stroke="var(--ink-1)"
                  strokeWidth={1.5}
                />
              )}
              {cs.map((c) => (
                <circle key={c.data} cx={px(c.data)} cy={py(Number(c.litros ?? 0))} r={3.2} fill="var(--bay-600)">
                  <title>{`${formatarData(c.data)} · ${formatarNumero(c.litros, 2)} L`}</title>
                </circle>
              ))}
            </g>
          );
        })}

        {det.controles
          .filter((c) => !lacts.some((l) => controlesDa(l, [c]).length))
          .map((c) => (
            <circle key={`fora-${c.data}`} cx={px(c.data)} cy={py(Number(c.litros ?? 0))} r={3.2} fill="var(--ink-2)">
              <title>{`${formatarData(c.data)} · ${formatarNumero(c.litros, 2)} L (fora de lactação)`}</title>
            </circle>
          ))}

        {visiveis.map((p) => {
          const x = px(p.data);
          return (
            <g key={p.data}>
              <line x1={x} x2={x} y1={M.topo - 8} y2={A - M.base} stroke="var(--sage-700)" strokeWidth={1} opacity={0.35} />
              <path d={`M${x - 6},${M.topo - 16} L${x + 6},${M.topo - 16} L${x},${M.topo - 6} Z`} fill="var(--sage-700)" />
              <text x={x} y={M.topo - 21} fontSize="10" fontWeight={600} textAnchor="middle" fill="var(--sage-700)">
                {mesAno(p.data)}
              </text>
              <title>{`Parto em ${formatarData(p.data)} · ${p.crias.length} ${p.crias.length === 1 ? 'cria' : 'crias'}`}</title>
            </g>
          );
        })}

        {par?.ultimoControle && par.primeiroControle && (() => {
          const xa = px(par.ultimoControle.data);
          const xb = px(par.primeiroControle.data);
          const y = A - M.base - 10;
          return (
            <g>
              <line x1={xa} x2={xb} y1={y} y2={y} stroke={corPar} strokeWidth={2} />
              <line x1={xa} x2={xa} y1={y - 6} y2={y + 6} stroke={corPar} strokeWidth={2} />
              <line x1={xb} x2={xb} y1={y - 6} y2={y + 6} stroke={corPar} strokeWidth={2} />
              <rect x={(xa + xb) / 2 - 62} y={y - 22} width={124} height={16} rx={3} fill="var(--paper-0)" opacity={0.9} />
              <text x={(xa + xb) / 2} y={y - 10} fontSize="11" fontWeight={700} textAnchor="middle" fill={corPar}>
                {par.diasEntreControles} dias sem controle
              </text>
            </g>
          );
        })()}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-1">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-sm bg-paper-2 ring-1 ring-rule" /> Lactação (L1, L2…)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-bay-600" /> Controle leiteiro (litros)
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="12" height="10" aria-hidden><path d="M0,0 L12,0 L6,10 Z" fill="var(--sage-700)" /></svg> Parto da ovelha (mês/ano)
        </span>
        {par && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5" style={{ background: corPar }} /> Intervalo sem controle do par em conferência
          </span>
        )}
      </div>
    </div>
  );
}
