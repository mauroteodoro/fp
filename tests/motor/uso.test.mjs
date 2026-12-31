import test from 'node:test';
import assert from 'node:assert/strict';
import { limparEventos, MAXIMO_POR_ENVIO } from '../../app/js/motor/uso.js';
import { atenderUso, diaDe } from '../../servidor/uso.js';

test('uso: só passam nomes da lista, com número inteiro', () => {
  assert.deepEqual(limparEventos({ 'tela.extrato': 2, 'tela.Aluguel R$ 900': 1, 'lanc.manual': '3', 'criar.meta': -1, 'acao.backup': 9999 }), { 'tela.extrato': 2, 'acao.backup': MAXIMO_POR_ENVIO });
  assert.deepEqual(limparEventos(null), {});
});

const env = () => {
  const visto = [];
  return { visto, DONO: 'dono@x.com', USO: { idFromName: () => 1, get: () => ({ fetch: async (_, o) => { visto.push(JSON.parse(o.body)); return Response.json({ totais: {}, teste: {} }); } }) } };
};
const pedido = (caminho, metodo, corpo) => new Request(`https://app.exemplo${caminho}`, { method: metodo, body: corpo });

test('uso: o depósito não recebe quem mandou, e o que o dono manda vai à parte', async () => {
  const e = env();
  await atenderUso(pedido('/uso', 'POST', JSON.stringify({ eventos: { 'tela.metas': 1 }, nome: 'Ana' })), e, { sub: 'uid123', email: 'ana@x.com', email_verified: true });
  await atenderUso(pedido('/uso', 'POST', JSON.stringify({ eventos: { 'tela.metas': 1 } })), e, { sub: 'uid9', email: 'dono@x.com', email_verified: true });
  assert.deepEqual(e.visto.map((v) => v.teste), [0, 1]);
  assert.ok(!/uid123|ana@|Ana/.test(JSON.stringify(e.visto)));
});

test('uso: os totais são só do dono', async () => {
  const e = env();
  assert.equal((await atenderUso(pedido('/uso/totais?dias=30', 'GET'), e, { sub: '1', email: 'ana@x.com', email_verified: true })).status, 403);
  assert.equal((await atenderUso(pedido('/uso/totais?dias=30', 'GET'), e, { sub: '1', email: 'dono@x.com', email_verified: true })).status, 200);
  assert.equal(e.visto[0].desde, diaDe(Date.now(), 29));
});
