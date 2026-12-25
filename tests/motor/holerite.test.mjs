// Compara o simulador de holerite do Norte com o do app atual
// (calcularMotorFolha + "Salvar Projeção"), rodando o código antigo com um DOM de mentira.
// O Norte arredonda cada linha em centavos, então a diferença aceita é de poucos centavos.
// Férias mudaram de regra (INSS pelo mês trabalhado) e têm testes próprios no fim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarLegado, extrair } from '../legado.mjs';
import { feriasNoAno, calcularFolha, salvarProjecao, entradaDoMes, diasTrabalhadosDoMes, motivoDoVale, recebimentosCalculados } from '../../app/js/motor/holerite.js';
import { detalharINSS, detalharIRRF } from '../../app/js/motor/impostos.js';
import { aplicarEmDiante, salvarTrabalho, salarioVigente, comDesconto, descontosDoPerfil, fixosDoPerfil, horasNoMes, horasNoturnasPorDia, valorDoVale } from '../../app/js/motor/trabalho.js';

const raiz = new URL('../../', import.meta.url);
const ferias = readFileSync(new URL('tests/legado/js/features/ferias.js', raiz), 'utf8');
const holerite = readFileSync(new URL('tests/legado/js/features/holerite.js', raiz), 'utf8');

function corpo(fonte, marcador) {
  const i = fonte.indexOf(marcador);
  if (i < 0) throw new Error(`Não achei ${marcador}`);
  let j = fonte.indexOf('{', i + marcador.length - 1), nivel = 0;
  const ini = j;
  for (; j < fonte.length; j++) {
    if (fonte[j] === '{') nivel++;
    else if (fonte[j] === '}' && --nivel === 0) break;
  }
  return fonte.slice(ini, j + 1);
}

const fmt = (n) => (n ? Number(n).toFixed(2).replace('.', ',') : '');

/** Roda o simulador antigo com os campos e devolve a simulação e o que seria gravado. */
function legado({ campos, perfil, configHolerite = {}, saldoBaseMensal = {}, ano, mes }) {
  const el = {};
  const pegar = (id) => (el[id] ||= { id, value: '', checked: false, textContent: '', innerHTML: '', classList: { add() {}, remove() {}, contains: () => false, toggle() {} } });
  Object.entries(campos).forEach(([k, v]) => { const e = pegar(k); if (typeof v === 'boolean') e.checked = v; else e.value = String(v); });
  const ctx = carregarLegado({
    meuPerfil: perfil, configHoleriteGlobal: structuredClone(configHolerite), saldoBaseMensalGlobal: structuredClone(saldoBaseMensal),
    dataFiltro: new Date(ano, mes, 1), document: { getElementById: pegar }, formatMoeda: String,
    syncToFirebase() {}, atualizarTabela() {}, simulacaoTemAlteracoesNaoSalvas: false,
  });
  ctx.window.mostrarAviso = () => {}; ctx.window.mudarParaAbaCaixa = () => {};
  vm.runInContext([
    extrair(holerite, 'function getMotivoValeEfetivo'),
    'function atualizarAvisoNaoSalvo() {}',
    extrair(ferias, 'function getDiasTrabalhadosDoMes'),
    extrair(ferias, 'function calcularMotorFolha'),
    'calcularMotorFolha();',
    'globalThis.__sim = JSON.parse(JSON.stringify(simulacaoAtualGlobal));',
    `(function() ${corpo(ferias, "document.getElementById('btnAplicarFolha').addEventListener('click', function() {")})();`,
  ].join('\n'), ctx);
  return { sim: ctx.__sim, configHolerite: ctx.configHoleriteGlobal, saldoBaseMensal: ctx.saldoBaseMensalGlobal, totP: el.totProv?.textContent, totD: el.totDesc?.textContent };
}

function entradaDeCampos(c) {
  return {
    bruto: c.holBruto, horas: c.holHoras, convMed: c.holConvMed, convOdo: c.holConvOdo, fretadoPct: c.holFretadoPct,
    ext50: c.holExt50, ext100: c.holExt100, bonusNome: c.holBonusNome, bonusVal: c.holBonusVal,
    diasUteis: c.holDiasUteis, diasNaoUteis: c.holDiasNaoUteis, despesasPJ: c.holDespesasPJ,
    descontos: [1, 2, 3, 4, 5].map((i) => ({ nome: c[`holDescNome${i}`], valor: c[`holDescVal${i}`] })),
    ferias: { ativa: !!c.checkFerias, dias: c.holDiasFerias, inicio: c.holDiaInicioFerias },
  };
}

function perto(a, b, caminho = '') {
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) < 0.05, `${caminho}: ${a} ≠ ${b}`);
  if (a && typeof a === 'object') {
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), `${caminho}: chaves diferentes`);
    for (const k of Object.keys(a)) perto(a[k], b[k], `${caminho}.${k}`);
    return;
  }
  assert.equal(a, b, caminho);
}

const CLT = { cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Sim', dependentes: '1', salario: '8.500,00', horas: '220' };
const BASE = {
  holBruto: '8.500,00', holHoras: '220', holConvMed: '180,50', holConvOdo: '25,00', holFretadoPct: '6',
  holExt50: '', holExt100: '', holBonusNome: '', holBonusVal: '', holDiasUteis: '22', holDiasNaoUteis: '8',
  holDescNome1: '', holDescVal1: '', holDescNome2: '', holDescVal2: '', holDescNome3: '', holDescVal3: '',
  holDescNome4: '', holDescVal4: '', holDescNome5: '', holDescVal5: '', holDespesasPJ: '',
  checkFerias: false, holDiasFerias: '30', holDiaInicioFerias: '1',
};

const casos = [
  ['mês comum com vale', { mes: 5, campos: {} }],
  ['horas extras, bônus e descontos', { mes: 2, campos: { holExt50: '10', holExt100: '4,5', holBonusNome: 'PLR', holBonusVal: '1.200,00', holDescNome1: 'Falta', holDescVal1: '150,00', holDescNome3: 'Farmácia', holDescVal3: '80,40' } }],
  ['novembro: 1ª parcela do 13º', { mes: 10, campos: {} }],
  ['dezembro: 2ª parcela com impostos', { mes: 11, campos: {} }],
  ['sem vale', { mes: 4, campos: {}, perfil: { ...CLT, temVale: 'Não' } }],
  ['salário baixo (isento)', { mes: 3, campos: { holBruto: '2.400,00', holFretadoPct: '' }, perfil: { ...CLT, salario: '2.400,00' } }],
  ['PJ', { mes: 8, campos: { holBruto: '15.000,00', holBonusNome: 'Projeto', holBonusVal: '2.000,00', holDespesasPJ: '3.100,00' }, perfil: { ...CLT, regime: 'PJ' } }],
  ['projeção já salva (atualiza)', { mes: 11, campos: { holBruto: '9.000,00' }, perfil: { ...CLT, salario: '9.000,00' }, configHolerite: { '12/2026': { bruto: 9000, salarioLiquido: 7000, valeAdiantamento: 3400 } }, saldoBaseMensal: { '12/2026': { vale: 3400, salario: 7000, overrideSalario: 123 } } }],
];

for (const [nome, c] of casos) {
  test(`holerite: ${nome}`, () => {
    const campos = { ...BASE, ...c.campos };
    const perfil = c.perfil || CLT;
    const ctx = { perfil, configHolerite: c.configHolerite || {}, saldoBaseMensal: c.saldoBaseMensal || {} };
    const velho = legado({ campos, ...ctx, ano: 2026, mes: c.mes });
    const e = entradaDeCampos(campos);
    const calc = calcularFolha(e, ctx, 2026, c.mes);
    perto(JSON.parse(JSON.stringify(calc.simulacao)), velho.sim, 'simulacao');
    perto(calc.proventos, Number(velho.totP), 'proventos');
    perto(calc.descontos, Number(velho.totD), 'descontos');
    if (perfil.regime !== 'PJ') {
      const novo = salvarProjecao(calc, e, ctx, 2026, c.mes);
      perto(JSON.parse(JSON.stringify(novo.configHolerite)), velho.configHolerite, 'configHolerite');
      perto(novo.saldoBaseMensal, velho.saldoBaseMensal, 'saldoBaseMensal');
    }
  });
}

test('holerite: dias trabalhados seguem as férias do mês anterior', () => {
  // Férias de 30 dias a partir de 07/12 passam 5 dias para janeiro.
  const cfg = { '12/2026': { temFerias: true, diasFerias: 30, diaInicioFerias: 7, diasTrabalhadosNoMes: 6 } };
  assert.equal(diasTrabalhadosDoMes(cfg, 2027, 0), 25);
  assert.equal(diasTrabalhadosDoMes(cfg, 2026, 11), 6);
  assert.equal(diasTrabalhadosDoMes({}, 2026, 11), 30);
});

test('holerite: entrada usa a projeção salva ou o salário do perfil', () => {
  const vazio = entradaDoMes({ perfil: CLT }, 2026, 11);
  assert.equal(vazio.bruto, 8500);
  assert.equal(vazio.horas, 220);
  assert.equal(vazio.salvo, false);
  const leg = carregarLegado({ meuPerfil: CLT }).__.calcularMotorCalendario(2026, 10);
  assert.equal(vazio.diasUteis, leg.uteis);
  assert.equal(vazio.diasNaoUteis, leg.dsr);
  const salvo = entradaDoMes({ perfil: CLT, configHolerite: { '12/2026': { bruto: 9000, ext50: 3, descNome2: 'X', descVal2: 50, temFerias: true, diasFerias: 10, diaInicioFerias: 5 } } }, 2026, 11);
  assert.equal(salvo.bruto, 9000);
  assert.equal(salvo.ext50, 3);
  assert.deepEqual(salvo.descontos[1], { nome: 'X', valor: 50 });
  assert.deepEqual(salvo.ferias, { ativa: true, dias: 10, inicio: 5 });
});

test('holerite: motivo do vale antecipado', () => {
  // 20/12/2026 é domingo.
  assert.match(motivoDoVale(2026, 11), /domingo/);
  assert.equal(motivoDoVale(2026, 4), null);
});

const NOVO = { cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Não', dependentes: '0', salario: '5000', horas: '220' };
const perfeito = (a, b, m) => assert.equal(Math.round(a * 100), Math.round(b * 100), `${m}: ${a} ≠ ${b}`);
const linha = (c, id) => c.linhas.find((l) => l.id === id)?.valor;

test('férias: INSS pelo mês trabalhado, abatendo o que já saiu nas férias', () => {
  // Férias de 30 dias a partir de 15/06: 16 dias em junho e 14 em julho.
  const e = { ...entradaDoMes({ perfil: NOVO }, 2026, 5), ferias: { ativa: true, dias: 30, inicio: 15 } };
  const jun = calcularFolha(e, { perfil: NOVO }, 2026, 5);
  assert.deepEqual(jun.ferias.partes.map((p) => [p.mes, p.dias, p.base, p.det.valor]), [[5, 16, 3555.56, 315.25], [6, 14, 3111.11, 261.92]]);
  perfeito(jun.liquidoFerias, 6666.67 - 577.17 - linha(jun, 'irrfFerias'), 'líquido das férias');
  const { configHolerite } = salvarProjecao(jun, e, { perfil: NOVO }, 2026, 5);
  const jul = calcularFolha(entradaDoMes({ perfil: NOVO, configHolerite }, 2026, 6), { perfil: NOVO, configHolerite }, 2026, 6);
  perfeito(linha(jul, 'salario'), 2333.33, 'saldo de salário');
  perfeito(jul.det.inss.faixas.reduce((s, f) => s + f.valor, 0), 625.94, 'INSS de junho inteiro');
  perfeito(linha(jul, 'inss'), 310.69, 'INSS no holerite de julho');
});

test('férias: dias vendidos não pagam imposto e caem antes do mês das férias', () => {
  const e = { ...entradaDoMes({ perfil: NOVO }, 2026, 5), ferias: { ativa: true, dias: 20, inicio: 1, vendidos: 10 } };
  const c = calcularFolha(e, { perfil: NOVO }, 2026, 5);
  perfeito(linha(c, 'abono'), 1666.67, 'abono');
  perfeito(linha(c, 'abonoTerco'), 555.56, '1/3 do abono');
  perfeito(c.ferias.tributavel, 4444.44, 'base');
  const { configHolerite } = salvarProjecao(c, e, { perfil: NOVO }, 2026, 5);
  const dados = { perfil: NOVO, configHolerite };
  // Começam em 01/06 (segunda): o pagamento é até 30/05, sábado, então cai na sexta 29/05.
  assert.deepEqual(recebimentosCalculados(dados, 2026, 4).map((r) => [r.tipo, r.data.getDate()]), [['salario', 7], ['ferias', 29]]);
  assert.deepEqual(recebimentosCalculados(dados, 2026, 5).map((r) => r.tipo), ['salario']);
});

test('férias com a 1ª parcela do 13º: novembro não paga de novo', () => {
  const perfil = { ...NOVO, salario: '6000' };
  const e = { ...entradaDoMes({ perfil }, 2026, 6), ferias: { ativa: true, dias: 30, inicio: 10, adiantar13: true } };
  const c = calcularFolha(e, { perfil }, 2026, 6);
  assert.deepEqual(c.recebimentos.map((r) => [r.tipo, r.data.getDate()]), [['salario', 6], ['ferias', 8], ['decimo', 8]]);
  const { configHolerite } = salvarProjecao(c, e, { perfil }, 2026, 6);
  const dados = { perfil, configHolerite };
  assert.equal(recebimentosCalculados(dados, 2026, 10).some((r) => r.tipo === 'decimo'), false);
  const dez = calcularFolha(entradaDoMes(dados, 2026, 11), dados, 2026, 11);
  assert.equal(dez.decimo.parcela1, 3000);
  assert.equal(dez.decimo.origemParcela1, 'ferias');
});

test('IRRF de 2026: isento até 5.000, redução até 7.350, cheio depois; INSS de cada ano', () => {
  // 6.000: INSS 641,50 (> 607,20); base 5.358,50; tabela 564,86; redução 179,75.
  const d = detalharIRRF({ rendimento: 6000, inss: detalharINSS(6000).valor }, { ano: 2026, mes: 5 });
  perfeito(d.inss, 641.5, 'inss'); perfeito(d.tabela, 564.8575, 'tabela'); perfeito(d.reducao, 179.75, 'redução'); perfeito(d.valor, 385.11, 'irrf');
  assert.equal(detalharIRRF({ rendimento: 7350.01, inss: 0 }, { ano: 2026, mes: 5 }).reducao, 0);
  assert.equal(detalharIRRF({ rendimento: 6000, inss: 0 }, { ano: 2025, mes: 11 }).reducao, 0);
  perfeito(detalharINSS(20000, { ano: 2025 }).valor, 951.62, 'teto 2025');
  perfeito(detalharINSS(20000, { ano: 2026 }).valor, 988.07, 'teto 2026');
  // Pensão e dependentes só trocam o simplificado quando passam dele.
  assert.equal(detalharIRRF({ rendimento: 8000, inss: 500, pensao: 50 }).simplificado, true);
  assert.equal(detalharIRRF({ rendimento: 8000, inss: 500, pensao: 500 }).deducao, 1000);
  // Janeiro de 2027 paga dezembro: INSS pela tabela de 2026.
  assert.equal(calcularFolha(entradaDoMes({ perfil: NOVO }, 2027, 0), { perfil: NOVO }, 2027, 0).det.inss.tabela, 2026);
});

test('bônus: no salário, separado, PLR e sem imposto', () => {
  const perfil = { ...NOVO, salario: '8000' };
  const com = (b) => calcularFolha({ ...entradaDoMes({ perfil }, 2026, 3), bonusVal: 9000, ...b }, { perfil }, 2026, 3);
  const sem = calcularFolha(entradaDoMes({ perfil }, 2026, 3), { perfil }, 2026, 3);
  const junto = com({}), sep = com({ bonusDia: 15 });
  assert.deepEqual(junto.recebimentos.map((r) => r.tipo), ['salario']);
  assert.deepEqual(sep.recebimentos.map((r) => r.tipo), ['salario', 'bonus']);
  perfeito(sep.liquido, junto.liquido, 'separar não muda o total');
  perfeito(sep.liquidoSalario, sem.liquidoSalario, 'o salário fica igual ao de um mês sem bônus');
  const plr = com({ bonusTipo: 'plr', bonusDia: 15 });
  perfeito(linha(plr, 'irrfPLR'), 9000 * 0.075 - 616.08, 'IRRF da PLR');
  perfeito(linha(plr, 'inss'), linha(sem, 'inss'), 'PLR não tem INSS');
  perfeito(com({ bonusTipo: 'livre', bonusDia: 15 }).recebimentos[1].valor, 9000, 'sem imposto');
});

test('valores corrigidos à mão: uma linha ou o que caiu na conta', () => {
  const perfil = { ...NOVO, temVale: 'Sim', salario: '8000' };
  const e = entradaDoMes({ perfil }, 2026, 3);
  const base = calcularFolha(e, { perfil }, 2026, 3);
  const inss = calcularFolha({ ...e, manual: { inss: 900 } }, { perfil }, 2026, 3);
  assert.equal(linha(inss, 'inss'), 900);
  assert.equal(inss.linhas.find((l) => l.id === 'inss').calculado, linha(base, 'inss'));
  assert.ok(linha(inss, 'irrf') > linha(base, 'irrf'), 'o IRRF acompanha o INSS corrigido');
  const liq = { ...e, manual: { liqSalario: 3000, valeCredito: 3100 } };
  const c = calcularFolha(liq, { perfil }, 2026, 3);
  assert.deepEqual(c.recebimentos.map((r) => [r.tipo, r.valor, r.editado]), [['salario', 3000, true], ['vale', 3100, true]]);
  assert.equal(c.liquido, 3000);
  assert.equal(linha(c, 'vale'), 3200, 'o desconto de abril é do vale de março');
  const salvo = salvarProjecao(c, liq, { perfil }, 2026, 3);
  assert.deepEqual(entradaDoMes({ perfil, ...salvo }, 2026, 3).manual, { liqSalario: 3000, valeCredito: 3100 });
  assert.equal(linha(calcularFolha(entradaDoMes({ perfil, ...salvo }, 2026, 4), { perfil, ...salvo }, 2026, 4), 'vale'), 3100, 'maio desconta o vale que caiu em abril');
});

test('sem salvar nada, todo mês tem salário e vale; sem salário, nada', () => {
  const perfil = { ...NOVO, temVale: 'Sim', norte: { pctVale: 30, diaVale: 15, diaSalario: 1 } };
  const r = recebimentosCalculados({ perfil }, 2027, 5);
  assert.deepEqual(r.map((x) => [x.tipo, x.data.getDate()]), [['salario', 1], ['vale', 15]]);
  assert.equal(r[1].valor, 1500);
  assert.deepEqual(recebimentosCalculados({ perfil: { ...perfil, salario: '' } }, 2027, 5), []);
  // Quem entrou em 10/05/2027 recebe o primeiro salário em junho e tem 8/12 de 13º.
  const novo = { ...perfil, norte: { admissao: '2027-05-10' } };
  assert.deepEqual(recebimentosCalculados({ perfil: novo }, 2027, 4), []);
  assert.equal(calcularFolha(entradaDoMes({ perfil: novo }, 2027, 11), { perfil: novo }, 2027, 11).decimo.avos, 8);
});

test('perfil: aumento e descontos fixos valem do mês escolhido em diante', () => {
  const cfg = { '02/2027': { bruto: 5000, convMed: 100, convOdo: 0, fretadoPct: 0 }, '04/2027': { bruto: 5000, convMed: 100, convOdo: 0, fretadoPct: 0 }, '05/2027': { bruto: 5000, convMed: 250, convOdo: 0, fretadoPct: 0 } };
  const campos = aplicarEmDiante({ perfil: NOVO, perfilNorte: {}, configHolerite: cfg }, { bruto: 6000, descontos: comDesconto(descontosDoPerfil(NOVO, cfg, 2027, 2), { id: 'convMed', tipo: 'convMed' }, 130, '2027-04') }, 2027, 3);
  const perfil = { ...NOVO, norte: campos.perfilNorte };
  assert.equal(salarioVigente(perfil, 2027, 2), 5000);
  assert.equal(salarioVigente(perfil, 2027, 3), 6000);
  assert.equal(campos.configHolerite['02/2027'].bruto, 5000);
  assert.deepEqual([campos.configHolerite['04/2027'].bruto, campos.configHolerite['04/2027'].convMed], [6000, 130]);
  assert.equal(campos.configHolerite['05/2027'].convMed, 250, 'o que foi editado no mês fica');
  assert.equal(entradaDoMes({ perfil, configHolerite: campos.configHolerite }, 2027, 8).convMed, 130);
  const t = salvarTrabalho({ nome: 'M', regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', salario: 7000, horas: 220, dependentes: 1, pctVale: 40, diaVale: 20, diaSalario: 0 }, { perfil, perfilNorte: campos.perfilNorte, configHolerite: campos.configHolerite }, '2027-06');
  assert.deepEqual(t.perfilNorte.reajustes.map((r) => [r.desde, r.valor]), [['0000-01', 5000], ['2027-04', 6000], ['2027-06', 7000]]);
  assert.equal(t.perfil.salario, '7000');
});

test('jornada: a hora passa a dividir por 210 em dez/2026 e por 200 em dez/2027', () => {
  assert.deepEqual([[2026, 10], [2026, 11], [2027, 10], [2027, 11]].map(([a, m]) => horasNoMes('220', a, m)), [220, 210, 210, 200]);
  assert.equal(horasNoMes('180', 2027, 5), 180, 'contrato menor fica');
  // O holerite de janeiro/2027 paga dezembro: 10 h a 50% de um salário de 4.200.
  const perfil = { ...NOVO, salario: '4200' };
  const c = calcularFolha({ ...entradaDoMes({ perfil }, 2027, 0), ext50: 10 }, { perfil }, 2027, 0);
  assert.equal(linha(c, 'ext50'), 300);
});

test('adicionais: noturno com hora reduzida, periculosidade e insalubridade', () => {
  assert.equal(horasNoturnasPorDia({ entrada: '22:00', saida: '05:00' }), 8);
  assert.equal(horasNoturnasPorDia({ entrada: '08:00', saida: '17:00' }), 0);
  assert.ok(Math.abs(horasNoturnasPorDia({ entrada: '22:00', saida: '06:00', intervalo: 60 }) - 8) < 1e-9, 'passou das 5h, a prorrogação conta');
  assert.ok(Math.abs(horasNoturnasPorDia({ entrada: '14:00', saida: '23:00' }) - 60 / 52.5) < 1e-9);
  const perfil = { ...NOVO, salario: '4200', temVale: 'Não', norte: { adicionais: { periculosidade: true, insalubridade: 40 }, dsr: 'sexto' } };
  const c = calcularFolha({ ...entradaDoMes({ perfil }, 2027, 1), ext50: 6 }, { perfil }, 2027, 1);
  assert.equal(linha(c, 'periculosidade'), 1260);
  assert.equal(linha(c, 'insalubridade'), undefined, 'não soma com a periculosidade');
  assert.equal(linha(c, 'ext50'), 234, 'a hora extra inclui a periculosidade (Súmula 132)');
  assert.equal(linha(c, 'dsr'), 39, 'um sexto');
  const ins = { ...perfil, norte: { adicionais: { insalubridade: 20 } } };
  assert.equal(linha(calcularFolha(entradaDoMes({ perfil: ins }, 2026, 6), { perfil: ins }, 2026, 6), 'insalubridade'), 324.2);
});

test('vale: valor fixo e a regra dos 15 dias no mês das férias', () => {
  const p = (norte) => ({ ...NOVO, temVale: 'Sim', norte });
  assert.equal(valorDoVale(p({ tipoVale: 'valor', valorVale: 900 }), 5000, 30), 900);
  assert.equal(valorDoVale(p({}), 5000, 14), 0);
  assert.equal(valorDoVale(p({ valeFerias: 'proporcional' }), 6000, 15), 1200);
  assert.equal(valorDoVale(p({ valeFerias: 'proporcional' }), 6000, 10), 800);
});

test('desconto: reajusta e encerra sem mexer no que passou', () => {
  let d = comDesconto([], { id: 'a', tipo: 'outro', nome: 'Academia' }, 90, '2027-01');
  d = comDesconto(d, d[0], 110, '2027-06');
  d = comDesconto(d, d[0], 0, '2027-09');
  const em = (mes) => fixosDoPerfil({ norte: { descontos: d } }, {}, 2027, mes).descontos[0]?.valor ?? 0;
  assert.deepEqual([em(0), em(4), em(5), em(7), em(8)], [90, 90, 110, 110, 0]);
  assert.equal(fixosDoPerfil({ norte: { descontos: d } }, {}, 2026, 11).descontos.length, 0);
});

test('desconto: começa num mês que já passou, e encerrar antes dele o tira de vez', () => {
  let d = comDesconto([], { id: 'convMed', tipo: 'convMed' }, 200, '2026-12');
  d = comDesconto(d, d[0], 150, '2026-09');
  const em = (mes) => fixosDoPerfil({ norte: { descontos: d } }, {}, 2026, mes).convMed;
  assert.deepEqual([em(7), em(8), em(10), em(11)], [0, 150, 150, 200]);
  d = comDesconto(d, d[0], 0, '2026-10');
  assert.deepEqual([em(8), em(9), em(11)], [150, 0, 0]);
});

test('férias do ano somam os dias vendidos', () => {
  const cfg = { '01/2027': { temFerias: true, diasFerias: 15, feriasVendidos: 5 }, '07/2027': { temFerias: true, diasFerias: 10 }, '01/2028': { temFerias: true, diasFerias: 30 } };
  assert.equal(feriasNoAno(cfg, 2027), 30);
  assert.equal(feriasNoAno(cfg, 2027, 6), 20);
});
