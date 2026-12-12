import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saldoDaConta, saldoTotal, estaPagoNoMes, valorEfetivado, normalizarRecorrenteLegado } from '../../app/js/motor/saldos.js';
import { carregarLegado } from '../legado.mjs';

const contas = [
  { id: 'c_padrao', nome: 'Carteira', saldoInicial: 120 },
  { id: 'conta_1', nome: 'Itaú', saldoInicial: 10000, banco: 'itau' },
  { id: 'conta_2', nome: 'Nubank', saldoInicial: 0, banco: 'nubank' },
];
const lancamentos = [
  { id: 1, valor: '186.40', natureza: 'Despesa', contaId: 'conta_2', pago: true },
  { id: 2, valor: '28.18', natureza: 'Despesa', pago: false },
  { id: 3, valor: '5500.70', tipo: 'Receita', contaId: 'conta_1', pago: true },
  { id: 4, valor: '1450.00', natureza: 'Despesa', contaId: 'conta_1', isRecorrente: true, pagamentos: { 202610: 'x', 202611: 'x', 202612: null } },
  { id: 5, valor: '119,90', natureza: 'Despesa', contaId: 'conta_2', isRecorrente: true, pago: true, vencimentoOriginal: '18/11/2026' },
  { id: 6, valor: '50', natureza: 'Despesa', pago: true },
];

test('saldo por conta igual ao app atual', () => {
  const normalizados = lancamentos.map(normalizarRecorrenteLegado);
  const ctx = carregarLegado({ contasGlobais: contas, bancoDeDados: JSON.parse(JSON.stringify(lancamentos)) });
  ctx.bancoDeDados = ctx.bancoDeDados.map(ctx.__.normalizarRecorrenteLegado);
  for (const c of contas) assert.equal(saldoDaConta(c, normalizados), ctx.__.calcularSaldoConta(c.id), c.nome);
});

test('fixa conta uma vez por mês pago', () => {
  assert.equal(valorEfetivado(lancamentos[3]), -2900);
  assert.equal(estaPagoNoMes(lancamentos[3], 2026, 10), true);
  assert.equal(estaPagoNoMes(lancamentos[3], 2026, 11), false);
});

test('recorrente antigo vira pagamento do mês sem alterar o original', () => {
  const original = lancamentos[4];
  const n = normalizarRecorrenteLegado(original);
  assert.equal(original.pago, true);
  assert.equal(n.pago, false);
  assert.ok(n.pagamentos['202611']);
});

test('saldo total soma as contas', () => {
  const n = lancamentos.map(normalizarRecorrenteLegado);
  assert.equal(saldoTotal(contas, n), Math.round(contas.reduce((s, c) => s + saldoDaConta(c, n), 0) * 100) / 100);
});
