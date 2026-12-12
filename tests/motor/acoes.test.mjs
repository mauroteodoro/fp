import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarLegado } from '../legado.mjs';
import { alternarPago, carimboAgora } from '../../app/js/motor/acoes.js';

const base = () => [
  { id: 1, descricao: 'Luz', valor: '100', natureza: 'Despesa', vencimento: '10/12/2026', pago: false },
  { id: 2, descricao: 'Aluguel', valor: '1450', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '15/10/2026', pagamentos: { 202610: 'x' } },
  { id: 3, descricao: 'Transf saída', valor: '50', natureza: 'Despesa', isTransferencia: true, transferenciaId: 't1', vencimento: '05/12/2026', pago: false },
  { id: 4, descricao: 'Transf entrada', valor: '50', natureza: 'Receita', tipo: 'Receita', isTransferencia: true, transferenciaId: 't1', vencimento: '05/12/2026', pago: false, ocultoExtrato: true },
  { id: 5, descricao: 'Pix João', valor: '20', natureza: 'Despesa', isTransferencia: true, isTerceiro: true, transferenciaId: 't2', vencimento: '05/12/2026', pago: true, dataPagamento: 'x' },
  { id: 6, descricao: 'Ajuste', valor: '10', natureza: 'Despesa', isAjuste: true, pago: true, vencimento: '01/12/2026' },
  { id: 7, descricao: 'Aluguel pago', valor: '1450', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '15/10/2026', pagamentos: { 202612: 'y' } },
  { id: 8, descricao: 'Pago', valor: '30', natureza: 'Despesa', vencimento: '03/12/2026', pago: true, dataPagamento: 'z', dataEfetivacao: '03/12/2026' },
];

test('marcar/desmarcar pago grava exatamente o que o app atual gravaria', () => {
  const carimbo = carimboAgora();
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const leg = carregarLegado({ bancoDeDados: base() });
    leg.window.togglePago(id, '202612');
    const esperado = JSON.parse(JSON.stringify(leg.bancoDeDados));
    const todos = base();
    const alterados = alternarPago(todos.find((d) => d.id === id), todos, '202612', carimbo);
    const novo = todos.map((d) => alterados.find((a) => a.id === d.id) || d);
    assert.deepEqual(JSON.parse(JSON.stringify(novo)), esperado, `lançamento ${id}`);
  }
});

test('não altera os objetos recebidos', () => {
  const todos = base();
  const antes = JSON.stringify(todos);
  alternarPago(todos[0], todos, '202612');
  alternarPago(todos[2], todos, '202612');
  assert.equal(JSON.stringify(todos), antes);
});
