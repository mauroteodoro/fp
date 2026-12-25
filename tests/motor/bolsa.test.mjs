// A bolsa em Investimentos: o que o servidor tira da brapi e o que o app faz com a lista.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { resumir, nomeCurto, validade, cotacoes, esquecer } from '../../servidor/bolsa.js';
import { procurar, maisNegociados, alternar, acompanhados, quando, bolsaFechada } from '../../app/js/motor/bolsa.js';
import fs from 'node:fs';
import { EUA, DESTAQUES, completar, procurarEUA, acaoEUA, daEUA } from '../../app/js/motor/bolsa-eua.js';

const cru = (stock, name, subType, close, change = 1, volume = 10) => ({ stock, name, subType, close, change, volume, type: subType === 'stock' ? 'stock' : 'fund' });
const CRUS = [cru('B3SA3', 'B3 S.A. - BRASIL. BOLSA. BALCÃO', 'stock', 12, -2), cru('PETR4', 'PETROLEO BRASILEIRO S.A. PETROBRAS', 'stock', 30, 1, 1000), cru('PETR4F', 'PETROLEO', 'stock', 30), cru('MXRF11', 'MAXI RENDA FUNDO DE INVESTIMENTO IMOBILIÁRIO - FII - RESPONSABILIDADE LIMITADA', 'fii', 9.5, null, 100), cru('IBOV11', 'IBOV11', null, 160000), cru('XXXX3', 'Sem preço', 'stock', null)];

test('o servidor fica só com papéis negociáveis e com preço, por dinheiro movimentado', () => {
  assert.deepEqual(resumir(CRUS).map((x) => [x.c, x.n, x.t, x.p, x.v]), [
    ['PETR4', 'Petroleo Brasileiro S.A. Petrobras', 'acao', 30, 1], ['MXRF11', 'Maxi Renda', 'fii', 9.5, null], ['B3SA3', 'B3 S.A. - Brasil. Bolsa. Balcão', 'acao', 12, -2]]);
  assert.deepEqual(resumir(null), []);
  assert.equal(nomeCurto('AAPL34', 'AAPL34'), '');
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
    if (url.includes('BVSP')) { assert.equal(o.headers.Authorization, 'Bearer segredo'); return new Response('', { status: 500 }); }
    assert.equal(o.headers.Authorization, undefined);
    // a segunda página traz só o que faltou na primeira
    if (url.includes('page=2')) return Response.json({ stocks: [cru('5PRE11', 'Fundo Pequeno', 'fii', 90)] });
    vezes += 1;
    return Response.json({ stocks: CRUS }, { headers: { Age: '60' } });
  };
  try {
    esquecer();
    const a = await cotacoes('segredo', { agora });
    assert.deepEqual([a.papeis.length, a.ibovespa, a.em], [4, null, agora - 60000]);
    await cotacoes('', { agora: agora + 60000 });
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

test('ações dos Estados Unidos: busca por código ou nome, sem repetir e sem confundir com a B3', () => {
  assert.equal(new Set(EUA.map((x) => x.s)).size, EUA.length);
  assert.ok(EUA.every((x) => /^(NASDAQ|NYSE|AMEX):[A-Z.]+$/.test(x.s) && x.n));
  assert.ok(DESTAQUES.every(([, papeis]) => papeis.length === 6));
  assert.equal(procurarEUA('tesla')[0].s, 'NASDAQ:TSLA');
  assert.equal(procurarEUA('v')[0].c, 'V');
  assert.equal(procurarEUA('instagram')[0].c, 'META');
  assert.deepEqual([procurarEUA(''), procurarEUA('nada disso')], [[], []]);
  assert.deepEqual([daEUA('NASDAQ:AAPL'), daEUA('AAPL34')], [true, false]);
  assert.deepEqual(acaoEUA('NYSE:ZZZ'), { s: 'NYSE:ZZZ', c: 'ZZZ', n: '' });
});

test('a lista inteira dos Estados Unidos entra atrás das conhecidas, sem repetir', () => {
  const tudo = completar(fs.readFileSync(new URL('../../app/listas/bolsa-eua.txt', import.meta.url), 'utf8'));
  assert.ok(tudo.length > 6000, String(tudo.length));
  assert.equal(new Set(tudo.map((x) => x.c)).size, tudo.length);
  assert.ok(tudo.every((x) => /^(NASDAQ|NYSE|AMEX):[A-Z.]+$/.test(x.s) && x.n));
  assert.equal(procurarEUA('apple', tudo)[0].n, 'Apple');
  assert.equal(procurarEUA('hilton worldwide', tudo)[0].s, 'NASDAQ:HLT');
  assert.equal(completar('').length, EUA.length);
});

test('o logo de cada papel: marcado na lista e servido só às telas do app', async () => {
  const papel = (stock, logo) => ({ stock, name: 'Empresa', close: 10, change: 0, volume: 1, type: 'stock', subType: 'common', logo });
  const [com, sem] = resumir([papel('PETR4', 'https://icons.brapi.dev/icons/PETR4.svg'), papel('ABCD3', 'https://icons.brapi.dev/icons/BRAPI.svg')]);
  assert.equal(com.l, 1); assert.ok(!('l' in sem));
  const original = globalThis.fetch, pedidos = [];
  globalThis.fetch = async (url) => { pedidos.push(String(url)); return /PETR4/.test(url) ? new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }) : new Response('', { status: 404 }); };
  const pedir = (c, origem = 'same-origin') => servidor.fetch(new Request(`https://app.exemplo/logo/${c}`, { headers: { 'sec-fetch-site': origem } }), { ASSETS: { fetch: async () => new Response('arquivo') } });
  try {
    const r = await pedir('PETR4');
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/svg+xml'); assert.match(r.headers.get('content-security-policy'), /sandbox/);
    assert.equal((await pedir('ABCD3')).status, 404);
    assert.equal((await pedir('PETR4', 'cross-site')).status, 405);
    assert.deepEqual(pedidos, ['https://icons.brapi.dev/icons/PETR4.svg', 'https://icons.brapi.dev/icons/ABCD3.svg']);
    assert.equal(await (await pedir('../../x')).text(), 'arquivo');
  } finally { globalThis.fetch = original; }
});

test('diz por que a bolsa não abre: feriado, Carnaval, fim de semana', () => {
  const em = (a, m, d) => bolsaFechada(new Date(a, m - 1, d));
  assert.equal(em(2026, 12, 25), 'Natal');
  assert.equal(em(2026, 12, 24), 'véspera de Natal');
  assert.equal(em(2026, 2, 16), 'Carnaval');
  assert.equal(em(2026, 2, 17), 'Carnaval');
  assert.equal(em(2026, 2, 18), '');
  assert.equal(em(2026, 4, 3), 'Paixão de Cristo');
  assert.equal(em(2026, 12, 26), 'fim de semana');
  assert.equal(em(2026, 7, 9), '', 'feriado só de São Paulo: a bolsa abre');
  assert.equal(em(2026, 12, 22), '');
});
