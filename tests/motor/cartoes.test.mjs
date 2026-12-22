import test from 'node:test';
import assert from 'node:assert/strict';
import { salvarCartao, faturaDaCompra, datasDaFatura, faturaDoMes, limiteUsado, pagarFatura, debitosAutomaticos, ultimaForma } from '../../app/js/motor/cartoes.js';
import { dataBR } from '../../app/js/motor/datas.js';

const cartao = { id: 'c1', tipo: 'credito', contaId: 'conta_1', final: '1234', fechamento: 25, vencimento: 5, limite: 1000 };
const compra = (id, v, venc, mais = {}) => ({ id, valor: v, natureza: 'Despesa', forma: 'credito', cartaoId: 'c1', contaId: 'conta_1', pago: false, dataLancamento: '01/12/2026', vencimento: venc, ...mais });

test('cartões: cadastro exige os 4 finais e os dias da fatura', () => {
  assert.ok(salvarCartao({ contaId: 'a', final: '12', tipo: 'credito' }).erro);
  assert.ok(salvarCartao({ contaId: 'a', final: '1234', tipo: 'credito' }).erro);
  const r = salvarCartao({ contaId: 'a', final: '1234', tipo: 'debito', cor: 'x' });
  assert.equal(r.lista.length, 1);
  assert.equal(r.cartao.cor, 'grafite');
  assert.equal(r.cartao.limite, undefined);
});

test('cartões: compra cai na fatura certa, antes e depois do fechamento', () => {
  const v = (d) => dataBR(faturaDaCompra(cartao, d).vencimento);
  assert.equal(v(new Date(2026, 11, 24)), '05/01/2027');
  assert.equal(v(new Date(2026, 11, 25)), '05/02/2027');
  assert.equal(dataBR(faturaDaCompra({ fechamento: 3, vencimento: 10 }, new Date(2026, 11, 2)).vencimento), '10/12/2026');
  assert.equal(dataBR(faturaDaCompra({ fechamento: 31, vencimento: 10 }, new Date(2027, 1, 20)).vencimento), '10/03/2027');
  assert.equal(dataBR(datasDaFatura(cartao, 2027, 0).fechamento), '25/12/2026');
});

test('cartões: fatura, limite e pagamento', () => {
  const lista = [compra(1, '100.00', '05/01/2027'), compra(2, '50.00', '05/02/2027'), compra(3, '30.00', '', { isRecorrente: true, vencimentoOriginal: '05/11/2026', pagamentos: { 202611: 'x', 202612: 'x' } })];
  const hoje = new Date(2026, 11, 28);
  const f = faturaDoMes(lista, cartao, 2027, 0, hoje);
  assert.equal(f.total, 130);
  assert.equal(f.situacao, 'fechada');
  assert.equal(limiteUsado(lista, cartao, new Date(2026, 11, 20)), 180);
  const docs = new Map(lista.map((l) => [String(l.id), l]));
  const pagos = pagarFatura(lista, docs, cartao, 2027, 0, 'conta_2', { hoje, carimbo: 'agora' });
  assert.equal(pagos.length, 2);
  assert.equal(pagos.find((d) => d.id === 1).contaId, 'conta_2');
  const fixa = pagos.find((d) => d.id === 3);
  assert.equal(fixa.contaId, 'conta_1'); // já tinha meses pagos: a conta não muda
  assert.equal(fixa.pagamentos['202701'], 'agora');
  assert.equal(docs.get('1').pago, false);
});

test('cartões: débito automático paga só o que venceu; última forma usada', () => {
  const lista = [compra(1, '100.00', '05/01/2027'), compra(2, '50.00', '05/02/2027')];
  const docs = new Map(lista.map((l) => [String(l.id), l]));
  const c = { ...cartao, debitoAutomatico: true };
  assert.equal(debitosAutomaticos(lista, docs, [c], new Date(2027, 0, 4)).length, 0);
  assert.deepEqual(debitosAutomaticos(lista, docs, [c], new Date(2027, 0, 5)).map((d) => d.id), [1]);
  assert.equal(debitosAutomaticos(lista, docs, [cartao], new Date(2027, 0, 5)).length, 0);
  assert.deepEqual(ultimaForma(lista, 'conta_1'), { forma: 'credito', cartaoId: 'c1' });
  assert.deepEqual(ultimaForma(lista, 'conta_9'), { forma: 'pix', cartaoId: '' });
});
