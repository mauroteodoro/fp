import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nova, tecla, resultado } from '../../app/js/motor/calculadora.js';

const conta = (teclas, inicio = 0) => resultado(teclas.split(' ').reduce((p, t) => tecla(p, t), nova(inicio)));

test('a vírgula é automática no valor e nas somas', () => {
  assert.equal(conta('1 2 3 4'), 12.34);
  assert.equal(conta('1 00'), 1);
  assert.equal(conta('1 0 00 + 5 5 0'), 15.5);
});

test('depois de × e ÷ o número é inteiro, com vírgula a pedido', () => {
  assert.equal(conta('2 5 00 × 3'), 75);
  assert.equal(conta('1 0 0 00 ÷ 4'), 25);
  assert.equal(conta('1 0 00 × 2 , 5'), 25);
  assert.equal(conta('1 0 00 + 2 0 00 × 3'), 70);
});

test('percentual, apagar e divisão por zero', () => {
  assert.equal(conta('2 0 0 00 − 1 0 %'), 180);
  assert.equal(conta('2 0 0 00 + 1 0 %'), 220);
  assert.equal(conta('2 0 0 00 × 1 0 %'), 20);
  assert.equal(conta('1 2 3 apagar'), 0.12);
  assert.equal(conta('1 00 ÷ 0'), null);
  assert.equal(conta('+ 5', 10), 10.05);
});
