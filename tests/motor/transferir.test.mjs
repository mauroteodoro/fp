import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entenderTransferencia, pareceTransferencia } from '../../app/js/motor/transferir.js';
import { TERCEIRO } from '../../app/js/motor/lancamentos.js';

const contas = [
  { id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }, { id: 'i', nome: 'Itaú', banco: 'itau' }, { id: 'n', nome: 'Nubank', banco: 'nubank' },
  { id: 'm', nome: 'Mercado Pago', banco: 'mp' }, { id: 'v', nome: 'Viagem', banco: 'itau', cofrinho: true }, { id: 'r', nome: 'Reserva', banco: 'nubank', cofrinho: true },
];
const dados = { lancamentos: [], perfil: {}, cartoes: [], contas };
const hoje = new Date(2026, 11, 23);
const ler = (t, antes) => entenderTransferencia(t, dados, hoje, antes);
const curto = (f) => f && [f.valor, f.origemId, f.destinoId, f.terceiroNome, f.falta];

test('de onde sai e para onde vai, em qualquer ordem', () => {
  const casos = {
    '200 reais do Itaú para o Nubank': [200, 'i', 'n', '', ''],
    'Transferi duzentos reais da minha conta do Itaú para a conta do Mercado Pago.': [200, 'i', 'm', '', ''],
    'para o Nubank, 50 reais do Itaú': [50, 'i', 'n', '', ''],
    'passei 1.500 do Mercado Pago pro Itaú ontem': [1500, 'm', 'i', '', ''],
    'tirei 80 reais do Nubank e coloquei no Itaú': [80, 'n', 'i', '', ''],
    'Itaú para Nubank 30 reais': [30, 'i', 'n', '', ''],
    'guardei 100 reais no cofrinho Viagem': [100, 'i', 'v', '', ''],
    'guardei 100 reais no cofrinho do Nubank': [100, 'n', 'r', '', ''],
    'do Nubank para o cofrinho Viagem do Itaú 90 reais': [90, 'n', 'v', '', ''],
    'resgatei 70 reais da Reserva': [70, 'r', 'n', '', ''],
    'saquei 200 reais do Itaú': [200, 'i', 'c_padrao', '', ''],
    'depositei 300 reais no Nubank': [300, 'c_padrao', 'n', '', ''],
  };
  for (const [fala, esperado] of Object.entries(casos)) assert.deepEqual(curto(ler(fala)), esperado, fala);
});

test('para outra pessoa, ou vindo dela', () => {
  const casos = {
    '100 reais do Itaú para a Ana': [100, 'i', TERCEIRO, 'Ana', ''],
    'mandei 50 reais do Nubank para minha mãe': [50, 'n', TERCEIRO, 'Mãe', ''],
    'transferi 80 reais para o João Pedro do Itaú': [80, 'i', TERCEIRO, 'João Pedro', ''],
    'recebi 60 reais da Ana no Nubank': [60, TERCEIRO, 'n', 'Ana', ''],
    'O João me mandou 40 reais no Itaú': [40, TERCEIRO, 'i', 'João', ''],
  };
  for (const [fala, esperado] of Object.entries(casos)) assert.deepEqual(curto(ler(fala)), esperado, fala);
});

test('o que não foi dito é perguntado, e a resposta curta completa', () => {
  const a = ler('200 reais para o Nubank');
  assert.deepEqual(curto(a), [200, '', 'n', '', 'origem']);
  for (const r of ['do Itaú', 'no Itaú', 'Itaú.', 'da conta do Itaú']) assert.deepEqual(curto(ler(r, a)), [200, 'i', 'n', '', ''], r);
  const b = ler('do Itaú 200 reais');
  assert.equal(b.falta, 'destino');
  assert.deepEqual(curto(ler('para o Nubank', b)), [200, 'i', 'n', '', '']);
  assert.deepEqual(curto(ler('Ana', b)), [200, 'i', TERCEIRO, 'Ana', '']);
  const c = ler('do Itaú para o Nubank');
  assert.equal(c.falta, 'valor');
  assert.deepEqual(curto(ler('cinquenta reais', c)), [50, 'i', 'n', '', '']);
  assert.equal(ler('200 reais').falta, 'contas');
  // banco em que a pessoa não tem conta: pergunta, não vira nome de gente nem outra conta
  assert.deepEqual(curto(ler('200 reais do Itaú para o Bradesco')), [200, 'i', '', '', 'destino']);
});

test('data, situação e observação', () => {
  assert.deepEqual([ler('passei 10 reais do Itaú para o Nubank ontem').data, ler('passei 10 reais do Itaú para o Nubank ontem').pago], ['22/12/2026', true]);
  assert.deepEqual([ler('vou transferir 10 reais do Itaú para o Nubank dia 5 de janeiro').data, ler('vou transferir 10 reais do Itaú para o Nubank dia 5 de janeiro').pago], ['05/01/2027', false]);
  assert.equal(ler('10 reais do Itaú para o Nubank, observação: pagar o aluguel').observacao, 'Pagar o aluguel');
});

test('gasto e entrada não viram transferência', () => {
  for (const t of ['gastei 40 no mercado', 'paguei 30 reais no Itaú', 'recebi 200 reais de freela no Itaú']) assert.equal(ler(t), null, t);
  // nas outras abas, só com o verbo e as duas contas da pessoa
  assert.equal(pareceTransferencia('transferi 200 reais do Itaú para o Nubank', dados), true);
  for (const t of ['mercado 40 reais no Pix com o Nubank', 'Pix de 50 reais para a Ana do Itaú', 'combustível 25 reais no Mercado Pago', 'passagem 50 reais do Itaú']) assert.equal(pareceTransferencia(t, dados), false, t);
});
