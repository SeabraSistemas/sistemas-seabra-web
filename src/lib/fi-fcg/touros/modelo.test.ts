import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { cobertura, p120, p205, pesoAjustado, plantel, ranquear, repasseDosToques, type Macho, type Mae } from '@/lib/fi-fcg/touros/modelo';

const macho = (id: number, fazenda: number, kgAos200: number | null, extra: Partial<Macho> = {}): Macho => ({
  id,
  numero: String(id),
  propriedade_id: fazenda,
  nascimento: '2025-11-01',
  pai_id: null,
  mae_id: null,
  pesagens: kgAos200 == null ? [] : [{ data: '2026-05-20', kg: kgAos200 }],
  ...extra,
});

describe('peso ajustado', () => {
  test('P205 escala a pesagem pela idade, com 30 kg ao nascer', () => {
    // 200 dias com 200 kg → 30 + 170 × 205/200 = 204,25
    assert.equal(p205(macho(1, 739, 200)), 30 + (170 * 205) / 200);
  });

  test('fora da janela não há peso', () => {
    assert.equal(pesoAjustado('2025-11-01', [{ data: '2025-12-01', kg: 60 }], 205, [150, 300]), null);
    assert.equal(p205({ nascimento: null, pesagens: [{ data: '2026-05-20', kg: 200 }] }), null);
  });

  test('usa a pesagem mais perto da idade alvo', () => {
    const m = { nascimento: '2025-11-01', pesagens: [{ data: '2026-02-08', kg: 120 }, { data: '2026-03-21', kg: 140 }] };
    // pesagens aos 99 e aos 140 dias: 140 fica a 20 dias do alvo e 99 a 21, então vale a de 140
    assert.equal(p120(m), 30 + (110 * 120) / 140);
  });
});

describe('ranqueamento', () => {
  test('ranqueia dentro de cada fazenda e marca os 10% melhores para reter', () => {
    const machos = [
      ...Array.from({ length: 20 }, (_, i) => macho(i + 1, 739, 150 + i * 3)),
      ...Array.from({ length: 10 }, (_, i) => macho(100 + i, 740, 160 + i * 2)),
    ];
    const c = ranquear(machos, new Map(), new Map(), new Map(), new Map());
    const inh = c.filter((x) => x.propriedade_id === 739);
    assert.equal(inh.filter((x) => x.faixa === 'reter').length, 2);
    assert.equal(inh.filter((x) => x.faixa === 'avaliar').length, 2);
    assert.equal(inh.find((x) => x.posicao === 1)?.id, 20);
    const cg = c.filter((x) => x.propriedade_id === 740);
    assert.equal(cg.filter((x) => x.faixa === 'reter').length, 1);
    assert.equal(cg.find((x) => x.posicao === 1)?.id, 109);
  });

  test('macho sem pesagem fica fora do ranking', () => {
    const c = ranquear([macho(1, 739, 200), macho(2, 739, null)], new Map(), new Map(), new Map(), new Map());
    assert.equal(c.find((x) => x.id === 2)?.faixa, 'sem peso');
    assert.equal(c.find((x) => x.id === 2)?.posicao, null);
  });

  test('traz pai, mãe, avô materno e meias-irmãs', () => {
    const mae: Mae = { id: 50, numero: 'V50', nascimento: '2015-01-01', pai_id: 900, partos: 4, p205_filhos: null, filhos_pesados: 0 };
    const c = ranquear(
      [macho(1, 739, 200, { pai_id: 800, mae_id: 50 })],
      new Map([[50, mae]]),
      new Map([
        [800, 'Touro IA A'],
        [900, 'Touro IA B'],
      ]),
      new Map([[50, 900]]),
      new Map([[800, 37]]),
    );
    assert.equal(c[0].pai, 'Touro IA A');
    assert.equal(c[0].mae?.numero, 'V50');
    assert.equal(c[0].avo_materno, 'Touro IA B');
    assert.equal(c[0].meias_irmas, 37);
    assert.deepEqual(cobertura(c), { total: 1, pai: 1, mae: 1, avo: 1 });
  });
});

describe('plantel de touros', () => {
  test('1:30 no mínimo e 1:25 no máximo, descarte de 15–25%', () => {
    const p = plantel([1200, 1600]);
    assert.deepEqual(p.necessarios, [40, 64]);
    assert.deepEqual(p.reposicaoAno, [6, 16]);
  });

  test('fêmeas no repasse: vazias no primeiro toque da IATF, mais as sem toque cedo', () => {
    const r = repasseDosToques(
      [
        { animal_id: 1, data: '2026-02-01', positivo: false },
        { animal_id: 1, data: '2026-07-01', positivo: true },
        { animal_id: 2, data: '2026-02-01', positivo: true },
        { animal_id: 3, data: '2026-07-01', positivo: true },
      ],
      '2026-05-01',
    );
    assert.deepEqual(r, [1, 2]);
  });
});
