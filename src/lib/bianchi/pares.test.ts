import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type DetalheAnimal, montarPares, partosDa, revisaoDesfazivel, diferencaDias, formatarData } from '@/lib/bianchi/pares';

const base: DetalheAnimal = {
  animal: { id: 1, numero: '20514', nome: null, status: 'ativo', categoria: 'seca', nascimento: '2020-01-01', raca: 'Lacaune' },
  lactacoes: [
    { id: 30, inicio: '2024-05-12', fim: '2024-10-30', dias: 171, total: 300, media_corrigida: 1.7, metodo: 'INFERIDO_GAP_FINAL', prox_id: null, candidato: false },
    { id: 10, inicio: '2023-03-05', fim: '2023-07-19', dias: 136, total: 250, media_corrigida: 1.8, metodo: 'DEFINITIVO_FILHO', prox_id: 20, candidato: true },
    { id: 20, inicio: '2023-09-17', fim: '2024-03-13', dias: 178, total: 337, media_corrigida: 1.9, metodo: 'INFERIDO_GAP', prox_id: 30, candidato: true },
  ],
  controles: [
    { data: '2023-04-04', litros: 2 },
    { data: '2023-05-03', litros: 1.8 },
    { data: '2023-10-17', litros: 2.1 },
    { data: '2023-12-07', litros: 1.5 },
    { data: '2024-06-11', litros: 2.2 },
  ],
  crias: [{ numero: '24001', nascimento: '2024-05-10' }],
  revisoes: [],
};

test('monta um par por lactação candidata, em ordem de início', () => {
  const pares = montarPares(base);
  assert.equal(pares.length, 2);
  assert.equal(pares[0].atual.id, 10);
  assert.equal(pares[0].proxima.id, 20);
  assert.equal(pares[1].atual.id, 20);
});

test('intervalo entre o último controle e o primeiro da próxima', () => {
  const [p] = montarPares(base);
  assert.equal(p.ultimoControle?.data, '2023-05-03');
  assert.equal(p.primeiroControle?.data, '2023-10-17');
  assert.equal(p.diasEntreControles, diferencaDias('2023-05-03', '2023-10-17'));
  assert.equal(p.diasFimInicio, diferencaDias('2023-07-19', '2023-09-17'));
});

test('parto registrado perto do início da próxima aparece no par e vira "certa"', () => {
  const pares = montarPares(base);
  assert.equal(pares[0].partosEntre.length, 0);
  assert.equal(pares[0].indicador.nivel, 'unir');
  assert.deepEqual(pares[1].partosEntre.map((p) => p.crias), [['24001']]);
  assert.equal(pares[1].indicador.nivel, 'certa');
});

test('cria de transferência de embrião não conta como parto da doadora', () => {
  const det: DetalheAnimal = {
    ...base,
    crias: [
      { numero: 'TE1', nascimento: '2024-05-10', te: true },
      { numero: 'TE2', nascimento: '2024-05-12', te: true },
    ],
  };
  const pares = montarPares(det);
  assert.equal(pares[1].partosEntre.length, 0);
  assert.equal(pares[1].teEntre, 2);
  assert.equal(pares[1].indicador.nivel, 'unir');
});

test('gêmeos nascidos com até 5 dias de diferença são um parto só', () => {
  const partos = partosDa([
    { numero: 'A', nascimento: '2024-05-23' },
    { numero: 'B', nascimento: '2024-05-23' },
    { numero: 'C', nascimento: '2025-06-01' },
    { numero: 'D', nascimento: '2025-06-01', te: true },
  ]);
  assert.deepEqual(partos, [
    { data: '2024-05-23', crias: ['A', 'B'] },
    { data: '2025-06-01', crias: ['C'] },
  ]);
});

test('decisão "ok" fica presa ao par certo; a mais recente é a desfazível', () => {
  const det: DetalheAnimal = {
    ...base,
    revisoes: [
      { id: 7, lactacao_id: 10, prox_lactacao_id: 20, decisao: 'ok', em: '2026-12-01', inicio: null, fim_antes: null, prox_inicio: null },
      { id: 9, lactacao_id: 20, prox_lactacao_id: 30, decisao: 'ok', em: '2026-12-01', inicio: null, fim_antes: null, prox_inicio: null },
    ],
  };
  const pares = montarPares(det);
  assert.equal(pares[0].revisao?.id, 7);
  assert.equal(pares[1].revisao?.id, 9);
  assert.equal(revisaoDesfazivel(det)?.id, 9);
});

test('datas em dd/mm/aaaa sem fuso', () => {
  assert.equal(formatarData('2023-03-05'), '05/03/2023');
  assert.equal(formatarData(null), '–');
});
