// Rodada 3: um só "pode gastar". Carteira, assistente, "posso comprar?" e "qual cartão"
// têm que dizer o mesmo número, já com as faturas futuras e o guardado descontados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { possoGastar } from '../../app/js/motor/caixa.js';
import { responder } from '../../app/js/motor/assistente.js';

const hoje = new Date(2026, 11, 31);
const d = (id, descricao, valor, vencimento, extra = {}) => ({ id, descricao, natureza: 'Despesa', valor: String(valor), vencimento, dataLancamento: vencimento, contaId: 'c_padrao', ...extra });
const dados = {
  contas: [{ id: 'c_padrao', nome: 'Itaú', saldoInicial: 1679.79 }, { id: 'cofre', nome: 'Cofrinho', saldoInicial: 500, cofrinho: true }],
  lancamentos: [d(1, 'Fatura Itaú', 400, '10/01/2027'), d(2, 'Fatura CartaoPJ', 500, '17/01/2027'),
    { ...d(3, 'Salário', 2000, '31/01/2027'), natureza: 'Receita', compoeResumo: true }],
  perfil: {}, configHolerite: {}, saldoBaseMensal: {}, metas: [], cartoes: [],
};
const diz = (t) => responder(t, dados, { hoje }).texto.replace(/\u00a0/g, ' ');

test('pode gastar desconta as faturas futuras e deixa o cofrinho de fora', () => {
  const g = possoGastar(dados, hoje);
  assert.equal(g.valor, 779.79);
  assert.equal(g.livre + g.totalEntradas - g.totalSaidas - g.valor < 0.005, true);
  assert.deepEqual([g.ate.getDate(), g.ate.getMonth()], [31, 0]);
  assert.equal(g.porDia, 25.15);
});

test('o assistente diz o mesmo número da Carteira', () => {
  for (const pergunta of ['quanto posso gastar?', 'quanto posso gastar por dia?']) {
    assert.match(diz(pergunta), /R\$ 779,79/, pergunta);
    assert.match(diz(pergunta), /31\/01/, pergunta);
    assert.doesNotMatch(diz(pergunta).split('\n')[0], /1\.679,79/, pergunta);
  }
  assert.match(diz('posso comprar um celular de 1.200?'), /Não cabe agora[^]*R\$ 779,79/);
  assert.match(diz('posso comprar um fone de 200?'), /^Cabe/);
});
