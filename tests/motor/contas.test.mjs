import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { carregarLegado } from '../legado.mjs';
import { salvarConta, reordenarContas, ajusteDeConta, podeApagarConta } from '../../app/js/motor/contas.js';
import { saldoDaConta } from '../../app/js/motor/saldos.js';

const ler = (c) => readFileSync(new URL(`../../${c}`, import.meta.url), 'utf8');
const contasJs = ler('tests/legado/js/features/contas.js');
const ajusteJs = ler('tests/legado/js/features/ajuste-saldo.js');
const categoriasJs = ler('tests/legado/js/core/categorias.js');
const ID = 1765550000000;
const json = (x) => JSON.parse(JSON.stringify(x));

function bloco(fonte, marcador) {
  const i = fonte.indexOf(marcador);
  let j = fonte.indexOf('{', i + marcador.length - 1), nivel = 0;
  const ini = j;
  for (; j < fonte.length; j++) { if (fonte[j] === '{') nivel++; else if (fonte[j] === '}' && --nivel === 0) break; }
  return fonte.slice(ini, j + 1);
}
const CONTAS = () => [
  { id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 9000, ordem: 0 },
  { id: 'c_padrao', nome: 'Carteira', saldoInicial: 148.18, ordem: 1 },
];
function legado(campos, extra = {}) {
  const el = {};
  const pegar = (id) => (el[id] ||= { value: '', checked: false, textContent: '', classList: { add() {}, remove() {}, toggle() {} }, focus() {} });
  Object.entries(campos).forEach(([k, v]) => { if (typeof v === 'boolean') pegar(k).checked = v; else pegar(k).value = v; });
  const salvos = [];
  const ctx = carregarLegado({
    contasGlobais: CONTAS(), document: { getElementById: pegar },
    salvarContaFirestore: (c) => salvos.push(c), salvarDespesaFirestore: (d) => salvos.push(d),
    renderListaContasModal() {}, voltarParaListaContas() {}, atualizarTabela() {}, fecharModalAjuste() {}, syncToFirebase() {},
    formatMoeda: String, cacheSaldoAcumulado: {}, ...extra,
  });
  ctx.window.mostrarAviso = () => {};
  ctx.window.obterSaldoContaReal = (id) => ctx.__.calcularSaldoConta(id);
  vm.runInContext(`Date.now = () => ${ID};\n${categoriasJs.slice(categoriasJs.indexOf('const BANCOS'), categoriasJs.indexOf('};', categoriasJs.indexOf('const BANCOS')) + 2)}`, ctx);
  return { ctx, salvos };
}

test('criar e editar conta: mesmo documento do app atual', () => {
  for (const [nome, editando, campos] of [
    ['nova com nome', null, { contaEditBanco: 'nubank', contaEditNome: ' Roxinho ', contaEditSaldo: '1.200,50' }],
    ['nova sem nome usa o do banco', null, { contaEditBanco: 'inter', contaEditNome: '', contaEditSaldo: '' }],
    ['editar', 'conta_1', { contaEditBanco: 'itau', contaEditNome: 'Itaú PJ', contaEditSaldo: '10,00' }],
  ]) {
    const { ctx, salvos } = legado(campos, { editandoContaId: editando });
    vm.runInContext(`(${'function()'} ${bloco(contasJs, 'window.salvarEdicaoConta = function() {')})();`, ctx);
    const valor = campos.contaEditSaldo ? Number(campos.contaEditSaldo.replace(/\./g, '').replace(',', '.')) : 0;
    const r = salvarConta({ id: editando, nome: campos.contaEditNome, banco: campos.contaEditBanco, saldoInicial: valor }, CONTAS(), { agora: ID });
    assert.deepEqual(json(r.doc), json(salvos[0]), nome);
  }
});

test('reordenar grava ordem = posição', () => {
  const r = reordenarContas([CONTAS()[1], CONTAS()[0]]);
  assert.deepEqual(r.map((c) => [c.id, c.ordem]), [['c_padrao', 0], ['conta_1', 1]]);
  assert.equal(podeApagarConta([CONTAS()[0]]) !== null, true);
  assert.equal(podeApagarConta(CONTAS()), null);
});

test('reajuste de saldo da conta: mesmo lançamento do app atual e saldo final certo', () => {
  const lancs = [{ id: 1, valor: '100.00', natureza: 'Despesa', contaId: 'conta_1', pago: true, vencimento: '01/12/2026' }];
  for (const [nome, campos, sinalNeg, oculto] of [
    ['subir saldo', { inputAjusteBase: '9.500,00', inputAjusteDesc: '' }, false, true],
    ['descer saldo com motivo', { inputAjusteBase: '8.000,00', inputAjusteDesc: 'Tarifa' }, false, false],
    ['saldo negativo', { inputAjusteBase: '50,00', inputAjusteDesc: '' }, true, true],
  ]) {
    const hoje = new Date();
    const { ctx, salvos } = legado({ ...campos, chkAjusteOculto: oculto }, { bancoDeDados: structuredClone(lancs), alvoAjusteAtual: 'Conta|conta_1', isAjusteNegativo: sinalNeg, dataFiltro: new Date(hoje.getFullYear(), hoje.getMonth(), 1) });
    vm.runInContext(`(function() ${bloco(ajusteJs, "getElementById('btnSalvarAjuste').addEventListener('click', function() {")})();`, ctx);
    const conta = CONTAS()[0];
    const atual = saldoDaConta(conta, lancs);
    const alvo = (sinalNeg ? -1 : 1) * Number(campos.inputAjusteBase.replace(/\./g, '').replace(',', '.'));
    const doc = ajusteDeConta({ contaId: 'conta_1', saldoAtual: atual, novoSaldo: alvo, descricao: campos.inputAjusteDesc, oculto, ano: hoje.getFullYear(), mes: hoje.getMonth(), hoje, idBase: ID, carimbo: ctx.getTimestampAtual() });
    assert.deepEqual(json(doc), json(salvos[0]), nome);
    assert.equal(saldoDaConta(conta, [...lancs, doc]), alvo, `${nome}: saldo final`);
  }
});
