// O que a IA ensina vira resposta do próprio app, sem guardar números da pessoa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aprender, recordar, esquecer, MAXIMO } from '../../app/js/motor/aprender.js';
import { conceito } from '../../app/js/motor/conceitos.js';
import { responder } from '../../app/js/motor/assistente.js';
import { porqueDiferente } from '../../app/js/motor/projecao.js';

const hoje = new Date(2026, 11, 21);

test('aprende a forma e serve para outro mês e outro valor', () => {
  const m = new Map();
  assert.ok(aprender(m, 'Vai me restar alguma coisa em março?', { forma: 'como fica março de 2027' }, hoje));
  assert.equal(recordar(m, 'vai restar alguma coisa em maio').forma, 'como fica maio');
  assert.ok(aprender(m, 'dá pra encarar um sofá de 900 em 3 vezes', { forma: 'posso comprar 900 em 3 vezes' }, hoje));
  assert.equal(recordar(m, 'dá pra encarar um sofá de 1.500 em 10 vezes').forma, 'posso comprar 1.500 em 10 vezes');
  assert.ok(!JSON.stringify([...m]).includes('900'), 'guardou um valor');
});

test('na dúvida, não aprende nem usa', () => {
  const m = new Map();
  assert.ok(!aprender(m, 'e isso é bom?', { forma: 'saldo' }, hoje), 'depende da conversa');
  assert.ok(!aprender(m, 'como vou ficar apertado?', { forma: 'como fica março' }, hoje), 'mês que a pessoa não disse');
  assert.ok(!aprender(m, 'o que é uma ação?', { texto: 'Custa R$ 30.' }, hoje), 'texto com número envelhece');
  aprender(m, 'o que é uma debênture', { texto: 'É dívida de empresa.', tom: 'acolhedor' }, hoje);
  assert.equal(recordar(m, 'O que é uma debênture?', 'acolhedor').texto, 'É dívida de empresa.');
  assert.equal(recordar(m, 'o que é uma debênture', 'sincerao'), null);
  assert.equal(recordar(m, 'o que não é uma debênture', 'acolhedor'), null);
  esquecer(m, 'o que é uma debênture');
  assert.equal(m.size, 0);
  for (let i = 0; i < MAXIMO + 5; i++) aprender(m, `pergunta z${String.fromCharCode(97 + (i % 26))}x${String.fromCharCode(97 + Math.floor(i / 26))}q nova`, { forma: 'saldo' }, hoje);
  assert.equal(m.size, MAXIMO);
});

test('conceito sai do app; caso pessoal e comparação, não', () => {
  assert.match(conceito('o que e cdi'), /régua/);
  for (const q of ['o que e melhor cdb ou lci', 'quanto rende no cdi', 'como funciona o meu cdb']) assert.equal(conceito(q), '', q);
});

test('pergunta o valor e prepara a despesa que ainda vai começar', () => {
  const dados = { contas: [{ id: 'c', nome: 'Itaú', banco: 'itau', saldoInicial: 0 }], lancamentos: [], cartoes: [], perfil: {}, categorias: [] };
  const a = responder('vou ter uma nova despesa de academia todo dia 10 a partir de março', dados, { hoje });
  assert.match(a.texto, /Qual é o valor/);
  const { rascunho: f } = responder('150', dados, { hoje, ctx: a.ctx });
  assert.deepEqual([f.descricao, f.valor, f.vencimento, f.tipo, f.pago], ['Academia', 150, '10/03/2027', 'Recorrente', false]);
  assert.equal(responder('quero ver as despesas de março', dados, { hoje }).ctx.espera, undefined);
});

test('explica o mês que sobra no Extrato e falta na projeção', () => {
  const mes = { mes: 2, ano: 2027, considerado: true, inicio: -300, metasMes: 800, reservaMes: 150, fim: -495 };
  assert.match(porqueDiferente(mes, 763).titulo, /não fecha/);
  assert.deepEqual(porqueDiferente(mes, 763).partes.filter((p) => p.v).map((p) => p.v), [300, 800, 150]);
  assert.equal(porqueDiferente({ ...mes, fim: 10 }, 763), null);
  assert.match(porqueDiferente({ ...mes, inicio: 900, fim: 10 }, -50).titulo, /fecha na projeção/);
});
