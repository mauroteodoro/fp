import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularINSS, calcularIRRF } from '../../app/js/motor/impostos.js';
import { carregarLegado } from '../legado.mjs';

const legado = carregarLegado().__;
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);

test('INSS igual ao app atual em toda a faixa', () => {
  for (let base = -100; base <= 12000; base += 37.13) perto(calcularINSS(base), legado.calcularINSS(base), `base ${base}`);
  for (const base of [1621, 2902.84, 4354.27, 8475.55, 8475.56]) perto(calcularINSS(base), legado.calcularINSS(base), `limite ${base}`);
});

test('INSS no teto de 2026', () => {
  perto(calcularINSS(20000), 1621 * 0.075 + (2902.84 - 1621) * 0.09 + (4354.27 - 2902.84) * 0.12 + (8475.55 - 4354.27) * 0.14, 'teto');
});

test('IRRF igual ao app atual, com e sem dependentes', () => {
  for (const dep of [0, 1, 2, '3']) {
    for (let base = 0; base <= 15000; base += 41.7) perto(calcularIRRF(base, dep), legado.calcularIRRF(base, dep), `base ${base}, dep ${dep}`);
  }
});

test('IRRF zera até R$ 5.000', () => {
  assert.equal(calcularIRRF(5000, 0), 0);
  assert.ok(calcularIRRF(8000, 0) > 0);
});
