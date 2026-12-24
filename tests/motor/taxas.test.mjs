import { test } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) };
globalThis.document = { hidden: false, addEventListener() {} };
const { atualizarTaxas, taxasAgora, aoMudarTaxas } = await import('../../app/js/dados/taxas.js');

const certa = { ok: true, json: async () => [{ data: '01/01/2999', valor: '2.50' }, { data: '01/01/2000', valor: '1' }] };
// a página de erro do BCB: responde 200, mas não é JSON
const paginaDeErro = { ok: true, json: async () => { throw new SyntaxError('<html>'); } };

test('taxas do Banco Central: valor mais novo, insistência e aviso honesto quando falha', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 24, 17, 0) });
  const original = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms) => { const id = original(ms < 5000 ? f : () => {}, 0); if (ms >= 5000) id.unref(); return id; };
  const buscas = globalThis.fetch;
  t.after(() => { globalThis.setTimeout = original; globalThis.fetch = buscas; });

  // cada série falha duas vezes antes de responder
  const vezes = {};
  globalThis.fetch = async (u) => { vezes[u] = (vezes[u] || 0) + 1; return vezes[u] < 3 ? paginaDeErro : certa; };
  const passos = [];
  const parar = aoMudarTaxas((e) => passos.push(e.consultando));
  await atualizarTaxas();
  assert.deepEqual(passos, [true, false]);
  assert.deepEqual(taxasAgora().faltam, []);
  assert.equal(taxasAgora().selic.v, 2.5);
  assert.equal(taxasAgora().selic.data, '24/12/2026'); // não mostra data no futuro
  const em = taxasAgora().em;
  assert.equal(em, Date.now());

  // só o IPCA falha: as outras valem, mas a data da última atualização não anda
  t.mock.timers.setTime(em + 60000);
  globalThis.fetch = async (u) => (u.includes('13522') ? paginaDeErro : certa);
  await atualizarTaxas();
  assert.deepEqual(taxasAgora().faltam, ['ipca']);
  assert.equal(taxasAgora().em, em);
  assert.equal(taxasAgora().ipca.v, 2.5);
  assert.equal(JSON.parse(guardado.get('norte:taxas')).em, em);
  parar();
});
