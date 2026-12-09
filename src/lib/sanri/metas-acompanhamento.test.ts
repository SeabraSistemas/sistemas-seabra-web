import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  faixasTexto,
  lancamentoTexto,
  mapResultado,
  periodos,
  periodoValido,
  resultadoTexto,
  validarLancamento,
  valorTexto,
  type MetaResultado,
} from '@/lib/sanri/metas-acompanhamento';

function meta(p: Partial<MetaResultado>): MetaResultado {
  return {
    id: 'x',
    ordem: 1,
    responsavel: 'campo',
    grupo: 'Crias',
    nome: 'Meta',
    medida: '',
    unidade: 'pct',
    melhor: 'menor',
    fonte: 'sistema',
    aDefinir: false,
    regraDeOuro: false,
    faixas: [10, 8.5, 7],
    valores: [25, 50, 75],
    valor: 5,
    detalhe: null,
    faixa: 3,
    premio: 75,
    travada: false,
    ...p,
  };
}

describe('periodos', () => {
  test('do semestre atual para trás até o 1º de 2026', () => {
    assert.deepEqual(periodos('2026-12-04'), [
      { ano: 2026, semestre: 2 },
      { ano: 2026, semestre: 1 },
    ]);
    assert.equal(periodos('2027-03-01')[0].ano, 2027);
    assert.equal(periodos('2027-03-01').length, 3);
  });
  test('periodoValido recusa semestre futuro e formato errado', () => {
    assert.deepEqual(periodoValido('2026-1', '2026-12-04'), { ano: 2026, semestre: 1 });
    assert.equal(periodoValido('2027-1', '2026-12-04'), null);
    assert.equal(periodoValido('2025-2', '2026-12-04'), null);
    assert.equal(periodoValido('2026-3', '2026-12-04'), null);
    assert.equal(periodoValido(undefined, '2026-12-04'), null);
  });
});

describe('resultadoTexto', () => {
  test('em 2027 mostra R$; na prévia de 2026 nunca mostra R$', () => {
    assert.equal(resultadoTexto(meta({}), false), 'R$ 75');
    assert.equal(resultadoTexto(meta({}), true), 'meta cheia');
    assert.equal(resultadoTexto(meta({ faixa: 2, premio: 50 }), true), '75% da meta');
    assert.equal(resultadoTexto(meta({ faixa: 1, premio: 25 }), true), '50% da meta');
    assert.equal(resultadoTexto(meta({ travada: true, premio: 0 }), true), 'não vale');
    assert.ok(!resultadoTexto(meta({ travada: true, premio: 0 }), true).includes('R$'));
  });
  test('sem dado, a definir e abaixo', () => {
    assert.equal(resultadoTexto(meta({ valor: null, faixa: null }), false), 'sem dado');
    assert.equal(resultadoTexto(meta({ valor: null, faixa: null, aDefinir: true }), false), 'a definir');
    assert.equal(resultadoTexto(meta({ faixa: 0, premio: 0 }), false), 'abaixo');
  });
});

describe('formatação igual à do banco', () => {
  test('valorTexto', () => {
    assert.equal(valorTexto({ valor: 5.9, unidade: 'pct' }), '5,9%');
    assert.equal(valorTexto({ valor: 164, unidade: 'g_dia' }), '164 g/dia');
    assert.equal(valorTexto({ valor: 2.9, unidade: 'litros' }), '2,90 L');
    assert.equal(valorTexto({ valor: 0, unidade: 'contagem' }), 'nenhuma acima de 25 mil');
    assert.equal(valorTexto({ valor: null, unidade: 'pct' }), null);
  });
  test('faixasTexto', () => {
    assert.equal(faixasTexto({ faixas: [10, 8.5, 7], unidade: 'pct', melhor: 'menor' }), 'até 10 / 8,5 / 7%');
    assert.equal(faixasTexto({ faixas: [130, 145, 160], unidade: 'g_dia', melhor: 'maior' }), '130 / 145 / 160 g/dia ou mais');
    assert.equal(faixasTexto({ faixas: [3, 3.1, 3.2], unidade: 'litros', melhor: 'maior' }), '3,00 / 3,10 / 3,20 L ou mais');
    assert.equal(faixasTexto({ faixas: [2, 1, 0], unidade: 'contagem', melhor: 'menor' }), 'no máximo 2 / 1 / 0 acima de 25 mil');
  });
});

describe('mapResultado', () => {
  test('lê o jsonb de metas_premio_resultado', () => {
    const r = mapResultado({
      ano: 2026,
      semestre: 2,
      inicio: '2026-07-01',
      fim: '2026-12-31',
      ate: '2026-12-04',
      final: false,
      previa: true,
      cadastro_ano: 2027,
      regra_de_ouro: { ok: false, minimo: 90, partos: { pct: 19.5, total: 87, em_dia: 17 }, obitos: { pct: 52.4, total: 21, em_dia: 11 }, contagem: null },
      metas: [
        { id: 'b', ordem: 2, responsavel: 'campo', nome: 'B', unidade: 'pct', melhor: 'menor', faixas: [1, 2, 3], valores: [25, 50, 75], valor: null, faixa: null, premio: 0 },
        { id: 'a', ordem: 1, responsavel: 'campo', nome: 'A', unidade: 'pct', melhor: 'menor', faixas: [10, 8.5, 7], valores: [25, 50, 75], valor: 5.9, faixa: 3, premio: 0, travada: true, regra_de_ouro: true },
      ],
      totais: { campo: { premio: 75, maximo: 450, teto: 750, medidas: 6, metas: 10 }, escritorio: { premio: 0, maximo: 0, teto: 225, medidas: 0, metas: 3 } },
    });
    assert.ok(r);
    assert.equal(r.previa, true);
    assert.equal(r.cadastroAno, 2027);
    assert.deepEqual(r.metas.map((m) => m.id), ['a', 'b']);
    assert.equal(r.metas[0].travada, true);
    assert.equal(r.regraDeOuro.contagem, null);
    assert.equal(r.regraDeOuro.partos.emDia, 17);
    assert.equal(r.totais.campo.teto, 750);
  });
  test('devolve null sem o essencial', () => {
    assert.equal(mapResultado(null), null);
    assert.equal(mapResultado({ ano: 2026, semestre: 3, metas: [] }), null);
  });
});

describe('validarLancamento', () => {
  const hoje = '2026-12-04';
  test('nota de 0 a 10 com vírgula', () => {
    const l = validarLancamento({ metaId: 'limpeza', data: '2026-12-01', valor: '8,5' }, hoje);
    assert.equal(typeof l, 'object');
    assert.equal((l as { valor: number }).valor, 8.5);
    assert.equal(validarLancamento({ metaId: 'limpeza', data: '2026-12-01', valor: '11' }, hoje), 'nota de 0 a 10');
  });
  test('CCS individual: até 1 milhão não passa do total', () => {
    const l = validarLancamento({ metaId: 'ccs_individual', data: '2026-12-01', numerador: '120', denominador: '190' }, hoje);
    assert.deepEqual([(l as { numerador: number }).numerador, (l as { denominador: number }).denominador], [120, 190]);
    assert.equal(typeof validarLancamento({ metaId: 'ccs_individual', data: '2026-12-01', numerador: '200', denominador: '190' }, hoje), 'string');
  });
  test('contagem só aceita igual (1) ou diferente (0)', () => {
    assert.equal((validarLancamento({ metaId: 'contagem', data: '2026-12-01', valor: 0 }, hoje) as { valor: number }).valor, 0);
    assert.equal(typeof validarLancamento({ metaId: 'contagem', data: '2026-12-01', valor: 2 }, hoje), 'string');
  });
  test('recusa data futura, data inexistente e tipo que não é lançável', () => {
    assert.equal(typeof validarLancamento({ metaId: 'cbt', data: '2026-12-05', valor: 10 }, hoje), 'string');
    assert.equal(typeof validarLancamento({ metaId: 'cbt', data: '2026-02-30', valor: 10 }, hoje), 'string');
    assert.equal(typeof validarLancamento({ metaId: 'bercario', data: '2026-12-01', valor: 10 }, hoje), 'string');
  });
  test('lancamentoTexto', () => {
    assert.equal(lancamentoTexto({ metaId: 'ccs_individual', valor: 0, numerador: 120, denominador: 190 }), '120 de 190 cabras até 1 milhão');
    assert.equal(lancamentoTexto({ metaId: 'contagem', valor: 1, numerador: null, denominador: null }), 'igual ao sistema');
    assert.equal(lancamentoTexto({ metaId: 'cbt', valor: 18, numerador: null, denominador: null }), '18 mil UFC/mL');
  });
});
