import test from 'node:test';
import assert from 'node:assert/strict';
import { montarEnvios, oQueMudou, aplicarNaCopia, LISTA_CHEIA } from '../../app/js/dados/registro.js';

const gravar = (id, c = 'despesas') => ({ tipo: 'documento', caminho: ['userData', 'u', c, String(id)], dados: { id } });
const apagar = (id) => ({ tipo: 'apagar', caminho: ['userData', 'u', 'despesas', String(id)] });
const campos = { tipo: 'campos', caminho: ['userData', 'u'], dados: { metas: [] } };
const copia = (mais = {}) => ({ epoca: '', vistos: new Set(), despesas: new Map(), contas: new Map(), categorias: new Map(), completaEm: 1000, completas: 2, ...mais });
const DIA = 86400000;

test('cada envio leva o registro dos documentos tocados, e grava antes de apagar', () => {
  const [e, ...resto] = montarEnvios('u', [apagar(1), gravar(2), gravar('c_1', 'contas')]);
  assert.equal(resto.length, 0);
  assert.deepEqual(e.passos.map((p) => p.tipo), ['documento', 'documento', 'apagar', 'campos']);
  const ultimo = e.passos.at(-1);
  assert.deepEqual(ultimo.so, [`mudancas.lista.${e.id}`]);
  assert.deepEqual(JSON.parse(ultimo.dados.mudancas.lista[e.id]), ['despesas/2', 'contas/c_1', 'despesas/1']);
});

test('só campos do documento principal: nada a registrar, ele é sempre lido', () => {
  assert.deepEqual(montarEnvios('u', [campos]), [{ passos: [campos], id: null }]);
});

test('mudança grande ou lista cheia: todos releem tudo, em envios pequenos', () => {
  const grande = montarEnvios('u', Array.from({ length: 450 }, (_, i) => gravar(i)));
  assert.equal(grande.length, 3);
  assert.equal(new Set(grande.map((e) => e.passos.at(-1).dados.mudancas.epoca)).size, 3);
  assert.ok(montarEnvios('u', [gravar(1)], LISTA_CHEIA)[0].passos.at(-1).dados.mudancas.epoca);
});

test('lê só o que ainda não foi visto', () => {
  const lista = { a: '["despesas/1"]', b: '["despesas/2","contas/x"]', c: '["despesas/2"]' };
  assert.deepEqual(oQueMudou(copia({ vistos: new Set(['a']) }), { lista }, 2000), ['despesas/2', 'contas/x']);
  assert.deepEqual(oQueMudou(copia(), {}, 2000), []);
});

test('relê tudo quando não dá para confiar na cópia', () => {
  const r = (c, reg = {}, agora = 2000) => oQueMudou(c, reg, agora);
  assert.equal(r(null), null);
  assert.equal(r(copia(), { epoca: 'nova' }), null);
  assert.equal(r(copia(), { lista: { a: 'estragado' } }), null);
  assert.equal(r(copia(), { lista: { a: '["outra/1"]' } }), null);
  assert.equal(r(copia(), {}, 1000 + 31 * DIA), null);
  assert.equal(r(copia(), {}, 0), null, 'relógio voltou');
  assert.equal(r(copia({ completas: 1 }), {}, 1000 + 3 * DIA), null, 'a primeira vale dois dias');
  assert.deepEqual(r(copia(), {}, 1000 + 29 * DIA), []);
});

test('a própria gravação entra na cópia e não é relida', () => {
  const c = copia({ despesas: new Map([['1', { id: 1 }]]) });
  const [e] = montarEnvios('u', [gravar(2), apagar(1), campos]);
  aplicarNaCopia(c, e.passos, e.id);
  assert.deepEqual([...c.despesas.keys()], ['2']);
  assert.deepEqual(oQueMudou(c, { lista: e.passos.at(-1).dados.mudancas.lista }, 2000), []);
});
