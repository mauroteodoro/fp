import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTaxas } from '../../app/js/dados/taxas.js';

test('usa o último valor da série e não mostra data no futuro', async () => {
  const guardado = new Map();
  globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) };
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => [{ data: '01/01/2999', valor: '2.50' }, { data: '01/01/2000', valor: '1' }] });
  try {
    const t = await carregarTaxas({ forcar: true });
    assert.equal(t.selic.v, 2.5);
    assert.notEqual(t.selic.data, '01/01/2999');
    globalThis.fetch = async () => { throw new Error('sem rede'); };
    const depois = await carregarTaxas({ forcar: true });
    assert.equal(depois.falhou, true);
    assert.equal(depois.cdi.v, 2.5);
  } finally {
    globalThis.fetch = original;
    delete globalThis.localStorage;
  }
});
