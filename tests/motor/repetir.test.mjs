import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jaUsadas, quintoPerto } from '../../app/js/motor/repetir.js';
import { contaPadrao } from '../../app/js/motor/lancamentos.js';

const l = (id, descricao, extra = {}) => ({ id, descricao, descricaoOriginal: descricao, natureza: 'Despesa', valor: '10.00', ...extra });

test('sugere pelo que já foi escrito, um por nome, o mais novo', () => {
  const todos = [l(1, 'Combustível'), l(5, 'Combustível', { valor: '90.00' }), l(3, 'Combustível - Mãe'), l(4, 'combustivel - carro alugado'), l(6, 'Mercado'), l(7, 'Combustível', { natureza: 'Receita' }), l(8, 'Combinado', { isAjuste: true })];
  const r = jaUsadas(todos, 'comb');
  assert.deepEqual(r.map((x) => x.nome), ['Combustível', 'combustivel - carro alugado', 'Combustível - Mãe']);
  assert.equal(r[0].item.valor, '90.00');
  assert.deepEqual(jaUsadas(todos, 'c'), []);
});

test('5º dia útil: do mês, ou o seguinte se a compra já passou', () => {
  assert.equal(quintoPerto(new Date(2026, 11, 21)).getMonth(), 11);
  const depois = quintoPerto(new Date(2026, 11, 21), new Date(2026, 11, 21));
  assert.equal(depois.getFullYear(), 2027);
  assert.equal(depois.getMonth(), 0);
});

test('conta padrão: por onde passa mais dinheiro daquele lado', () => {
  const contas = [{ id: 'a' }, { id: 'b' }];
  const lancamentos = [
    l(10, 'x', { contaId: 'a', valor: '500.00', dataLancamento: '01/12/2026' }),
    l(20, 'y', { contaId: 'b', valor: '50.00', dataLancamento: '20/12/2026' }),
    l(30, 'z', { contaId: 'b', valor: '9000.00', dataLancamento: '01/01/2025' }),
    l(40, 'salario', { contaId: 'b', valor: '3000.00', dataLancamento: '05/01/2025', natureza: 'Receita', isRecorrente: true }),
  ];
  const hoje = new Date(2026, 11, 21);
  assert.equal(contaPadrao({ contas, lancamentos }, 'Despesa', hoje), 'a');
  assert.equal(contaPadrao({ contas, lancamentos }, 'Receita', hoje), 'b');
  assert.equal(contaPadrao({ contas, lancamentos }), 'b');
});
