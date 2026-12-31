// Problemas e sugestões: anônimos, e só o dono lê.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { semanaDe, POR_DIA, MAXIMO, CABEM } from '../../servidor/recados.js';
import { ligarRecados } from '../recados-falso.mjs';

const DONO = { sub: 'dono', email: 'mauro@exemplo.com', email_verified: true };
const pessoa = (n) => ({ sub: `uid-${n}`, email: `${n}@exemplo.com`, email_verified: true });
const AGORA = Date.UTC(2026, 11, 31, 15);
const ligar = () => ligarRecados({ dono: DONO.email });
const bom = { tipo: 'problema', texto: '  A moeda "bugou"\nem Conquistas  ', aparelho: 'iPhone' };

test('sem login ninguém manda nem lê', async () => {
  for (const [c, method] of [['', 'POST'], ['', 'GET'], ['/mudar', 'POST']]) assert.equal((await servidor.fetch(new Request(`https://x/recados${c}`, { method }), {})).status, 401);
});

test('o recado chega sem nada que diga de quem é', async () => {
  const s = ligar();
  assert.equal((await s.pedir(pessoa('ana'), 'POST', { ...bom, nome: 'Ana', uid: 'uid-ana' }, '', AGORA)).status, 200);
  const [l] = s.linhas();
  assert.deepEqual(Object.keys(l).sort(), ['aparelho', 'id', 'resolvido', 'semana', 'texto', 'tipo']);
  assert.equal(l.texto, 'A moeda "bugou"\nem Conquistas');
  assert.equal(l.semana, '2026-12-28');
  assert.ok(!/uid|\bana\b|@/i.test(JSON.stringify([s.linhas(), s.pedidos]))); // nem o depósito fica sabendo
});

test('a semana começa na segunda, no horário de Brasília', () => {
  assert.equal(semanaDe(Date.UTC(2026, 11, 28, 2)), '2026-12-21'); // ainda domingo à noite
  assert.equal(semanaDe(Date.UTC(2026, 11, 28, 4)), '2026-12-28');
});

test('só o dono lê, resolve e apaga', async () => {
  const s = ligar();
  await s.pedir(pessoa('bia'), 'POST', bom, '', AGORA);
  for (const quem of [pessoa('bia'), { ...DONO, email_verified: false }]) {
    assert.equal((await s.pedir(quem, 'GET')).status, 403);
    assert.equal((await s.pedir(quem, 'POST', { id: s.linhas()[0].id, acao: 'apagar' }, '/mudar')).status, 403);
  }
  const { recados: [r] } = await (await s.pedir(DONO, 'GET')).json();
  assert.equal(r.resolvido, false);
  await s.pedir(DONO, 'POST', { id: r.id, acao: 'resolver' }, '/mudar');
  assert.equal((await (await s.pedir(DONO, 'GET')).json()).recados[0].resolvido, true);
  await s.pedir(DONO, 'POST', { id: r.id, acao: 'reabrir' }, '/mudar');
  assert.equal(s.linhas()[0].resolvido, 0);
  assert.equal((await s.pedir(DONO, 'POST', { id: r.id, acao: 'outra' }, '/mudar')).status, 400);
  await s.pedir(DONO, 'POST', { id: r.id, acao: 'apagar' }, '/mudar');
  assert.equal(s.linhas().length, 0);
});

test('recusa o que está errado, vazio, grande ou demais', async () => {
  const s = ligar(), c = pessoa('caio');
  const status = async (corpo, metodo = 'POST') => (await s.pedir(c, metodo, corpo, '', AGORA)).status;
  assert.equal(await status({ ...bom, tipo: 'x' }), 400);
  assert.equal(await status({ ...bom, texto: '  ' }), 400);
  assert.equal(await status({ ...bom, texto: 'a'.repeat(MAXIMO + 1) }), 413);
  assert.equal(await status(bom, 'DELETE'), 405);
  for (let i = 0; i < POR_DIA; i++) assert.equal(await status({ ...bom, texto: '\n'.repeat(3) + 'é'.repeat(MAXIMO) }), 200);
  assert.equal(await status(bom), 429);
  assert.equal((await s.pedir(c, 'POST', bom, '', AGORA + 864e5)).status, 200); // no outro dia pode de novo
});

test('cheio, para de guardar', async () => {
  const s = ligar();
  for (let i = 0; i < CABEM; i++) await s.pedir(pessoa(`p${i}`), 'POST', bom, '', AGORA + 2 * 864e5);
  assert.equal((await s.pedir(pessoa('fim'), 'POST', bom, '', AGORA + 2 * 864e5)).status, 503);
  assert.equal(s.linhas().length, CABEM);
});
