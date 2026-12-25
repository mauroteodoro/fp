// A lista de bancos, a lupinha e os nomes que também são palavras comuns.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BANCOS, BANCOS_ORDEM, logoDoBanco, bancosCitaveis } from '../../app/js/dados/bancos.js';
import { bancoAchado } from '../../app/js/motor/achar-banco.js';
import { lerNotificacao } from '../../app/js/motor/notificacao.js';
import { capitalizar } from '../../app/js/motor/escrita.js';

const achados = (t) => BANCOS_ORDEM.filter((id) => bancoAchado(id, t));

test('todo banco aparece uma vez para escolher e tem o logo no lugar', () => {
  assert.deepEqual([...BANCOS_ORDEM].sort(), Object.keys(BANCOS).sort());
  assert.equal(new Set(Object.values(BANCOS).map((b) => b.nome)).size, BANCOS_ORDEM.length);
  for (const id of BANCOS_ORDEM) if (!BANCOS[id].icone) assert.ok(fs.existsSync(new URL(`../../app/${logoDoBanco(id)}`, import.meta.url)), id);
});

test('a lupinha acha pelo nome, pelo número, pela loja e sem acento', () => {
  assert.deepEqual(achados('itau'), ['itau']);
  assert.equal(achados('Banco do Brasil')[0], 'bb');
  assert.deepEqual(achados('260'), ['nubank']);
  assert.deepEqual(achados('riachuelo'), ['midway']);
  assert.deepEqual(achados('mercadopago'), ['mp']);
  assert.deepEqual(achados('amazonia'), ['basa']);
  assert.deepEqual(achados('zzz'), []);
  assert.equal(achados('  ').length, BANCOS_ORDEM.length);
});

test('nome comum só vale como banco numa frase se a pessoa tem conta nele', () => {
  const nomes = (contas) => bancosCitaveis(contas).map(([id]) => id);
  assert.ok(!nomes([]).includes('cora') && nomes([]).includes('sicoob'));
  assert.ok(nomes([{ banco: 'cora' }]).includes('cora'));
  assert.equal(capitalizar('comprei mais pão genial'), 'Comprei mais pão genial');
});

test('aviso de banco novo: o nome do app garante; a loja de mesmo nome não vira banco', () => {
  const dados = { lancamentos: [], cartoes: [], perfil: {}, contas: [{ id: 's', nome: 'Stone', banco: 'stone' }, { id: 'c', nome: 'Sicoob', banco: 'sicoob' }] };
  const ler = (t) => lerNotificacao(t, dados, new Date(2026, 11, 24, 14));
  assert.equal(ler('Stone | Pix recebido | Você recebeu um Pix de R$ 80,00 de JOAO SOUZA').banco, 'stone');
  assert.equal(ler('Sicoob | Compra aprovada | Compra no débito de R$ 25,00 em PADARIA SOL').banco, 'sicoob');
  assert.notEqual(ler('Banco X | Compra aprovada | Compra no débito de R$ 25,00 em STONE BAR').banco, 'stone');
});
