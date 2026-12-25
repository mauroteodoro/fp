// A cota da IA: cada conta tem a sua parte do dia, e o medidor diz quanto resta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Cota, TOTAL, cota, custo, comMedidor } from '../../servidor/cota.js';

function ligar() {
  const banco = new DatabaseSync(':memory:'), chaves = new Map();
  const storage = {
    get: async (k) => chaves.get(k), put: async (k, v) => { chaves.set(k, v); },
    sql: { exec: (comando, ...v) => { const c = banco.prepare(comando); return /^SELECT/.test(comando) ? c.all(...v) : (c.run(...v), []); } },
  };
  const caixa = new Cota({ storage });
  const env = { COTA: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => caixa.fetch(new Request(u, o)) }) } };
  return { pedir: (uid, acao = 'ver', gasto = 0) => cota(env, uid, acao, gasto), banco };
}

test('o dia é dividido por igual, e o gasto de um não tira a parte do outro', async () => {
  const { pedir } = ligar();
  assert.deepEqual(await pedir('ana'), { resta: 100, geral: 100 });
  assert.equal((await pedir('ana', 'gastar', TOTAL / 4)).resta, 75);
  await pedir('bia'); // agora são duas: a parte de cada uma é metade
  assert.deepEqual(await pedir('ana'), { resta: 50, geral: 75 });
  assert.equal((await pedir('bia')).resta, 100);
  assert.deepEqual(await pedir('ana', 'gastar', TOTAL), { resta: 0, geral: 0 });
});

test('a Cloudflare parou antes: acabou para todos até o dia virar', async (t) => {
  const { pedir } = ligar();
  await pedir('ana'); await pedir('bia', 'acabou');
  assert.deepEqual(await pedir('ana'), { resta: 0, geral: 0 });
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 864e5 });
  assert.deepEqual(await pedir('ana'), { resta: 100, geral: 100 });
});

test('quem não abre o app em 30 dias sai da divisão; apagar a conta também tira', async (t) => {
  const { pedir, banco } = ligar();
  const contas = () => banco.prepare('SELECT * FROM contas').all();
  await pedir('ana'); await pedir('bia'); await pedir('caio');
  assert.ok(!JSON.stringify(contas()).includes('ana'), 'guardou o id');
  await pedir('caio', 'esquecer');
  assert.equal(contas().length, 2);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 31 * 864e5 });
  await pedir('ana');
  assert.equal(contas().length, 1);
});

test('o custo sai dos preços publicados: tokens, ou minutos de áudio', async () => {
  const G = '@cf/google/gemma-4-26b-a4b-it';
  assert.equal(Math.round(custo(G, { messages: [] }, { usage: { prompt_tokens: 1e6, completion_tokens: 1e6 } })), 9091 + 27273);
  assert.equal(Math.round(custo('w', { audio: 'x'.repeat((16000 * 2 * 60) / 0.75) })), 47);
  assert.ok(custo(G, { messages: ['a'.repeat(4000)] }, { response: 'oi' }) > 9, 'sem a conta do modelo, vale o tamanho');
  const ai = comMedidor({ run: async () => ({ usage: { prompt_tokens: 1000, completion_tokens: 0 } }) });
  await ai.run(G, {}); await ai.run(G, {});
  assert.equal(ai.gasto().toFixed(2), '18.18');
});

test('sem o depósito, a IA segue sem medidor', async () => {
  assert.equal(await cota({}, 'ana', 'ver'), null);
  assert.equal(await cota({ COTA: { idFromName: () => { throw new Error('fora'); } } }, 'ana', 'ver'), null);
});
