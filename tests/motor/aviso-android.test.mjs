// A porta do Android (servidor/app.js, /avisos): texto puro vira o mesmo envio do
// Atalhos, e o que o MacroDroid manda é entendido pelo app.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { separarApp } from '../../app/js/motor/peneira.js';
import { CORPO_MACRO as CORPO } from '../../app/js/motor/notificacao.js';

const CAMINHO = `/avisos/pessoa123/${'a'.repeat(32)}`;
async function mandar(corpo, { caminho = CAMINHO, metodo = 'POST', status = 200 } = {}) {
  const foi = [];
  const env = { AVISOS: { fetch: async (url, o) => { foi.push([url, JSON.parse(o.body)]); return Response.json({ name: 'segredo/da/caixa' }, { status }); } }, ASSETS: { fetch: async () => new Response('arquivo', { status: 404 }) } };
  const r = await servidor.fetch(new Request(`https://x${caminho}`, { method: metodo, ...(metodo === 'POST' && { body: corpo }) }), env);
  return { r, foi, texto: await r.text() };
}

test('aspas e quebras de linha não estragam o envio', async () => {
  const { r, foi, texto } = await mandar('Itaú | Compra "aprovada" | R$ 45,90\nem POSTO\\SHELL');
  assert.equal(r.status, 200);
  assert.deepEqual(foi, [[`https://avisos.vard-app.workers.dev/pessoa123/${'a'.repeat(32)}`, { fields: { texto: { stringValue: 'Itaú | Compra "aprovada" | R$ 45,90 em POSTO\\SHELL' } } }]]);
  assert.ok(!texto.includes('segredo'));
});
test('texto longo cabe na regra do Firestore; vazio e grande demais não passam', async () => {
  assert.equal((await mandar('x'.repeat(2000))).foi[0][1].fields.texto.stringValue.length, 600);
  assert.equal((await mandar('  \n ')).r.status, 400);
  assert.equal((await mandar('oi', { metodo: 'GET' })).r.status, 405);
});
test('chave recusada pelo Firestore volta como recusa, e só o caminho certo entra', async () => {
  assert.equal((await mandar('oi', { status: 403 })).r.status, 403);
  for (const caminho of ['/avisos/pessoa123/curta', `${CAMINHO}/aparelho`, '/avisos/']) {
    const { r, foi } = await mandar('oi', { caminho });
    assert.equal(r.status, 404); assert.equal(foi.length, 0);
  }
});
test('o corpo do MacroDroid traz app, título e texto na ordem do Varde', () => {
  const cheio = CORPO.replace('{not_app_name}', 'Nubank').replace('{not_title}', 'Compra aprovada').replace('{notification}', 'R$ 12,00 em PADARIA');
  assert.equal(separarApp(cheio).app, 'Nubank');
});
