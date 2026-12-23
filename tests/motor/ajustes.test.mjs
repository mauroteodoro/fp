// Compara salvar perfil e categorias do Norte com o código do app atual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarLegado, extrair } from '../legado.mjs';
import { salvarPerfil, salvarCategoria } from '../../app/js/motor/ajustes.js';

const raiz = new URL('../../', import.meta.url);
const perfilJs = readFileSync(new URL('tests/legado/js/features/perfil.js', raiz), 'utf8');
const ferias = readFileSync(new URL('tests/legado/js/features/ferias.js', raiz), 'utf8');

function corpo(fonte, marcador) {
  const i = fonte.indexOf(marcador);
  let j = fonte.indexOf('{', i + marcador.length - 1), nivel = 0;
  const ini = j;
  for (; j < fonte.length; j++) {
    if (fonte[j] === '{') nivel++;
    else if (fonte[j] === '}' && --nivel === 0) break;
  }
  return fonte.slice(ini, j + 1);
}

function legado(campos, { perfil, configHolerite, saldoBaseMensal, ano, mes }) {
  const el = {};
  const pegar = (id) => (el[id] ||= { value: '', classList: { contains: () => false, add() {}, remove() {} } });
  Object.entries(campos).forEach(([k, v]) => { pegar(k).value = v; });
  const ctx = carregarLegado({
    meuPerfil: structuredClone(perfil), configHoleriteGlobal: structuredClone(configHolerite), saldoBaseMensalGlobal: structuredClone(saldoBaseMensal),
    dataFiltro: new Date(ano, mes, 1), document: { getElementById: pegar }, cacheSaldoAcumulado: {},
    syncToFirebase() {}, aplicarPerfilVisual() {}, atualizarTabela() {}, carregarOuCalcularFolha() {}, setTimeout() {},
  });
  ctx.window.mostrarAviso = () => {}; ctx.window.fecharModalPerfil = () => {};
  vm.runInContext([
    extrair(ferias, 'function getDiasTrabalhadosDoMes'),
    extrair(perfilJs, 'function migrarProjecoesPorVale'),
    `(function() ${corpo(perfilJs, "document.getElementById('btnSalvarPerfil').addEventListener('click', () => {")})();`,
  ].join('\n'), ctx);
  return { perfil: ctx.meuPerfil, configHolerite: ctx.configHoleriteGlobal, saldoBaseMensal: ctx.saldoBaseMensalGlobal };
}

const PERFIL = { nome: 'Mauro', regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', salario: '7800', horas: '220', dependentes: '0', email: 'x@y', foto: 'f' };
const CFG = {
  '10/2026': { bruto: 7600, salarioLiquido: 3000, valeAdiantamento: 2900, valeDescontado: 2900 },
  '11/2026': { bruto: 7800, salarioLiquido: 3100, valeAdiantamento: 3040, valeDescontado: 3040, temFerias: true, diasFerias: 20, diaInicioFerias: 20, diasTrabalhadosNoMes: 19 },
  '12/2026': { bruto: 7800, salarioLiquido: 4250.4, valeAdiantamento: 2400, valor13: 3100 },
  '01/2027': { bruto: 7800, salarioLiquido: 4250.4, valeAdiantamento: 2400 },
};
const BASE = { '12/2026': { salario: 4250.4, vale: 2400, valor13: 3100 }, '02/2027': { salario: 10, vale: 5 } };

const casos = [
  ['só o nome', { perfilNome: 'Mauro T.', perfilSalario: '7.800,00' }],
  ['salário novo vale para os meses seguintes', { perfilNome: 'Mauro', perfilSalario: '8.250,00' }],
  ['tira o vale', { perfilNome: 'Mauro', perfilSalario: '7.800,00', perfilTemVale: 'Não' }],
  ['volta o vale', { perfilNome: 'Mauro', perfilSalario: '7.800,00', perfilTemVale: 'Sim' }, { ...PERFIL, temVale: 'Não' }],
  ['vira PJ', { perfilNome: 'Mauro', perfilSalario: '15.000,00', perfilRegime: 'PJ', perfilTemVale: 'Não', perfilCidade: 'Sorocaba - SP' }],
];
for (const [nome, c, perfil = PERFIL] of casos) {
  test(`perfil: ${nome}`, () => {
    const campos = { perfilRegime: 'CLT', perfilTemVale: 'Sim', perfilCidade: 'Iperó - SP', perfilHoras: '220', perfilDependentes: '1', ...c };
    const ctx = { perfil, configHolerite: CFG, saldoBaseMensal: BASE, ano: 2026, mes: 11 };
    const velho = JSON.parse(JSON.stringify(legado(campos, ctx)));
    const novo = salvarPerfil({ nome: campos.perfilNome, regime: campos.perfilRegime, temVale: campos.perfilTemVale, cidade: campos.perfilCidade, salario: campos.perfilSalario, horas: campos.perfilHoras, dependentes: campos.perfilDependentes }, ctx, 2026, 11);
    assert.deepEqual(novo.perfil, velho.perfil);
    assert.deepEqual(JSON.parse(JSON.stringify(novo.configHolerite)), velho.configHolerite);
    assert.deepEqual(novo.saldoBaseMensal, velho.saldoBaseMensal);
    assert.deepEqual(CFG['12/2026'].salarioLiquido, 4250.4, 'não mexe no original');
  });
}

test('categoria: nova, edição e validação', () => {
  const cats = [{ id: 'c1', nome: 'Moradia', icon: 'home', subcategorias: ['Aluguel'] }];
  assert.deepEqual(salvarCategoria({ nome: ' Pets ', subcategorias: ['Ração', ' ', 'Ração', 'Vet'] }, cats, { agora: 5 }).doc, { id: 'c_5', nome: 'Pets', icon: 'tag', subcategorias: ['Ração', 'Vet'] });
  assert.deepEqual(salvarCategoria({ id: 'c1', nome: 'Casa', subcategorias: ['Aluguel', 'Luz'] }, cats).doc, { id: 'c1', nome: 'Casa', icon: 'home', subcategorias: ['Aluguel', 'Luz'] });
  assert.ok(salvarCategoria({ nome: '' }, cats).erro);
  assert.ok(salvarCategoria({ nome: 'moradia' }, cats).erro);
});
