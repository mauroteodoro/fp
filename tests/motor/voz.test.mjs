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

test('conta, forma, data e parcelas não entram na descrição', () => {
  const contas = [...dados.contas, { id: 'mp', nome: 'Mercado Pago', banco: 'mp' }, { id: 'v', nome: 'Viagem', banco: 'nubank' }];
  const d = (t) => entenderFala(t, { ...dados, contas }, new Date(2026, 11, 23));
  const casos = {
    'combustível, R$ 25 com a conta do Mercado Pago no débito': 'Combustível',
    'combustível 25 reais com a conta do Mercado Pago que era no débito': 'Combustível',
    'gastei 25 reais de combustível pela conta do Mercado Pago, no débito': 'Combustível',
    'combustível para ir na casa do João 25 reais no débito do Mercado Pago': 'Combustível para ir na casa do João',
    'conta de luz 120 reais no pix do Nubank': 'Conta de luz',
    'paguei a conta de água 80 reais com o cartão de crédito Nubank': 'Conta de água',
    'almoço 30 reais, forma de pagamento foi dinheiro': 'Almoço',
    'peça original 50 reais na conta Viagem': 'Peça original',
    'caixa de ferramentas 90 reais no cartão da Caixa': 'Caixa de ferramentas',
    'tênis 300 reais parcelado em 10 vezes no cartão Nubank': 'Tênis',
    'mercado 40 reais no Mercado Pago': 'Mercado',
  };
  for (const [fala, esperado] of Object.entries(casos)) assert.equal(d(fala).descricao, esperado, fala);
  const f = d('combustível, R$ 25 com a conta do Mercado Pago no débito');
  assert.deepEqual([f.valor, f.categoria, f.contaId, f.forma], [25, 'Transporte', 'mp', 'debito']);
});
