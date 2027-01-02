// Leitura de nota: cada formato entra como o leitor devolve (linhas de texto). Lojas,
// CNPJs e chaves são inventados; o desenho das linhas é o das notas de verdade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerNota, lerQr, chaveValida, conferirNota, notaRepetida, itensParaGuardar, rascunhoDaNota, notaDaIA, leituraRuim } from '../../app/js/motor/nota.js';
import { buscarLancamentos } from '../../app/js/motor/busca.js';
import { criarLancamento, editarLancamento } from '../../app/js/motor/lancamentos.js';

const hoje = new Date(2027, 0, 3);
const ler = (t, op = {}) => lerNota(t.trim().split('\n'), { hoje, ...op });
const resumo = (n) => n.itens.map((x) => [x.nome, x.qtd, x.valor]);
/** Chave inventada com o dígito certo. */
const chaveDe = (c) => { let s = 0; for (let i = 42, p = 2; i >= 0; i--, p = p === 9 ? 2 : p + 1) s += Number(c[i]) * p; const r = s % 11; return c + (r < 2 ? 0 : 11 - r); };
const CHAVE = chaveDe('3527010000000000010065001000123456100000001'.padEnd(43, '0'));

test('NFC-e de mercado: item em duas linhas, desconto e valor a pagar', () => {
  const n = ler(`
SUPERMERCADO EXEMPLO LTDA
CNPJ 00.000.000/0001-00
RUA DAS FLORES, 100 - SOROCABA SP
DANFE NFC-e Documento Auxiliar
ITEM CODIGO DESCRICAO
QTD UN VL UNIT VL ITEM
001 7891 CERV PILSEN LT 350ML
12 UN X 3,49 41,88
002 7892 REFRIG COLA 2L
2 UN X 9,99 19,98
003 7893 SORV CREME 1,5L
2 UN X 24,90 49,80
004 7894 PAPEL HIG FD 12R
1 UN X 21,90 21,90
005 0021 BANANA PRATA KG
1,236 KG X 6,98 8,63
QTD. TOTAL DE ITENS 5
VALOR TOTAL R$ 142,19
DESCONTO R$ 5,00
VALOR A PAGAR R$ 137,19
CARTAO DE CREDITO 137,19
TROCO R$ 0,00
NFC-e n 000123456 Serie 001
02/01/2027 18:42:10`);
  assert.equal(n.loja, 'Supermercado Exemplo');
  assert.deepEqual([n.total, n.desconto, n.data, n.hora, n.forma], [137.19, 5, '02/01/2027', '18:42', 'credito']);
  assert.deepEqual(resumo(n), [['Cerv pilsen lt 350ml', 12, 41.88], ['Refrig cola 2l', 2, 19.98], ['Sorv creme 1,5l', 2, 49.8], ['Papel hig fd 12r', 1, 21.9], ['Banana prata kg', 1.236, 8.63]]);
  assert.equal(conferirNota(n).tipo, 'certo');
  assert.ok(n.itens.every((x) => !x.duvida));
});

test('SAT: item numa linha só, com tributo entre parênteses; CPF não fica em lugar nenhum', () => {
  const n = ler(`
LANCHES DA SERRA
LANCHES DA SERRA PRODUTOS ALIMENTICIOS LTDA
ROD EXEMPLO KM 66 CAMPINAS
CNPJ 00.000.000/0017-16 IE 111111111111
Extrato No. 257883
CUPOM FISCAL ELETRONICO - SAT
CPF/CNPJ do Consumidor: 123.456.789-09
# COD DESC QTD UN VL UN R$ (VL TR R$)* VL ITEM R$
001 176 SANDUICHE BRASILEIRINHO 1 UN X 30,00 (9,44) 30,00
002 157 COCA COLA ZERO LATA 350ML 1 UN X 11,00 (3,55) 11,00
TOTAL R$ 41,00
Cartao de Credito 41,00
OBSERVACOES DO CONTRIBUINTE
Valor aproximado dos tributos R$ 12,99
SAT No. 000 11/09/2026 - 12:11:40`);
  assert.deepEqual(resumo(n), [['Sanduiche brasileirinho', 1, 30], ['Coca cola zero lata 350ml', 1, 11]]);
  assert.deepEqual([n.loja, n.total, n.data], ['Lanches da Serra', 41, '11/09/2026']);
  assert.ok(!JSON.stringify(n).includes('123.456'));
});

test('restaurante: acréscimo de serviço entra na conta', () => {
  const n = ler(`
GALETOS E MASSAS EXEMPLO
Mesa 17 Comanda 106
Qtd Descricao Unit Total
2 x COCA ZERO 7,50 15,00
1 KIT GALETO 1/2 54,00
Subtotal 69,00
Taxa de servico (10%) 6,90
TOTAL 75,90
12/12/2026 19:23`);
  assert.deepEqual([n.total, n.acrescimo, n.desconto], [75.9, 6.9, 0]);
  assert.equal(conferirNota(n).tipo, 'certo');
});

test('combustível: litros com três casas', () => {
  const n = ler(`
AUTO POSTO EXEMPLO LTDA
CNPJ 00.000.000/0001-00
COD DESCRICAO QTD UN VL UNIT VL TOTAL
2 ETANOL COMUM 33,711 L X 3,49 117,65
VALOR TOTAL R$ 117,65
Dinheiro 117,65
15/03/2026 13:51:01`);
  assert.deepEqual(resumo(n), [['2 ETANOL COMUM'.slice(2)[0] + 'tanol comum', 33.711, 117.65]]);
  assert.equal(n.total, 117.65);
});

test('NF-e em PDF: tabela com NCM e CFOP, nome em duas linhas e total embaixo do título', () => {
  const n = ler(`
RECEBEMOS DE LOJA VIRTUAL EXEMPLO LTDA OS PRODUTOS E/OU SERVICOS CONSTANTES DA NOTA FISCAL
DANFE DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRONICA
CHAVE DE ACESSO
${CHAVE.replace(/(\d{4})/g, '$1 ')}
DATA DA EMISSAO 05/12/2026
CALCULO DO IMPOSTO
VALOR DO FRETE VALOR DO SEGURO DESCONTO OUTRAS DESPESAS VALOR DO IPI VALOR TOTAL DA NOTA
12,00 0,00 10,00 0,00 0,00 901,90
CODIGO DESCRICAO DO PRODUTO NCM CST CFOP UN QUANT VALOR UNIT VALOR TOTAL
A100 FONE DE OUVIDO SEM FIO 85183000 000 6108 UN 1,0000 899,9000 899,90 899,90 107,99 0,00 12,00 0,00
BLUETOOTH PRETO
DADOS ADICIONAIS`);
  assert.equal(n.loja, 'Loja Virtual Exemplo');
  assert.deepEqual([n.total, n.desconto, n.acrescimo, n.chave, n.data], [901.9, 10, 12, CHAVE, '05/12/2026']);
  assert.deepEqual(resumo(n), [['Fone de ouvido sem fio bluetooth preto', 1, 899.9]]);
  assert.equal(conferirNota(n).tipo, 'certo');
});

test('página da Fazenda salva em PDF', () => {
  const n = ler(`
PAPELARIA EXEMPLO SA
CNPJ: 00.000.000/0001-00
CANETA ESF AZUL (Código: 7891) Vl. Total
Qtde.:2 UN: UN Vl. Unit.: 3,49 6,98
CADERNO 10 MAT (Código: 7892) Vl. Total
Qtde.:1 UN: UN Vl. Unit.: 29,90 29,90
Qtd. total de itens: 2
Valor a pagar R$: 36,88
Emissão: 02/01/2027 10:11:12`);
  assert.deepEqual(resumo(n).map(([a, b, c]) => [a.replace(/ Vl.*$/i, ''), b, c]), [['Caneta esf azul', 2, 6.98], ['Caderno 10 mat', 1, 29.9]]);
  assert.equal(n.total, 36.88);
});

test('comprovante de cartão: só o total, sem item inventado', () => {
  const n = ler(`
VIA CLIENTE
MERCADINHO EXEMPLO
CREDITO A VISTA
**** **** **** 1234
02/01/27 12:30
VALOR R$ 58,40`);
  assert.deepEqual([n.total, n.itens.length, n.forma, n.final], [58.4, 0, 'credito', '1234']);
});

test('desconto no item sai do valor dele; soma que não bate aparece', () => {
  const n = ler(`
LOJA EXEMPLO
ITEM COD DESCRICAO QTD UN VL UNIT VL TOTAL
001 11111 ARROZ 5KG 1 UN X 30,00 30,00
desconto item -2,00
002 22222 FEIJAO 1KG 2 UN X 8,00 16,00
VALOR TOTAL R$ 50,00`);
  assert.deepEqual(n.itens.map((x) => x.valor), [28, 16]);
  assert.deepEqual([conferirNota(n).tipo, conferirNota(n).diferenca], ['difere', 6]);
  assert.equal(conferirNota({ itens: n.itens, total: 44.01 }).tipo, 'centavos');
});

test('linha lida pela metade vem marcada, e texto qualquer não vira nota', () => {
  const n = lerNota([{ t: 'LOJA EXEMPLO', conf: 90 }, { t: 'QTD DESCRICAO VL UNIT VL TOTAL', conf: 90 }, { t: '001 7891 CAFE 500G 2 UN X 19,90 38,80', conf: 90 }, { t: '002 7892 LEITE 1L 1 UN X 5,00 5,00', conf: 40 }, { t: 'TOTAL R$ 44,80', conf: 90 }], { hoje });
  assert.deepEqual(n.itens.map((x) => x.duvida), [true, true]);
  assert.equal(ler('uma foto de paisagem\nsem nada escrito').leu, false);
});

test('QR Code: chave sempre; data e total só quando ele traz; nunca o CPF', () => {
  assert.ok(chaveValida(CHAVE));
  assert.deepEqual(lerQr(`https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|1|ABCDEF0123`), { chave: CHAVE, site: 'https://www.nfce.fazenda.sp.gov.br' });
  const fora = lerQr(`https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|02|137.19|4f5a|1|ABCD`);
  assert.deepEqual([fora.data, fora.total], ['02/01/2027', 137.19]);
  const sat = lerQr(`${CHAVE}|20260911121140|41.00|12345678909|assinatura==`);
  assert.deepEqual(sat, { chave: CHAVE, data: '11/09/2026', hora: '12:11', total: 41 });
  assert.equal(lerQr('https://exemplo.com/promo'), null);
  assert.equal(ler('LOJA\nTOTAL R$ 14,00', { qr: `${CHAVE}|20260911121140|41.00||x` }).total, 41); // vale o do QR
});

test('guardar, buscar pelo item, avisar repetida e não perder ao editar', () => {
  const dados = { contas: [{ id: 'c1', nome: 'Conta' }], cartoes: [], lancamentos: [], brutos: { raiz: {} }, perfil: {} };
  const nota = { loja: 'Supermercado Exemplo', data: '02/01/2027', hora: '18:42', total: 64.8, desconto: 0, acrescimo: 0, chave: CHAVE, itens: [{ nome: 'Sorvete creme', qtd: 2, un: 'UN', preco: 24.9, valor: 49.8, duvida: true }, { nome: 'Cerveja', qtd: 3, preco: 5, valor: 15 }] };
  const f = rascunhoDaNota(dados, nota, { hoje });
  assert.equal(f.contaId, 'c1'); // a única conta
  assert.equal(f.forma, '');
  assert.deepEqual(f.itens[0], { nome: 'Sorvete creme', qtd: 2, un: 'UN', preco: 24.9, valor: 49.8 });
  const { docs } = criarLancamento({ ...f, categoria: f.categoria || 'Alimentação', contaId: 'c1', tipo: 'A Prazo', parcelas: 2, tipoValor: 'total' });
  assert.equal(docs.length, 2);
  assert.ok(docs[0].itens && docs[0].nota && !docs[1].itens);
  assert.equal(buscarLancamentos(docs, 'sorvete', hoje)[0].item, 'Sorvete creme');
  assert.equal(notaRepetida(nota, docs)?.id, docs[0].id);
  assert.equal(notaRepetida({ ...nota, chave: '' }, docs)?.id, docs[0].id);
  assert.equal(notaRepetida({ ...nota, chave: '', total: 10 }, docs), null);
  const e = editarLancamento({ ...docs[0], eventoId: 'ev1' }, docs, { descricao: 'X', valor: 32.4, vencimento: docs[0].vencimento, dataLancamento: '02/01/2027' }, { ano: 2027, mes: 0 });
  assert.equal(e.docs[0].itens.length, 2);
  assert.equal(e.docs[0].eventoId, 'ev1');
  assert.equal(itensParaGuardar([{ nome: '', valor: null }]).length, 0);
});

// ---------- Jeitos vistos em cupons reais (loja, documento e valores trocados) ----------

test('página da Fazenda impressa: a data é a da compra, não a da impressão, e o código não entra no nome', () => {
  const n = lerNota(['20/09/2026, 16:42 Secretaria da Fazenda - Governo do Estado', 'Cupom Fiscal Eletrônico SAT', 'CANTINA EXEMPLO LTDA', 'CNPJ: 00.000.000/0001-00',
    '# COD DESCRIÇÃO QTD UN VL UN R$ (VL TR R$)* VL ITEM R$', '1 204 GUARANA ZERO 1,0000 Uni X 8,00 (0,00) 8,00', '2 251 LIMONADA 2,0000 Uni X14,00 (0,00) 28,00', '3 999 GORJETA SUGERIDA 3,6000 Uni X 1,00 (0,00) 3,60',
    'Total de descontos/ acréscimos sobre o item 0,00', 'TOTAL R$ 39,60', 'Cartão de Crédito 39,60', 'SAT Nº 000000000-00', '05/09/2026 - 18:20:02', 'https://exemplo.gov.br/consulta.aspx 1/1'], { hoje: new Date(2026, 11, 21) });
  assert.deepEqual([n.loja, n.data, n.hora, n.total, n.forma], ['Cantina Exemplo', '05/09/2026', '18:20', 39.6, 'credito']);
  assert.deepEqual(n.itens.map((x) => [x.nome, x.qtd, x.valor]), [['Guarana zero', 1, 8], ['Limonada', 2, 28], ['Gorjeta sugerida', 1, 3.6]]);
  assert.equal(conferirNota(n).tipo, 'certo');
});

test('posto com a conta em duas linhas e nota do site com "Qtde.:1 UN: UN"', () => {
  const p = lerNota(['AUTO POSTO EXEMPLO LTDA', '001 ETANOL HID COMUM', '44,5110 L', '4,2700 190,06', 'QTD. TOTAL DE ITENS 001', 'VALOR TOTAL R$ 190,06', '21/10/2026 12:10:47'], { hoje: new Date(2026, 11, 21) });
  assert.deepEqual(p.itens.map((x) => [x.nome, x.qtd, x.un, x.preco, x.valor]), [['Etanol hid comum', 44.511, 'L', 4.27, 190.06]]);
  const w = lerNota(['RESTAURANTE EXEMPLO LTDA', 'CNPJ: 00.000.000/0001-00', 'FETTUCCINE (Código: 4003 ) Vl. Total', 'Qtde.:1 UN: UN Vl. Unit.: 67 67,00', 'AGUA COM GAS (Código: 1001 ) VI. Total', 'Qtde.:2 ( UN: UN VI. Unit.: 12 24,00', 'Qtd. total de itens: 2', 'Valor a pagar R$: 91,00', 'Tipo de Nota de Débito', 'Cartão de Crédito 91,00']);
  assert.deepEqual(w.itens.map((x) => [x.nome, x.qtd, x.valor]), [['Fettuccine', 1, 67], ['Agua com gas', 2, 24]]);
  assert.equal(w.forma, 'credito');
});

test('pago de dois jeitos não escolhe um; vírgula apagada no preço; total que não bate com o cartão fica em dúvida', () => {
  const base = ['LOJA EXEMPLO', '001 1 CABO 1 UN X 30,00 30,00'];
  assert.equal(lerNota([...base, 'TOTAL R$ 30,00', 'Cartão de Débito 10,00', 'Dinheiro 20,00']).forma, '');
  assert.equal(lerNota([...base, 'TOTAL R$          30 00']).total, 30);
  const n = lerNota([...base, 'TOTAL R$ 80,00', 'Cartão de Débito 30,00']);
  assert.deepEqual([n.total, n.duvidas.total], [80, true]);
});

test('a leitura da IA passa pela mesma desconfiança, e só é oferecida quando a do aparelho saiu ruim', () => {
  const n = notaDaIA({ loja: 'MERCADO EXEMPLO LTDA', data: '20/12/2026', total: 31.4, itens: [{ nome: 'ARROZ', qtd: 1, un: 'UN', preco: 27.9, valor: 27.9 }, { nome: 'PAO', qtd: 1, un: 'UN', preco: 3.5, valor: 3 }, { nome: 'SAL', qtd: 1, un: '', preco: null, valor: null }] });
  assert.deepEqual(n.itens.map((x) => x.duvida), [false, true, true]);
  assert.equal(n.loja, 'Mercado Exemplo');
  assert.equal(leituraRuim(n), true);
  assert.equal(leituraRuim({ leu: true, total: 10, desconto: 0, acrescimo: 0, itens: [{ nome: 'A', valor: 10, qtd: 1 }] }), false);
  assert.equal(notaDaIA({ itens: [], total: null }).leu, false);
});

test('papel curvado: o preço que caiu na linha vizinha volta para o item, e a coluna inteira sobe junto', () => {
  const torta = ['MERCADO X', 'CNPJ 00.000.000/0001-00', '001 7891 ARROZ 5KG', '2 UN X 10,00', '002 7892 PA0 FRANCES 20,00', '1 UN X 7,50', '003 7893 CAFE 500G 7,50', '3 UN X 5,00', '-------- 15,00',
    'QTD. TOTAL DE ITENS', 'VALOR TOTAL R$ 3', 'DESCONTO R$ 42,50', 'VALOR A PAGAR R$ 2,50', '40,00', 'PIX'];
  const n = lerNota(torta, { hoje: new Date(2027, 0, 2) });
  assert.deepEqual(n.itens.map((x) => [x.nome, x.valor]), [['Arroz 5kg', 20], ['Pao frances', 7.5], ['Cafe 500g', 15]]);
  assert.equal(n.total, 40);
  assert.equal(n.desconto, 2.5);
  assert.equal(conferirNota(n).tipo, 'certo');
});

test('comanda de entrega: loja no rodapé, taxas somadas, desconto, combo com a bebida e voucher à parte', () => {
  const n = lerNota(['Pedido No 10', '99Food No 200', '01/01/2027 21:00', 'ENTREGA', 'Cliente: Fulana', 'ITENS DO PEDIDO', '2 Comb Crispy R$ 171,00', '2 Coca-cola Zero', 'Subtotal R$ 171,00', 'Taxa de entrega R$ 11,99', 'Taxa adicional R$ 5,34',
    'Desconto -R$69,62', 'Total R$ 118,71', 'FORMAS DE PAGAMENTO', '99Food Voucher (PAG0) R$ 22,50', '99Food (PAG0) R$ 96,21', 'PAGO ONLINE', 'Loja: Artes burger'], { hoje: new Date(2027, 0, 2) });
  assert.equal(n.loja, 'Artes burger');
  assert.deepEqual(n.itens.map((x) => [x.nome, x.qtd, x.valor]), [['Comb Crispy + 2 coca-cola zero', 2, 171]]);
  assert.deepEqual([n.desconto, n.acrescimo, n.total, n.voucher], [69.62, 17.33, 118.71, 22.5]);
  assert.equal(conferirNota(n).tipo, 'certo');
});

test('cupom com impressão falhada: o x que sumiu e o nome da loja', () => {
  const n = lerNota(['CENTRO SUPERNERCADDS (VILA C.)', 'CNPJ:00.000.000/0001-00', '# I COD I DESC I QTD I UN I VL UN R$ I VL TOTAL R$', '001 169355 SUCO PESSEG0 1 UN : 4,29 4.29', '002 141949 AGUA DE COC 1 UN x 12,99 12,99', 'Valor a pagar R$ 17,28', 'Cartao debito 17,28']);
  assert.equal(n.loja, 'Centro Supermercados (Vila C.)');
  assert.deepEqual(n.itens.map((x) => [x.nome, x.valor]), [['Suco pessego', 4.29], ['Agua de coc', 12.99]]);
  assert.equal(conferirNota(n).tipo, 'certo');
});

test('página da Fazenda no celular: o relógio e o botão do navegador não viram loja', () => {
  const n = lerNota(['00:55 64', 'Câmera', 'DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR', 'ELETRÔNICA', 'MERCEARIA JARDIM LT', 'CNPJ:00.000.000/0001-00', 'SORVETE NAPOL (Código: 156849) VI. Total', 'Qtde.:1 UN: UN VI. Unit.: 25,99 25,99', 'Valor a pagar R$: 25,99']);
  assert.equal(n.loja, 'Mercearia Jardim');
  assert.equal(n.total, 25.99);
});

test('tabela com as colunas coladas: o código e a quantidade não entram no nome', () => {
  const n = ler(`MERCADINHO
CNPJ: IE:
DANFE NFC-e Documento Auxiliar da Nota Fiscal de
Código Descrição Qtde Un Vl Unit Vl Total
51354 COXA E SOBRECOXA 4,28KG 5,48 23,43
25897 ACUCAR NORDESTE 1,00UN5,18 5,18
25897ACUCAR NORDESTE 1,00UN2,59 2,59
QTD. TOTAL DE ITENS 3
VALOR TOTAL R$ 31,20
01-Dinheiro 31.20`);
  assert.deepEqual(n.itens.map((x) => [x.nome, x.qtd, x.un, x.valor]), [['Coxa e sobrecoxa', 4.28, 'KG', 23.43], ['Acucar nordeste', 1, 'UN', 5.18], ['Acucar nordeste', 1, 'UN', 2.59]]);
});

test('nota antiga: a data de emissão entra, marcada para conferir; data antiga solta não', () => {
  const n = ler('LOJA EXEMPLO\nTOTAL R$ 10,00\nN. 5096 Série: 101 Data de emissão: 03/03/2016 14:15:39');
  assert.deepEqual([n.data, n.hora, n.duvidas.data], ['03/03/2016', '14:15', true]);
  assert.equal(ler('LOJA EXEMPLO\nTOTAL R$ 10,00\nDesde 03/03/2016').data, '');
});

test('foto pequena: o valor que sumiu ou saiu trocado é o que fecha com o total', () => {
  const papel = (total) => `MERCADO EXEMPLO
Cod Descr. Qtd. Unid. Preco Total
7897517209650 ERVILHA EXEMPLO 1 UN x 2.96
7896102503814 MOLHO T0M EXEMPLO 1 IN x 4.25 4.25
790B956528404 SHAMPOO EXEMPLO I UN x 14.99 14.99
7891515557454 REQUEIJAO EXEMPLO 1 UN x79.50 9.50
84 QUEIJO EXEMPLO 0.134 XG x 49,90 6.69
4621 LIMAO NAC10NAL D.544 K6 K 26.99 14.58
14 ABACAXI 1 UN x 3.95
VALOR A PAGAR R$ ${total}
Cartao de debito 26.35
Carteo de credito 30.69`;
  const n = ler(papel('57.04'));
  assert.deepEqual(n.itens.map((x) => [x.nome, x.qtd, x.un, x.valor, x.duvida]), [['Ervilha exemplo', 1, 'UN', 2.98, true], ['Molho tom exemplo', 1, 'UN', 4.25, false], ['Shampoo exemplo', 1, 'UN', 14.99, false],
    ['Requeijao exemplo', 1, 'UN', 9.5, false], ['Queijo exemplo', 0.134, 'KG', 6.69, false], ['Limao nacional', 0.544, 'KG', 14.68, true], ['Abacaxi', 1, 'UN', 3.95, false]]);
  assert.deepEqual([conferirNota(n).tipo, n.forma, n.duvidas.total], ['certo', '', false]);
  // não fecha de jeito nenhum: a conta preenche o que faltou, marcado
  const m = ler(papel('90.00'));
  assert.deepEqual([m.itens[6].valor, m.itens[6].duvida, conferirNota(m).tipo], [3.95, true, 'difere']);
});
