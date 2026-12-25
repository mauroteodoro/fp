// Quem usa o Vard: a contagem é de todos; a lista, congelar e apagar, só do dono, com as travas no servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { atenderPessoas, esquecerContagem, ESPERA } from '../../servidor/pessoas.js';
import { google, CHAVE } from '../google-falso.mjs';

const DIA = 864e5, agora = Date.now();
const DONO = { sub: 'dono', email: 'Dono@exemplo.com', email_verified: true };
const ANA = { sub: 'ana', email: 'ana@exemplo.com', email_verified: true };
const usuario = (localId, dias, mais = {}) => ({ localId, email: `${localId}@exemplo.com`, displayName: localId, createdAt: String(agora - dias * DIA), lastLoginAt: String(agora - DIA), passwordHash: 'segredo', ...mais });
const gente = () => [usuario('bia', 2), usuario('dono', 90), usuario('ana', 40), usuario('caio', 60, { disabled: true })];

function ligar(t, opcoes = {}, env = {}) {
  esquecerContagem();
  const g = google({ usuarios: gente(), ...opcoes });
  t.mock.method(globalThis, 'fetch', g.fetch);
  t.mock.method(console, 'warn', () => {});
  const saiu = [];
  const deposito = (nome) => ({ idFromName: (n) => n, get: () => ({ fetch: async (_, o) => { saiu.push([nome, JSON.parse(o.body)]); return Response.json({ ok: true }); } }) });
  const tudo = { DONO: ' dono@exemplo.com ', FIREBASE_ADMIN: CHAVE, PESQUISA: deposito('pesquisa'), COTA: deposito('cota'), ...env };
  const pedir = async (quem, caminho = '', corpo, method = corpo ? 'POST' : 'GET') => {
    const r = await atenderPessoas(new Request(`https://x/pessoas${caminho}`, { method, body: corpo && JSON.stringify(corpo) }), tudo, quem, 'p');
    return { status: r.status, ...await r.json() };
  };
  return { g, pedir, saiu };
}

test('qualquer pessoa vê só os números; congelada não conta', async (t) => {
  const { pedir, g } = ligar(t, { porPagina: 2 });
  assert.deepEqual(await pedir(ANA), { status: 200, total: 3, novas: 1, lugar: 2, desde: Number(usuario('ana', 40).createdAt), dono: false });
  const idas = g.idas;
  assert.equal((await pedir(DONO)).dono, true);
  assert.equal(g.idas, idas, 'contou de novo em menos de um minuto');
});

test('quem não é o dono não lista, não congela e não apaga', async (t) => {
  const { pedir, g } = ligar(t);
  for (const quem of [ANA, { ...DONO, email_verified: false }, { ...DONO, email: 'dono+teste@exemplo.com' }, { sub: 'x' }]) {
    assert.equal((await pedir(quem, '/lista')).status, 403);
    assert.equal((await pedir(quem, '/congelar', { uid: 'bia', congelar: true })).status, 403);
    assert.equal((await pedir(quem, '/apagar', { uid: 'caio', email: 'caio@exemplo.com' })).status, 403);
  }
  assert.equal(g.idas, 0);
  for (const c of ['', '/lista', '/congelar', '/apagar']) assert.equal((await servidor.fetch(new Request(`https://x/pessoas${c}`), {})).status, 401);
});

test('sem o segredo DONO ninguém é o dono', async (t) => {
  const { pedir } = ligar(t, {}, { DONO: '' });
  assert.equal((await pedir({ sub: 'x', email: '', email_verified: true }, '/lista')).status, 403);
});

test('o dono vê o cadastro de cada um, sem nada além dele', async (t) => {
  const { pedir } = ligar(t);
  const { pessoas, espera } = await pedir(DONO, '/lista');
  assert.equal(espera, ESPERA);
  assert.deepEqual(pessoas.map((p) => p.uid), ['bia', 'ana', 'caio', 'dono']);
  assert.deepEqual(Object.keys(pessoas[0]).sort(), ['confirmado', 'congelada', 'congeladaEm', 'criada', 'email', 'entra', 'eu', 'nome', 'uid', 'usou']);
  assert.ok(!JSON.stringify(pessoas).includes('segredo'));
});

test('congelar guarda desde quando, sem perder outros recados; descongelar limpa', async (t) => {
  const { pedir, g } = ligar(t);
  const bia = g.usuarios[0];
  bia.customAttributes = '{"outro":1}';
  assert.equal((await pedir(DONO, '/congelar', { uid: 'bia', congelar: true })).ok, true);
  assert.equal(bia.disabled, true);
  const desde = JSON.parse(bia.customAttributes).congelada;
  assert.ok(desde >= agora);
  await pedir(DONO, '/congelar', { uid: 'bia', congelar: true });
  assert.equal(JSON.parse(bia.customAttributes).congelada, desde, 'congelar de novo recomeçou a espera');
  assert.equal((await pedir(ANA)).total, 2);
  await pedir(DONO, '/congelar', { uid: 'bia', congelar: false });
  assert.equal(bia.disabled, false);
  assert.equal(bia.customAttributes, '{"outro":1}');
});

const congelada = (dias) => ({ disabled: true, customAttributes: JSON.stringify({ congelada: agora - dias * DIA }) });

test('só apaga quem está congelado há tempo, com o e-mail certo, e nunca o dono', async (t) => {
  const { pedir, g } = ligar(t, { usuarios: [usuario('dono', 90, congelada(30)), usuario('ana', 40), usuario('bia', 9, congelada(ESPERA - 0.1)), usuario('caio', 60, { disabled: true }), usuario('davi', 60, congelada(30))], docs: { 'userData/ana': 1, 'userData/davi': 1 } });
  const apagar = (uid, email = `${uid}@exemplo.com`) => pedir(DONO, '/apagar', { uid, email });
  assert.equal((await apagar('ana')).erro, 'espera');
  assert.equal((await apagar('bia')).erro, 'espera');
  assert.equal((await apagar('caio')).erro, 'espera');
  assert.equal((await apagar('davi', 'ana@exemplo.com')).erro, 'email');
  assert.equal((await apagar('davi', '')).erro, 'email');
  assert.equal((await apagar('dono')).erro, 'voce');
  assert.equal((await pedir(DONO, '/congelar', { uid: 'dono', congelar: true })).erro, 'voce');
  assert.equal((await apagar('ninguem')).erro, 'sumiu');
  assert.equal((await apagar('../ana')).erro, 'formato');
  assert.equal((await pedir(DONO, '/congelar', { uid: 'ana' })).erro, 'formato');
  assert.equal((await pedir(DONO, '/apagar')).status, 405);
  assert.equal(g.usuarios.length, 5);
  assert.equal(Object.keys(g.docs).length, 2);
});

test('apagar leva tudo da pessoa, em várias idas, e só dela; o acesso sai por último', async (t) => {
  const docs = { 'userData/davi': 1, 'userData/davi2': 1, 'userData/davi2/contas/c': 1, 'userData/ana/contas/c': 1, 'caixa/davi/chave/a': 1 };
  for (let i = 0; i < 6500; i++) docs[`userData/davi/despesas/d${i}`] = 1;
  const { pedir, g, saiu } = ligar(t, { usuarios: [usuario('dono', 90), usuario('davi', 60, congelada(30))], docs });
  const apagar = () => pedir(DONO, '/apagar', { uid: 'davi', email: ' DAVI@exemplo.com ' });
  g.quebrado = ':commit';
  assert.equal((await apagar()).status, 503);
  g.quebrado = '';
  assert.equal(g.usuarios.length, 2, 'o acesso saiu antes dos dados');
  let r, voltas = 0;
  do { const antes = g.idas; r = await apagar(); voltas += 1; assert.ok(g.idas - antes <= 46, `${g.idas - antes} idas num pedido`); } while (r.falta && voltas < 9);
  assert.equal(r.ok, true);
  assert.ok(voltas > 1);
  assert.deepEqual(Object.keys(g.docs).sort(), ['userData/ana/contas/c', 'userData/davi2', 'userData/davi2/contas/c']);
  assert.deepEqual(g.usuarios.map((u) => u.localId), ['dono']);
  assert.deepEqual(saiu.map(([n, c]) => [n, c.acao, c.uid]), [['pesquisa', 'retirar', 'davi'], ['cota', 'esquecer', 'davi']]);
});

test('sem a chave, ou com ela errada, diz que falta a chave', async (t) => {
  for (const FIREBASE_ADMIN of [undefined, 'não é json', '{"client_email":"x"}']) {
    const { pedir } = ligar(t, {}, { FIREBASE_ADMIN });
    const { status, erro, dono } = await pedir(DONO);
    assert.deepEqual([status, erro, dono], [503, 'chave', true]);
    assert.equal((await pedir(ANA)).dono, false);
    t.mock.restoreAll();
  }
});
