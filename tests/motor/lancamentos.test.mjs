// Compara criar/editar/apagar/encerrar e transferências do Norte com o código
// do app atual, rodando os handlers antigos com um DOM de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarLegado } from '../legado.mjs';
import {
  criarLancamento, converterLancamento, editarLancamento, apagarLancamento, encerrarFixa, reativarFixa, criarTransferencia, TERCEIRO,
} from '../../app/js/motor/lancamentos.js';

const raiz = new URL('../../', import.meta.url);
const ler = (c) => readFileSync(new URL(c, raiz), 'utf8');
const crud = ler('tests/legado/js/features/extrato-crud.js');
const extratoJs = ler('tests/legado/js/features/extrato.js');
const transf = ler('tests/legado/js/features/transferencias.js');

function bloco(fonte, marcador) {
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
const funcao = (fonte, nome) => { const t = fonte.slice(fonte.indexOf(`function ${nome}(`)); return t.slice(0, t.indexOf('{')) + bloco(t, `function ${nome}(`); };

const ID = 1765550000000;
const PERFIL = { cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Sim' };
const CONTAS = [{ id: 'conta_1', nome: 'Itaú' }, { id: 'conta_2', nome: 'Nubank' }, { id: 'c_padrao', nome: 'Carteira' }];

/** Contexto do app antigo com campos de formulário falsos. */
function legado(campos = {}, extra = {}) {
  const el = {};
  const pegar = (id) => (el[id] ||= { value: '', checked: false, classList: { add() {}, remove() {}, contains: () => true, toggle() {} } });
  Object.entries(campos).forEach(([k, v]) => { const e = pegar(k); if (typeof v === 'boolean') e.checked = v; else e.value = v; });
  const avisos = [];
  const ctx = carregarLegado({
    meuPerfil: PERFIL, contasGlobais: CONTAS,
    document: { getElementById: pegar, querySelector: (s) => (s.includes('Escopo') ? { value: extra.escopo || 'unica' } : null) },
    formatMoeda: String, resetarFormularioLancamento() {}, fecharModalLancamento() {}, atualizarTabela() {},
    apagarDespesaFirestore: (id) => avisos.push(['apagou', id]),
    anexoAtualBase64: null, anexoEditBase64: extra.anexo ?? null, transferenciaSendoEditada: null,
    renderizarCarrosselContas: undefined, renderTabelaContasTela: undefined,
    ...extra.ctx,
  });
  Object.entries({ inputValorForm: 'valor', inputDescricaoForm: 'descricao', inputCategoria: 'categoria', inputSubcategoria: 'subcategoria',
    inputTipoCompra: 'tipoCompra', inputVencimento: 'vencimento', inputDataCompra: 'dataCompra', inputObservacao: 'observacao',
    inputParcelas: 'qtdParcelas', inputParcAtual: 'parcAtual' }).forEach(([g, id]) => { ctx[g] = pegar(id); });
  ctx.window.mostrarAviso = (m, t) => avisos.push([t, m]);
  ctx.window.fecharModalApagar = () => {}; ctx.window.fecharModalEdicao = () => {}; ctx.window.fecharModalTransferencia = () => {};
  ctx.window.TRANSF_TERCEIRO = '__TERCEIRO__';
  ctx.__avisos = avisos;
  return { ctx, pegar };
}
const rodar = (ctx, codigo) => {
  const vm = globalThis.__vm;
  vm.runInContext(`Date.now = () => ${ID}; Math.random = () => 0.5;\n${codigo}`, ctx);
};
const json = (x) => JSON.parse(JSON.stringify(x));

test.before(async () => { globalThis.__vm = (await import('node:vm')).default; });

const CAMPOS_BASE = {
  descricao: 'Mercado', valor: '300,00', dataCompra: '05/12/2026', categoria: 'Alimentação', subcategoria: 'Supermercado',
  observacao: 'obs', contaSelecionada: 'conta_2', origemManual: 'Auto', naturezaLancamento: 'Despesa',
};
const casosCriar = [
  ['à vista pendente', { tipoCompra: 'À Vista', vencimento: '10/12/2026' }],
  ['à vista paga', { tipoCompra: 'À Vista', vencimento: '', chkEfetivada: true, dataEfetivacaoNovo: '06/12/2026' }],
  ['receita compõe', { tipoCompra: 'À Vista', vencimento: '20/12/2026', naturezaLancamento: 'Receita', chkCompoeSaldo: true, origemManual: 'Vale' }],
  ['fixa paga', { tipoCompra: 'Recorrente', vencimento: '31/12/2026', chkEfetivada: true }],
  ['parcelado total 3x', { tipoCompra: 'A Prazo', vencimento: '31/12/2026', qtdParcelas: '3', parcAtual: '1', periodicidadeParcelamento: 'Mensal', tipoValorParcelado: 'total', valor: '100,00', chkEfetivada: true }],
  ['parcelado por parcela a partir da 4ª', { tipoCompra: 'A Prazo', vencimento: '15/12/2026', qtdParcelas: '6', parcAtual: '4', periodicidadeParcelamento: 'Trimestral', tipoValorParcelado: 'parcela', valor: '89,90' }],
  ['parcelado semanal', { tipoCompra: 'A Prazo', vencimento: '28/12/2026', qtdParcelas: '4', parcAtual: '1', periodicidadeParcelamento: 'Semanal', tipoValorParcelado: 'total', valor: '1.000,00' }],
  ['erro: vencimento antes da compra', { tipoCompra: 'À Vista', vencimento: '01/12/2026' }],
  ['erro: sem categoria', { tipoCompra: 'À Vista', vencimento: '10/12/2026', categoria: '' }],
];
const paraForm = (c) => ({
  natureza: c.naturezaLancamento, descricao: c.descricao, valor: Number(c.valor.replace(/\./g, '').replace(',', '.')),
  categoria: c.categoria, subcategoria: c.subcategoria, contaId: c.contaSelecionada, tipo: c.tipoCompra,
  dataLancamento: c.dataCompra, vencimento: c.vencimento, parcelas: c.qtdParcelas, parcelaAtual: c.parcAtual,
  periodicidade: c.periodicidadeParcelamento, tipoValor: c.tipoValorParcelado, pago: !!c.chkEfetivada,
  dataEfetivacao: c.dataEfetivacaoNovo, observacao: c.observacao, origemManual: c.origemManual, compoeResumo: !!c.chkCompoeSaldo,
});

test('criar lançamento: mesmos documentos que o app atual', () => {
  let comparados = 0;
  for (const [nome, c] of casosCriar) {
    const campos = { ...CAMPOS_BASE, ...c };
    const { ctx } = legado(campos);
    rodar(ctx, `${funcao(crud, 'calcularDataParcela')}\n(function() ${bloco(crud, "btnLancar.addEventListener('click', function() {")})();`);
    const r = criarLancamento(paraForm(campos), { perfil: PERFIL, idBase: ID, carimbo: ctx.getTimestampAtual() });
    const erroLegado = ctx.__avisos.find((a) => a[0] === 'erro');
    if (erroLegado) { assert.ok(r.erro, `${nome}: Norte devia recusar (${erroLegado[1]})`); continue; }
    assert.ok(!r.erro, `${nome}: ${r.erro}`);
    assert.deepEqual(json(r.docs), json(ctx.bancoDeDados), nome);
    comparados++;
  }
  assert.equal(comparados, 7);
});

const BANCO = () => [
  { id: 1, transacaoId: 1, descricao: 'Luz', descricaoOriginal: 'Luz', valor: '100.00', natureza: 'Despesa', tipo: 'À Vista', categoria: 'Moradia', subcategoria: 'Energia', contaId: 'conta_1', dataLancamento: '01/12/2026', vencimento: '10/12/2026', vencimentoOriginal: '10/12/2026', pago: false, anexo: 'https://x/a.jpg' },
  { id: 2, transacaoId: 2, descricao: 'Aluguel', valor: '1450.00', natureza: 'Despesa', tipo: 'Recorrente', categoria: 'Moradia', contaId: 'conta_1', dataLancamento: '01/10/2026', isRecorrente: true, vencimentoOriginal: '15/10/2026', vencimento: '', pagamentos: { 202610: 'x' }, mesesOcultos: [] },
  ...[1, 2, 3, 4].map((p) => ({ id: 10 + p, transacaoId: 10, descricao: 'TV', valor: p === 4 ? '250.03' : '250.00', natureza: 'Despesa', tipo: 'A Prazo', categoria: 'Compras', contaId: 'conta_2', dataLancamento: '20/11/2026', totalParcelas: 4, parcelaAtual: p, vencimento: ['05/11/2026', '05/12/2026', '05/01/2027', '05/02/2027'][p - 1], vencimentoOriginal: '05/11/2026', pago: p === 1 })),
  { id: 20, transacaoId: 20, descricao: 'Freela', valor: '800.00', natureza: 'Receita', tipo: 'Receita', categoria: 'Renda Extra', contaId: 'conta_1', dataLancamento: '01/12/2026', vencimento: '17/12/2026', vencimentoOriginal: '17/12/2026', compoeResumo: false },
  { id: 30, transacaoId: 30, transferenciaId: 't1', isTransferencia: true, descricao: 'Itaú → Nubank', valor: '50.00', natureza: 'Despesa', vencimento: '05/12/2026' },
  { id: 31, transacaoId: 31, transferenciaId: 't1', isTransferencia: true, descricao: 'Itaú → Nubank', valor: '50.00', natureza: 'Receita', vencimento: '05/12/2026', ocultoExtrato: true },
];

const casosEditar = [
  ['avulsa', 1, 'unica', { editVencimento: '12/12/2026', editValor: '110,50' }],
  ['fixa muda o dia', 2, 'unica', { editVencimento: '20/12/2026' }],
  ['parcela só esta', 12, 'unica', { editVencimento: '08/12/2026', editValor: '260,00' }],
  ['parcela e seguintes, mesmo valor', 12, 'todas', { editVencimento: '31/12/2026', editValor: '250,00' }],
  ['parcela e seguintes, valor novo', 12, 'todas', { editVencimento: '10/12/2026', editValor: '199,99', editOrigemManual: 'Vale' }],
  ['receita compõe', 20, 'unica', { editVencimento: '17/12/2026', chkEditCompoeSaldo: true }],
  ['erro: parcela fora do mês', 12, 'unica', { editVencimento: '10/01/2027' }],
];

test('editar lançamento: mesmos documentos que o app atual', () => {
  let comparados = 0;
  for (const [nome, id, escopo, c] of casosEditar) {
    const banco = BANCO();
    const item = banco.find((d) => d.id === id);
    const campos = {
      editDescricao: 'Novo nome', editValor: '100,00', editDataCompra: item.dataLancamento, editCategoria: 'Casa', editSubcategoria: 'Reforma',
      editObservacao: 'nota', editDataEfetivacao: '', editOrigemManual: 'Auto', editContaSelecionada: 'c_padrao', chkEditCompoeSaldo: false, ...c,
    };
    const { ctx } = legado(campos, { escopo, anexo: item.anexo, ctx: { bancoDeDados: banco, itemSendoEditado: item, dataFiltro: new Date(2026, 11, 1) } });
    rodar(ctx, `${funcao(crud, 'calcularDataParcela')}\n${funcao(crud, 'obterPeriodicidadeParcelamento')}\n${funcao(extratoJs, 'formatarDataComparacao')}\n(function() ${bloco(crud, "getElementById('btnSalvarEdicao').addEventListener('click', function() {")})();`);
    const f = {
      descricao: campos.editDescricao, valor: Number(campos.editValor.replace(/\./g, '').replace(',', '.')), dataLancamento: campos.editDataCompra,
      vencimento: campos.editVencimento, categoria: campos.editCategoria, subcategoria: campos.editSubcategoria, observacao: campos.editObservacao,
      dataEfetivacao: campos.editDataEfetivacao, origemManual: campos.editOrigemManual, contaId: campos.editContaSelecionada, compoeResumo: campos.chkEditCompoeSaldo,
    };
    const r = editarLancamento(BANCO().find((d) => d.id === id), BANCO(), f, { escopo: escopo === 'todas' ? 'seguintes' : 'unica', ano: 2026, mes: 11, perfil: PERFIL });
    const erroLegado = ctx.__avisos.find((a) => a[0] === 'erro');
    if (erroLegado) { assert.ok(r.erro, `${nome}: Norte devia recusar`); continue; }
    assert.ok(!r.erro, `${nome}: ${r.erro}`);
    const novo = BANCO().map((d) => r.docs.find((x) => x.id === d.id) || d);
    // diferença de propósito: a data do pagamento é só da parcela editada (o antigo carimbava todas)
    const semOutras = (l) => l.map((d) => (d.id === id ? d : { ...d, dataEfetivacao: undefined }));
    assert.deepEqual(json(semOutras(novo)), json(semOutras(ctx.bancoDeDados)), nome);
    comparados++;
  }
  assert.equal(comparados, 6);
});

test('apagar: mesmos efeitos que o app atual', () => {
  for (const [nome, id, escopo] of [['avulsa', 1, 'todas'], ['fixa só este mês', 2, 'unica'], ['fixa inteira', 2, 'todas'], ['só esta parcela', 12, 'unica'], ['compra inteira', 12, 'todas'], ['transferência', 30, 'unica']]) {
    const banco = BANCO();
    const { ctx } = legado({}, { escopo, ctx: { bancoDeDados: banco, itemSendoApagado: banco.find((d) => d.id === id), dataFiltro: new Date(2026, 11, 1) } });
    rodar(ctx, `(function() ${bloco(crud, "getElementById('btnConfirmarApagar').addEventListener('click', function() {")})();`);
    const r = apagarLancamento(BANCO().find((d) => d.id === id), BANCO(), { escopo, ano: 2026, mes: 11 });
    const novo = BANCO().filter((d) => !r.apagar.includes(d.id)).map((d) => r.docs.find((x) => x.id === d.id) || d);
    assert.deepEqual(json(novo), json(ctx.bancoDeDados), nome);
    assert.deepEqual([...r.apagar].sort(), ctx.__avisos.filter((a) => a[0] === 'apagou').map((a) => a[1]).sort(), `${nome}: ids apagados`);
  }
});

test('encerrar e reativar fixa', () => {
  const [enc] = encerrarFixa(BANCO()[1], BANCO(), { ano: 2026, mes: 11 });
  assert.equal(enc.encerradoEm, 202701);
  const [re] = reativarFixa(enc, [enc]);
  assert.equal(re.encerradoEm, null);
});

test('transferências: mesmos documentos que o app atual', () => {
  const casos = [
    ['entre contas', { transfContaOrigem: 'conta_1', transfContaDestino: 'conta_2', chkTransfEfetivada: true }],
    ['para terceiro', { transfContaOrigem: 'conta_1', transfContaDestino: '__TERCEIRO__', transfDestinoTerceiroNome: 'João', transfOrigemManual: 'Vale' }],
    ['de terceiro', { transfContaOrigem: '__TERCEIRO__', transfOrigemTerceiroNome: 'Ana', transfContaDestino: 'c_padrao', chkTransfEfetivada: true, transfDataEfetivacao: '08/12/2026' }],
    ['erro: mesma conta', { transfContaOrigem: 'conta_1', transfContaDestino: 'conta_1' }],
  ];
  for (const [nome, c] of casos) {
    const campos = { transfValor: '1.234,56', transfData: '07/12/2026', transfObservacao: ' pix ', transfOrigemManual: 'Auto', ...c };
    const { ctx } = legado(campos, { ctx: { bancoDeDados: [] } });
    rodar(ctx, `${bloco(transf, 'window.salvarTransferencia = function() {').replace(/^\{/, 'window.salvarTransferencia = function() {')}; window.salvarTransferencia();`);
    const r = criarTransferencia({
      origemId: campos.transfContaOrigem, destinoId: campos.transfContaDestino === '__TERCEIRO__' ? TERCEIRO : campos.transfContaDestino,
      terceiroNome: campos.transfDestinoTerceiroNome || campos.transfOrigemTerceiroNome, valor: 1234.56, data: campos.transfData,
      dataEfetivacao: campos.transfDataEfetivacao, pago: !!campos.chkTransfEfetivada, observacao: campos.transfObservacao, origemManual: campos.transfOrigemManual,
    }, { contas: CONTAS, perfil: PERFIL, idBase: ID, transId: `trf_${ID}_500`, carimbo: ctx.getTimestampAtual() });
    const erroLegado = ctx.__avisos.find((a) => a[0] === 'erro');
    if (erroLegado) { assert.ok(r.erro, `${nome}: Norte devia recusar`); continue; }
    assert.ok(!r.erro, `${nome}: ${r.erro}`);
    assert.deepEqual(json(r.docs), json(ctx.bancoDeDados), nome);
  }
});

const novo = { natureza: 'Despesa', descricao: 'Geladeira', valor: 75, categoria: 'Casa', contaId: 'conta_1', tipo: 'A Prazo', tipoValor: 'parcela', parcelas: 48,
  dataLancamento: '10/04/2026', vencimento: '10/04/2026' };

test('parcelas já pagas são marcadas uma a uma, com o vencimento como data do pagamento', () => {
  const r = criarLancamento({ ...novo, pagas: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, { hoje: new Date(2026, 11, 21) });
  assert.equal(r.docs.filter((d) => d.pago).length, 9);
  assert.equal(r.docs[8].dataEfetivacao, '10/12/2026');
  assert.equal(r.docs[9].vencimento, '10/01/2027');
  assert.equal(r.docs[9].pago, false);
});

test('"já paguei" começando na parcela 10 paga a 10, e não a deixa atrasada', () => {
  const r = criarLancamento({ ...novo, parcelaAtual: 10, vencimento: '10/12/2026', pago: true }, {});
  assert.deepEqual(r.docs.slice(0, 2).map((d) => [d.parcelaAtual, d.pago]), [[10, true], [11, false]]);
});

test('editar todas as parcelas muda as anteriores, e a data do pagamento só a editada', () => {
  const docs = criarLancamento({ ...novo, parcelas: 3, dataLancamento: '10/11/2026', vencimento: '10/11/2026', pagas: [1] }, { idBase: 500 }).docs;
  const r = editarLancamento(docs[1], docs, { ...novo, descricao: 'Freezer', valor: 80, dataLancamento: '10/11/2026', vencimento: '10/12/2026' }, { escopo: 'todas', ano: 2026, mes: 11 });
  assert.deepEqual(r.docs.map((d) => [d.descricao, d.valor, d.vencimento, d.pago]), [['Freezer', '80.00', '10/11/2026', true], ['Freezer', '80.00', '10/12/2026', false], ['Freezer', '80.00', '10/01/2027', false]]);
  assert.equal(r.docs[0].dataEfetivacao, '10/11/2026');
});

test('o lançamento único pode mudar de mês na edição', () => {
  const [d] = criarLancamento({ ...novo, tipo: 'À Vista', dataLancamento: '10/12/2026', vencimento: '10/12/2026' }, { idBase: 7 }).docs;
  const r = editarLancamento(d, [d], { ...d, valor: 75, vencimento: '12/11/2026', dataLancamento: '12/11/2026' }, { ano: 2026, mes: 11 });
  assert.equal(r.docs[0].vencimento, '12/11/2026');
});

test('mudar o "Como é" preserva o que já passou', () => {
  const [fixa] = criarLancamento({ ...novo, tipo: 'Recorrente', dataLancamento: '05/10/2026', vencimento: '05/10/2026', pagas: ['202610'] }, { idBase: 900 }).docs;
  const u = converterLancamento(fixa, [fixa], { ...novo, tipo: 'À Vista', dataLancamento: '05/12/2026', vencimento: '05/12/2026' }, { ano: 2026, mes: 11, idBase: 2000 });
  assert.deepEqual(u.docs.map((d) => [d.id, d.encerradoEm || null]), [[900, 202612], [2000, null]]);
  assert.deepEqual(u.apagar, []);
  const parc = criarLancamento({ ...novo, parcelas: 3, dataLancamento: '10/11/2026', vencimento: '10/11/2026', pagas: [1] }, { idBase: 500 }).docs;
  assert.ok(converterLancamento(parc[1], parc, { ...novo, tipo: 'À Vista', dataLancamento: '10/11/2026', vencimento: '10/12/2026' }, { ano: 2026, mes: 11 }).erro);
  const f = converterLancamento(parc[1], parc, { ...novo, tipo: 'Recorrente', dataLancamento: '10/12/2026', vencimento: '10/12/2026' }, { ano: 2026, mes: 11, idBase: 3000 });
  assert.deepEqual(f.apagar, [502, 503]);
  const unica = criarLancamento({ ...novo, tipo: 'À Vista', dataLancamento: '10/12/2026', vencimento: '10/12/2026' }, { idBase: 40 }).docs;
  const p = converterLancamento(unica[0], unica, { ...novo, parcelas: 2, dataLancamento: '10/12/2026', vencimento: '10/12/2026' }, { ano: 2026, mes: 11 });
  assert.deepEqual([p.docs.map((d) => d.id), p.apagar], [[41, 42], [40]]);
});
