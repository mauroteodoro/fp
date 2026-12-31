import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previsaoDiaria, possoGastar, folegoEmMeses, mesQueQuebra } from '../../app/js/motor/caixa.js';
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
