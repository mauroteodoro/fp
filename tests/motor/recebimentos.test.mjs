// Entradas calculadas do mês, sem contar duas vezes o que foi lançado à mão, e o saldo de cada uma.
import test from 'node:test';
import assert from 'node:assert/strict';
import { entradasDoTrabalho, tipoPeloTexto, marcarRecebido, marcarGuardado, saldosDoMes, previstasDoMes, origensDoMes } from '../../app/js/motor/recebimentos.js';
import { projecaoMensal } from '../../app/js/motor/projecao.js';
import { extratoDoMes } from '../../app/js/motor/extrato.js';

const HOJE = new Date(2026, 11, 22);
const rec = (id, descricao, valor, vencimento, extra = {}) => ({ id, descricao, valor: String(valor), tipo: 'Receita', natureza: 'Receita', contaId: 'c', vencimento, pago: false, ...extra });
const gasto = (id, valor, vencimento, extra = {}) => ({ id, descricao: `Gasto ${id}`, valor: String(valor), natureza: 'Despesa', contaId: 'c', vencimento, pago: false, ...extra });
const base = (lancamentos = [], mais = {}) => ({
  perfil: { regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', salario: '5000', horas: '220', dependentes: '0' },
  configHolerite: {}, saldoBaseMensal: {}, contas: [{ id: 'c', nome: 'Conta', saldoInicial: 1000 }], lancamentos, ...mais,
});
const lista = (d, a, m) => entradasDoTrabalho(d, a, m).lista;
// Salário de 5.000: INSS 501,50, sem IRRF, vale 2.000.
const SALARIO = 2498.5;

test('texto diz que recebimento é, sem confundir vale-refeição', () => {
  for (const [t, tipo] of [['Salário Dez', 'salario'], ['13º salário', 'decimo'], ['Décimo terceiro', 'decimo'], ['Vale', 'vale'], ['Adiantamento salarial', 'vale'], ['Vale refeição', null], ['Vale-alimentação', null], ['Férias', 'ferias'], ['PLR 2026', 'bonus'], ['Freela', null], ['Parcela 13 de 20', null]]) assert.equal(tipoPeloTexto(t), tipo, t);
});

test('mês futuro já tem salário e vale, sem salvar nem lançar', () => {
  assert.deepEqual(lista(base(), 2027, 5).map((r) => [r.tipo, r.valor, r.recebido]), [['salario', SALARIO, false], ['vale', 2000, false]]);
  const p = projecaoMensal(base(), HOJE, { meses: 3 });
  assert.deepEqual(p.meses.map((m) => m.entradas), [0, SALARIO + 2000, SALARIO + 2000]);
});

test('salário lançado à mão substitui o calculado; o de outra pessoa não', () => {
  const d = base([rec(1, 'Salário', 2600, '08/01/2027', { compoeResumo: true }), rec(2, 'Salário da Ana', 4000, '05/01/2027', { compoeResumo: true })]);
  const e = entradasDoTrabalho(d, 2027, 0);
  assert.deepEqual([...e.ids], ['1']);
  assert.equal(e.lista[0].valor, 2600);
  assert.equal(e.lista[0].previsto, SALARIO);
  assert.equal(projecaoMensal(d, HOJE, { meses: 2 }).meses[1].entradas, 2600 + 4000 + 2000);
  d.lancamentos[0].recebimento = 'outro';
  d.lancamentos[1].recebimento = 'outro';
  assert.equal(projecaoMensal(d, HOJE, { meses: 2 }).meses[1].entradas, SALARIO + 2000 + 6600);
});

test('lançamento sem nome claro casa pelo valor e pela data', () => {
  const d = base([rec(1, 'Empresa X', 2490, '08/01/2027')]);
  assert.deepEqual([...entradasDoTrabalho(d, 2027, 0).ids], ['1']);
  d.lancamentos[0].vencimento = '25/01/2027';
  assert.equal(entradasDoTrabalho(d, 2027, 0).ids.size, 0);
});

test('marcar que caiu tira da projeção sem lançar nada', () => {
  const recebimentos = marcarRecebido({}, 2027, 0, 'salario', '08/01/2027');
  const d = base([], { recebimentos });
  assert.deepEqual(lista(d, 2027, 0).map((r) => r.recebido), [true, false]);
  assert.equal(projecaoMensal(d, new Date(2027, 0, 2), { meses: 1 }).meses[0].entradas, 2000);
  assert.deepEqual(marcarRecebido(recebimentos, 2027, 0, 'salario', null), {});
});

test('extrato mostra as entradas calculadas e soma no saldo do mês', () => {
  const d = base([gasto(9, 500, '10/01/2027')]);
  const ex = extratoDoMes(d.lancamentos, 2027, 0, HOJE, previstasDoMes(d, 2027, 0));
  assert.deepEqual(ex.entradas.pendentes.map((l) => l.id), ['trabalho-salario', 'trabalho-vale']);
  assert.equal(Math.round(ex.totais.saldo * 100) / 100, SALARIO + 2000 - 500);
});

test('saldos do mês: gastos por data, por escolha, e o 13º só aparece no mês em que cai', () => {
  const d = base([
    gasto(1, 1000, '10/11/2026'), gasto(2, 300, '25/11/2026'), gasto(3, 700, '26/11/2026', { origem: '13º' }),
    gasto(4, 900, '15/12/2026', { origem: '13º' }), gasto(5, 100, '10/02/2027', { origem: '13º' }),
  ]);
  const nov = Object.fromEntries(saldosDoMes(d, 2026, 10).map((s) => [s.tipo, s]));
  assert.deepEqual(Object.keys(nov), ['salario', 'vale', 'decimo']);
  assert.equal(nov.salario.saldo, Math.round((SALARIO - 1000) * 100) / 100);
  assert.equal(nov.vale.saldo, 1700);
  assert.equal(nov.decimo.saldo, 1800);
  const dez = saldosDoMes(d, 2026, 11).find((s) => s.tipo === 'decimo');
  // A 2ª parcela fica no mês dela; o que sobrou da 1ª não passa para dezembro.
  assert.equal(dez.saldo, Math.round((dez.valor - 900) * 100) / 100);
  assert.deepEqual(origensDoMes(d, 2027, 0), ['Salário', 'Vale']);
  // Dois meses depois o 13º não aparece mais; o gasto volta para a data.
  assert.deepEqual(origensDoMes(d, 2027, 1), ['Salário', 'Vale']);
  assert.equal(saldosDoMes(d, 2027, 1)[0].gasto, 100);
  // O que já foi guardado sai da sobra.
  const r = marcarGuardado({}, 2026, 10, 'decimo', 500);
  const comGuardado = saldosDoMes({ ...d, recebimentos: r }, 2026, 10).find((x) => x.tipo === 'decimo');
  assert.equal(comGuardado.saldo, 1300);
  assert.deepEqual(marcarGuardado(r, 2026, 10, 'decimo', 0), {});
});

test('sem vale, só o salário; sem salário no perfil, nada', () => {
  const d = base([gasto(1, 100, '25/01/2027')]);
  d.perfil.temVale = 'Não';
  assert.deepEqual(saldosDoMes(d, 2027, 0).map((s) => [s.tipo, s.gasto]).slice(0, 1), [['salario', 100]]);
  d.perfil.salario = '';
  assert.deepEqual(saldosDoMes(d, 2027, 0), []);
});

test('valor editado à mão (previsto) vale na projeção, na data nova, sem somar em dobro', () => {
  const d = base([rec(1, 'Vale', 1500, '15/01/2027', { recebimento: 'vale' }), gasto(9, 1800, '22/01/2027')]);
  const s = saldosDoMes(d, 2027, 0).find((x) => x.tipo === 'vale');
  assert.deepEqual([s.valor, s.gasto, s.aPagar, s.saldo, s.data.getDate()], [1500, 1800, 1800, -300, 15]);
  assert.equal(projecaoMensal(d, HOJE, { meses: 2 }).meses[1].entradas, SALARIO + 1500);
});
