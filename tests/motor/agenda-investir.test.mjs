import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaDoMes, agendaDoAno, curto } from '../../app/js/motor/agenda.js';
import { aliquotaIR, aoMes, comparar, pctDoCDI, simular } from '../../app/js/motor/investimentos.js';

const l = (id, natureza, valor, vencimento, pago, mais = {}) => ({ id, descricao: id, natureza, tipo: natureza, valor, vencimento, dataLancamento: vencimento, pago, contaId: 'c1', ...mais });
const dados = { perfil: {}, contas: [], lancamentos: [
  l('salario', 'Receita', 3000, '05/12/2026', true, { recebimento: 'outro' }),
  l('luz', 'Despesa', 120, '28/12/2026', false),
  l('pao', 'Despesa', 10, '05/12/2026', true),
  l('minha', 'Despesa', 500, '05/12/2026', true, { isTransferencia: true }),
] };
const hoje = new Date(2026, 11, 21);

test('calendário separa o que já foi do programado, sem contar transferência própria', () => {
  const { dias, totais } = agendaDoMes(dados, 2026, 11, hoje);
  assert.equal(dias.length, 32);
  assert.deepEqual([dias[5].entrou, dias[5].saiu, dias[5].vaiSair, dias[5].itens.length], [3000, 10, 0, 3]);
  assert.deepEqual([dias[28].vaiSair, dias[28].atrasado], [120, false]);
  assert.equal(totais.saidas, 130);
});

test('visão do ano bate com o mês', () => {
  const ano = agendaDoAno(dados, 2026, hoje);
  assert.equal(ano.length, 12);
  assert.equal(ano[11].saidas, 130);
});

test('valor curto do dia', () => {
  assert.deepEqual([curto(9.4), curto(950), curto(1234), curto(15400), curto(2_500_000)], ['9', '950', '1,2k', '15k', '2,5M']);
});

test('tabela do IR e capitalização', () => {
  assert.deepEqual([180, 181, 361, 721].map(aliquotaIR), [22.5, 20, 17.5, 15]);
  assert.ok(Math.abs((1 + aoMes(12)) ** 12 - 1.12) < 1e-12);
  assert.ok(Math.abs(pctDoCDI(10, 100) - 10) < 1e-9);
});

test('simulação: um ano paga 17,5% só sobre o ganho; aportes pagam pelo próprio tempo', () => {
  const um = simular({ inicial: 1000, meses: 12, mensal: aoMes(10) });
  assert.ok(Math.abs(um.ir - 17.5) < 1e-9 && Math.abs(um.liquido - 1082.5) < 1e-9);
  const ap = simular({ inicial: 0, aporte: 100, meses: 3, mensal: 0.01 });
  assert.equal(ap.investido, 300);
  assert.ok(Math.abs(ap.bruto - 303.01) < 1e-9);
  assert.equal(simular({ inicial: 5000, meses: 12, mensal: 0.01, custodia: 'selic' }).taxa, 0);
  assert.ok(simular({ inicial: 50000, meses: 12, mensal: 0.01, custodia: 'selic' }).taxa > 80);
});

test('comparação só mostra o que tem taxa e ordena pelo líquido', () => {
  const lista = comparar({ inicial: 1000, aporte: 0, meses: 12, taxas: { selic: 10, cdi: 9.9, ipca: 4, poupanca: 0.5 } });
  assert.deepEqual(lista.map((i) => i.id).sort(), ['cdb', 'lci', 'poupanca', 'selic']);
  assert.ok(lista.every((i, n) => !n || lista[n - 1].liquido >= i.liquido));
  assert.deepEqual(comparar({ inicial: 1, aporte: 0, meses: 1, taxas: {} }), []);
});
