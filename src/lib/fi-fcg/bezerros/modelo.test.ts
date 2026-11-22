import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { listaCreep, selecionarBezerras, type Bezerro, type MaeInfo } from '@/lib/fi-fcg/bezerros/modelo';

const HOJE = new Date('2026-03-15T12:00:00Z');

const bez = (id: number, nasc: string, kg: number | null, data: string | null, extra: Partial<Bezerro> = {}): Bezerro => ({
  id,
  numero: String(id),
  propriedade_id: 739,
  sexo: 'macho',
  nascimento: nasc,
  pesagens: kg != null && data ? [{ data, kg }] : [],
  mae_id: null,
  pai_id: null,
  ...extra,
});

describe('lista do creep', () => {
  test('marca creep abaixo de 130 kg aos 120 dias e repesagem de 130 a 140', () => {
    // nascidos em 2025-11-15, pesados com 120 dias em 2026-03-15
    const l = listaCreep(
      [bez(1, '2025-11-15', 120, '2026-03-15'), bez(2, '2025-11-15', 135, '2026-03-15'), bez(3, '2025-11-15', 150, '2026-03-15')],
      HOJE,
    );
    const f = (id: number) => l.find((x) => x.id === id)?.faixa;
    assert.equal(f(1), 'creep');
    assert.equal(f(2), 'olhar');
    assert.equal(f(3), 'ok');
    assert.equal(l[0].id, 1, 'o mais leve primeiro');
  });

  test('só entra bezerro de 3 a 8 meses', () => {
    const l = listaCreep([bez(1, '2026-02-01', null, null), bez(2, '2025-06-01', 200, '2026-01-01')], HOJE);
    assert.equal(l.length, 0);
  });

  test('sem pesagem na janela fica marcado', () => {
    const l = listaCreep([bez(1, '2025-11-15', null, null)], HOJE);
    assert.equal(l[0].faixa, 'sem peso');
  });
});

describe('seleção das bezerras', () => {
  test('ficam as N melhores pelo P205, nas duas fazendas juntas', () => {
    const b = [
      bez(1, '2025-11-01', 180, '2026-05-20', { sexo: 'femea' }),
      bez(2, '2025-11-01', 220, '2026-05-20', { sexo: 'femea', propriedade_id: 740 }),
      bez(3, '2025-11-01', 200, '2026-05-20', { sexo: 'femea' }),
      bez(4, '2025-11-01', null, null, { sexo: 'femea' }),
    ];
    const s = selecionarBezerras(b, 2, new Map(), new Map(), new Map());
    assert.deepEqual(
      s.filter((x) => x.faixa === 'reter').map((x) => x.id),
      [2, 3],
    );
    assert.equal(s.find((x) => x.id === 1)?.faixa, 'vender');
    assert.equal(s.find((x) => x.id === 4)?.faixa, 'sem peso');
  });

  test('filha de vaca de 13 anos é marcada e ainda pode ficar', () => {
    const maes = new Map<number, MaeInfo>([[10, { numero: 'V10', idade: 14, partos: 9 }]]);
    const s = selecionarBezerras([bez(1, '2025-11-01', 230, '2026-05-20', { sexo: 'femea', mae_id: 10, pai_id: 7 })], 1, maes, new Map([[7, 'IA 7'], [8, 'IA 8']]), new Map([[10, 8]]));
    assert.equal(s[0].filha_de_vaca_velha, true);
    assert.equal(s[0].faixa, 'reter');
    assert.equal(s[0].pai, 'IA 7');
    assert.equal(s[0].avo_materno, 'IA 8');
  });
});
