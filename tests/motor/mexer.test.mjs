// O assistente corrige, muda e apaga lançamentos conversando, sem perder o assunto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerPedidoDeMudanca, resolverProposta, mudarRascunho } from '../../app/js/motor/mexer.js';
import { rascunho, responder } from '../../app/js/motor/assistente.js';
import { lerIntervalo } from '../../app/js/motor/intervalo.js';
import { criarLancamento, criarTransferencia, editarLancamento, ultimoMes, rotuloFixa } from '../../app/js/motor/lancamentos.js';
import { assuntoDaMesa, mensagensDe, guardarConversa } from '../../app/js/motor/conversas.js';
import { ferramentas } from '../../app/js/motor/ferramentas-ia.js';
import { adaptarLancamento } from '../../app/js/dados/adaptador.js';
import { CATEGORIAS_PADRAO as categorias } from '../../app/js/dados/categorias.js';
import { lerFrases } from '../assistente/medir.mjs';
import { dados as doisAnos, hoje as hojeDeles } from '../assistente/dados-dois-anos.mjs';

const hoje = new Date(2026, 11, 25, 12);
const contas = [{ id: 'c_padrao', nome: 'Carteira' }, { id: 'i', nome: 'Itaú', banco: 'itau' }, { id: 'n', nome: 'Nubank', banco: 'nubank' }];
const TAXA = 1766600000000, UBER = 1766500000000;
function montar() {
  const vazio = { categorias, contas, cartoes: [], perfil: {}, metas: [], lancamentos: [] };
  const l = (f, id) => criarLancamento(rascunho(vazio, f, '', hoje), { idBase: id }).docs;
  const docs = [
    ...l({ descricao: 'Taxa de obra, casa 289T', categoria: 'Moradia', subcategoria: '', valor: 500, data: '20/03/2027', fixa: true }, TAXA),
    ...l({ descricao: 'Uber', valor: 25, data: '24/12/2026' }, UBER), ...l({ descricao: 'Uber', valor: 40, data: '20/12/2026' }, 1766400000000),
    ...l({ descricao: 'Aluguel', valor: 1200, data: '10/01/2026', fixa: true }, 1766300000000), ...l({ descricao: 'Geladeira', valor: 3000, parcelas: 10, data: '10/01/2027' }, 1766200000000),
    ...criarTransferencia({ origemId: 'i', destinoId: 'n', valor: 200, data: '24/12/2026', pago: true }, { contas, idBase: 1766100000000 }).docs,
  ];
  const dados = { ...vazio, brutos: { despesas: new Map(docs.map((d) => [String(d.id), d])) } };
  dados.lancamentos = docs.map((d) => adaptarLancamento(d, dados));
  return dados;
}
const dados = montar();
const pedir = (fala, sobre = null, mais = {}) => lerPedidoDeMudanca(fala, dados, { hoje, sobre, ...mais });
const feito = (r) => resolverProposta(dados, r.proposta, hoje);

test('período com começo e fim: repete e acaba, não é conta fixa eterna', () => {
  const { rascunho: f } = responder('Lança para mim um gasto de 500 reais, taxa de obra casa 289T, desde o dia 20 de março de 2027 até o dia 20 de outubro de 2027, na categoria Moradia', dados, { hoje });
  assert.deepEqual([f.descricao, f.valor, f.categoria, f.subcategoria, f.tipo, f.vencimento, f.ate], ['Taxa de obra - Casa 289T', 500, 'Moradia', 'Compra do imóvel', 'Recorrente', '20/03/2027', '20/10/2027']);
  const [d] = criarLancamento(f).docs;
  assert.equal(d.encerradoEm, 202711);
  assert.deepEqual([ultimoMes(d), rotuloFixa(d)], ['20/10/2027', 'Até out/27']);
  assert.equal(rotuloFixa({ isRecorrente: true, vencimentoOriginal: '20/03/2027' }), 'Fixa');
  assert.equal(lerIntervalo('viagem de 20 a 25 de janeiro 500 reais', hoje), null);
  assert.equal(lerIntervalo('boleto 100 ate 10 de janeiro', hoje), null);
});

test('o fim da fixa também se muda no formulário', () => {
  const d = dados.brutos.despesas.get(String(TAXA)), f = { natureza: 'Despesa', descricao: 'Taxa', valor: 500, categoria: 'Moradia', contaId: 'i', vencimento: '20/03/2027', dataLancamento: '20/03/2027' };
  assert.equal(editarLancamento(d, [d], { ...f, ate: '20/10/2027' }, { ano: 2027, mes: 2 }).docs[0].encerradoEm, 202711);
  assert.equal(editarLancamento({ ...d, encerradoEm: 202711 }, [d], { ...f, ate: '' }, { ano: 2027, mes: 2 }).docs[0].encerradoEm, null);
  assert.ok(editarLancamento(d, [d], { ...f, ate: '20/01/2027' }, { ano: 2027, mes: 2 }).erro);
});

test('a correção depois de lançar continua o assunto', () => {
  const r = pedir('O lançamento não está correto, de março era até outubro apenas e não era uma conta fixa eterna', { id: TAXA });
  assert.equal(r.proposta.acao, 'editar');
  assert.equal(feito(r).docs[0].encerradoEm, 202711);
  assert.equal(feito(r).docs[0].vencimentoOriginal, '20/03/2027', 'o dia não foi dito: fica o que era');
  assert.deepEqual(feito(pedir('a descrição é taxa de obra hífen casa 289T', { id: TAXA })).linhas, [['Descrição', 'Taxa de obra, casa 289T', 'Taxa de obra - Casa 289T']]);
  assert.equal(feito(pedir('coloca a subcategoria compra do imóvel', { id: TAXA })).docs[0].subcategoria, 'Compra do imóvel');
  assert.deepEqual(pedir('isso está errado', { id: TAXA }), { duvida: true });
});

test('o que ainda espera a confirmação muda no próprio cartão', () => {
  const f = rascunho(dados, { descricao: 'Taxa de obra', categoria: 'Moradia', valor: 500, data: '01/03/2027', fixa: true }, '', hoje);
  const r = pedir('não é fixa, é de 20 de março de 2027 até 20 de outubro de 2027', { rascunho: f }).rascunho;
  assert.deepEqual([r.vencimento, r.ate, r.valor], ['20/03/2027', '20/10/2027', 500]);
  assert.equal(pedir('o valor é 600', { rascunho: f }).rascunho.valor, 600);
  assert.equal(mudarRascunho(dados, f, { fixa: false }, hoje).tipo, 'À Vista');
  assert.ok(pedir('cancela', { rascunho: f }).desistir);
});

test('apagar e mudar pelo nome; com mais de um parecido, a pessoa escolhe', () => {
  const r = pedir('apaga o uber de ontem');
  assert.deepEqual([r.proposta.acao, r.proposta.id, feito(r).apagar.length], ['apagar', UBER, 1]);
  assert.equal(pedir('exclui o uber').escolher.opcoes.length, 2);
  assert.equal(feito(pedir('apaga a geladeira')).apagar.length, 10);
  assert.equal(feito(pedir('muda o valor do aluguel para 1500')).docs[0].valor, '1500.00');
  assert.equal(feito(pedir('apaga a transferência de 200')).apagar.length, 2);
  assert.equal(pedir('apaga o cartão do nubank'), null);
  assert.equal(pedir('como apago um lançamento?'), null);
});

test('transferência pela conversa, com a pergunta do que faltou', () => {
  assert.equal(feito(pedir('transfere 300 do Itaú para o Nubank')).docs.length, 2);
  const r = pedir('transferi 50 para a Ana');
  assert.ok(r.transferindo);
  assert.equal(pedir('do Itaú', null, { transferindo: r.transferindo }).proposta.f.origemId, 'i');
});

test('nenhuma pergunta de finanças vira mudança, nem com um lançamento na mesa', () => {
  const l = doisAnos.lancamentos.find((x) => /uber/i.test(x.descricao));
  for (const { frase } of lerFrases()) for (const sobre of [null, { id: l.id }]) assert.equal(lerPedidoDeMudanca(frase, doisAnos, { hoje: hojeDeles, sobre }), null, frase);
});

test('de que lançamento se fala', () => {
  const eu = { de: 'voce', texto: 'x' }, f = { valor: 1 };
  assert.equal(assuntoDaMesa([eu]), null);
  assert.equal(assuntoDaMesa([eu, { de: 'ele', texto: 'a', rascunho: f }]).rascunho, f);
  assert.equal(assuntoDaMesa([eu, { de: 'ele', texto: 'a', rascunho: f, estado: 'salvo', id: 7 }, { de: 'ele', texto: 'ok' }]).id, 7);
  assert.equal(assuntoDaMesa([eu, { de: 'ele', texto: 'a', proposta: {}, estado: 'salvo', id: '' }]), null, 'apagado: não há mais assunto');
  assert.equal(assuntoDaMesa([eu, { de: 'ele', texto: 'a', estado: 'salvo', id: 7 }, eu, eu, eu, eu]).longe, true);
});

test('a IA recebe a conversa com o que estava na tela, e o histórico guarda só o que serve', () => {
  const falas = [{ de: 'ele', texto: 'Oi' }, { de: 'voce', texto: 'lança 500' }, { de: 'ele', texto: 'Confere', rascunho: { valor: 500 }, resumo: 'Valor R$ 500,00', estado: 'salvo', id: 7, pergunta: 'x' }];
  const m = mensagensDe(falas);
  assert.equal(m[0].role, 'user');
  assert.match(m[1].content, /\[Na tela: Valor R\$ 500,00\. confirmado e salvo no extrato, id 7\]/);
  const l = guardarConversa([{ id: 'b', falas: [] }], { id: 'a', falas }, 1);
  assert.deepEqual(l.map((c) => [c.id, c.titulo]), [['a', 'lança 500'], ['b', undefined]]);
  assert.deepEqual(l[0].falas[2], { de: 'ele', texto: 'Confere', resumo: 'Valor R$ 500,00', estado: 'salvo', id: 7 });
  assert.equal(guardarConversa([], { id: 'a', falas: falas.slice(0, 1) }).length, 0);
});

test('as ferramentas da IA só montam o cartão; nada é gravado', () => {
  let p = null, r = null;
  const fs = ferramentas(dados, hoje, (f) => { r = f; }, { guardarProposta: (x) => { p = x; } });
  const { achados } = fs.buscar_lancamentos({ termo: 'taxa de obra' });
  assert.equal(achados[0].id, String(TAXA));
  assert.ok(fs.mudar_lancamento({ id: achados[0].id, ate: '2027-10-20', subcategoria: 'Compra do imóvel' }).ainda_nao_feito);
  assert.equal(resolverProposta(dados, p, hoje).docs[0].encerradoEm, 202711);
  fs.apagar_lancamento({ id: String(UBER) });
  assert.deepEqual(resolverProposta(dados, p, hoje).apagar.map(String), [String(UBER)]);
  fs.preparar_transferencia({ de: 'Itaú', para: 'Ana', valor: 50 });
  assert.equal(p.f.terceiroNome, 'Ana');
  fs.preparar_lancamento({ natureza: 'Despesa', descricao: 'taxa de obra, casa 289T', valor: 500, categoria: 'Moradia', data: '2027-03-20', ate: '2027-10-20' });
  assert.deepEqual([r.descricao, r.subcategoria, r.ate, r.tipo], ['Taxa de obra - Casa 289T', 'Compra do imóvel', '20/10/2027', 'Recorrente']);
  assert.ok(fs.apagar_lancamento({ id: 'nada' }).erro && fs.mudar_lancamento({ id: 'nada', valor: 1 }).erro);
});
