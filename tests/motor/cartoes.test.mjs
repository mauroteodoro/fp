import test from 'node:test';
import assert from 'node:assert/strict';
import { salvarCartao, faturaDaCompra, datasDaFatura, faturaDoMes, limiteUsado, pagarFatura, debitosAutomaticos, ultimaForma, quebraDoUsado, contaDoCartao } from '../../app/js/motor/cartoes.js';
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

test('cartões: as partes do "usado" sempre somam o usado, e nenhuma fica negativa', () => {
  const hoje = new Date(2026, 11, 20);
  const lista = [compra(1, '100.10', '05/01/2027'), compra(2, '50.20', '05/02/2027'), compra(4, '20.00', '05/12/2026'), compra(3, '30.30', '', { isRecorrente: true, vencimentoOriginal: '05/11/2026', pagamentos: { 202611: 'x', 202612: 'x' } }), compra(5, '99.00', '05/12/2026', { pago: true })]
    .map((l) => { const [d, m, a] = l.vencimento.split('/'); return { ...l, _vencimento: l.vencimento ? new Date(a, m - 1, d) : null }; });
  const u = quebraDoUsado(lista, cartao, { ano: 2027, mes: 0 }, hoje);
  assert.equal(Math.round((u.fatura + u.antes + u.depois) * 100), Math.round(u.usado * 100));
  assert.ok(u.fatura >= 0 && u.antes >= 0 && u.depois >= 0, JSON.stringify(u));
  assert.equal(u.antes, 20); assert.equal(u.depois, 50.2); assert.equal(u.usado, 200.6);
});

test('cartões: cartão de um banco em que a pessoa não tem conta guarda o banco dele', () => {
  const r = salvarCartao({ contaId: 'a', banco: 'next', final: '1234', tipo: 'debito' });
  assert.equal(r.cartao.banco, 'next');
  const dados = { contas: [{ id: 'a', nome: 'Carteira', banco: 'outros' }] };
  assert.equal(contaDoCartao(dados, r.cartao).banco, 'next');
  assert.equal(contaDoCartao(dados, { contaId: 'a' }).banco, 'outros');
});

test('cartões: toda arte tem a versão sem bandeira e a orientação declarada', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const { VAGAS } = await import('../../app/js/ui/cartoes-vagas.js');
  assert.ok(Object.keys(VAGAS).length > 60);
  for (const [nome, [pe, traz]] of Object.entries(VAGAS)) {
    const arq = (traz ? ['', '-sem'] : ['']).map((x) => new URL(`../../assets/cartoes/arte/${nome}${x}.svg`, import.meta.url));
    for (const a of arq) assert.ok(existsSync(a), a.pathname);
    const [, , l, h] = readFileSync(arq[0], 'utf8').match(/viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
    assert.equal(h > l, !!pe, nome);
    assert.ok(Math.abs(Math.max(l, h) / Math.min(l, h) - 1.586) < 0.012, `${nome}: ${l}x${h}`);
  }
});
