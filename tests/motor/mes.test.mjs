import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pertenceAoMes, lancamentosDoMes, resumoDoMes, previsaoFimDoMes, statusOrcamentos, ritmoDoMes, contaComoDespesa } from '../../app/js/motor/mes.js';
import { paraNumero } from '../../app/js/motor/dinheiro.js';
import { carregarLegado } from '../legado.mjs';

const L = [
  { id: 1, descricao: 'Salário extra', valor: '800', natureza: 'Receita', tipo: 'Receita', compoeResumo: true, vencimento: '05/12/2026', pago: true },
  { id: 2, descricao: 'Aluguel', valor: '1450', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '31/10/2026', pagamentos: { 202611: 'x' } },
  { id: 3, descricao: 'Mercado', valor: '186,40', natureza: 'Despesa', categoria: 'Alimentação', vencimento: '12/12/2026', pago: true },
  { id: 4, descricao: 'Padaria', valor: '28.18', natureza: 'Despesa', categoria: 'Alimentação', vencimento: '21/12/2026', pago: false },
  { id: 5, descricao: 'Notebook', valor: '389.90', natureza: 'Despesa', categoria: 'Eletrônicos', vencimento: '3/12/2026', pago: false, origem: 'Vale' },
  { id: 6, descricao: 'Transf.', valor: '500', natureza: 'Despesa', isTransferencia: true, vencimento: '10/12/2026', pago: true },
  { id: 7, descricao: 'Pix p/ João', valor: '75', natureza: 'Despesa', isTransferencia: true, isTerceiro: true, vencimento: '11/12/2026', pago: true },
  { id: 8, descricao: 'Ajuste', valor: '40', natureza: 'Receita', isAjuste: true, alvoAjuste: 'Vale', vencimento: '02/12/2026', pago: true },
  { id: 9, descricao: 'Ajuste conta', valor: '10', natureza: 'Despesa', isAjuste: true, alvoAjuste: 'Conta|x', vencimento: '02/12/2026', pago: true },
  { id: 10, descricao: 'Fixa encerrada', valor: '99', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '10/01/2026', encerradoEm: 202611 },
  { id: 11, descricao: 'Fixa oculta', valor: '20', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '10/01/2026', mesesOcultos: [202612] },
  { id: 12, descricao: 'Receita sem compor', valor: '300', natureza: 'Receita', vencimento: '15/12/2026', pago: false },
  { id: 13, descricao: 'Novembro', valor: '60', natureza: 'Despesa', vencimento: '30/11/2026', pago: true },
];
const CFG = {
  '11/2026': { salarioLiquido: 3100.7, valeAdiantamento: 3280, valor13: 2700 },
  '12/2026': { salarioLiquido: 5800.7, valeAdiantamento: 3280, valor13: 2700 },
};
const SB = { '10/2026': { salario: 4000, vale: 2000, valor13: 0, overrideSalario: { valor: 1234.5 } } };

function legado(perfil, ano, mes, configHolerite = CFG, saldoBase = SB) {
  const ctx = carregarLegado({ meuPerfil: perfil, configHoleriteGlobal: configHolerite, saldoBaseMensalGlobal: saldoBase, dataFiltro: new Date(ano, mes, 1) });
  const lista = JSON.parse(JSON.stringify(L));
  ctx.__.ajustarVencimentosRecorrentes(lista, new Date(ano, mes, 1));
  const doMes = lista.filter((d) => ctx.__.itemPertenceAoMes(d, mes, ano));
  ctx.__.atualizarCardsSaldo(doMes, '', 0);
  return { m: ctx.window.mathReal, doMes };
}

test('lançamentos do mês iguais ao app atual (recorrentes, encerrados, ocultos)', () => {
  for (const [ano, mes] of [[2026, 9], [2026, 10], [2026, 11], [2027, 0], [2027, 1]]) {
    const { doMes } = legado({ cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Sim' }, ano, mes);
    const novo = lancamentosDoMes(L, ano, mes);
    assert.deepEqual(novo.map((l) => l.id), doMes.map((l) => l.id), `${mes + 1}/${ano}`);
    assert.deepEqual(novo.map((l) => l.vencimento), doMes.map((l) => l.vencimento), `vencimentos ${mes + 1}/${ano}`);
  }
  assert.equal(lancamentosDoMes(L, 2027, 1).find((l) => l.id === 2).vencimento, '28/02/2027');
});

test('saldos projetados (Salário, Vale, total) iguais ao app atual', () => {
  const perfis = [
    { cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Sim' },
    { cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Não' },
    { cidade: 'Sorocaba - SP', regime: 'CLT', temVale: 'Sim' },
  ];
  for (const perfil of perfis) {
    for (const [ano, mes] of [[2026, 9], [2026, 10], [2026, 11], [2027, 0]]) {
      const { m } = legado(perfil, ano, mes);
      const r = resumoDoMes({ lancamentos: L, perfil, configHolerite: CFG, saldoBaseMensal: SB }, ano, mes);
      const tag = `${mes + 1}/${ano} vale=${perfil.temVale} ${perfil.cidade}`;
      for (const [a, b] of [[r.salario.saldo, m.sal.total], [r.vale.saldo, m.vale.total], [r.total, m.geral.total], [r.salario.base, m.sal.base], [r.vale.base, m.vale.base], [r.salario.gasto, m.sal.desp], [r.vale.gasto, m.vale.desp]]) {
        assert.ok(Math.abs(a - b) < 1e-9, `${tag}: ${a} ≠ ${b}`);
      }
    }
  }
});

test('PJ igual ao app atual', () => {
  const perfil = { regime: 'PJ', cidade: 'Iperó - SP' };
  const cfg = { '12/2026': { bruto: 12000, bonusVal: 500, despesasPJ: 1800 } };
  const ctx = carregarLegado({ meuPerfil: perfil, configHoleriteGlobal: cfg, dataFiltro: new Date(2026, 11, 1) });
  ctx.__.atualizarCardsSaldo([], '', 0);
  const r = resumoDoMes({ lancamentos: [], perfil, configHolerite: cfg }, 2026, 11);
  assert.equal(r.total, ctx.window.mathReal.geral.total);
});

test('despesas do mês: pendentes e pagas, sem transferência própria nem ajuste', () => {
  const total = lancamentosDoMes(L, 2026, 11).filter(contaComoDespesa).reduce((s, l) => s + paraNumero(l.valor), 0);
  assert.equal(Math.round(total * 100), Math.round((1450 + 186.4 + 28.18 + 389.9 + 75) * 100));
});

test('previsão do fim do mês soma o que falta entrar e sair', () => {
  // pendentes de dez: aluguel −1450, padaria −28,18, notebook −389,90, receita +300
  assert.equal(previsaoFimDoMes(10000, L, 2026, 11), 10000 - 1450 - 28.18 - 389.9 + 300);
});

test('orçamentos por categoria, sem o teto geral na lista', () => {
  const s = statusOrcamentos({ 'Alimentação': 1000, 'Lazer': 400, _total: 3000 }, L, 2026, 11);
  assert.deepEqual(s.itens.map((i) => i.cat), ['Alimentação', 'Lazer']);
  assert.equal(Math.round(s.itens[0].gasto * 100), 21458);
  assert.equal(s.tetoTotal, 3000);
});

test('ritmo do mês', () => {
  assert.equal(ritmoDoMes(3000, 9000, 12, 31).estado, 'no-rumo');
  assert.equal(ritmoDoMes(4700, 9000, 12, 31).estado, 'atencao');
  assert.equal(ritmoDoMes(8000, 9000, 12, 31).estado, 'acima');
  assert.equal(ritmoDoMes(100, 0, 12, 31).estado, 'sem-renda');
  assert.equal(pertenceAoMes({ vencimento: '1/12/2026' }, 2026, 11), true);
});

test('agenda de pagamentos: atrasados (também dos meses anteriores) e próximos 7 dias, atravessando o mês', async () => {
  const { agendaDePagamentos } = await import('../../app/js/motor/mes.js');
  const lancs = [
    { id: 'a', valor: '10', natureza: 'Despesa', vencimento: '03/12/2026', pago: false },
    { id: 'b', valor: '20', natureza: 'Despesa', vencimento: '29/12/2026', pago: false },
    { id: 'c', valor: '30', natureza: 'Despesa', vencimento: '02/01/2027', pago: false },
    { id: 'd', valor: '40', natureza: 'Despesa', vencimento: '28/12/2026', pago: true },
    { id: 'e', valor: '50', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '05/10/2026', pagamentos: { 202612: true } },
    { id: 'f', valor: '60', natureza: 'Despesa', isRecorrente: true, vencimentoOriginal: '30/10/2026' },
    { id: 'g', valor: '70', natureza: 'Despesa', vencimento: '27/12/2026', isTransferencia: true },
  ];
  const r = agendaDePagamentos(lancs, new Date(2026, 11, 27, 15), 7);
  assert.deepEqual(r.atrasados.map((l) => `${l.id} ${l.vencimento}`), ['e 05/10/2026', 'f 30/10/2026', 'e 05/11/2026', 'f 30/11/2026', 'a 03/12/2026']);
  assert.deepEqual(r.proximos.map((l) => l.id), ['b', 'f', 'c']);
  assert.equal(r.proximos[1].vencimento, '30/12/2026');
});

test('próximas rendas: salário no 5º dia útil e vale no dia 20', async () => {
  const { proximasRendas } = await import('../../app/js/motor/mes.js');
  const r = proximasRendas({ perfil: { regime: 'CLT', temVale: 'Sim' }, configHolerite: { '12/2026': { salarioLiquido: 4000, valeAdiantamento: 2000 } } }, new Date(2026, 11, 12), 2);
  assert.equal(r[0].tipo, 'Vale');
  assert.equal(r[0].data.getDate(), 19); // 20/12/2026 é domingo
  assert.equal(r[0].valor, 2000);
  assert.equal(r[1].tipo, 'Salário');
  assert.equal(r[1].data.getMonth(), 0);
});

test('fixas do mês: ativas por dia, encerradas e totais', async () => {
  const { fixasDoMes } = await import('../../app/js/motor/mes.js');
  const L = [
    { id: 1, descricao: 'Aluguel', valor: '1.500,00', isRecorrente: true, vencimentoOriginal: '10/01/2026', vencimento: '10/01/2026', pagamentos: { 202612: '01/12/2026 às 10:00' } },
    { id: 2, descricao: 'Internet', valor: 120, isRecorrente: true, vencimentoOriginal: '05/03/2026', vencimento: '05/03/2026' },
    { id: 3, descricao: 'Academia', valor: 90, isRecorrente: true, vencimentoOriginal: '15/02/2026', vencimento: '15/02/2026', encerradoEm: 202611 },
    { id: 4, descricao: 'Aluguel recebido', valor: 800, tipo: 'Receita', isRecorrente: true, vencimentoOriginal: '20/01/2026', vencimento: '20/01/2026' },
    { id: 5, descricao: 'Mercado', valor: 300, vencimento: '03/12/2026' },
    { id: 6, descricao: 'Poupança', valor: 200, isRecorrente: true, isTransferencia: true, vencimentoOriginal: '02/01/2026', vencimento: '02/01/2026' },
  ];
  const f = fixasDoMes(L, 2026, 11);
  assert.deepEqual(f.ativas.map((l) => l.id), [2, 1, 4]);
  assert.deepEqual(f.encerradas.map((l) => l.id), [3]);
  assert.equal(f.totalDespesas, 1620);
  assert.equal(f.totalReceitas, 800);
  assert.equal(f.pagas, 1);
  assert.equal(f.faltaPagar, 120);
  assert.equal(f.ativas[0].vencimento, '05/12/2026');
});

test('definir teto: grava número, apaga com zero e mantém o resto', async () => {
  const { definirTeto } = await import('../../app/js/motor/mes.js');
  const o = { 'Lazer': 300, _total: 4000 };
  assert.deepEqual(definirTeto(o, 'Saúde', '1.250,50'), { 'Lazer': 300, _total: 4000, 'Saúde': 1250.5 });
  assert.deepEqual(definirTeto(o, 'Lazer', ''), { _total: 4000 });
  assert.deepEqual(o, { 'Lazer': 300, _total: 4000 });
});
