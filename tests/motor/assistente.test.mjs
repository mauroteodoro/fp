// O assistente entende o período, faz as contas e só devolve rascunho (não grava).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responder, lerPeriodo, lerValor, semAcento } from '../../app/js/motor/assistente.js';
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
