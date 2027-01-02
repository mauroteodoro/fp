import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previsaoDiaria, possoGastar, apertoPorMes, folegoEmMeses, mesQueQuebra } from '../../app/js/motor/caixa.js';
import { mesDoNome } from '../../app/js/motor/metas.js';
import { aVencer, chaveDoAviso, quandoVence } from '../../app/js/motor/vencimentos.js';
import { assinaturas, perguntaDeUso } from '../../app/js/motor/assinaturas.js';

const hoje = new Date(2026, 11, 21);
const contas = [{ id: 'c_padrao', nome: 'Carteira', saldoInicial: 1000 }];
const d = (id, valor, vencimento, extra = {}) => ({ id, descricao: `l${id}`, natureza: 'Despesa', valor: String(valor), vencimento, dataLancamento: vencimento, contaId: 'c_padrao', ...extra });
const r = (id, valor, vencimento, extra = {}) => d(id, valor, vencimento, { natureza: 'Receita', ...extra });
const dados = (lancamentos) => ({ contas, lancamentos, perfil: {}, configHolerite: {}, saldoBaseMensal: {}, metas: [], cartoes: [] });

test('previsão diária acha o dia em que o saldo fica negativo e sugere adiar', () => {
  const p = previsaoDiaria(dados([d(1, 600, '23/12/2026'), d(2, 700, '28/12/2026'), r(3, 2000, '05/01/2027')]), hoje);
  assert.equal(p.negativo.data.getDate(), 28);
  assert.equal(p.sugestao.falta, 300);
  assert.equal(p.sugestao.adiar.nome, 'l1');
  assert.equal(p.sugestao.adiar.para.getDate(), 5);
});

test('à frente: o saldo de cada movimento já desconta aquele movimento, mesmo com dois no dia', () => {
  const dia31 = [r(1, 500, '31/12/2026'), d(2, 95, '31/12/2026'), d(3, 30, '31/12/2026')];
  const p = previsaoDiaria({ ...dados(dia31), reservaPessoal: { valor: 310 } }, hoje);
  const dia = p.dias.find((x) => x.data.getDate() === 31 && x.data.getMonth() === 11);
  const antes = p.dias[p.dias.indexOf(dia) - 1].saldo;
  const reserva = dia.saidas.find((e) => e.reserva).valor, [, a, b] = [0, ...dia.saidas.filter((e) => !e.reserva)];
  const perto = (x, y) => assert.ok(Math.abs(x - y) < 0.011, `${x} ${y}`);
  perto(dia.entradas[0].depois, antes - reserva + 500);
  perto(a.depois, dia.entradas[0].depois - a.valor);
  perto(b.depois, a.depois - b.valor);
  perto(b.depois, dia.saldo);
});

test('o prazo da meta sai do nome quando ele diz o mês', () => {
  assert.equal(mesDoNome('31 de dezembro', hoje), '2026-12');
  assert.equal(mesDoNome('31 de dezembro', new Date(2027, 0, 1)), '2027-12');
  assert.equal(mesDoNome('Viagem em março', hoje), '2027-03');
  assert.equal(mesDoNome('Carro até 05/2028', hoje), '2028-05');
  assert.equal(mesDoNome('Viagem', hoje), null);
});

test('posso gastar: o que sobra no pior dia, e por dia até entrar dinheiro', () => {
  const g = possoGastar(dados([d(1, 600, '23/12/2026'), r(3, 2000, '31/12/2026')]), hoje);
  assert.equal(g.valor, 400);
  assert.equal(g.dias, 10);
  assert.equal(g.porDia, 40);
  assert.equal(possoGastar(dados([d(1, 1600, '23/12/2026')]), hoje).falta, 600);
});

test('fôlego em meses pelo gasto pago dos últimos meses', () => {
  const f = folegoEmMeses(dados([d(1, 400, '10/11/2026', { pago: true }), d(2, 200, '10/10/2026', { pago: true })]), hoje);
  assert.equal(f.custo.valor, 300);
  assert.equal(f.meses, 1.3); // saldo de hoje: 1000 − 600
});

test('compra parcelada que quebra um mês à frente', () => {
  const base = dados([r(1, 100, '05/01/2027'), r(2, 100, '05/02/2027'), r(3, 100, '05/03/2027')]);
  const compra = [d(10, 500, '10/12/2026'), d(11, 500, '10/02/2027'), d(12, 500, '10/03/2027')];
  const q = mesQueQuebra(base, compra, hoje);
  assert.equal(q.ano, 2027);
  assert.equal(q.mes, 2); // 1000 − 500, +100, +100 − 500, +100 − 500
  assert.equal(mesQueQuebra(base, [d(10, 50, '10/02/2027')], hoje), null);
});

test('avisos: atrasada, a vencer e a fatura junta; ignorar tira', () => {
  const cartoes = [{ id: 'ci', final: '1111' }];
  const l = [d(1, 10, '15/12/2026'), d(2, 20, '23/12/2026'), d(3, 30, '23/12/2026', { forma: 'credito', cartaoId: 'ci' }), d(4, 5, '23/12/2026', { forma: 'credito', cartaoId: 'ci' }), d(5, 9, '30/12/2026')];
  const a = aVencer({ lancamentos: l, cartoes }, hoje, { antes: 3 });
  assert.deepEqual(a.map((x) => x.valor), [10, 20, 35]);
  assert.equal(quandoVence(a[0].dias), 'venceu há 6 dias');
  assert.equal(aVencer({ lancamentos: l, cartoes }, hoje, { antes: 3, ignorados: [chaveDoAviso(a[0])] }).length, 2);
});

test('assinaturas: só o que tem cara de assinatura, com o ano e o aumento', () => {
  const fixa = (id, descricao, valor, extra = {}) => ({ id, descricao, valor: String(valor), natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '10/09/2026', ...extra });
  const a = assinaturas([fixa(1, 'Netflix', 55.9, { reajuste: { de: '44.90', em: '11/2026' } }), fixa(2, 'Aluguel', 1500), fixa(3, 'Revista', 20, { categoria: 'Assinaturas' })], hoje);
  assert.deepEqual(a.itens.map((x) => x.nome), ['Netflix', 'Revista']);
  assert.equal(a.porAno, 910.8);
  assert.equal(a.itens[0].aumento.de, 44.9);
  assert.equal(a.itens[0].proxima.getMonth(), 0);
  assert.equal(perguntaDeUso(a.itens, {}, 1e12).nome, 'Netflix');
  assert.equal(perguntaDeUso(a.itens, { ultima: 1e12 - 1000 }, 1e12), null);
});

test('um mês custa pelo menos o que já está lançado neste mês', () => {
  const f = folegoEmMeses(dados([d(1, 50, '10/11/2026', { pago: true }), d(2, 500, '28/12/2026')]), hoje);
  assert.equal(f.custo.valor, 500);
  assert.equal(f.custo.de, 'mes');
});

test('à frente: o pior mês é o mesmo número da Carteira, também depois dos 90 dias', () => {
  // abril abre com uma conta grande no dia 2 e o dinheiro só entra no dia 10: o fundo é antes do fim do mês
  const g = possoGastar(dados([r(1, 500, '05/01/2027'), d(2, 1200, '05/02/2027'), d(3, 3000, '02/04/2027'), r(4, 2000, '10/04/2027')]), hoje);
  const meses = apertoPorMes(g), pior = meses.reduce((a, m) => (m.aperto.saldo < a.aperto.saldo ? m : a));
  assert.equal(g.falta, 2700);
  assert.equal(pior.aperto.saldo, -2700);
  assert.deepEqual([pior.mes, pior.aperto.data.getDate(), pior.entra.getDate()], [3, 2, 10]);
  assert.ok(Math.abs(g.livre + g.totalEntradas - g.totalSaidas + g.falta) < 0.01);
});

test('à frente: o dia mais apertado inclui a reserva até a próxima entrada', () => {
  const g = possoGastar({ ...dados([d(1, 1100, '23/12/2026'), r(2, 900, '27/12/2026')]), reservaPessoal: { valor: 310 } }, hoje);
  const [dez] = apertoPorMes(g);
  assert.equal(dez.aperto.data.getDate(), 26);
  assert.equal(-dez.aperto.saldo, g.previsao.sugestao.falta);
});

test('virar o mês não quita conta atrasada: ela segue pesando até ser paga', () => {
  const luz = d(1, 187.42, '22/12/2026'), fixa = d(2, 99.9, '', { vencimento: undefined, isRecorrente: true, vencimentoOriginal: '28/11/2026', pagamentos: { 202611: 'x' }, encerradoEm: 202701 });
  const em = (dia, ls) => possoGastar(dados(ls), dia);
  const antes = em(new Date(2026, 11, 31), [luz, fixa]), depois = em(new Date(2027, 0, 1), [luz, fixa]);
  assert.equal(antes.valor, 612.78);
  assert.equal(depois.valor, 612.78);
  assert.deepEqual(depois.saidas.map((x) => x.venceu && x.venceu.getDate()), [22, 28]);
  // entrada que não veio no mês passado não conta como dinheiro; conta paga não pesa; depois de dois meses, sai
  assert.equal(em(new Date(2027, 0, 1), [{ ...luz, pago: true }, r(3, 500, '20/12/2026')]).valor, 812.58);
  assert.equal(em(new Date(2027, 2, 1), [luz]).valor, 1000);
});
