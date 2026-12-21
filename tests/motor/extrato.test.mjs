import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extratoDoMes, prazo, diasAte } from '../../app/js/motor/extrato.js';

const L = [
  { id: 1, descricao: 'Salário', valor: '4250.40', natureza: 'Receita', tipo: 'Receita', vencimento: '07/12/2026', pago: true },
  { id: 2, descricao: 'Aluguel', valor: '1450', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '15/10/2026', pagamentos: { 202611: 'x' } },
  { id: 3, descricao: 'Mercado', valor: '186,40', natureza: 'Despesa', vencimento: '12/12/2026', pago: true },
  { id: 4, descricao: 'Padaria', valor: '28.18', natureza: 'Despesa', vencimento: '21/12/2026', pago: false },
  { id: 5, descricao: 'Notebook', valor: '389.90', natureza: 'Despesa', vencimento: '3/12/2026', pago: false },
  { id: 6, descricao: 'Transf. saída', valor: '500', natureza: 'Despesa', isTransferencia: true, vencimento: '10/12/2026', pago: true },
  { id: 7, descricao: 'Pix p/ João', valor: '75', natureza: 'Despesa', isTransferencia: true, isTerceiro: true, vencimento: '11/12/2026', pago: true },
  { id: 8, descricao: 'Ajuste', valor: '40', natureza: 'Receita', isAjuste: true, vencimento: '02/12/2026' },
  { id: 9, descricao: 'Freela', valor: '800', natureza: 'Receita', vencimento: '28/12/2026', pago: false },
  { id: 10, descricao: 'Escondido', valor: '9', natureza: 'Despesa', vencimento: '05/12/2026', ocultoExtrato: true },
  { id: 11, descricao: 'Novembro', valor: '60', natureza: 'Despesa', vencimento: '30/11/2026', pago: false },
  { id: 12, descricao: 'Internet', valor: '119.90', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '18/09/2026', pagamentos: { 202612: '18/12/2026' } },
];
const HOJE = new Date(2026, 11, 21, 15, 30);
const ids = (lista) => lista.map((l) => l.id);

test('separa saídas e entradas, e em cada lado o que falta do que já foi', () => {
  const e = extratoDoMes(L, 2026, 11, HOJE);
  // A pagar: vencimento mais próximo (atrasados) primeiro.
  assert.deepEqual(ids(e.saidas.pendentes), [5, 2, 4]);
  // Já pago: mais recente primeiro; a fixa paga neste mês entra aqui.
  assert.deepEqual(ids(e.saidas.feitos), [12, 3, 7, 6]);
  assert.deepEqual(ids(e.entradas.pendentes), [9]);
  assert.deepEqual(ids(e.entradas.feitos), [1, 8]);
});

test('fixa pega o dia original no mês e não aparece paga por outro mês', () => {
  const e = extratoDoMes(L, 2026, 11, HOJE);
  const aluguel = e.saidas.pendentes.find((l) => l.id === 2);
  assert.equal(aluguel.vencimento, '15/12/2026');
  assert.equal(aluguel._pago, false);
  assert.equal(aluguel._atrasado, true);
  assert.equal(aluguel._dias, -6);
  const nov = extratoDoMes(L, 2026, 10, HOJE);
  assert.ok(nov.saidas.feitos.some((l) => l.id === 2));
  assert.ok(nov.saidas.pendentes.some((l) => l.id === 11));
});

test('totais deixam de fora transferência entre contas próprias e ajustes', () => {
  const { totais } = extratoDoMes(L, 2026, 11, HOJE);
  assert.equal(totais.aPagar.toFixed(2), (389.9 + 1450 + 28.18).toFixed(2));
  assert.equal(totais.pago.toFixed(2), (186.4 + 75 + 119.9).toFixed(2));
  assert.equal(totais.aReceber, 800);
  assert.equal(totais.recebido.toFixed(2), '4250.40');
  assert.equal(totais.atrasado.toFixed(2), (389.9 + 1450).toFixed(2));
  assert.equal(totais.saldo.toFixed(2), (totais.entradas - totais.saidas).toFixed(2));
});

test('mês sem nada devolve listas vazias e totais zerados', () => {
  const e = extratoDoMes(L, 2027, 5, HOJE);
  assert.equal(e.saidas.pendentes.length + e.saidas.feitos.length + e.entradas.pendentes.length + e.entradas.feitos.length, 2); // só as fixas (Aluguel e Internet)
  const vazio = extratoDoMes([], 2027, 5, HOJE);
  assert.equal(vazio.totais.saldo, 0);
});

test('prazo em palavras', () => {
  assert.equal(prazo(0), 'Vence hoje');
  assert.equal(prazo(1), 'Vence amanhã');
  assert.equal(prazo(7), 'Vence em 7 dias');
  assert.equal(prazo(-1), 'Atrasado há 1 dia');
  assert.equal(prazo(-6), 'Atrasado há 6 dias');
  assert.equal(prazo(2, true), 'Entra em 2 dias');
  assert.equal(prazo(null), '');
  assert.equal(diasAte(new Date(2026, 11, 22), HOJE), 1);
});
