'use client';

import { type DetalheAnimal, controlesDa, diaNumero, formatarData, formatarNumero } from '@/lib/bianchi/pares';

const L = 900;
const A = 220;
const M = { esq: 40, dir: 12, topo: 14, base: 28 };

/**
 * Linha do tempo do animal: cada lactação é uma faixa; os controles são
 * pontos ligados dentro da faixa; partos registrados (crias) são linhas
 * verticais tracejadas. O par em destaque fica com a faixa mais forte.
 */
export function GraficoLactacoes({ det, destaque }: { det: DetalheAnimal; destaque?: [number, number] | null }) {
  const lacts = [...det.lactacoes].sort((a, b) => diaNumero(a.inicio) - diaNumero(b.inicio));
  const datas = [
    ...lacts.flatMap((l) => [l.inicio, l.fim ?? new Date().toISOString().slice(0, 10)]),
    ...det.controles.map((c) => c.data),
  ];
  if (!datas.length) return null;
  const x0 = Math.min(...datas.map(diaNumero)) - 10;
  const x1 = Math.max(...datas.map(diaNumero)) + 10;
  const yMax = Math.max(1, ...det.controles.map((c) => Number(c.litros ?? 0))) * 1.15;
  const px = (d: string) => M.esq + ((diaNumero(d) - x0) / (x1 - x0)) * (L - M.esq - M.dir);
  const py = (v: number) => A - M.base - (v / yMax) * (A - M.base - M.topo);

  const anos: number[] = [];
  for (let a = new Date(x0 * 864e5).getUTCFullYear() + 1; a <= new Date(x1 * 864e5).getUTCFullYear(); a++) anos.push(a);

  return (
    <svg viewBox={`0 0 ${L} ${A}`} className="h-auto w-full" role="img" aria-label="Lactações e controles do animal">
      {anos.map((a) => {
        const x = px(`${a}-01-01`);
        return (
          <g key={a}>
            <line x1={x} x2={x} y1={M.topo} y2={A - M.base} stroke="var(--rule-hair)" />
            <text x={x + 3} y={A - 10} fontSize="11" fill="var(--ink-2)">{a}</text>
          </g>
        );
      })}
      {[0, yMax / 2, yMax].map((v) => (
        <text key={v} x={4} y={py(v) + 4} fontSize="10" fill="var(--ink-2)">{formatarNumero(v, 1)}</text>
      ))}

      {lacts.map((l, i) => {
        const emDestaque = destaque ? destaque.includes(l.id) : false;
        const xa = px(l.inicio);
        const cs = controlesDa(l, det.controles);
        // Lactação aberta: a faixa vai até o último controle dela (ou até hoje).
        const fimFaixa = l.fim ?? cs[cs.length - 1]?.data ?? new Date().toISOString().slice(0, 10);
        const xb = px(fimFaixa);
        return (
          <g key={l.id}>
            <rect
              x={xa}
              y={M.topo}
              width={Math.max(2, xb - xa)}
              height={A - M.base - M.topo}
              fill={emDestaque ? 'var(--sage-100)' : 'var(--paper-2)'}
              stroke={emDestaque ? 'var(--sage-700)' : 'none'}
              rx={4}
            />
            <text x={xa + 4} y={M.topo + 13} fontSize="11" fontWeight={600} fill="var(--ink-1)">L{i + 1}</text>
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

      {det.crias.map((c) => {
        const x = px(c.nascimento);
        return (
          <g key={`${c.numero}-${c.nascimento}`}>
            <line x1={x} x2={x} y1={M.topo} y2={A - M.base} stroke="var(--aviso)" strokeDasharray="4 3" strokeWidth={1.5} />
            <title>{`Cria ${c.numero} nascida em ${formatarData(c.nascimento)}`}</title>
          </g>
        );
      })}
    </svg>
  );
}
