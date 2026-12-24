// A bolsa em Investimentos: o que o servidor tira da brapi e o que o app faz com a lista.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { resumir, validade, cotacoes, esquecer } from '../../servidor/bolsa.js';
import { procurar, maisNegociados, alternar, acompanhados, quando } from '../../app/js/motor/bolsa.js';

const cru = (symbol, longName, subType, lastPrice, changePercent = 1) => ({ symbol, longName, subType, quote: { lastPrice, changePercent } });
const CRUS = [cru('PETR4', 'Petróleo Brasileiro S.A.', 'stock', 30), cru('PETR4F', 'Petróleo', 'stock', 30), cru('MXRF11', 'Maxi Renda FII', 'fii', 9.5, null), cru('XXXX3', 'Sem preço', 'stock', null), cru('B3SA3', 'B3 S.A. Bolsa Brasil', 'stock', 12, -2)];

test('o servidor fica só com papéis negociáveis e com preço', () => {
  assert.deepEqual(resumir(CRUS).map((x) => [x.c, x.t, x.p, x.v]), [['PETR4', 'acao', 30, 1], ['MXRF11', 'fii', 9.5, null], ['B3SA3', 'acao', 12, -2]]);
  assert.deepEqual(resumir(null), []);
});

test('no pregão a cotação vale meia hora; fechado, bem mais, sem passar da abertura', () => {
  assert.equal(validade(Date.parse('2026-12-23T15:00:00-03:00')), 1800);
  assert.equal(validade(Date.parse('2026-12-23T18:30:00-03:00')), 43200);
  assert.equal(validade(Date.parse('2026-12-23T09:00:00-03:00')), 3600);
  assert.equal(validade(Date.parse('2026-12-26T15:00:00-03:00')), 43200);
});

test('uma consulta serve a todos até vencer, e o Ibovespa faltando não derruba o resto', async () => {
  const original = globalThis.fetch, agora = Date.parse('2026-12-23T15:00:00-03:00');
  let vezes = 0;
  globalThis.fetch = async (url, o) => {
    assert.equal(o.headers.Authorization, 'Bearer segredo');
    if (url.includes('BVSP')) return new Response('', { status: 500 });
    vezes += 1;
    return Response.json({ results: CRUS, requestedAt: new Date(agora).toISOString() });
  };
  try {
    esquecer();
    const a = await cotacoes('segredo', { agora });
    assert.deepEqual([a.papeis.length, a.ibovespa, a.em], [3, null, agora]);
    await cotacoes('segredo', { agora: agora + 60000 });
    assert.equal(vezes, 1);
    await cotacoes('segredo', { agora: agora + 31 * 60000 });
    assert.equal(vezes, 2);
  } finally { globalThis.fetch = original; esquecer(); }
});

test('sem crachá, a bolsa não responde', async () => {
  assert.equal((await servidor.fetch(new Request('https://x/bolsa', { method: 'POST' }), { BRAPI_TOKEN: 'x' })).status, 401);
});

test('procura pelo código ou pelo nome, sem acento, e o código vem antes', () => {
  const l = resumir(CRUS);
  assert.deepEqual(procurar(l, 'petroleo').map((x) => x.c), ['PETR4']);
  assert.deepEqual(procurar(l, 'b3').map((x) => x.c), ['B3SA3']);
  assert.deepEqual(procurar(l, 'renda maxi').map((x) => x.c), ['MXRF11']);
  assert.deepEqual(procurar(l, 'p'), []);
  assert.deepEqual(maisNegociados(l, 'fii').map((x) => x.c), ['MXRF11']);
});

test('acompanhar liga e desliga, sem repetir', () => {
  assert.deepEqual(alternar({}, 'PETR4'), { acompanha: ['PETR4'] });
  assert.deepEqual(alternar({ acompanha: ['PETR4', 'MXRF11'] }, 'PETR4'), { acompanha: ['MXRF11'] });
  assert.deepEqual(acompanhados({ acompanha: ['A', 'A'] }), ['A']);
  assert.ok(alternar({ acompanha: Array.from({ length: 50 }, (_, i) => `P${i}`) }, 'NOVO3').erro);
});

test('diz de quando é a cotação', () => {
  const agora = new Date(2026, 11, 24, 17, 0).getTime();
  assert.equal(quando(new Date(2026, 11, 24, 14, 5).getTime(), agora), 'hoje às 14:05');
  assert.equal(quando(new Date(2026, 11, 23, 18, 0).getTime(), agora), 'ontem às 18:00');
  assert.equal(quando(new Date(2026, 11, 18, 18, 0).getTime(), agora), '18/12/2026 às 18:00');
});
