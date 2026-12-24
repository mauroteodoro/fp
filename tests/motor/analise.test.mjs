import test from 'node:test';
import assert from 'node:assert/strict';
import { porCategoria, porTipo, habitos, variacao, resumoDoMes, ritmoDoMes } from '../../app/js/motor/analise.js';

const gasto = (descricao, v, categoria, subcategoria) => ({ descricao, _valor: v, categoria, subcategoria });

test('análise: categorias somadas, da maior para a menor', () => {
  const cats = porCategoria([gasto('a', 30, 'Lazer'), gasto('b', 50, 'Casa'), gasto('c', 40, 'Lazer'), gasto('d', 5)]);
  assert.deepEqual(cats.map((c) => [c.nome, c.valor]), [['Lazer', 70], ['Casa', 50], ['Outros', 5]]);
  assert.equal(cats[0].itens[0].descricao, 'c');
});

test('análise: hábitos reconhecidos pela descrição ou subcategoria', () => {
  const h = habitos([gasto('iFood', 40, 'Alimentação'), gasto('Posto Shell', 200, 'Transporte'), gasto('x', 10, 'Alimentação', 'Delivery'), gasto('Mercado Pago taxa', 3, 'Outros')]);
  assert.deepEqual(h.map((x) => [x.id, x.valor, x.itens.length]), [['combustivel', 200, 1], ['delivery', 50, 2]]);
});

test('análise: variação sem base é nula; mês sem transferências nem ajustes', () => {
  assert.equal(variacao(10, 0), null);
  assert.equal(variacao(150, 100), 0.5);
  const dados = { perfil: {}, contas: [], configHolerite: {}, recebimentos: {}, saldoBaseMensal: {}, lancamentos: [
    { id: 1, descricao: 'Luz', valor: '100', natureza: 'Despesa', pago: true, vencimento: '05/12/2026' },
    { id: 2, descricao: 'Guardar', valor: '500', natureza: 'Despesa', isTransferencia: true, pago: true, vencimento: '05/12/2026' },
    { id: 3, descricao: 'Ajuste', valor: '9', natureza: 'Despesa', isAjuste: true, vencimento: '05/12/2026' },
  ] };
  assert.equal(resumoDoMes(dados, 2026, 11, new Date(2026, 11, 21)).gasto, 100);
});

test('análise: vale o que foi marcado; o nome só conta sem marca e dentro da categoria', () => {
  const h = habitos([
    gasto('Refeições Lu - 99 Food', 30, 'Alimentação', 'Delivery'),
    gasto('99 Food', 20, 'Alimentação'),
    gasto('99 Pop', 15, 'Transporte'),
    gasto('Uber para o mercado', 12, 'Transporte', 'Aplicativo'),
    gasto('Uber', 8, 'Lazer'),
  ]);
  assert.deepEqual(h.map((x) => [x.id, x.valor]), [['delivery', 50], ['aplicativo', 27]]);
  assert.deepEqual(porTipo([gasto('Gasolina', 100, 'Transporte'), gasto('Ônibus', 5, 'Transporte'), gasto('Uber', 20, 'Transporte', 'Aplicativo')]).map((t) => t.nome), ['Combustível', 'Aplicativo', 'Transporte público']);
});

const doDia = (id, vencimento, valor) => ({ id, descricao: `g${id}`, valor: String(valor), natureza: 'Despesa', pago: true, vencimento });
const base = (lancamentos) => ({ perfil: {}, contas: [], configHolerite: {}, recebimentos: {}, saldoBaseMensal: {}, lancamentos });

test('ritmo: até hoje contra o mesmo dia do mês passado; o que vence depois fica à parte', () => {
  const dados = base([
    doDia(1, '02/12/2026', 100), doDia(2, '24/12/2026', 50), { ...doDia(3, '28/12/2026', 30), pago: false },
    doDia(4, '10/11/2026', 200), doDia(5, '24/11/2026', 20), doDia(6, '25/11/2026', 999),
  ]);
  const hoje = new Date(2026, 11, 24);
  const r = ritmoDoMes(dados, hoje);
  assert.equal(r.gasto, 150);
  assert.deepEqual(r.antes, { mes: 10, dia: 24, gasto: 220 });
  assert.equal(r.porVir.valor, 30);
  assert.equal(r.gasto + r.porVir.valor, resumoDoMes(dados, 2026, 11, hoje).gasto);
  assert.equal(r.acumulado.length, 25);
  assert.equal(r.acumuladoAntes.length, 25);
  assert.deepEqual(r.dias.filter((d) => d.itens.length).map((d) => [d.dia, d.valor]), [[2, 100], [24, 50]]);
});

test('ritmo: no último dia compara com o mês passado inteiro; em mês mais curto, até o último dia dele', () => {
  const nov30 = ritmoDoMes(base([doDia(1, '31/10/2026', 70), doDia(2, '01/11/2026', 10)]), new Date(2026, 10, 30));
  assert.deepEqual(nov30.antes, { mes: 9, dia: 31, gasto: 70 });
  const mar30 = ritmoDoMes(base([doDia(1, '28/02/2027', 40)]), new Date(2027, 2, 30));
  assert.deepEqual(mar30.antes, { mes: 1, dia: 28, gasto: 40 });
  const jan = ritmoDoMes(base([doDia(1, '05/12/2026', 40)]), new Date(2027, 0, 5));
  assert.deepEqual(jan.antes, { mes: 11, dia: 5, gasto: 40 });
});

test('ritmo: gasto já pago com vencimento mais à frente não aparece como a vencer', () => {
  const hoje = new Date(2026, 11, 24);
  const pagoAntes = { ...doDia(1, '28/12/2026', 30), dataPagamento: '20/12/2026 às 10:05' };
  const fixa = { id: 2, descricao: 'Fixa', valor: '40', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '30/10/2026', pagamentos: { 202612: '22/12/2026 às 09:00' } };
  const r = ritmoDoMes(base([pagoAntes, fixa, doDia(3, '29/12/2026', 5)]), hoje);
  assert.equal(r.porVir.valor, 0);
  assert.equal(r.gasto, 75);
  assert.deepEqual(r.dias.filter((d) => d.itens.length).map((d) => [d.dia, d.valor]), [[20, 30], [22, 40], [24, 5]]);
  // o mês passado segue a mesma conta
  const nov = ritmoDoMes(base([{ ...doDia(4, '28/11/2026', 60), dataPagamento: '10/11/2026 às 08:00' }, doDia(5, '29/11/2026', 7)]), hoje);
  assert.equal(nov.antes.gasto, 60);
});
