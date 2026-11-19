import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { caminhoDoEnvio, nomeSeguro, tamanhoLegivel, tipoDoArquivo, validarEnvio, LIMITE_BYTES } from '@/lib/fi-fcg/drone';

describe('envio de drone', () => {
  test('tipo pela extensão quando o navegador deixa em branco', () => {
    assert.equal(tipoDoArquivo('DJI_0001.MOV', ''), 'video/quicktime');
    assert.equal(tipoDoArquivo('voo.mp4', 'video/mp4'), 'video/mp4');
    assert.equal(tipoDoArquivo('planilha.xlsx', ''), null);
  });
  test('nome seguro tira acento, espaço e barra', () => {
    assert.equal(nomeSeguro('Voo da Inhumas ç/1.mp4'), 'Voo_da_Inhumas_c_1.mp4');
    assert.equal(nomeSeguro('../../x'), 'x');
  });
  test('caminho por fazenda e dia', () => {
    assert.equal(caminhoDoEnvio('abc', 739, 'a b.mp4', new Date('2026-11-19T12:00:00Z')), '739/2026-11-19/abc-a_b.mp4');
    assert.equal(caminhoDoEnvio('abc', null, 'a.mp4', new Date('2026-11-19T12:00:00Z')), 'geral/2026-11-19/abc-a.mp4');
  });
  test('valida tipo, vazio e 5 GB', () => {
    assert.equal(validarEnvio('a.mp4', 'video/mp4', 10).ok, true);
    assert.equal(validarEnvio('a.pdf', 'application/pdf', 10).ok, false);
    assert.equal(validarEnvio('a.mp4', 'video/mp4', 0).ok, false);
    assert.equal(validarEnvio('a.mp4', 'video/mp4', LIMITE_BYTES + 1).ok, false);
  });
  test('tamanho legível', () => {
    assert.equal(tamanhoLegivel(1.5 * 1024 ** 3), '1,5 GB');
    assert.equal(tamanhoLegivel(300 * 1024 ** 2), '300 MB');
  });
});
