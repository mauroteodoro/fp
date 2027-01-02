// O que a pessoa não disse: forma, conta e cartão saem do uso dela (02/01/2027, pedido do Mauro) e vêm em
// `deduzido`; sem uso que ajude, ficam vazios. Subcategoria continua só sugerida.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responder, entenderFala, rascunho } from '../../app/js/motor/assistente.js';
import { ferramentas } from '../../app/js/motor/ferramentas-ia.js';
import { pendencias, contasPorUso, deduzirPagamento, soODito } from '../../app/js/motor/pagamento.js';

const hoje = new Date(2026, 11, 31);
const l = (id, contaId, forma) => ({ id, descricao: 'Mercado', categoria: 'Alimentação', subcategoria: 'Supermercado', natureza: 'Despesa', valor: '50', dataLancamento: '20/12/2026', vencimento: '20/12/2026', pago: true, contaId, forma });
const dados = {
  contas: [{ id: 'n', nome: 'Nubank', banco: 'nubank' }, { id: 'i', nome: 'Itaú', banco: 'itau' }],
  cartoes: [{ id: 'c1', tipo: 'credito', contaId: 'i', final: '1111', fechamento: 28, vencimento: 5 }, { id: 'c2', tipo: 'credito', contaId: 'n', final: '2222', fechamento: 5, vencimento: 12 }],
  lancamentos: [l(1, 'i', 'pix'), l(2, 'i', 'pix')], perfil: {}, configHolerite: {}, saldoBaseMensal: {}, metas: [],
};
const novo = { ...dados, lancamentos: [] }; // ainda sem histórico
const cartao = (t, d = dados) => responder(t, d, { hoje }).rascunho;

test('sem histórico, três frases sem forma de pagamento pedem forma e conta', () => {
  for (const [frase, valor, falta] of [['gastei 10 na padaria', 10, ['forma', 'conta']], ['mercado 180', 180, ['forma', 'conta']], ['paguei a luz', 0, ['valor', 'forma', 'conta']]]) {
    const f = cartao(frase, novo);
    assert.deepEqual([f.valor, f.forma, f.contaId, f.cartaoId, f.subcategoria, f.sugestao], [valor, '', '', '', '', true], frase);
    assert.deepEqual(pendencias(f), falta, frase);
  }
});

test('o que foi dito entra, e só isso', () => {
  const f = cartao('gastei 10 na padaria no pix pelo itaú');
  assert.deepEqual([f.forma, f.contaId, pendencias(f)], ['pix', 'i', []]);
  assert.deepEqual(pendencias(cartao('gastei 50 no crédito com lanche', novo)), ['cartao']); // dois cartões: quem escolhe é a pessoa
  assert.equal(cartao('gastei 50 no crédito do nubank com lanche').cartaoId, 'c2');
  assert.deepEqual([cartao('gastei 50 com lanche categoria lazer').categoria, cartao('gastei 50 com lanche categoria lazer').sugestao], ['Lazer', false]);
  assert.equal(cartao('gastei 33 com xablau').categoria, ''); // sem pista não vira "Outros"
});

test('o que falta sai do uso da pessoa, e o que ela disse não muda', () => {
  const f = cartao('mercado 180');
  assert.deepEqual([f.forma, f.contaId, f.deduzido, pendencias(f)], ['pix', 'i', ['contaId', 'forma'], []]);
  assert.equal(cartao('mercado 180 no nubank').contaId, 'n');
  // corrigir uma parte refaz só o que foi deduzido
  assert.deepEqual([soODito(f).contaId, soODito(f).forma, soODito(f).valor], ['', '', 180]);
  // ainda não pagou: não há forma para deduzir
  assert.equal(cartao('mercado 180, ainda não paguei').forma, '');
});

test('conta do Itaú no débito: o cartão é o de débito do Itaú', () => {
  const deb = (id, contaId, mais = {}) => ({ id, tipo: 'debito', contaId, final: '0000', ...mais });
  const d = { ...novo, cartoes: [deb('di', 'i'), deb('dn', 'n')] };
  const so = (f, x = d) => { const { porUso, ...r } = deduzirPagamento(x, f, hoje); return r; };
  assert.deepEqual(so({ contaId: 'i', forma: 'debito' }), { contaId: 'i', forma: 'debito', cartaoId: 'di' });
  assert.deepEqual(so({ contaId: 'n', forma: 'debito' }).cartaoId, 'dn');
  assert.equal(so({ forma: 'debito' }).cartaoId, ''); // sem uso e sem conta, não chuta entre dois bancos
  assert.equal(so({ forma: 'debito' }, { ...d, lancamentos: dados.lancamentos }).cartaoId, 'di'); // usa mais o Itaú
  assert.equal(so({ contaId: 'i', forma: 'credito' }).cartaoId, ''); // o Itaú não tem crédito aqui: não troca a conta escolhida
  // dois na mesma conta: o mais usado
  const dois = { ...d, cartoes: [...d.cartoes, deb('dv', 'i')] };
  assert.equal(so({ contaId: 'i', forma: 'debito' }, dois).cartaoId, '');
  assert.equal(so({ contaId: 'i', forma: 'debito' }, { ...dois, lancamentos: [{ ...l(1, 'i', 'debito'), cartaoId: 'dv' }] }).cartaoId, 'dv');
});

test('o tipo de gasto pesa mais que o uso geral, e o recente mais que o antigo', () => {
  const de = (id, descricao, categoria, contaId, forma, data, mais = {}) => ({ ...l(id, contaId, forma), descricao, categoria, subcategoria: '', dataLancamento: data, ...mais });
  const d = { ...dados, lancamentos: [
    ...[1, 2, 3, 4, 5].map((i) => de(i, `Loja ${i}`, 'Compras', 'i', 'pix', '20/12/2026')),
    de(6, 'Gasolina', 'Transporte', 'n', 'credito', '10/12/2026', { cartaoId: 'c2' }), de(7, 'Pedágio', 'Transporte', 'n', 'credito', '12/12/2026', { cartaoId: 'c2' }),
    // 12 parcelas são uma compra só
    ...Array.from({ length: 12 }, (_, i) => de(100 + i, 'Sofá', 'Casa', 'n', 'credito', '15/12/2026', { transacaoId: 100, totalParcelas: 12, cartaoId: 'c2' })),
  ] };
  const ver = (f) => { const r = deduzirPagamento(d, f, hoje); return [r.contaId, r.forma, r.cartaoId]; };
  assert.deepEqual(ver({ descricao: 'Qualquer coisa', categoria: 'Lazer' }), ['i', 'pix', '']);
  assert.deepEqual(ver({ descricao: 'Estacionamento', categoria: 'Transporte' }), ['n', 'credito', 'c2']);
  assert.deepEqual(ver({ descricao: 'gasolina' }), ['n', 'credito', 'c2']);
  const mudou = { ...d, lancamentos: [1, 2, 3].map((i) => de(i, 'Padaria', 'Alimentação', 'i', 'pix', '10/08/2026')).concat([8, 9].map((i) => de(i, 'Padaria', 'Alimentação', 'n', 'pix', '28/12/2026'))) };
  assert.equal(deduzirPagamento(mudou, { descricao: 'Padaria' }, hoje).contaId, 'n');
  assert.equal(deduzirPagamento(d, { descricao: 'Fatura do cartão', contaId: 'n' }, hoje).forma, 'pix'); // dívida não se paga no crédito
});

test('valor e parcelas não vazam para a observação nem para o nome', () => {
  const f = entenderFala('geladeira R$ 4.000,00 em 10 vezes no crédito do nubank observação R$ 4.000 em 10x entrega dia 5', dados, hoje);
  assert.deepEqual([f.descricao, f.observacao, f.parcelas], ['Geladeira', 'Entrega dia 5', 10]);
  assert.match(entenderFala('mercado 40 reais observação sobrou R$ 12 de troco', dados, hoje).observacao, /12/); // outro valor é informação
});

test('a IA não completa por conta própria', () => {
  let r;
  const pedido = { natureza: 'Despesa', descricao: 'Padaria', valor: 10, categoria: 'Alimentação', subcategoria: 'Padaria', conta: 'Itaú', forma: 'pix' };
  ferramentas(novo, hoje, (f) => { r = f; }, { dito: 'gastei 10 na padaria' }).preparar_lancamento(pedido);
  assert.deepEqual([r.forma, r.contaId, r.subcategoria, r.sugestao], ['', '', '', true]);
  ferramentas(dados, hoje, (f) => { r = f; }, { dito: 'gastei 10 na padaria no pix do itau' }).preparar_lancamento(pedido);
  assert.deepEqual([r.forma, r.contaId], ['pix', 'i']);
});

test('as opções vêm na ordem de uso', () => {
  assert.deepEqual(contasPorUso(dados, 'Despesa', hoje).map((c) => c.id), ['i', 'n']);
});

test('escolher a forma depois não desfaz o que foi dito sobre estar pago', () => {
  const f = cartao('mercado 180, ainda não paguei');
  assert.equal(f.pago, false);
  assert.equal(rascunho(dados, { ...f, data: f.dataLancamento, pago: f.pagoDito ?? null, forma: 'pix' }, '', hoje).pago, false);
});
