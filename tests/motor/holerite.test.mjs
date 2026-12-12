// Compara o simulador de holerite do Norte com o do app atual
// (calcularMotorFolha + "Salvar Projeção"), rodando o código antigo com um DOM de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarLegado, extrair } from '../legado.mjs';
import { calcularFolha, salvarProjecao, entradaDoMes, diasTrabalhadosDoMes, motivoDoVale } from '../../app/js/motor/holerite.js';

const raiz = new URL('../../', import.meta.url);
const ferias = readFileSync(new URL('js/features/ferias.js', raiz), 'utf8');
const holerite = readFileSync(new URL('js/features/holerite.js', raiz), 'utf8');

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
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) < 0.0001, `${caminho}: ${a} ≠ ${b}`);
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
const FERIAS_NOV = { '11/2026': { bruto: 8500, temFerias: true, diasFerias: 20, diaInicioFerias: 20, diasTrabalhadosNoMes: 11, salarioLiquido: 6000, valeAdiantamento: 3400 } };

const casos = [
  ['mês comum com vale', { mes: 5, campos: {} }],
  ['horas extras, bônus e descontos', { mes: 2, campos: { holExt50: '10', holExt100: '4,5', holBonusNome: 'PLR', holBonusVal: '1.200,00', holDescNome1: 'Falta', holDescVal1: '150,00', holDescNome3: 'Farmácia', holDescVal3: '80,40' } }],
  ['novembro: 1ª parcela do 13º', { mes: 10, campos: {} }],
  ['dezembro: 2ª parcela com impostos', { mes: 11, campos: {}, configHolerite: FERIAS_NOV }],
  ['férias no mês (começam dia 7)', { mes: 6, campos: { checkFerias: true, holDiasFerias: '30', holDiaInicioFerias: '7' } }],
  ['férias de 15 dias no começo', { mes: 1, campos: { checkFerias: true, holDiasFerias: '15', holDiaInicioFerias: '1' } }],
  ['sem vale', { mes: 4, campos: {}, perfil: { ...CLT, temVale: 'Não' } }],
  ['salário baixo (isento)', { mes: 3, campos: { holBruto: '2.400,00', holFretadoPct: '' } }],
  ['PJ', { mes: 8, campos: { holBruto: '15.000,00', holBonusNome: 'Projeto', holBonusVal: '2.000,00', holDespesasPJ: '3.100,00' }, perfil: { ...CLT, regime: 'PJ' } }],
  ['projeção já salva (atualiza)', { mes: 11, campos: { holBruto: '9.000,00' }, configHolerite: { '12/2026': { bruto: 8500, salarioLiquido: 7000, valeAdiantamento: 3400 } }, saldoBaseMensal: { '12/2026': { vale: 3400, salario: 7000, overrideSalario: 123 } } }],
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
    assert.equal(String(calc.proventos), velho.totP);
    assert.equal(String(calc.descontos), velho.totD);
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
