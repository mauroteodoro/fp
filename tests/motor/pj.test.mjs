// PJ que recebe em dias e valores variados: nada é calculado, vale o que ele lança.
import test from 'node:test';
import assert from 'node:assert/strict';
import { entradasDoTrabalho, previstasDoMes, saldosDoMes, recebimentosLancados } from '../../app/js/motor/recebimentos.js';
import { projecaoMensal } from '../../app/js/motor/projecao.js';
import { salvarTrabalho } from '../../app/js/motor/trabalho.js';

const HOJE = new Date(2026, 11, 22);
const rec = (id, descricao, valor, vencimento, extra = {}) => ({ id, descricao, valor: String(valor), tipo: 'Receita', natureza: 'Receita', contaId: 'c', vencimento, pago: false, ...extra });
const gasto = (id, valor, vencimento) => ({ id, descricao: `Gasto ${id}`, valor: String(valor), natureza: 'Despesa', contaId: 'c', vencimento, pago: false });
const base = (lancamentos = [], norte = {}) => ({
  // o salário é resto de quando era CLT: não pode virar entrada
  perfil: { regime: 'PJ', temVale: 'Sim', cidade: 'Iperó - SP', salario: '5000', horas: '220', dependentes: '0', norte: { recebePJ: 'variado', ...norte } },
  configHolerite: {}, saldoBaseMensal: {}, contas: [{ id: 'c', nome: 'Conta', saldoInicial: 1000 }], lancamentos,
});

test('nada é calculado: sem salário, vale nem 13º', () => {
  for (const mes of [10, 11]) assert.deepEqual(entradasDoTrabalho(base(), 2026, mes).lista, []);
  // no extrato e no calendário a média aparece só à frente, marcada como previsão
  assert.deepEqual(previstasDoMes(base([], { mediaPJ: 3000 }), 2027, 0, HOJE).map((r) => [r.tipo, r.valor, r.recebido]), [['media', 3000, false]]);
  assert.deepEqual(previstasDoMes(base([], { mediaPJ: 3000 }), HOJE.getFullYear(), HOJE.getMonth(), HOJE), []);
  assert.deepEqual(saldosDoMes(base(), 2027, 0), []);
});

test('cada recebimento lançado conta uma vez, com ou sem "conta no resumo"', () => {
  const d = base([rec(1, 'Cliente A', 300, '20/01/2027'), rec(2, 'Salário de janeiro', 450, '05/01/2027', { compoeResumo: true }), gasto(3, 200, '10/01/2027')]);
  assert.deepEqual(recebimentosLancados(d, 2027, 0).map((r) => [r.nome, r.valor]), [['Salário de janeiro', 450], ['Cliente A', 300]]);
  const [s, ...resto] = saldosDoMes(d, 2027, 0);
  assert.equal(resto.length, 0);
  assert.deepEqual([s.nome, s.valor, s.extras, s.gasto, s.saldo], ['Faturamento', 750, 0, 200, 550]);
  assert.equal(projecaoMensal(d, HOJE, { meses: 2 }).meses[1].entradas, 750);
});

test('a média completa só os meses seguintes, e só o que falta', () => {
  const d = base([rec(1, 'Cliente A', 300, '20/01/2027'), rec(2, 'Cliente B', 4000, '20/02/2027')], { mediaPJ: 3000 });
  assert.deepEqual(projecaoMensal(d, HOJE, { meses: 4 }).meses.map((m) => m.entradas), [0, 3000, 4000, 3000]);
});

test('contrato fixo e o PJ de antes seguem com o valor de todo mês', () => {
  const fixo = base([], { recebePJ: 'fixo', diaSalario: 10 });
  assert.deepEqual(entradasDoTrabalho(fixo, 2027, 1).lista.map((r) => [r.nome, r.valor, r.data.getDate()]), [['Faturamento', 5000, 10]]);
  const antigo = base(); delete antigo.perfil.norte.recebePJ;
  assert.equal(entradasDoTrabalho(antigo, 2027, 1).lista[0].valor, 5000);
  const lancado = base([rec(1, 'Faturamento', 5600, '15/02/2027')], { recebePJ: 'fixo' });
  assert.deepEqual(entradasDoTrabalho(lancado, 2027, 1).lista.map((r) => r.valor), [5600], 'faturamento lançado substitui o calculado');
});

test('salvar o regime não mexe no resto do perfil', () => {
  const perfil = { ...base().perfil, regime: 'CLT', norte: {} };
  const { norte: _n, ...perfilBruto } = perfil;
  const r = salvarTrabalho({ regime: 'PJ', regimeEscolhido: true, recebePJ: 'variado' }, { perfil, perfilNorte: {}, perfilBruto }, '2026-12');
  assert.equal(r.perfil.regime, 'PJ');
  assert.equal(r.perfil.horas, '220');
  assert.deepEqual(r.perfilNorte, { regimeEscolhido: true, recebePJ: 'variado' });
});
