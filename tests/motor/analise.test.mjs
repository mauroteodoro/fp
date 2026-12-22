import test from 'node:test';
import assert from 'node:assert/strict';
import { porCategoria, porTipo, habitos, variacao, resumoDoMes } from '../../app/js/motor/analise.js';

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
