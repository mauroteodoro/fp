import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daSobraAoSaldo } from '../../app/js/motor/conciliar.js';

const HOJE = new Date(2026, 11, 24);
const c = (saldoInicial = 1000) => [{ id: 'a', nome: 'A', saldoInicial }, { id: 'b', nome: 'B', saldoInicial: 0, cofrinho: true }];
const l = (id, tipo, valor, vencimento, pago, mais = {}) => ({ id, descricao: `x${id}`, tipo, valor: String(valor), vencimento, pago, contaId: 'a', ...mais });
const partes = (r) => Object.fromEntries(r.partes.map((p) => [p.tipo, p.valor]));
const fecha = (r) => assert.equal(Math.round((r.sobra - r.aReceber + r.aPagar + r.deFora) * 100), Math.round(r.total * 100));

test('sobra do mês até o saldo das contas, parte por parte', () => {
  const r = daSobraAoSaldo({ contas: c(), lancamentos: [
    l(1, 'Receita', 500, '05/12/2026', true), l(2, 'Receita', 90, '28/12/2026', false),
    l(3, 'Despesa', 120.5, '10/12/2026', true), l(4, 'Despesa', 40, '29/12/2026', false),
    l(5, 'Despesa', 200, '10/11/2026', true), l(6, 'Despesa', 30, '10/01/2027', true),
    l(7, 'Receita', 15, '20/12/2026', true, { isAjuste: true, ocultoExtrato: true }),
    l(8, 'Despesa', 0, '01/10/2026', false, { valor: '10', isRecorrente: true, vencimentoOriginal: '01/10/2026', pagamentos: { 202610: 'x', 202612: 'x' } }),
    l(9, 'Despesa', 70, '11/12/2026', true, { isTransferencia: true, transferenciaParId: 10 }),
    l(10, 'Receita', 70, '11/12/2026', true, { isTransferencia: true, transferenciaParId: 9, contaId: 'b' }),
  ] }, HOJE);
  assert.equal(r.sobra, 419.5);
  assert.equal(r.total, 1144.5);
  assert.deepEqual(partes(r), { inicial: 1000, outrosMeses: -240, ajustes: 15 });
  fecha(r);
});

test('salário marcado como "já está no saldo" não conta duas vezes', () => {
  const d = { contas: c(5000), lancamentos: [], perfil: { regime: 'CLT', salario: 3000 }, configHolerite: { '12/2026': { salarioLiquido: 2500, valeAdiantamento: 0 } } };
  const antes = daSobraAoSaldo(d, HOJE);
  const r = daSobraAoSaldo({ ...d, recebimentos: { '12/2026': { salario: '05/12/2026' } } }, HOJE);
  assert.ok(partes(r).marcados < 0);
  assert.equal(r.aReceber, antes.aReceber + partes(r).marcados);
  assert.equal(r.total, 5000);
  fecha(r); fecha(antes);
});

test('lançamento de conta apagada: a diferença ainda fecha', () => {
  const r = daSobraAoSaldo({ contas: c(), lancamentos: [l(1, 'Despesa', 50, '05/12/2026', true, { contaId: 'sumiu' })] }, HOJE);
  assert.deepEqual(partes(r), { inicial: 1000, resto: 50 });
  fecha(r);
});
