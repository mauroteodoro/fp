// Casa compartilhada: quem está dentro vê só o que é da casa; quem sai deixa de ver.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { esquecerDaCasa, VALE } from '../../servidor/casa.js';
import { ligarCasa } from '../casa-falsa.mjs';

const AGORA = Date.UTC(2026, 11, 31, 15);
async function comDois() {
  const s = ligarCasa();
  await s.pedir('ana', { acao: 'criar', casa: 'Apê', nome: 'Ana' });
  const { casa } = await s.pedir('ana', { acao: 'convidar' });
  await s.pedir('bia', { acao: 'entrar', codigo: casa.convite.codigo, nome: 'Bia' });
  return s;
}

test('sem login ninguém chega à casa', async () => {
  for (const method of ['GET', 'POST']) assert.equal((await servidor.fetch(new Request('https://x/casa', { method }), {})).status, 401);
});

test('convite: mostra a casa antes de aceitar, vale uma vez e vence', async () => {
  const s = ligarCasa();
  await s.pedir('ana', { acao: 'criar', casa: 'Apê', nome: 'Ana' });
  const { codigo } = (await s.pedir('ana', { acao: 'convidar' })).casa.convite;
  assert.match(codigo, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.deepEqual((await s.pedir('bia', { acao: 'olhar', codigo: codigo.toLowerCase() })).convite, { casa: 'Apê', moradores: ['Ana'] });
  assert.equal((await s.pedir('bia')).casa, null); // olhar não é entrar
  assert.equal((await s.pedir('bia', { acao: 'entrar', codigo, nome: 'Bia' }, { agora: AGORA + VALE + 60000 })).status, 404);
  assert.equal((await s.pedir('bia', { acao: 'entrar', codigo, nome: 'Bia' })).casa.moradores.length, 2);
  assert.equal((await s.pedir('caio', { acao: 'entrar', codigo, nome: 'Caio' })).status, 404);
  assert.equal((await s.pedir('bia')).casa.convite, null); // só quem cuida da casa vê convites
});

test('gasto comum com etiqueta de pessoa e de pet aparece para os dois, sem o id da conta de ninguém', async () => {
  const s = await comDois();
  await s.pedir('ana', { acao: 'etiqueta', nome: 'Rex', tipo: 'pet' });
  const { casa } = await s.pedir('bia', { acao: 'etiqueta', nome: 'Léo', tipo: 'pessoa' });
  const [rex, leo] = ['Rex', 'Léo'].map((n) => casa.etiquetas.find((e) => e.nome === n).id);
  await s.pedir('bia', { acao: 'anotar', descricao: 'Ração', centavos: 18990, dia: '2026-12-10', pagou: casa.eu, etiqueta: rex });
  await s.pedir('bia', { acao: 'anotar', descricao: 'Escola', centavos: 50000, dia: '2026-12-05', pagou: casa.eu, etiqueta: leo });
  const vista = await s.pedir('ana');
  assert.deepEqual(vista.casa.gastos.map((g) => [g.descricao, g.etiqueta]), [['Ração', rex], ['Escola', leo]]);
  assert.ok(!/uid|"ana"|"bia"/.test(JSON.stringify(vista)));
  assert.equal((await s.pedir('ana', null, { mes: '2026-11' })).casa.gastos.length, 0);
  for (const ruim of [{ centavos: 1.5 }, { centavos: -1 }, { dia: '31/12' }, { pagou: 'x' }, { etiqueta: 'x' }, { descricao: ' ' }]) assert.equal((await s.pedir('ana', { acao: 'anotar', descricao: 'A', centavos: 1, dia: '2026-12-01', pagou: vista.casa.eu, ...ruim })).status, 400);
});

test('quem sai ou é tirado perde o acesso, e a história dos outros fica', async () => {
  const s = await comDois();
  const { casa } = await s.pedir('bia');
  await s.pedir('bia', { acao: 'anotar', descricao: 'Luz', centavos: 9000, dia: '2026-12-10', pagou: casa.eu });
  assert.equal((await s.pedir('bia', { acao: 'tirar', id: casa.moradores[0].id })).status, 403); // só quem cuida
  assert.equal((await s.pedir('bia', { acao: 'sair' })).casa, null);
  assert.equal((await s.pedir('bia')).casa, null);
  for (const acao of ['anotar', 'apagar', 'etiqueta', 'convidar']) assert.equal((await s.pedir('bia', { acao, id: 'x' })).status, 403);
  const depois = (await s.pedir('ana')).casa;
  assert.equal(depois.gastos[0].descricao, 'Luz');
  assert.deepEqual(depois.moradores.map((m) => [m.nome, m.mora]), [['Ana', true], ['Bia', false]]);
  assert.ok(!JSON.stringify(s.linhas('moradores')).includes('"bia"'));
});

test('uma casa não alcança a outra', async () => {
  const s = await comDois();
  await s.pedir('ana', { acao: 'anotar', descricao: 'Luz', centavos: 9000, dia: '2026-12-10', pagou: (await s.pedir('ana')).casa.eu });
  const { id } = (await s.pedir('ana')).casa.gastos[0], bia = (await s.pedir('bia')).casa.eu;
  await s.pedir('zeca', { acao: 'criar', casa: 'Outra', nome: 'Zeca' });
  assert.equal((await s.pedir('zeca', { acao: 'apagar', id })).status, 404);
  assert.equal((await s.pedir('zeca', { acao: 'tirar', id: bia })).status, 404);
  assert.equal((await s.pedir('zeca', { acao: 'anotar', descricao: 'A', centavos: 1, dia: '2026-12-01', pagou: bia })).status, 400);
  assert.equal((await s.pedir('ana')).casa.gastos.length, 1);
});

test('quem cuida sai: passa para o mais antigo; conta apagada tira o nome; o último leva tudo', async () => {
  const s = await comDois();
  await s.pedir('ana', { acao: 'anotar', descricao: 'Luz', centavos: 9000, dia: '2026-12-10', pagou: (await s.pedir('ana')).casa.eu });
  await esquecerDaCasa(s.env, 'ana');
  const { casa } = await s.pedir('bia');
  assert.equal(casa.dono, true);
  assert.deepEqual(casa.moradores.map((m) => m.nome), ['Quem saiu', 'Bia']);
  await s.pedir('bia', { acao: 'sair' });
  for (const t of ['casas', 'moradores', 'convites', 'etiquetas', 'gastos']) assert.equal(s.linhas(t).length, 0, t);
});
