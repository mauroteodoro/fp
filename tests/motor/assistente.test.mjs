// O assistente entende o período, faz as contas e só devolve rascunho (não grava).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responder, lerPeriodo, lerValor, semAcento, frasesDoTom } from '../../app/js/motor/assistente.js';
import { criarLancamento } from '../../app/js/motor/lancamentos.js';

const hoje = new Date(2026, 11, 21, 10);
const gasto = (id, descricao, valor, categoria, vencimento, mais = {}) => ({ id, descricao, valor: String(valor), natureza: 'Despesa', categoria, contaId: 'c1', vencimento, dataLancamento: vencimento, pago: true, ...mais });
const dados = {
  contas: [{ id: 'c1', nome: 'Itaú', banco: 'itau', saldoInicial: 5000 }],
  lancamentos: [gasto(1, 'Mercado', 438, 'Alimentação', '11/12/2026'), gasto(2, 'iFood', 96, 'Alimentação', '18/12/2026'), gasto(3, 'Mercado', 700, 'Alimentação', '10/11/2026')],
  cartoes: [{ id: 'k', tipo: 'credito', contaId: 'c1', final: '1111', fechamento: 28, vencimento: 7 }], perfil: {}, categorias: [],
};
const perguntar = (t, ctx) => responder(t, dados, { hoje, ctx });
const br = (d) => d.toLocaleDateString('pt-BR');
const periodo = (t) => { const p = lerPeriodo(semAcento(t), hoje); return `${br(p.de)}-${br(p.ate)}`; };

test('períodos em português', () => {
  assert.equal(periodo('ontem'), '20/12/2026-20/12/2026');
  assert.equal(periodo('semana passada'), '14/12/2026-20/12/2026');
  assert.equal(periodo('mês passado'), '01/11/2026-30/11/2026');
  assert.equal(periodo('em março'), '01/03/2026-31/03/2026');
  assert.equal(periodo('de 1 a 15'), '01/12/2026-15/12/2026');
  assert.equal(periodo('de 01/11 até 15/12'), '01/11/2026-15/12/2026');
  assert.equal(periodo('entre janeiro e março'), '01/01/2026-31/03/2026');
});

test('valores com centavos, milhar e "mil"', () => {
  assert.equal(lerValor('gastei 25,90 no mercado').valor, 25.9);
  assert.equal(lerValor('paguei r$ 1.250 de aluguel').valor, 1250);
  assert.equal(lerValor('recebi 2 mil').valor, 2000);
  assert.equal(lerValor('gastei 30 no dia 12').valor, 30);
});

test('soma por período e filtro, e entende a sequência', () => {
  const a = perguntar('quanto gastei com mercado em novembro?');
  assert.match(a.texto, /R\$\s700,00/);
  assert.match(perguntar('e em dezembro?', a.ctx).texto, /R\$\s438,00/);
  assert.match(perguntar('quanto gastei esse mês?').texto, /R\$\s534,00/);
});

test('pedido de lançamento vira rascunho válido, sem gravar', () => {
  const antes = dados.lancamentos.length;
  const { rascunho } = perguntar('lança 120 de tênis no crédito em 3x');
  assert.deepEqual([rascunho.descricao, rascunho.valor, rascunho.forma, rascunho.cartaoId, rascunho.vencimento, rascunho.pago], ['Tênis', 120, 'credito', 'k', '07/01/2027', false]);
  assert.equal(criarLancamento(rascunho, {}).docs.length, 3);
  assert.equal(dados.lancamentos.length, antes);
  assert.equal(perguntar('quanto gastei ontem com 2 reais?').rascunho, undefined);
});

// ---------- Projeção, compras, contas e o app ----------
const comSalario = {
  ...dados, perfil: { regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', salario: '5000', horas: '220', dependentes: '0' }, configHolerite: {}, saldoBaseMensal: {},
  metas: [{ id: 'm', nome: 'Viagem', valor: 3000, mes: '2027-06' }],
  lancamentos: [...dados.lancamentos, gasto(4, 'Aluguel', 2300, 'Casa', '22/01/2027', { pago: false, origem: 'Vale' }), gasto(5, 'Sofá', 200, 'Casa', '10/01/2027', { pago: false, totalParcelas: 3, parcelaAtual: 2 })],
};
const diz = (t, ctx, tom) => responder(t, comSalario, { hoje, ctx, tom });

test('quanto sobra do vale e do salário de um mês à frente', () => {
  for (const q of ['quanto vai sobrar do vale de janeiro?', 'qual o saldo do vale de janeiro', 'o vale de janeiro vai dar pra pagar as contas?', 'projeção do vale mês que vem']) {
    const r = diz(q);
    assert.match(r.texto, /faltar R\$\s300,00 do vale de janeiro de 2027/, q);
    assert.ok(r.certo, q);
  }
  const a = diz('quanto sobra do vale de janeiro?');
  assert.match(diz('e do salário?', a.ctx).texto, /salário de janeiro de 2027/);
  assert.match(diz('e em fevereiro?', a.ctx).texto, /vale de fevereiro de 2027/);
});

test('mês à frente, compras, contas, metas e parcelas', () => {
  assert.match(diz('como vai ficar janeiro?').texto, /janeiro de 2027/);
  assert.match(diz('posso comprar uma tv de 90 mil?').texto, /^Não cabe/);
  assert.match(diz('posso comprar um fone de 100 em 2x?').texto, /^Cabe: 2 vezes de R\$\s50,00/);
  assert.match(diz('o que vence em janeiro?').texto, /R\$\s2\.500,00 em janeiro de 2027, em 2 contas/);
  assert.match(diz('quanto falta pra viagem?').texto, /Faltam R\$\s3\.000,00 até junho de 2027/);
  assert.match(diz('quanto devo em parcelas').texto, /Sofá/);
  assert.match(diz('quando cai o vale?').texto, /cai dia/);
});

test('o app responde o que sabe; opinião e assunto novo ficam para a IA', () => {
  for (const q of ['quanto gastei com mercado em novembro?', 'resumo do mês', 'como apago um lançamento?', 'quanto posso gastar?', 'gasolina 50']) assert.ok(diz(q).certo, q);
  for (const q of ['por que meu dinheiro some?', 'o que você acha dos meus gastos?', 'me ajuda a planejar o ano', 'quanto rende no CDI?']) assert.ok(!diz(q).certo, q);
});

test('o assistente não se chama Vard, e sofrimento vem antes do tom', () => {
  assert.match(diz('qual o seu nome?').texto, /sem nome próprio/);
  assert.match(diz('perdi meu emprego', {}, 'sincerao').texto, /comida, moradia/);
  assert.match(diz('não quero mais viver', {}, 'sincerao').texto, /188/);
});

test('sincerão é sério: sem palavrão, gíria nem exclamação', () => {
  for (const chave of ['oi', 'elogio', 'alerta', 'lancado', 'receita', 'negativo', 'folga', 'falta', 'sobra', 'comprar', 'naoComprar', 'atraso', 'nada', 'obrigado']) {
    for (const f of frasesDoTom('sincerao', chave)) assert.doesNotMatch(f, /porra|caralho|cacete|consagrado|chefia|irmão|!/i, f);
    assert.ok(frasesDoTom('acolhedor', chave).length, chave);
  }
});

test('perguntas sobre o app dizem onde fica, inclusive Comunidade e limite por categoria', async () => {
  const { responder } = await import('../../app/js/motor/assistente.js');
  const { telaDaResposta } = await import('../../app/js/motor/mapa.js');
  const vazio = { lancamentos: [], perfil: {}, contas: [{ id: 'c', nome: 'Carteira', banco: 'carteira' }], cartoes: [], orcamentos: {}, metas: [] };
  for (const [pergunta, hash] of [['como coloco limite numa categoria?', '#/analise'], ['onde fica a comunidade?', '#/comunidade'], ['onde vejo meus cartões?', '#/cartoes'], ['cadê as metas', '#/metas']]) {
    assert.equal(telaDaResposta(responder(pergunta, vazio).texto)?.hash, hash, pergunta);
  }
});
