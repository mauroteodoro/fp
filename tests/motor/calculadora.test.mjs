import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nova, tecla, resultado } from '../../app/js/motor/calculadora.js';

const conta = (teclas, inicio = 0) => resultado(teclas.split(' ').reduce((p, t) => tecla(p, t), nova(inicio)));

test('os números são de calculadora comum; centavos só com a vírgula', () => {
  assert.equal(conta('1 6'), 16);
  assert.equal(conta('1 6 × 5 0'), 800);
  assert.equal(conta('1 2 , 5 0 + 7'), 19.5);
  assert.equal(conta('0 5'), 5);
  assert.equal(conta('1 , 5 , 5'), 1.55);
});

test('ordem das contas', () => {
  assert.equal(conta('1 0 0 ÷ 4'), 25);
  assert.equal(conta('1 0 × 2 , 5'), 25);
  assert.equal(conta('1 0 + 2 0 × 3'), 70);
});

test('percentual, apagar, divisão por zero e valor que já estava', () => {
  assert.equal(conta('2 0 0 − 1 0 %'), 180);
  assert.equal(conta('2 0 0 + 1 0 %'), 220);
  assert.equal(conta('2 0 0 × 1 0 %'), 20);
  assert.equal(conta('1 2 3 apagar'), 12);
  assert.equal(conta('1 ÷ 0'), null);
  assert.equal(conta('+ 5', 10.5), 15.5);
});
