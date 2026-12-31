import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esperaDe, segurar, esquecerLimites, LIMITES, ESPERA_TETO } from '../../servidor/limite.js';
import app from '../../servidor/app.js';

test('passou do limite, espera; insistiu, espera o dobro, até o teto', () => {
  esquecerLimites();
  let agora = 1e9;
  const estourar = () => { for (let i = 0; i < 5; i++) assert.equal(esperaDe('x', 5, agora), 0); return esperaDe('x', 5, agora); };
  const esperas = [];
  for (let i = 0; i < 7; i++) { const s = estourar(); esperas.push(s); agora += s * 1000 + 1; }
  assert.deepEqual(esperas, [30, 60, 120, 240, 480, ESPERA_TETO, ESPERA_TETO]);
  assert.equal(esperaDe('y', 5, agora), 0); // outra chave não paga pela primeira
});

test('o contador da Cloudflare também segura, e a resposta não diz por quê', async () => {
  esquecerLimites();
  const r = await segurar({ LIMITE_IA: { limit: async () => ({ success: false }) } }, 'ia', 'ip:1');
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), { erro: 'devagar' });
  assert.ok(Number(r.headers.get('retry-after')) > 0);
});

test('sem crachá: poucas tentativas por IP; de outro endereço, nada passa', async () => {
  esquecerLimites();
  const pedir = (cabecalhos = {}) => app.fetch(new Request('https://app.exemplo/ia', { method: 'POST', body: '{}', headers: { 'cf-connecting-ip': '9.9.9.9', ...cabecalhos } }), {});
  const vistos = [];
  for (let i = 0; i <= LIMITES.semCracha; i++) vistos.push((await pedir()).status);
  assert.deepEqual([...new Set(vistos)], [401, 429]);
  assert.equal(vistos.at(-1), 429);
  const fora = await pedir({ origin: 'https://outro.exemplo' });
  assert.equal(fora.status, 403);
  assert.equal(fora.headers.get('access-control-allow-origin'), null);
});
