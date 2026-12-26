import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lerArquivo } from '../../app/js/motor/importar/ler.js';
import { lerPdf } from '../../app/js/motor/importar/pdf.js';
import { lerValor, lerData } from '../../app/js/motor/importar/valores.js';
import { classificar } from '../../app/js/motor/importar/classificar.js';
import { propor, acharDestino, saldoDeHoje, vencimentoProvavel } from '../../app/js/motor/importar/casar.js';
import { montar, desfazer, importacoes } from '../../app/js/motor/importar/montar.js';
import { adaptarLancamento } from '../../app/js/dados/adaptador.js';
import { rever, juntar, separar, deContaFora, comCategoria } from '../../app/js/motor/importar/pares.js';
import { contaComoDespesa } from '../../app/js/motor/mes.js';
import { TERCEIRO } from '../../app/js/motor/lancamentos.js';
import { saldoDaConta } from '../../app/js/motor/saldos.js';
import { faturaDoMes } from '../../app/js/motor/cartoes.js';

const HOJE = new Date(2026, 11, 21);
const bytes = (t) => new TextEncoder().encode(t);
const latin = (t) => Uint8Array.from([...t].map((c) => c.charCodeAt(0)));
const ler = async (nome, b) => { const r = await lerArquivo({ nome, bytes: typeof b === 'string' ? bytes(b) : b }, { hoje: HOJE }); assert.equal(r.erro, undefined, r.erro); return r.extratos; };
const resumo = (e) => e.movimentos.map((m) => [m.data, m.descricao, m.valor]);
const pasta = new URL('./importar/', import.meta.url);

function conta(lancamentos = [], mais = {}) {
  const despesas = new Map(lancamentos.map((l) => [String(l.id), l]));
  const dados = {
    uid: 'u', perfil: { nome: 'Mauro Teodoro Exemplo' }, categorias: [], recebimentos: {}, configHolerite: {}, saldoBaseMensal: {},
    contas: [{ id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }, { id: 'nu', nome: 'Nubank', banco: 'nubank', saldoInicial: 0 }, { id: 'itau', nome: 'Itaú', banco: 'itau', saldoInicial: 0 }, { id: 'caixinha', nome: 'Viagem', banco: 'nubank', cofrinho: true, saldoInicial: 0 }],
    cartoes: [{ id: 'cnu', tipo: 'credito', contaId: 'nu', final: '9876', nome: 'Ultravioleta', fechamento: 3, vencimento: 10, limite: 5000 }],
    brutos: { despesas }, ...mais,
  };
  dados.lancamentos = lancamentos.map((l) => adaptarLancamento(l, dados));
  return dados;
}
const gravar = (dados, { docs, apagar = [] }) => {
  const m = new Map(dados.brutos.despesas);
  apagar.forEach((id) => m.delete(String(id))); docs.forEach((d) => m.set(String(d.id), JSON.parse(JSON.stringify(d))));
  return conta([...m.values()], { cartoes: dados.cartoes, contas: dados.contas });
};
const saldo = (dados, id) => saldoDaConta(dados.contas.find((c) => c.id === id), dados.lancamentos);
const ofx = (linhas, { banco = '0260', fim = '20261220', valor = '100.00' } = {}) => `OFXHEADER:100\nDATA:OFXSGML\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>${banco}<ACCTID>123-4<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST><DTSTART>20261201<DTEND>${fim}\n${linhas.map(([d, v, memo, id = '', tipo = 'OTHER']) => `<STMTTRN><TRNTYPE>${tipo}<DTPOSTED>${d}<TRNAMT>${v}<FITID>${id}<MEMO>${memo}</STMTTRN>`).join('\n')}\n</BANKTRANLIST><LEDGERBAL><BALAMT>${valor}<DTASOF>${fim}</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

test('importar: valores e datas de todo jeito', () => {
  for (const [t, v] of [['R$ 1.234,56', 1234.56], ['-R$ 10,00', -10], ['10,00-', -10], ['(10,00)', -10], ['1.234,56 D', -1234.56], ['0.87', 0.87], ['1.234', 1234], ['-1234.5', -1234.5], ['6000.000,00', 6000000], ['− 5,00', -5], ['1,234.56', 1234.56], ['+ 3.000,00', 3000]]) assert.equal(lerValor(t), v, t);
  for (const t of ['', 'abc', '12/12', '-']) assert.equal(lerValor(t), null, t);
  assert.equal(lerData('2026-12-04T01:30:00.000Z'), '03/12/2026');
  assert.equal(lerData('20261203120000[-3:BRT]'), '03/12/2026');
  assert.equal(lerData('3 de Setembro de 2026'), '03/09/2026');
  assert.equal(lerData('03/12/26'), '03/12/2026');
  assert.equal(lerData('15 AGO', HOJE), '15/08/2026');
  assert.equal(lerData('05/01', HOJE), '05/01/2027');
  assert.equal(lerData('20/05', HOJE), '20/05/2026');
  assert.equal(lerData('31/02/2026'), null);
});

test('importar: OFX, com as esquisitices de cada banco', async () => {
  const [nu] = await ler('NU_1.ofx', ofx([['20261203000000[-3:BRT]', '-50.00', 'Transferência enviada pelo Pix - Maria', 'a1'], ['20261204', '1.500,00', 'Salário', 'a2']]));
  assert.equal(nu.banco, 'nubank'); assert.equal(nu.tipo, 'conta');
  assert.deepEqual(resumo(nu), [['03/12/2026', 'Transferência enviada pelo Pix - Maria', -50], ['04/12/2026', 'Salário', 1500]]);
  assert.deepEqual(nu.saldo, { valor: 100, data: '20/12/2026' });
  // saldo no meio, FITID vazio, 1252 e tags sem fechar
  const [bb] = await ler('extrato.ofx', latin(ofx([['20261203', '0.00', 'Saldo do dia'], ['20261203', '-9,90', 'Tarifa Pacote de Servi\xe7os'], ['20261203', '10.00', 'SALDO ANTERIOR']], { banco: '001' })));
  assert.equal(bb.banco, 'bb');
  assert.deepEqual(resumo(bb), [['03/12/2026', 'Tarifa Pacote de Serviços', -9.9]]);
  // sem nenhum sinal: o tipo diz
  const [x] = await ler('x.ofx', ofx([['20261203', '9.90', 'LOJA', '1', 'DEBIT'], ['20261203', '20.00', 'PIX', '2', 'CREDIT']]));
  assert.deepEqual(x.movimentos.map((m) => m.valor), [-9.9, 20]);
  // fatura
  const [f] = await ler('fatura.ofx', `<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CCACCTFROM><ACCTID>5555********1234</CCACCTFROM><BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203<TRNAMT>-20.00<FITID>1<MEMO>Loja 2/3</STMTTRN></BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`);
  assert.equal(f.tipo, 'cartao'); assert.equal(f.final, '1234');
  assert.deepEqual([f.movimentos[0].valor, f.movimentos[0].parcela, f.movimentos[0].parcelas], [-20, 2, 3]);
});

test('importar: CSV de cada banco', async () => {
  const casos = [
    ['NU_1.csv', 'Data,Valor,Identificador,Descrição\n03/12/2026,-50.00,abc,"Pix - Maria, da feira"\n', 'nubank', 'conta', [['03/12/2026', 'Pix - Maria, da feira', -50]]],
    ['Nubank_2026-12-10.csv', 'date,title,amount\n2026-11-20,Padaria,20.00\n2026-11-21,Pagamento recebido,-100.00\n', 'nubank', 'cartao', [['20/11/2026', 'Padaria', -20], ['21/11/2026', 'Pagamento recebido', 100]]],
    ['extrato.csv', 'Extrato Conta Corrente \nConta ;1234\nSaldo ;10,00\n\nData Lançamento;Histórico;Descrição;Valor;Saldo\n03/12/2026;Pix enviado;Joao;-1.234,56;10,00\n02/12/2026;Pix recebido;Joao;1.244,56;1.244,56', '', 'conta', [['02/12/2026', 'Pix recebido - Joao', 1244.56], ['03/12/2026', 'Pix enviado - Joao', -1234.56]]],
    ['Fatura_20260105.csv', 'Data de Compra;Nome no Cartão;Final do Cartão;Categoria;Descrição;Parcela;Valor (em US$);Cotação (em R$);Valor (em R$)\n21/12/2025;X;1234;Loja;MAGALU;2/12;0;0;100.00', 'c6', 'cartao', [['21/12/2025', 'MAGALU', -100]]],
    ['itau.txt', '03/12/2026;PIX TRANSF FULANO 03/12;-50,00\n04/12/2026;SALARIO;3000,00\n04/12/2026;SALDO DO DIA;2950,00', 'itau', 'conta', [['03/12/2026', 'PIX TRANSF FULANO 03/12', -50], ['04/12/2026', 'SALARIO', 3000]]],
    ['account_statement.csv', 'INITIAL_BALANCE;CREDITS;DEBITS;FINAL_BALANCE\n10,00;100,00;-50,00;60,00\n\nRELEASE_DATE;TRANSACTION_TYPE;REFERENCE_ID;TRANSACTION_NET_AMOUNT;PARTIAL_BALANCE\n03-12-2026;Pix recebido;123;100,00;110,00', 'mp', 'conta', [['03/12/2026', 'Pix recebido', 100]]],
    ['caixa.csv', '"Conta";"Data_Mov";"Nr_Doc";"Historico";"Valor";"Deb_Cred"\n"1";"20261203";"0312";"ENVIO PIX";"50.00";"D"', 'caixa', 'conta', [['03/12/2026', 'ENVIO PIX', -50]]],
    ['bradesco.csv', ';Extrato de: Ag: 1\nData;Histórico;Docto.;Crédito (R$);Débito (R$);Saldo (R$)\n03/12/2026;SALDO ANTERIOR;;;;10,00\n03/12/2026;PIX;1;;5,00;5,00\n;TARIFA;2;;1,00;4,00', 'bradesco', 'conta', [['03/12/2026', 'PIX', -5], ['03/12/2026', 'TARIFA', -1]]],
  ];
  for (const [nome, texto, banco, tipo, movimentos] of casos) {
    const [e] = await ler(nome, texto);
    assert.deepEqual([e.banco, e.tipo, resumo(e)], [banco, tipo, movimentos], nome);
  }
  assert.equal((await ler('Nubank_2026-12-10.csv', casos[1][1]))[0].vencimento, '10/12/2026');
  assert.deepEqual((await ler('extrato.csv', casos[2][1]))[0].saldo, { valor: 10, data: '03/12/2026' });
});

test('importar: Excel novo, antigo e HTML com nome de Excel', async () => {
  const [i] = await ler('itau.xls', new Uint8Array(fs.readFileSync(new URL('itau.xls', pasta))));
  assert.equal(i.banco, 'itau'); assert.equal(i.movimentos.length, 300);
  assert.deepEqual(resumo(i).find((m) => m[2] === -309.5), ['20/12/2026', 'PIX QRS PADARIA Nº299 ação', -309.5]);
  const [s] = await ler('santander.xlsx', new Uint8Array(fs.readFileSync(new URL('santander.xlsx', pasta))));
  assert.deepEqual(resumo(s), [['03/12/2026', 'PIX ENVIADO Fulano & Cia', -50.25], ['04/12/2026', 'COMPRA CARTAO DEB MC 04/12 PADARIA SOL', -9.9]]);
  const [h] = await ler('extrato.xls', latin('<html><table><tr><td>Banco Bradesco</td></tr><tr><th>Data</th><th>Hist&oacute;rico</th><th>Valor</th></tr><tr><td>03/12/2026</td><td>TARIFA&nbsp;CESTA</td><td>-12,50</td></tr></table></html>'));
  assert.deepEqual([h.banco, ...resumo(h)], ['bradesco', ['03/12/2026', 'TARIFA CESTA', -12.5]]);
});

test('importar: PDF de extrato e de fatura', () => {
  const pdfs = JSON.parse(fs.readFileSync(new URL('pdfs.json', pasta), 'utf8'));
  const pdf = (nome) => lerPdf(pdfs[nome].map((p) => p.map(([t, x, y, w, h]) => ({ t, x, y, w, h }))), { nome: `${nome}.pdf`, hoje: HOJE });
  const nu = pdf('NU_extrato');
  assert.deepEqual([nu.banco, nu.tipo, nu.confere, nu.movimentos.length, nu.saldo.valor], ['nubank', 'conta', true, 6, 1589.6]);
  assert.deepEqual(nu.movimentos.map((m) => m.valor), [0.1, 3000, -10.5, -50, -1500, 50]);
  const inter = pdf('inter');
  assert.deepEqual([inter.banco, inter.confere, ...inter.movimentos.map((m) => m.valor)], ['inter', true, -60, 150, -25]);
  assert.deepEqual(resumo(pdf('bb')), [['03/12/2026', 'Pix - Enviado 03/12 10:22 MARIA SOUZA', -50], ['04/12/2026', 'Pix - Recebido 04/12 11:22 12345678901 JOSE LIMA', 30]]);
  assert.deepEqual(resumo(pdf('bradesco')), [['03/12/2026', 'TRANSFERENCIA PIX DES: MARIA SOUZA 03/12', -200], ['03/12/2026', 'TRANSFERENCIA PIX REM: JOSE LIMA 03/12', 50], ['04/12/2026', 'TARIFA BANCARIA CESTA B.EXPRESSO', -15]]);
  const it = pdf('itau-fatura'); // duas colunas, e a das próximas faturas fica de fora
  assert.deepEqual([it.tipo, it.vencimento, it.total, it.confere, it.movimentos.length], ['cartao', '10/12/2026', 350, true, 6]);
  const f = pdf('nubank-fatura');
  assert.deepEqual([f.banco, f.vencimento, f.confere, f.finais], ['nubank', '10/12/2026', true, ['9876']]);
  assert.equal(lerPdf([[]]).imagem, true);
});

test('importar: arquivo que não serve diz por quê', async () => {
  for (const [nome, t] of [['a.txt', 'oi, tudo bem?'], ['a.csv', ''], ['a.csv', 'Data;Valor;Descrição\n'], ['a.jpg', '\xff\xd8\xff\u0000']]) assert.ok((await lerArquivo({ nome, bytes: bytes(t) })).erro, nome);
});

test('importar: o que é cada linha e em que categoria entra', () => {
  const dados = conta();
  const c = (descricao, valor = -10, cartao = false) => { const r = classificar({ descricao, valor }, dados, { cartao }); return [r.oque, r.descricao, r.categoria, r.subcategoria]; };
  const casos = [
    ['PIX QRS PADARIA SO03/12', 'gasto', 'Padaria So', 'Alimentação', 'Padaria'], ['RSHOP-POSTO SHELL-03/12', 'gasto', 'Shell', 'Transporte', 'Combustível'],
    ['PAGTO ELETRON COBRANCA CPFL PIRATININGA', 'gasto', 'CPFL', 'Moradia', 'Energia'], ['DEB AUTOR NETFLIX', 'gasto', 'Netflix', 'Assinaturas', 'Streaming'],
    ['TARIFA BANCARIA CESTA B.EXPRESSO', 'gasto', 'Tarifa do banco', 'Impostos e taxas', 'Taxas Bancárias'], ['PARCELA EMPRESTIMO 03/24', 'gasto', 'Parcela Emprestimo', 'Pagto. Dívida', 'Empréstimo'],
  ];
  for (const [t, ...r] of casos) assert.deepEqual(c(t), r, t);
  assert.equal(c('APLIC AUT MAIS')[0], 'fora'); assert.equal(c('Aplicação RDB')[0], 'guardado'); assert.equal(c('SAQUE 24H 123')[0], 'saque'); assert.equal(c('Pagamento de fatura')[0], 'fatura');
  assert.equal(c('Transferência enviada pelo Pix - Mauro Teodoro Exemplo - •••.123.456-•• - ITAÚ (0341) Agência: 1')[0], 'propria');
  assert.deepEqual(c('REND PAGO APLIC AUT MAIS', 1), ['entrada', 'Rendimento da conta', 'Renda Extra', 'Rendimentos']);
  assert.deepEqual(c('Recebimento de Proventos EMPRESA X', 1), ['entrada', 'Salário', 'Salário', 'Salário']);
  assert.deepEqual(c('IFD*PIZZARIA', -1, true).slice(1), ['iFood', 'Alimentação', 'Delivery']); assert.equal(c('Pagamento recebido', 1, true)[0], 'pagamento'); assert.equal(c('PAG*JoseDaSilva', -1, true)[0], 'gasto');
  // gente nunca ganha categoria pelo sobrenome
  const p = classificar({ descricao: 'PIX TRANSF MARIA PADARO03/12', valor: -5 }, dados);
  assert.deepEqual([p.categoria, p.certo], ['Outros', false]);
});

test('importar: o que a pessoa já fez com o mesmo nome vale mais', () => {
  const dados = conta([{ id: 1, natureza: 'Despesa', tipo: 'À Vista', descricao: 'Marido da Ana', categoria: 'Família', subcategoria: 'Mesada', valor: '5', pago: true, dataLancamento: '01/01/2026', vencimento: '01/01/2026', importado: { nome: 'Carlos Dias' } }]);
  const r = classificar({ descricao: 'Pix - Enviado - 03/12 10:22 CARLOS DIAS', valor: -10 }, dados);
  assert.deepEqual([r.descricao, r.categoria, r.subcategoria, r.certo], ['Marido da Ana', 'Família', 'Mesada', true]);
});

const EXTRATO = ofx([
  ['20261203', '-50.00', 'Transferência enviada pelo Pix - Maria Souza - •••.123.456-•• - ITAÚ', 'a1'], ['20261204', '3000.00', 'SALARIO', 'a2'],
  ['20261205', '-500.00', 'Transferência enviada pelo Pix - Mauro Teodoro Exemplo - •••.1 - ITAÚ (0341)', 'a3'], ['20261206', '-120.00', 'Pagamento de boleto efetuado - CPFL', 'a4'],
  ['20261207', '-200.00', 'Aplicação RDB', 'a5'], ['20261210', '-150.00', 'Pagamento de fatura', 'a6'], ['20261211', '-10.00', 'Compra no débito - PADARIA SOL', 'a7'], ['20261211', '-10.00', 'Compra no débito - PADARIA SOL', 'a8'],
], { valor: '2500.00' });

test('importar: extrato inteiro, saldo certo, sem repetir e com volta', async () => {
  const [e] = await ler('NU_1.ofx', EXTRATO);
  const d0 = conta();
  assert.equal(acharDestino(e, d0), 'nu');
  const p = propor(e, d0, { contaId: 'nu', hoje: HOJE });
  assert.equal(p.itens.find((x) => x.oque === 'propria').destinoId, 'itau'); // o banco diz qual é
  assert.equal(p.itens.find((x) => x.oque === 'guardado').destinoId, 'caixinha');
  const hoje = saldoDeHoje(p, d0, HOJE);
  assert.deepEqual(hoje, { valor: 2500, doBanco: true, data: '20/12/2026' });
  const r = montar(p, d0, { saldoHoje: hoje.valor, hoje: HOJE });
  const d1 = gravar(d0, r);
  assert.equal(saldo(d1, 'nu'), 2500); assert.equal(saldo(d1, 'itau'), 500); assert.equal(saldo(d1, 'caixinha'), 200);
  assert.equal(r.novos, 8);
  assert.equal(new Set(r.docs.map((d) => d.id)).size, r.docs.length);
  // o mesmo arquivo de novo: nada entra
  const de_novo = propor(e, d1, { contaId: 'nu', hoje: HOJE });
  assert.deepEqual([...new Set(de_novo.itens.map((x) => x.situacao))], ['ja']);
  // o extrato da outra conta: a transferência já está lá
  const [i] = await ler('itau.txt', '05/12/2026;PIX TRANSF MAURO T05/12;500,00\n06/12/2026;PIX QRS PADARIA06/12;-20,00');
  const pi = propor(i, d1, { contaId: 'itau', hoje: HOJE });
  assert.deepEqual(pi.itens.map((x) => x.situacao), ['ja', 'novo']);
  // desfazer
  assert.equal(importacoes(d1).length, 1); assert.equal(importacoes(d1)[0].quantos, 8);
  assert.equal(gravar(d1, desfazer(r.lote, d1)).lancamentos.length, 0);
});

test('importar: conta a pagar é baixada, e a fixa fica com o valor de verdade', async () => {
  const fixa = { id: 1, transacaoId: 1, natureza: 'Despesa', tipo: 'Recorrente', isRecorrente: true, descricao: 'Luz CPFL', categoria: 'Moradia', subcategoria: 'Energia', valor: '100.00', contaId: 'itau', vencimentoOriginal: '08/10/2026', vencimento: '', dataLancamento: '08/10/2026', pagamentos: { 202610: 'x' }, pago: false };
  const boleto = { id: 2, transacaoId: 2, natureza: 'Despesa', tipo: 'À Vista', descricao: 'Pix da Maria', categoria: 'Outros', valor: '50.00', contaId: 'nu', vencimento: '05/12/2026', vencimentoOriginal: '05/12/2026', dataLancamento: '01/12/2026', pago: false };
  const d0 = conta([fixa, boleto]);
  const [e] = await ler('NU_1.ofx', ofx([['20261203', '-50.00', 'Pix enviado - Maria Souza', 'a1'], ['20261206', '-120.00', 'Pagamento de boleto efetuado - CPFL', 'a4']]));
  const p = propor(e, d0, { contaId: 'nu', hoje: HOJE });
  assert.deepEqual(p.itens.map((x) => x.situacao), ['baixa', 'baixa']);
  const r = montar(p, d0, { hoje: HOJE }), d1 = gravar(d0, r);
  assert.deepEqual(d1.brutos.despesas.get('1').mesesOcultos, [202612]);
  assert.equal(d1.brutos.despesas.get('2').pago, true);
  const luz = d1.lancamentos.find((l) => l.descricao === 'Luz CPFL' && l.id !== 1);
  assert.deepEqual([luz.valor, luz.pago, luz.subcategoria], ['120.00', true, 'Energia']);
  assert.deepEqual(propor(e, d1, { contaId: 'nu', hoje: HOJE }).itens.map((x) => x.situacao), ['ja', 'ja']);
  const d2 = gravar(d1, desfazer(r.lote, d1));
  assert.deepEqual([...d2.brutos.despesas.values()].map((d) => [d.id, d.pago, d.mesesOcultos, d.importado]), [[1, false, undefined, undefined], [2, false, undefined, undefined]]);
});

const FATURA = 'date,title,amount\n2026-11-05,Amazon - Parcela 2/3,100.00\n2026-11-20,Uber,30.00\n2026-11-21,Loja X,40.00\n2026-11-22,Estorno de Loja X,-40.00\n2026-11-23,Netflix,20.00\n2026-11-10,Pagamento recebido,-700.00\n';

test('importar: fatura cria as parcelas que faltam e a do mês seguinte não repete', async () => {
  const [e] = await ler('Nubank_2027-01-10.csv', FATURA);
  const d0 = conta();
  assert.equal(acharDestino(e, d0), 'cnu');
  const p = propor(e, d0, { cartaoId: 'cnu', hoje: HOJE });
  assert.equal(p.paga, false);
  assert.deepEqual(p.itens.filter((x) => x.situacao === 'fora').length, 3);
  const r = montar(p, d0, { hoje: HOJE }), d1 = gravar(d0, r);
  assert.equal(faturaDoMes(d1.lancamentos, d0.cartoes[0], 2027, 0, HOJE).total, 150);
  assert.equal(faturaDoMes(d1.lancamentos, d0.cartoes[0], 2027, 1, HOJE).total, 100);
  const [e2] = await ler('Nubank_2027-02-10.csv', 'date,title,amount\n2026-11-05,Amazon - Parcela 3/3,100.00\n2027-01-15,Uber,30.00\n');
  const p2 = propor(e2, d1, { cartaoId: 'cnu', hoje: new Date(2027, 1, 1) });
  assert.deepEqual(p2.itens.map((x) => x.situacao), ['ja', 'novo']);
  assert.deepEqual([...new Set(propor(e, d1, { cartaoId: 'cnu', hoje: HOJE }).itens.map((x) => x.situacao))].sort(), ['fora', 'ja']);
  assert.equal(vencimentoProvavel({ movimentos: e.movimentos, ate: e.ate }, d0.cartoes[0]), '10/12/2026');
});

test('importar: o pagamento da fatura e as compras dela nunca contam duas vezes', async () => {
  const [ext] = await ler('NU_1.ofx', ofx([['20261210', '-150.00', 'Pagamento de fatura', 'a6']], { valor: '850.00' }));
  const [fat] = await ler('Nubank_2026-12-10.csv', FATURA);
  const gastos = (d) => d.lancamentos.filter((l) => !l._receita && !l.isAjuste && l.pago).reduce((s, l) => s + l._valor, 0);
  // primeiro a fatura, depois o extrato
  const d0 = conta(), pf = propor(fat, d0, { cartaoId: 'cnu', paga: false, hoje: HOJE });
  const a1 = gravar(d0, montar(pf, d0, { hoje: HOJE }));
  const pe = propor(ext, a1, { contaId: 'nu', hoje: HOJE });
  assert.equal(pe.itens[0].fatura.cartaoId, 'cnu');
  const r2 = montar(pe, a1, { saldoHoje: 850, hoje: HOJE }), a2 = gravar(a1, r2);
  assert.equal(gastos(a2), 150); assert.equal(saldo(a2, 'nu'), 850);
  assert.equal(propor(ext, a2, { contaId: 'nu', hoje: HOJE }).itens[0].situacao, 'ja');
  assert.equal(gastos(gravar(a2, desfazer(r2.lote, a2))), 0);
  // primeiro o extrato, sem o cartão no Vard; depois a fatura
  const s0 = conta([], { cartoes: [] });
  const b1 = gravar(s0, montar(propor(ext, s0, { contaId: 'nu', hoje: HOJE }), s0, { saldoHoje: 850, hoje: HOJE }));
  assert.equal(gastos(b1), 150);
  const c1 = { ...b1, cartoes: d0.cartoes }, pf2 = propor(fat, c1, { cartaoId: 'cnu', hoje: HOJE });
  const rf = montar(pf2, c1, { saldoHoje: 850, hoje: HOJE }), b2 = gravar(c1, rf);
  assert.equal(gastos(b2), 150); assert.equal(saldo(b2, 'nu'), 850);
  assert.equal(b2.lancamentos.some((l) => l.importado?.tipo === 'fatura'), false);
  const volta = gravar(b2, desfazer(rf.lote, b2));
  assert.equal(gastos(volta), 150); assert.equal(volta.lancamentos.filter((l) => l.importado?.tipo === 'fatura').length, 1);
});

test('importar: o que foi lançado à mão não entra de novo', async () => {
  const mao = (id, v, d, desc, mais = {}) => ({ id, transacaoId: id, natureza: 'Despesa', tipo: 'À Vista', descricao: desc, categoria: 'Alimentação', valor: v, contaId: 'nu', vencimento: d, vencimentoOriginal: d, dataLancamento: d, dataEfetivacao: d, pago: true, ...mais });
  const d0 = conta([mao(1, '10.00', '11/12/2026', 'Pão'), mao(2, '99.00', '01/12/2026', 'Outra coisa')]);
  const [e] = await ler('NU_1.ofx', EXTRATO);
  const p = propor(e, d0, { contaId: 'nu', hoje: HOJE });
  assert.equal(p.itens.filter((x) => x.situacao === 'ja').length, 1); // são duas compras iguais, e só uma estava lançada
});

// ---------- Transferências entre contas da pessoa ----------

const importar = async (d, nome, texto, contaId, mexer) => {
  const [e] = await ler(nome, texto), p = propor(e, d, { contaId, hoje: HOJE });
  mexer?.(p);
  const r = montar(p, d, { hoje: HOJE, agora: Date.now() + (d.lancamentos.length + 1) * 1000 });
  return { d: gravar(d, r), p, r };
};
const gastos = (d) => d.lancamentos.filter((l) => contaComoDespesa(l)).reduce((s, l) => s + l._valor, 0);
const ganhos = (d) => d.lancamentos.filter((l) => l._receita && !l.isAjuste && (!l.isTransferencia || l.isTerceiro)).reduce((s, l) => s + l._valor, 0);
const semOrdem = (d) => [...d.brutos.despesas.values()].map((x) => JSON.stringify(x)).sort();

test('importar: a saída de um banco e a entrada no outro viram uma transferência', async () => {
  // nenhum dos dois diz que é a pessoa: o nome aparece cortado ou nem aparece
  for (const [sai, entra] of [['PIX ENVIADO', 'PIX RECEBIDO'], ['PIX TRANSF MAURO T05/12', 'Transferência recebida pelo Pix - Mauro Teodoro Exemplo'], ['Pix enviado MT SERVICOS DIGITAIS', 'Pix recebido MT SERVICOS DIGITAIS LTDA']]) {
    const a = await importar(conta(), 'itau.txt', `05/12/2026;${sai};-5000,00\n06/12/2026;PIX QRS PADARIA06/12;-20,00`, 'itau');
    const b = await importar(a.d, 'NU_1.ofx', ofx([['20261205', '5000.00', entra, 'n1'], ['20261206', '-30.00', 'Compra no débito - PADARIA SOL', 'n2']]), 'nu');
    const certo = !/SERVICOS/.test(sai);
    assert.equal(b.p.itens[0].par.certo, certo, sai);
    if (!certo) { assert.equal(gastos(b.d), 5050); continue; } // outro nome: a pessoa é quem diz
    assert.equal(gastos(b.d), 50, sai); assert.equal(ganhos(b.d), 0, sai);
    assert.equal(saldo(b.d, 'itau'), -5020); assert.equal(saldo(b.d, 'nu'), 4970);
    // os mesmos arquivos de novo: nada entra, e nada sobra para juntar
    const [e] = await ler('NU_1.ofx', ofx([['20261205', '5000.00', entra, 'n1'], ['20261206', '-30.00', 'Compra no débito - PADARIA SOL', 'n2']]));
    assert.deepEqual(propor(e, b.d, { contaId: 'nu', hoje: HOJE }).itens.map((x) => x.situacao), ['ja', 'ja']);
    assert.equal(rever(b.d).pares.length, 0);
    // desfazer qualquer um dos dois arquivos devolve o outro como era
    assert.deepEqual(semOrdem(gravar(b.d, desfazer(b.r.lote, b.d))), semOrdem(a.d));
    const soB = gravar(b.d, desfazer(a.r.lote, b.d));
    assert.equal(ganhos(soB), certo && /MAURO/.test(sai) ? 0 : 5000); assert.equal(saldo(soB, 'nu'), 4970);
  }
});

test('importar: valor igual não basta para juntar', async () => {
  const casos = [['Pix enviado - Maria Souza', 'Pix recebido - Jose Lima', 0], ['COMPRA CARTAO DEB PADARIA', 'PIX RECEBIDO', 0], ['PIX ENVIADO', 'PIX RECEBIDO', 9]];
  for (const [sai, entra, dias] of casos) {
    const a = await importar(conta(), 'itau.txt', `05/12/2026;${sai};-200,00`, 'itau');
    const b = await importar(a.d, 'NU_1.ofx', ofx([[`202612${String(5 + dias).padStart(2, '0')}`, '200.00', entra, 'n1']]), 'nu');
    assert.equal(b.p.itens[0].par, undefined, sai); assert.equal(gastos(b.d), 200); assert.equal(rever(b.d).pares.length, 0);
  }
});

test('importar: conta fora do Vard não vira gasto, e se junta quando o arquivo dela chega', async () => {
  const semItau = conta(); semItau.contas = semItau.contas.filter((c) => c.id !== 'itau');
  const a = await importar(semItau, 'NU_1.ofx', ofx([['20261205', '-5000.00', 'Transferência enviada pelo Pix - Mauro Teodoro Exemplo - •••.1 - ITAÚ (0341)', 'a1']]), 'nu');
  assert.equal(a.p.itens[0].destinoId, TERCEIRO); assert.equal(gastos(a.d), 0); assert.equal(saldo(a.d, 'nu'), -5000);
  a.d.contas.push(conta().contas.find((c) => c.id === 'itau'));
  const b = await importar(a.d, 'itau.txt', '07/12/2026;PIX RECEBIDO;5000,00', 'itau');
  assert.equal(b.d.lancamentos.filter((l) => l.isTransferencia).length, 2);
  assert.equal(gastos(b.d) + ganhos(b.d), 0); assert.equal(saldo(b.d, 'itau'), 5000);
});

test('importar: o que entrou antes, contando em dobro, tem conserto e volta', () => {
  const im = (id, contaId, valor, texto, mais = {}) => ({ id, transacaoId: id, natureza: valor < 0 ? 'Despesa' : 'Receita', tipo: valor < 0 ? 'À Vista' : 'Receita', descricao: texto, categoria: 'Outros', subcategoria: '', valor: Math.abs(valor).toFixed(2), contaId, dataLancamento: '05/12/2026', vencimento: '05/12/2026', vencimentoOriginal: '05/12/2026', dataEfetivacao: '05/12/2026', pago: true, compoeResumo: true, forma: 'pix', importado: { lote: `imp_${contaId}`, formato: 'ofx', texto, nome: texto, valor: valor * 100, data: '05/12/2026', duvida: true }, ...mais });
  const d = conta([
    im(1, 'itau', -5000, 'PIX ENVIADO'), im(2, 'nu', 5000, 'Pix recebido de Mauro Teodoro Exemplo'),
    // a pessoa disse "conta fora do Vard", e o outro arquivo já a tinha como transferência daqui
    im(3, 'itau', -700, 'PIX TRANSF MAURO T05/12', { isTransferencia: true, isTerceiro: true, terceiroNome: 'Minha outra conta', categoria: 'Transferência', direcao: 'saida', transferenciaId: 't3' }),
    { ...im(4, 'nu', 700, 'Pix recebido Mauro Teodoro'), isTransferencia: true, isTerceiro: false, direcao: 'entrada', transferenciaId: 't4', transferenciaParId: 5 },
    { ...im(5, 'itau', -700, ''), isTransferencia: true, isTerceiro: false, direcao: 'saida', transferenciaId: 't4', transferenciaParId: 4, importado: { lote: 'imp_nu', formato: '', texto: '', valor: null, par: true } },
    im(6, 'itau', -40, 'PIX QRS DROGARIA SAO PAULO'), im(7, 'itau', -60, 'PIX TRANSF MARIA S05/12'), im(8, 'itau', -60, 'PIX TRANSF MARIA S06/12'), im(9, 'itau', -80, 'TED MAURO TEODORO EXEMPLO'),
  ]);
  assert.equal(gastos(d), 5240); assert.equal(saldo(d, 'itau'), -6640);
  const r = rever(d);
  assert.deepEqual(r.pares.map((p) => [p.sai.id, p.entra.id, p.certo, p.parEntra?.id]), [[1, 2, true, undefined], [3, 4, true, 5]]);
  assert.deepEqual(r.soltas.map((x) => x.id), [9]);
  assert.deepEqual(r.sabidos.map((x) => [x.doc.id, x.categoria, x.subcategoria]), [[6, 'Saúde', 'Farmácia']]);
  assert.deepEqual(r.duvidas.map((g) => g.map((x) => x.id)), [[7, 8]]);
  let n = d;
  for (const p of r.pares) n = gravar(n, juntar(p, n));
  n = gravar(n, { docs: [...r.soltas.map(deContaFora), ...comCategoria(r.duvidas[0], { categoria: 'Casa', subcategoria: 'Limpeza' })] });
  assert.equal(gastos(n), 160); assert.equal(ganhos(n), 0); assert.equal(saldo(n, 'itau'), -5940); assert.equal(saldo(n, 'nu'), 5700);
  assert.equal(rever(n).pares.length + rever(n).soltas.length + rever(n).duvidas.length, 0);
  // não era transferência: volta a contar, e o Vard não insiste
  const v = gravar(n, separar(n.brutos.despesas.get('1'), n));
  assert.equal(gastos(v), 5160); assert.equal(ganhos(v), 5000); assert.equal(rever(v).pares.length, 0);
});
