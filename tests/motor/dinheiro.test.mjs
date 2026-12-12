import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paraNumero, formatarMoeda, partesMoeda, dividirEmParcelas } from '../../app/js/motor/dinheiro.js';
import { carregarLegado } from '../legado.mjs';

const legado = carregarLegado().__;

test('lê valores em formato brasileiro igual ao app atual', () => {
  const casos = ['10.000,50', '1.200,00', '5,5', '10.000', '1.000.000', '10.5', '0.5', '5000', 'R$ 1.234,56', '', null, 0, 12.3, '-45,90', 'abc'];
  for (const c of casos) assert.equal(paraNumero(c), legado.paraFloat(c), `valor ${JSON.stringify(c)}`);
});

test('formata em reais sem "-0"', () => {
  assert.equal(formatarMoeda(1234.5).replace(/\s/g, ' '), 'R$ 1.234,50');
  assert.equal(formatarMoeda(-0.001).replace(/\s/g, ' '), 'R$ 0,00');
});

test('separa inteiro e centavos para o visual', () => {
  assert.deepEqual(partesMoeda(14328.78), { sinal: '', inteiro: '14.328', centavos: '78' });
  assert.deepEqual(partesMoeda(-28.1), { sinal: '−', inteiro: '28', centavos: '10' });
});

test('parcelas somam o total, sobra na última', () => {
  assert.deepEqual(dividirEmParcelas(100, 3), [33.33, 33.33, 33.34]);
  assert.deepEqual(dividirEmParcelas('1.000,00', 4), [250, 250, 250, 250]);
  const p = dividirEmParcelas(3899, 10);
  assert.equal(Math.round(p.reduce((a, b) => a + b, 0) * 100), 389900);
});
