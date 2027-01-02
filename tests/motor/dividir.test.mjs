// Um lançamento pago de mais de um jeito: as partes somam o total, e saldo, fatura e extrato veem cada uma no lugar certo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarDividido, editarDividido, partesDe, inteiro, juntarPartes, andamJuntas, erroDasPartes } from '../../app/js/motor/dividir.js';
import { criarLancamento, apagarLancamento } from '../../app/js/motor/lancamentos.js';
import { extratoDoMes } from '../../app/js/motor/extrato.js';
import { faturaDoMes, limiteUsado } from '../../app/js/motor/cartoes.js';
import { saldoDaConta } from '../../app/js/motor/saldos.js';
import { buscarLancamentos } from '../../app/js/motor/busca.js';
import { jaUsadas } from '../../app/js/motor/repetir.js';
import { prepararEdicao, prepararExclusao, escoposDeApagar } from '../../app/js/motor/mexer.js';
import { lerDivisaoFalada } from '../../app/js/motor/divisao-falada.js';
import { entenderFala } from '../../app/js/motor/assistente.js';
import { paraNumero } from '../../app/js/motor/dinheiro.js';

const HOJE = new Date(2026, 11, 21);
const cartoes = [{ id: 'cn', tipo: 'credito', contaId: 'c2', final: '2222', fechamento: 3, vencimento: 10, limite: 9000 }];
const contas = [{ id: 'c1', nome: 'Itaú', saldoInicial: 5000 }, { id: 'c2', nome: 'Nubank', saldoInicial: 0 }, { id: 'c_padrao', nome: 'Carteira', saldoInicial: 0 }];
const TV = { natureza: 'Despesa', descricao: 'TV', valor: 3000, categoria: 'Compras', dataLancamento: '21/12/2026', vencimento: '21/12/2026', pago: true, itens: [{ nome: 'TV', valor: 3000 }], loja: 'Magalu' };
const pix = { valor: 1000, forma: 'pix', contaId: 'c1' }, credito = { valor: 2000, forma: 'credito', contaId: 'c2', cartaoId: 'cn', vezes: 3 };
const opcoes = { cartoes, idBase: 1e12, hoje: HOJE };
const nova = () => criarDividido(TV, [pix, credito], opcoes).docs;
const soma = (ds) => Math.round(ds.reduce((s, d) => s + paraNumero(d.valor), 0) * 100) / 100;

test('a TV no Pix e no crédito: o Pix sai hoje e o crédito vai para a fatura, em parcelas', () => {
  const docs = nova();
  assert.equal(docs.length, 4); assert.equal(soma(docs), 3000); assert.equal(new Set(docs.map((d) => d.id)).size, 4);
  const [p, ...c] = docs;
  assert.deepEqual([p.forma, p.contaId, p.pago, p.vencimento, p.valor], ['pix', 'c1', true, '21/12/2026', '1000.00']);
  assert.deepEqual(c.map((d) => [d.vencimento, d.pago, d.valor]), [['10/01/2027', false, '666.66'], ['10/02/2027', false, '666.66'], ['10/03/2027', false, '666.68']]);
  assert.ok(docs.every((d) => d.divisaoId === docs[0].divisaoId)); assert.equal(docs.filter((d) => d.itens).length, 1);
  assert.equal(faturaDoMes(docs, cartoes[0], 2027, 0, HOJE).total, 666.66); assert.equal(limiteUsado(docs, cartoes[0], HOJE), 2000);
  assert.equal(extratoDoMes(docs, 2026, 11, HOJE).totais.pago, 1000);
  assert.equal(saldoDaConta(contas[0], docs), 4000); assert.equal(saldoDaConta(contas[1], docs), 0);
});

test('a renda extra no débito e no dinheiro entra nas duas contas e é uma linha só', () => {
  const f = { ...TV, natureza: 'Receita', descricao: 'Bico', valor: 500, itens: undefined };
  const { docs } = criarDividido(f, [{ valor: 300, forma: 'debito', contaId: 'c1' }, { valor: 200, forma: 'dinheiro', contaId: 'c_padrao' }], opcoes);
  assert.deepEqual(docs.map((d) => [d.forma, d.contaId, d.pago]), [['debito', 'c1', true], ['dinheiro', 'c_padrao', true]]);
  const ex = extratoDoMes(docs, 2026, 11, HOJE), linhas = juntarPartes(ex.entradas.feitos);
  assert.equal(linhas.length, 1); assert.equal(linhas[0]._valor, 500); assert.deepEqual(linhas[0]._formas, ['debito', 'dinheiro']);
  assert.equal(juntarPartes(linhas)[0]._formas.length, 2);
  assert.equal(andamJuntas(docs[0], docs).length, 2);
});

test('soma que não fecha, forma ou cartão em falta: diz qual parte', () => {
  assert.match(erroDasPartes([pix, { ...credito, valor: 1500 }], 3000), /menor/); assert.match(erroDasPartes([pix, { ...credito, valor: 2500 }], 3000), /passa/);
  assert.match(erroDasPartes([pix, { ...credito, cartaoId: '' }], 3000), /cartão na 2ª/); assert.match(erroDasPartes([pix, { ...credito, forma: '' }], 3000), /pagou na 2ª/);
});

test('editar só o nome não mexe no que já foi pago; mudar o valor refaz só a parte que mudou', () => {
  const docs = nova(); Object.assign(docs[1], { pago: true, dataPagamento: '10/01/2027', dataEfetivacao: '10/01/2027' });
  const f = { ...TV, descricao: 'TV da sala', itens: undefined }, partes = partesDe(docs);
  const a = editarDividido(docs, f, partes, opcoes);
  assert.deepEqual(a.apagar, []); assert.ok(a.docs.every((d) => d.descricao === 'TV da sala'));
  assert.deepEqual(a.docs.map((d) => [d.id, d.valor, d.pago, d.dataEfetivacao]), docs.map((d) => [d.id, d.valor, d.pago, d.dataEfetivacao]));
  const b = editarDividido(docs, f, [{ ...partes[0], valor: 1500 }, { ...partes[1], valor: 1500, vezes: 2 }], opcoes);
  assert.equal(soma(b.docs), 3000); assert.equal(b.docs.length, 3); assert.equal(b.apagar.length, 1);
  assert.deepEqual(b.docs.map((d) => [d.valor, d.pago, d.vencimento]), [['1500.00', true, '21/12/2026'], ['750.00', true, '10/01/2027'], ['750.00', false, '10/02/2027']]);
  assert.equal(b.docs[0].itens.length, 1);
});

test('dividir o que já estava lançado, e voltar a uma forma só', () => {
  const um = criarLancamento({ ...TV, forma: 'pix', contaId: 'c1' }, opcoes).docs[0]; um.eventoId = 'ev1';
  const a = editarDividido([um], { ...TV, itens: undefined }, [{ ...pix, id: um.transacaoId }, credito], { ...opcoes, idBase: 2e12 });
  assert.equal(soma(a.docs), 3000); assert.equal(a.docs[0].id, um.id); assert.equal(a.docs[0].pago, true); assert.ok(a.docs.every((d) => d.eventoId === 'ev1' && d.divisaoId));
  const b = editarDividido(a.docs, { ...TV, itens: undefined }, [{ ...partesDe(a.docs)[0], valor: 3000 }], opcoes);
  assert.equal(b.docs.length, 1); assert.equal(b.docs[0].divisaoId, undefined); assert.equal(b.docs[0].parte, undefined); assert.equal(b.apagar.length, 3); assert.equal(b.docs[0].valor, '3000.00');
});

test('apagar, buscar, repetir e pedir ao assistente valem para a compra inteira', () => {
  const docs = nova();
  assert.equal(apagarLancamento(docs[2], docs, { escopo: 'unica', ano: 2027, mes: 1 }).apagar.length, 4);
  const achados = buscarLancamentos(docs, 'tv', HOJE); assert.equal(achados.length, 1); assert.equal(achados[0].valor, 3000);
  assert.equal(paraNumero(jaUsadas(docs, 'tv')[0].item.valor), 3000);
  const dados = { lancamentos: docs, contas, cartoes, perfil: {}, categorias: [] }, onde = { ano: 2026, mes: 11 };
  const e = prepararEdicao(dados, docs[0].id, { descricao: 'Televisão' }, HOJE); assert.equal(e.docs.length, 4); assert.ok(e.docs.every((d) => d.descricao === 'Televisão'));
  assert.match(prepararEdicao(dados, docs[0].id, { valor: 50 }, HOJE).erro, /mais de um jeito/);
  assert.equal(escoposDeApagar(dados, docs[1].id, onde).length, 1); assert.equal(prepararExclusao(dados, docs[1].id, 'todas', onde).apagar.length, 4);
  assert.equal(paraNumero(inteiro(docs).valor), 3000); assert.equal(inteiro(docs).pago, true);
});

test('dito em voz alta: as partes saem da frase e o resto vira o lançamento', () => {
  const dados = { lancamentos: [], contas, cartoes, perfil: {}, categorias: [] };
  const ler = (t) => { const d = lerDivisaoFalada(t, dados); if (!d) return null; const f = entenderFala(d.base, dados, HOJE, { parcial: true }); return `${f.descricao} ${f.valor}: ${d.partes.map((p) => `${p.valor} ${p.forma}${p.contaId ? ` ${p.contaId}` : ''}${p.vezes > 1 ? ` ${p.vezes}x` : ''}`).join(' + ')}`; };
  assert.equal(ler('comprei uma tv de 3000 reais, 1000 no Pix e 2000 no crédito em 10 vezes'), 'TV 3000: 1000 pix + 2000 credito 10x');
  assert.equal(ler('comprei uma tv de três mil reais, paguei mil no pix e o restante no cartão de crédito em dez vezes'), 'TV 3000: 1000 pix + 2000 credito 10x');
  assert.equal(ler('paguei 1000 no pix do Itaú e 2000 no crédito do Nubank numa geladeira'), 'Geladeira 3000: 1000 pix c1 + 2000 credito c2');
  assert.equal(ler('recebi 300 no débito e 200 em dinheiro de freela'), 'Freela 500: 300 debito + 200 dinheiro');
  assert.equal(ler('mercado 50,01, metade no pix e metade em dinheiro'), 'Mercado 50.01: 25 pix + 25.01 dinheiro');
  for (const t of ['mercado 50 no pix e farmácia 30 em dinheiro', 'mercado 50 reais no pix', '50 ou 60 no pix', 'tv, metade no pix e o resto no crédito']) assert.equal(ler(t), null, t);
});
