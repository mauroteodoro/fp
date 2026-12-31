import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perguntaDeCartao, melhorCartao, resumoDoCartao } from '../../app/js/motor/qualcartao.js';

const hoje = new Date(2026, 11, 21);

test('entende a pergunta e o valor', () => {
  assert.equal(perguntaDeCartao('Qual cartão eu uso para comprar 1.200,50?').valor, 1200.5);
  assert.equal(perguntaDeCartao('qual o melhor cartão?').valor, 0);
  assert.equal(perguntaDeCartao('quanto está a fatura do cartão?'), null);
  assert.equal(perguntaDeCartao('gastei 30 no cartão'), null);
});

test('o que dá mais prazo e cabe vem primeiro', () => {
  const dados = {
    contas: [{ id: 'a', nome: 'Itaú', saldoInicial: 2000 }], metas: [], perfil: {}, configHolerite: {}, saldoBaseMensal: {}, lancamentos: [],
    cartoes: [
      { id: 'curto', tipo: 'credito', contaId: 'a', final: '1', fechamento: 28, vencimento: 5, limite: 5000 },
      { id: 'longo', tipo: 'credito', contaId: 'a', final: '2', fechamento: 20, vencimento: 28, limite: 5000 },
      { id: 'cheio', tipo: 'credito', contaId: 'a', final: '3', fechamento: 20, vencimento: 28, limite: 100 },
    ],
  };
  const o = melhorCartao(dados, 300, hoje);
  assert.equal(o[0].id, 'longo');
  assert.equal(o.find((x) => x.id === 'cheio').ok, false);
  assert.equal(o.find((x) => x.tipo === 'conta').ok, true);
  assert.match(resumoDoCartao(o, 300), /mais prazo/);
  assert.match(resumoDoCartao(melhorCartao(dados, 90000, hoje), 90000), /nenhum cartão/);
});
