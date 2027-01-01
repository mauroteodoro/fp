// Dúvida dita numa frase: o app pergunta em vez de escolher (teste de 01/jan/2027).
import test from 'node:test';
import assert from 'node:assert/strict';
import { responder } from '../../app/js/motor/assistente.js';
import { lerDuvida } from '../../app/js/motor/duvida.js';
import { funcaoQueExiste } from '../../app/js/motor/emdia.js';
import { previsaoDiaria } from '../../app/js/motor/caixa.js';

const hoje = new Date(2027, 0, 1);
const dados = () => ({
  contas: [{ id: 'a', nome: 'Itaú', banco: 'itau' }, { id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }],
  cartoes: [{ id: 'k', tipo: 'credito', contaId: 'a', final: '1111', fechamento: 5, vencimento: 12, limite: 1000 }, { id: 'd', tipo: 'debito', contaId: 'a', final: '2222' }],
  lancamentos: [], metas: [], perfil: {},
});
const conversar = (...falas) => { let ctx = {}, r; for (const f of falas) { r = responder(f, dados(), { hoje, ctx }); ctx = r.ctx || {}; } return r; };

test('a frase ambígua do teste vira pergunta, sem lançamento pronto', () => {
  const r = conversar('gastei 50 no mercado ontem ou foi 60 hoje, acho que no cartão');
  assert.ok(!r.rascunho);
  assert.match(r.texto, /50,00/); assert.match(r.texto, /60,00/); assert.match(r.texto, /\?/);
});

test('respondida a dúvida, a descrição é o que foi comprado, sem restos da frase', () => {
  const r = conversar('gastei 50 no mercado ontem ou foi 60 hoje, acho que no cartão', '60 hoje');
  assert.ok(r.rascunho);
  assert.equal(r.rascunho.valor, 60);
  assert.match(r.rascunho.descricao, /^mercado$/i);
});

test('valor, dia e forma em dúvida perguntam; frase certa não', () => {
  for (const f of ['gastei 50 ou 60 no mercado', 'paguei entre 50 e 60 no mercado', 'comprei pão ontem ou hoje por 12 reais', 'paguei 30 de uber no pix ou no débito']) assert.ok(lerDuvida(f), f);
  for (const f of ['gastei 50 no mercado', 'comprei uma tv de 50 polegadas por 2000 no crédito em 10x', 'gastei 50 no mercado no débito ontem']) assert.equal(lerDuvida(f), null, f);
});

test('conversa antiga que nega uma função de hoje é reconhecida', () => {
  assert.ok(funcaoQueExiste('O Vard ainda não tem Rateio.'));
  assert.ok(!funcaoQueExiste('Você gastou R$ 50,00 no mercado.'));
});

test('parcela no cartão nunca é sugerida para adiar; conta avulsa pode ser', () => {
  const com = (x) => previsaoDiaria({ ...dados(), contas: [{ id: 'a', nome: 'Itaú', banco: 'itau', saldoInicial: 100 }], lancamentos: [
    { id: 1, descricao: 'PS5', valor: '500.00', natureza: 'Despesa', contaId: 'a', pago: false, dataLancamento: '15/12/2026', vencimento: '20/01/2027', ...x },
    { id: 2, descricao: 'Cliente', valor: '900.00', natureza: 'Receita', contaId: 'a', pago: false, dataLancamento: '01/01/2027', vencimento: '28/01/2027' }] }, hoje);
  const presa = com({ forma: 'credito', cartaoId: 'k', totalParcelas: 10, parcelaAtual: 1 }), solta = com({});
  assert.ok(presa.negativo && !presa.sugestao.adiar);
  assert.equal(solta.sugestao.adiar?.nome, 'PS5');
});
