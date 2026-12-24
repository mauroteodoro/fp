import test from 'node:test';
import assert from 'node:assert/strict';
import { sequencias, progresso, proximosDesafios, inicioDoNivel } from '../../app/js/motor/conquistas.js';

const HOJE = new Date(2026, 11, 24, 9, 0);
let id = 0;
const l = (dataLancamento, mais = {}) => ({ id: ++id, descricao: 'x', valor: '10.00', _valor: 10, natureza: 'Despesa', contaId: 'c', pago: true, dataLancamento, vencimento: dataLancamento, ...mais });
const dados = (lancamentos, mais = {}) => ({ lancamentos, contas: [{ id: 'c', nome: 'Conta', saldoInicial: 1000 }], metas: [], perfil: {}, configHolerite: {}, ...mais });

test('sequência: a de agora, a melhor e o dia em que chegou', () => {
  const s = sequencias([l('29/11/2026'), l('30/11/2026'), l('01/12/2026'), l('01/12/2026'), l('22/12/2026'), l('23/12/2026'), l('30/12/2026')], HOJE);
  assert.equal(s.agora, 2); // até ontem, porque hoje ainda não teve; o que é do futuro não conta
  assert.equal(s.melhor, 3);
  assert.deepEqual(s.chegou(3), new Date(2026, 11, 1));
  assert.equal(s.chegou(4), null);
  assert.equal(sequencias([l('20/12/2026')], HOJE).agora, 0);
  assert.equal(sequencias([], HOJE).melhor, 0);
});

test('a sequência atravessa o horário de verão antigo', () => {
  assert.equal(sequencias([l('03/11/2018'), l('04/11/2018'), l('05/11/2018')], HOJE).melhor, 3);
});

test('pontos: a origem soma o total, e quebrar a sequência não tira ponto', () => {
  const antes = progresso(dados([l('21/12/2026'), l('22/12/2026'), l('23/12/2026')], { metas: [{ id: 'm', valor: 5000 }] }), [{ nome: 'Automático' }], HOJE);
  assert.equal(antes.xp, 3 * 10 + 3 * 20 + 30 + 50);
  assert.equal(antes.origem.reduce((s, o) => s + o.pontos, 0), antes.xp);
  const depois = progresso(dados([l('21/12/2026'), l('22/12/2026'), l('23/12/2026')], { metas: [{ id: 'm', valor: 5000 }] }), [{ nome: 'Automático' }], new Date(2027, 0, 10));
  assert.equal(depois.seguidos, 0);
  assert.equal(depois.xp, antes.xp);
});

test('nível: começa em 0, 100, 400, 900 e a parte vai de 0 a 1', () => {
  assert.deepEqual([1, 2, 3, 4, 6].map(inicioDoNivel), [0, 100, 400, 900, 2500]);
  const p = progresso(dados(Array.from({ length: 214 }, () => l('01/12/2026', { isAjuste: false }))), [], HOJE);
  assert.equal(p.xp, 2160); assert.equal(p.nivel, 5); assert.equal(p.falta, 340);
  assert.ok(p.parte > 0 && p.parte < 1);
});

test('medalhas: dia da conquista, ajustes de fora e desafios um por caminho', () => {
  const p = progresso(dados([l('05/12/2026'), l('02/12/2026'), l('01/12/2026', { isAjuste: true })]), [{ nome: 'Manual', data: '23/12/2026 às 23:47' }], HOJE);
  const m = (x) => p.conquistas.find((c) => c.id === x);
  assert.deepEqual(m('passo').quando, new Date(2026, 11, 2));
  assert.deepEqual(m('guardiao').quando, new Date(2026, 11, 23));
  assert.equal(m('cem').feita, false); assert.equal(m('cem').tem, 2);
  const d = proximosDesafios(p, 9).map((c) => c.id);
  assert.ok(d.includes('cem') && !d.includes('quinhentos') && !d.includes('mil'));
  assert.ok(d.includes('semana') && !d.includes('mes'));
});

test('no azul: só mês fechado em que entrou mais do que saiu; meta cumprida pede o valor inteiro', () => {
  const r = (dia, valor, natureza) => l(dia, { valor, _valor: Number(valor), natureza, tipo: natureza });
  const lanc = ['08', '09', '10'].flatMap((m) => [r(`05/${m}/2026`, '500.00', 'Receita'), r(`06/${m}/2026`, '200.00', 'Despesa')]).concat(r('05/11/2026', '100.00', 'Receita'), r('06/11/2026', '900.00', 'Despesa'), r('05/12/2026', '900.00', 'Receita'));
  const p = progresso(dados(lanc, { metas: [{ id: 'a', valor: 300, mes: '2027-03', separacoes: [{ contaId: 'c', valor: 300 }] }] }), [], HOJE);
  const m = (x) => p.conquistas.find((c) => c.id === x);
  assert.equal(m('azul').tem, 3); assert.equal(m('azul').feita, true);
  assert.deepEqual(m('azul').quando, new Date(2026, 9, 31));
  assert.equal(m('cumprida').feita, true);
});
