import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { arrobas, classificar, destino, kgDeArrobas, percentis, resumo, type Vaca } from '@/lib/fi-fcg/descarte/modelo';

const HOJE = new Date('2026-11-20T12:00:00Z');

const vaca = (id: number, extra: Partial<Vaca> = {}): Vaca => ({
  id,
  numero: String(id),
  propriedade_id: 739,
  nascimento: '2018-01-01',
  peso: 480,
  peso_data: '2026-07-15',
  escore: 3,
  toque: 'positivo',
  toque_anterior: 'positivo',
  bezerro_perdido: false,
  bezerro_percentil: 0.5,
  ...extra,
});

describe('arrobas e destino', () => {
  test('16,5 @ com 49% de rendimento são cerca de 505 kg', () => {
    assert.equal(Math.round(kgDeArrobas(16.5)), 505);
    assert.ok(Math.abs(arrobas(505) - 16.5) < 0.01);
  });

  test('A no peso, B perto, C longe, ? sem pesagem no ano', () => {
    assert.equal(destino(510, '2026-07-01', '2026-01-01'), 'A');
    assert.equal(destino(470, '2026-07-01', '2026-01-01'), 'B');
    assert.equal(destino(430, '2026-07-01', '2026-01-01'), 'C');
    assert.equal(destino(510, '2025-09-01', '2026-01-01'), '?');
    assert.equal(destino(null, null, '2026-01-01'), '?');
  });
});

describe('classificar', () => {
  test('vaca sem motivo fica fora', () => {
    assert.equal(classificar([vaca(1)], HOJE, 13).length, 0);
  });

  test('vazia, vazia dois anos, idade-limite, bezerro perdido e bezerro fraco', () => {
    const e = classificar(
      [
        vaca(1, { toque: 'negativo' }),
        vaca(2, { toque: 'negativo', toque_anterior: 'negativo' }),
        vaca(3, { nascimento: '2013-01-01' }),
        vaca(4, { bezerro_perdido: true }),
        vaca(5, { bezerro_percentil: 0.05 }),
      ],
      HOJE,
      13,
    );
    const m = (id: number) => e.find((x) => x.id === id)?.motivos;
    assert.deepEqual(m(1), ['vazia']);
    assert.deepEqual(m(2), ['vazia2']);
    assert.deepEqual(m(3), ['idade']);
    assert.deepEqual(m(4), ['perdeu']);
    assert.deepEqual(m(5), ['fraco']);
    assert.equal(e[0].id, 2, 'vazia dois anos vem primeiro');
  });

  test('prenhe com motivo sai depois da desmama e não entra na conta de destino', () => {
    const e = classificar([vaca(1, { nascimento: '2012-05-01', peso: 520 }), vaca(2, { toque: 'negativo', peso: 520 })], HOJE, 13);
    assert.equal(e.find((x) => x.id === 1)?.depois_da_desmama, true);
    const r = resumo(e);
    assert.equal(r.agora, 1);
    assert.equal(r.depois, 1);
    assert.equal(r.porDestino.find((x) => x.destino === 'A')?.n, 1);
  });

  test('a idade-limite vem do painel', () => {
    assert.equal(classificar([vaca(1, { nascimento: '2014-06-01' })], HOJE, 12).length, 1);
    assert.equal(classificar([vaca(1, { nascimento: '2014-06-01' })], HOJE, 13).length, 0);
  });
});

test('percentis: o mais leve é 0 e o mais pesado é 1', () => {
  const p = percentis([
    { id: 1, v: 200 },
    { id: 2, v: 150 },
    { id: 3, v: 180 },
  ]);
  assert.equal(p.get(2), 0);
  assert.equal(p.get(1), 1);
  assert.equal(p.get(3), 0.5);
});
