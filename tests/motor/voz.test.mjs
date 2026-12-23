import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { numerosFalados, entenderFala } from '../../app/js/motor/assistente.js';
import { PEDRAS } from '../../app/js/ui/marca.js';

const dados = {
  lancamentos: [], perfil: {},
  contas: [{ id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }, { id: 'n', nome: 'Nubank', banco: 'nubank' }],
  cartoes: [{ id: 'x', tipo: 'credito', contaId: 'n', final: '1234', fechamento: 5, vencimento: 12 }],
};
const falar = (t) => entenderFala(t, dados, new Date(2026, 11, 23));

test('números ditados por extenso viram algarismos', () => {
  assert.equal(numerosFalados('quinze reais e noventa'), '15,90 reais');
  assert.equal(numerosFalados('mil e duzentos de aluguel'), '1200 de aluguel');
  assert.equal(numerosFalados('mercado vinte e cinco e cinquenta'), 'mercado 25,50 reais');
  assert.equal(numerosFalados('um café'), 'um café');
});

test('o que foi falado vira um rascunho para confirmar', () => {
  const gasto = falar('combustível R$ 15 hoje');
  assert.deepEqual([gasto.natureza, gasto.descricao, gasto.valor, gasto.categoria, gasto.dataLancamento], ['Despesa', 'Combustível', 15, 'Transporte', '23/12/2026']);
  const entrada = falar('recebi quinhentos reais de freela');
  assert.deepEqual([entrada.natureza, entrada.valor], ['Receita', 500]);
  const parcelado = falar('tênis trezentos reais em dez vezes no cartão Nubank');
  assert.deepEqual([parcelado.tipo, parcelado.parcelas, parcelado.forma, parcelado.contaId], ['A Prazo', 10, 'credito', 'n']);
  assert.equal(falar('um café'), null);
});

test('o V do primeiro quadro (index.html) é o mesmo do logo', () => {
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(Object.values(PEDRAS).join('')));
});
