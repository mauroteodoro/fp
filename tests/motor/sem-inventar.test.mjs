// Rodada 4, 1.2: o que a pessoa não disse (forma, conta, cartão, subcategoria) nunca vem preenchido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responder, entenderFala, rascunho } from '../../app/js/motor/assistente.js';
import { ferramentas } from '../../app/js/motor/ferramentas-ia.js';
import { pendencias, contasPorUso, pagamentoDeSempre } from '../../app/js/motor/pagamento.js';

const hoje = new Date(2026, 11, 31);
// com histórico de Pix no Itaú: antes, era daqui que o app adivinhava
const l = (id, contaId, forma) => ({ id, descricao: 'Mercado', categoria: 'Alimentação', subcategoria: 'Supermercado', natureza: 'Despesa', valor: '50', dataLancamento: '20/12/2026', vencimento: '20/12/2026', pago: true, contaId, forma });
const dados = {
  contas: [{ id: 'n', nome: 'Nubank', banco: 'nubank' }, { id: 'i', nome: 'Itaú', banco: 'itau' }],
  cartoes: [{ id: 'c1', tipo: 'credito', contaId: 'i', final: '1111', fechamento: 28, vencimento: 5 }, { id: 'c2', tipo: 'credito', contaId: 'n', final: '2222', fechamento: 5, vencimento: 12 }],
  lancamentos: [l(1, 'i', 'pix'), l(2, 'i', 'pix')], perfil: {}, configHolerite: {}, saldoBaseMensal: {}, metas: [],
};
const cartao = (t, d = dados) => responder(t, d, { hoje }).rascunho;

test('três frases sem forma de pagamento pedem forma e conta', () => {
  for (const [frase, valor, falta] of [['gastei 10 na padaria', 10, ['forma', 'conta']], ['mercado 180', 180, ['forma', 'conta']], ['paguei a luz', 0, ['valor', 'forma', 'conta']]]) {
    const f = cartao(frase);
    assert.deepEqual([f.valor, f.forma, f.contaId, f.cartaoId, f.subcategoria, f.sugestao], [valor, '', '', '', '', true], frase);
    assert.deepEqual(pendencias(f), falta, frase);
  }
});

test('o que foi dito entra, e só isso', () => {
  const f = cartao('gastei 10 na padaria no pix pelo itaú');
  assert.deepEqual([f.forma, f.contaId, pendencias(f)], ['pix', 'i', []]);
  assert.deepEqual(pendencias(cartao('gastei 50 no crédito com lanche')), ['cartao']); // dois cartões: quem escolhe é a pessoa
  assert.equal(cartao('gastei 50 no crédito do nubank com lanche').cartaoId, 'c2');
  assert.deepEqual([cartao('gastei 50 com lanche categoria lazer').categoria, cartao('gastei 50 com lanche categoria lazer').sugestao], ['Lazer', false]);
  assert.equal(cartao('gastei 33 com xablau').categoria, ''); // sem pista não vira "Outros"
});

test('o padrão só vale se a pessoa configurou', () => {
  const com = { ...dados, brutos: { raiz: { preferencias: { pagamento: { saida: { contaId: 'n', forma: 'pix', cartaoId: '' } } } } } };
  assert.deepEqual([cartao('mercado 180', com).forma, cartao('mercado 180', com).contaId], ['pix', 'n']);
  assert.deepEqual([cartao('mercado 180 no itaú', com).forma, cartao('mercado 180 no itaú', com).contaId], ['', 'i']); // outra conta: a forma não é a de sempre
  assert.equal(pagamentoDeSempre({ ...com, contas: [dados.contas[1]] }), null);
});

test('valor e parcelas não vazam para a observação nem para o nome', () => {
  const f = entenderFala('geladeira R$ 4.000,00 em 10 vezes no crédito do nubank observação R$ 4.000 em 10x entrega dia 5', dados, hoje);
  assert.deepEqual([f.descricao, f.observacao, f.parcelas], ['Geladeira', 'Entrega dia 5', 10]);
  assert.match(entenderFala('mercado 40 reais observação sobrou R$ 12 de troco', dados, hoje).observacao, /12/); // outro valor é informação
});

test('a IA também não completa por conta própria', () => {
  let r;
  const pedido = { natureza: 'Despesa', descricao: 'Padaria', valor: 10, categoria: 'Alimentação', subcategoria: 'Padaria', conta: 'Itaú', forma: 'pix' };
  ferramentas(dados, hoje, (f) => { r = f; }, { dito: 'gastei 10 na padaria' }).preparar_lancamento(pedido);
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
