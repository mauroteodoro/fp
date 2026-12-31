import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUDANCAS, TERMOS, PRIVACIDADE, VERSAO, maior, mudancasAAceitar } from '../../app/js/textos/legais.js';

test('cada mudança aponta para uma parte que existe e diz o que e por quê, da mais nova à mais velha', () => {
  for (const [i, m] of MUDANCAS.entries()) {
    const t = { termos: TERMOS, privacidade: PRIVACIDADE }[m.texto];
    assert.ok(t.secoes.some(([titulo]) => titulo === m.secao), m.secao);
    assert.ok(m.oQue && m.porque && /^\d{4}-\d\d-\d\d(-\d+)?$/.test(m.versao));
    if (i) assert.equal(maior(MUDANCAS[i - 1].versao, m.versao), MUDANCAS[i - 1].versao);
  }
});
test('toda versão nova pede o aceite, e só de quem ainda não a aceitou', () => {
  const lista = [{ versao: '2026-12-25-10', aceite: true }, { versao: '2026-12-25-9' }, { versao: '2026-12-25-2', aceite: true }];
  const pede = (v) => mudancasAAceitar(v, lista).map((m) => m.versao);
  assert.deepEqual(pede('2026-12-25-10'), []);
  assert.deepEqual(pede('2026-12-25-9'), ['2026-12-25-10']);
  assert.deepEqual(pede('2026-12-25-2'), ['2026-12-25-10', '2026-12-25-9']);
  assert.deepEqual(pede('2026-12-25'), ['2026-12-25-10', '2026-12-25-9', '2026-12-25-2']);
  assert.deepEqual(mudancasAAceitar(VERSAO), []);
  assert.equal(maior(undefined, undefined), '');
  assert.equal(maior('2026-12-25-2', undefined), '2026-12-25-2');
});
