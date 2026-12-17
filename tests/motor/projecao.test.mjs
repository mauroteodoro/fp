import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saldosNoFimDoMes, previsaoFimDoMes } from '../../app/js/motor/mes.js';
import { saldoDaConta, saldoTotal } from '../../app/js/motor/saldos.js';

const HOJE = new Date(2026, 11, 17); // 17/12/2026
const CONTAS = [
  { id: 'c_padrao', nome: 'Carteira', saldoInicial: 100 },
  { id: 'itau', nome: 'Itaú', saldoInicial: 1000 },
];
const L = [
  // Pagos em meses passados
  { id: 1, descricao: 'Salário out', valor: '3000', tipo: 'Receita', vencimento: '05/10/2026', pago: true, contaId: 'itau' },
  { id: 2, descricao: 'Mercado nov', valor: '200', tipo: 'Despesa', vencimento: '12/11/2026', pago: true, contaId: 'itau' },
  // Fixa paga em nov e dez; jan em diante pendente
  { id: 3, descricao: 'Aluguel', valor: '1000', tipo: 'Despesa', isRecorrente: true, vencimentoOriginal: '10/10/2026', pagamentos: { 202610: 'x', 202611: 'x', 202612: 'x' }, contaId: 'itau' },
  // Dezembro: um pago, um pendente
  { id: 4, descricao: 'Padaria', valor: '30', tipo: 'Despesa', vencimento: '15/12/2026', pago: true },
  { id: 5, descricao: 'Luz', valor: '150', tipo: 'Despesa', vencimento: '20/12/2026', pago: false, contaId: 'itau' },
  // Futuro
  { id: 6, descricao: 'Freela', valor: '500', tipo: 'Receita', vencimento: '10/01/2027', pago: false, contaId: 'itau' },
  { id: 7, descricao: 'Notebook 1/2', valor: '400', tipo: 'Despesa', vencimento: '05/01/2027', pago: false, totalParcelas: 2, parcelaAtual: 1, contaId: 'itau' },
  { id: 8, descricao: 'Notebook 2/2', valor: '400', tipo: 'Despesa', vencimento: '05/02/2027', pago: false, totalParcelas: 2, parcelaAtual: 2, contaId: 'itau' },
  // Transferência própria agendada para janeiro: Itaú → Carteira
  { id: 9, descricao: 'Saque', valor: '300', tipo: 'Despesa', isTransferencia: true, vencimento: '03/01/2027', pago: false, contaId: 'itau' },
  { id: 10, descricao: 'Saque', valor: '300', tipo: 'Receita', isTransferencia: true, vencimento: '03/01/2027', pago: false, contaId: 'c_padrao' },
  // Ajuste de saldo pago em dezembro na Carteira
  { id: 11, descricao: 'Ajuste', valor: '20', tipo: 'Receita', isAjuste: true, alvoAjuste: 'Conta|c_padrao', vencimento: '02/12/2026', pago: true },
];
const de = (r, id) => r.contas.find((c) => c.id === id).saldo;

test('saldo real de hoje confere com o motor de saldos', () => {
  // Itaú: 1000 + 3000 − 200 − 3×1000 = 800. Carteira: 100 − 30 + 20 = 90.
  assert.equal(saldoDaConta(CONTAS[1], L), 800);
  assert.equal(saldoDaConta(CONTAS[0], L), 90);
  assert.equal(saldoTotal(CONTAS, L), 890);
});

test('mês atual: fim do mês = hoje − pendentes do mês, igual à previsão', () => {
  const r = saldosNoFimDoMes(CONTAS, L, 2026, 11, HOJE);
  assert.equal(de(r, 'itau'), 650);
  assert.equal(de(r, 'c_padrao'), 90);
  assert.equal(r.total, previsaoFimDoMes(890, L, 2026, 11));
});

test('mês futuro acumula as pendências mês a mês, por conta', () => {
  const jan = saldosNoFimDoMes(CONTAS, L, 2027, 0, HOJE);
  // Itaú: 650 − aluguel jan 1000 + freela 500 − notebook 400 − saque 300 = −550
  assert.equal(de(jan, 'itau'), -550);
  assert.equal(de(jan, 'c_padrao'), 390);
  assert.equal(jan.total, -160);
  const fev = saldosNoFimDoMes(CONTAS, L, 2027, 1, HOJE);
  // − aluguel fev 1000 − notebook 2/2 400
  assert.equal(de(fev, 'itau'), -1950);
  assert.equal(fev.total, -1560);
});

test('transferência própria troca dinheiro de conta sem mudar o total', () => {
  const sem = L.filter((l) => l.id !== 9 && l.id !== 10);
  assert.equal(saldosNoFimDoMes(CONTAS, L, 2027, 0, HOJE).total, saldosNoFimDoMes(CONTAS, sem, 2027, 0, HOJE).total);
});

test('mês passado: tira o que foi efetivado depois dele', () => {
  const nov = saldosNoFimDoMes(CONTAS, L, 2026, 10, HOJE);
  // Itaú: 1000 + 3000 − 200 − aluguel out e nov = 1800. Carteira sem dez: 100.
  assert.equal(de(nov, 'itau'), 1800);
  assert.equal(de(nov, 'c_padrao'), 100);
  const out = saldosNoFimDoMes(CONTAS, L, 2026, 9, HOJE);
  assert.equal(de(out, 'itau'), 3000);
  const set = saldosNoFimDoMes(CONTAS, L, 2026, 8, HOJE);
  assert.equal(de(set, 'itau'), 1000);
  assert.equal(set.total, 1100);
});

test('fixa encerrada e mês oculto não entram na projeção', () => {
  const extra = [...L,
    { id: 20, descricao: 'Academia', valor: '100', tipo: 'Despesa', isRecorrente: true, vencimentoOriginal: '01/12/2026', pagamentos: { 202612: 'x' }, encerradoEm: 202702, contaId: 'itau' },
    { id: 21, descricao: 'Streaming', valor: '50', tipo: 'Despesa', isRecorrente: true, vencimentoOriginal: '01/12/2026', pagamentos: { 202612: 'x' }, mesesOcultos: [202701], contaId: 'itau' },
  ];
  const base = saldosNoFimDoMes(CONTAS, L, 2027, 1, HOJE);
  const r = saldosNoFimDoMes(CONTAS, extra, 2027, 1, HOJE);
  // hoje: −150 (pagos de dez); jan: −100 academia; fev: −50 streaming
  assert.equal(de(r, 'itau'), de(base, 'itau') - 150 - 100 - 50);
});

test('lançamento de conta apagada não quebra nem entra no total', () => {
  const r = saldosNoFimDoMes(CONTAS, [...L, { id: 30, valor: '999', tipo: 'Despesa', vencimento: '20/01/2027', pago: false, contaId: 'sumiu' }], 2027, 0, HOJE);
  assert.equal(r.total, -160);
});
