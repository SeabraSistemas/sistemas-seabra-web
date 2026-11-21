import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CITADAS, TODAS_REFERENCIAS } from '@/lib/fi-fcg/relatorio/referencias';

const pagina = readFileSync(new URL('../../../app/FI_FCG/(app)/relatorio/page.tsx', import.meta.url), 'utf8');

test('toda fonte listada existe nas referências', () => {
  const ids = new Set(TODAS_REFERENCIAS.map((r) => r.id));
  for (const id of CITADAS) assert.ok(ids.has(id), `falta a referência ${id}`);
});

test('toda citação da página está na lista, e toda fonte da lista é citada', () => {
  const usadas = new Set([...pagina.matchAll(/\['([RNM]\d+)'/g)].map((m) => m[1]));
  const lista = new Set<string>(CITADAS);
  for (const id of usadas) assert.ok(lista.has(id), `${id} é citada mas não está em CITADAS`);
  for (const id of lista) assert.ok(usadas.has(id), `${id} está em CITADAS mas não é citada`);
});

test('ids das referências não se repetem', () => {
  const ids = TODAS_REFERENCIAS.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});
