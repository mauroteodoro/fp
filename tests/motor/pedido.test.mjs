// Falar do jeito de cada um: o pedido, a cortesia e os nomes dos campos ("a descrição é…",
// "Valor:") não entram no lançamento, e cada informação vai para o seu campo, em qualquer ordem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entenderFala } from '../../app/js/motor/assistente.js';
import { entender } from '../../app/js/motor/entender.js';
import { lerPedidoDeMudanca } from '../../app/js/motor/mexer.js';
import { pedeLancamento } from '../../app/js/motor/pedido.js';
import { pareceFala, juntarLapidado } from '../../app/js/motor/lapidar.js';

const dados = {
  lancamentos: [], perfil: {},
  contas: [{ id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }, { id: 'i', nome: 'Itaú', banco: 'itau' }, { id: 'n', nome: 'Nubank', banco: 'nubank' }],
  cartoes: [{ id: 'ci', tipo: 'credito', contaId: 'i', final: '1111', fechamento: 28, vencimento: 5 }],
};
const hoje = new Date(2026, 11, 25);
const T = 'Taxa de obra - Casa 289T', O = 'É uma estimativa no valor de R$ 2.000 que será dividido entre mim e a Isa';
const P = { v: 1000, c: 'i', f: 'pix', de: '20/03/2027', ate: '20/10/2027' };
// d descrição, v valor, c conta, f forma, de/ate período, dt data, o observação, p parcelas, n natureza
const FALAS = [
  ['Lançamento: taxa de obra, casa 289T. Valor: R$ 1.000,00. Período: de 20 de Marco de 2027 a 20 de outubro de 2027. Forma de pagamento: Pix, Conta Itaú. Observação: é uma estimativa no valor de R$ 2.000,00, que será dividido entre mim e a Isa.',{d:T,...P,o:'É uma estimativa no valor de R$ 2.000,00, que será dividido entre mim e a Isa'}],
  ['Nome da descrição da conta, taxa de obra 289T. Coloca para mim o lançamento de um gasto a partir de dia 20 de março de 2027 e vai até outubro de 2027, também no dia 20. Vai ser, a forma de pagamento será no Pix. E é no valor de R$ 1.000. A conta é do Itaú. E coloque na observação que é uma estimativa no valor de R$ 2.000 que será dividido entre mim e a Isa.',{d:'Taxa de obra 289T',...P,o:O}],
  ['Ó, coloca para mim, fazendo a favor, o lançamento de um gasto a partir de dia 20 de março de 2027 e vai até outubro de 2027, também no dia 20. Vai ser, a forma de pagamento será no Pix. E é no valor de R$ 1.000. A conta é do Itaú. A descrição é taxa de obra casa 289T. E coloque na observação que é uma estimativa no valor de R$ 2.000 que será dividido entre mim e a Isa.',{d:T,...P,o:O}],
  ['lança pra mim por favor taxa de obra da casa 289T, mil reais, todo mês do dia 20 de março de 2027 até 20 de outubro de 2027, no pix do Itaú',{d:T,...P}],
  ['Lança para mim, fazendo o favor, um gasto com a descrição combustível, no valor de 50 reais, no Pix do Itaú',{d:'Combustível',v:50,f:'pix',c:'i'}],
  ['Faz um favor para mim, coloca aí um gasto de 50 reais de combustível no pix',{d:'Combustível',v:50,f:'pix'}],
  ['Oi, tudo bem? Coloca pra mim aí um gasto de 35 reais na padaria hoje, pode ser?',{d:'Padaria',v:35}],
  ['Você pode colocar para mim um gasto de 50 reais no mercado?',{d:'Mercado',v:50}],
  ['Consegue lançar pra mim 120 reais de conta de luz no débito do Itaú?',{d:'Conta de luz',v:120,f:'debito',c:'i'}],
  ['Descrição: conta de luz. Valor: 120 reais. Conta: Itaú. Forma de pagamento: débito.',{d:'Conta de luz',v:120,f:'debito',c:'i'}],
  ['Descrição conta de luz valor 120 reais conta Itaú forma de pagamento débito',{d:'Conta de luz',v:120,f:'debito',c:'i'}],
  ['Valor 80 reais, descrição presente da Isabela, categoria lazer, forma de pagamento pix, conta Nubank',{d:'Presente da Isabela',v:80,f:'pix',c:'n',cat:'Lazer'}],
  ['O nome do gasto é aluguel, o valor é de 1.500 reais, todo dia 10, conta do Itaú, forma de pagamento é no Pix',{d:'Aluguel',v:1500,f:'pix',c:'i'}],
  ['Eu quero que você lance um gasto chamado academia no valor de 99 reais no cartão de crédito do Itaú',{d:'Academia',v:99,f:'credito',c:'i'}],
  ['Coloca como descrição mercado do mês, valor 430 reais, foi no débito do Itaú',{d:'Mercado do mês',v:430,f:'debito',c:'i'}],
  ['Bota na descrição almoço com a família, o valor foi 180 reais e a forma de pagamento foi Pix',{d:'Almoço com a família',v:180,f:'pix'}],
  ['Então, é o seguinte, eu gastei 45 reais com remédio na farmácia, tá? Foi no pix do Nubank, tá bom?',{d:'Remédio na farmácia',v:45,f:'pix',c:'n'}],
  ['Quero fazer um lançamento. É um gasto de 200 reais. É de manutenção do carro. Foi pago no Pix, na conta do Itaú.',{d:'Manutenção do carro',v:200,f:'pix',c:'i'}],
  ['Faz um lançamento aí pra mim, por gentileza. O gasto foi com uber, deu 23 reais e 50 centavos, no crédito do Itaú. Obrigado.',{d:'Uber',v:23.5,f:'credito',c:'i'}],
  ['Preciso que você registre uma despesa. O título é seguro do carro. O valor é 210 reais por mês. Começa em janeiro de 2027 e termina em dezembro de 2027.',{d:'Seguro do carro',v:210,de:'01/01/2027',ate:'31/12/2027'}],
  ['Anota pra mim, por favor, uma entrada de 500 reais, é de um freela que eu fiz, caiu no Nubank',{v:500,c:'n',n:'Receita',d:'Freela'}],
  ['Lançamento novo: gasolina, 100 reais, Pix, Itaú',{d:'Gasolina',v:100,f:'pix',c:'i'}],
  ['Coloca um gasto aí. Descrição: ração do cachorro. Valor: 150. Data: ontem. Forma: Pix. Banco: Nubank. Categoria: pets.',{d:'Ração do cachorro',v:150,f:'pix',c:'n',dt:'24/12/2026'}],
  ['por gentileza adiciona um gasto referente a conserto da geladeira, valor total de 350 reais, em 2 vezes no cartão de crédito do Itaú',{d:'Conserto da geladeira',v:350,f:'credito',c:'i',p:2}],
  ['Olha só, eu comprei um tênis pro meu filho, custou 300 reais, parcelei em 3 vezes no cartão do Itaú, coloca aí pra mim',{d:'Tênis pro meu filho',v:300,f:'credito',c:'i',p:3}],
  ['Lança um gasto de 60 reais, a descrição é pizza, e na observação coloca que foi com os amigos',{d:'Pizza',v:60,o:'Foi com os amigos'}],
  ['Coloque a descrição como dentista, no valor de 250 reais, a data é dia 28 de dezembro, no Pix, conta Itaú',{d:'Dentista',v:250,f:'pix',c:'i',dt:'28/12/2026'}],
  ['Meu amigo, anota um gasto pra mim fazendo favor: cinema, quarenta reais, no pix',{d:'Cinema',v:40,f:'pix'}],
  ['Claude, lança 30 reais de estacionamento no débito',{d:'Estacionamento',v:30,f:'debito'}],
  ['Eu queria lançar um gasto que é a mensalidade da escola, no valor de 800 reais, todo dia 5, a partir de fevereiro de 2027 até dezembro de 2027, no Pix do Itaú',{d:'Mensalidade da escola',v:800,f:'pix',c:'i',de:'05/02/2027',ate:'05/12/2027'}],
  ['Põe aí: internet, 99,90, vencimento dia 10, conta Itaú, ainda não paguei',{d:'Internet',v:99.9,c:'i'}],
  ['coloca um gasto com nome de festa da Isa, 90 reais, forma de pagamento em dinheiro',{d:'Festa da Isa',v:90,f:'dinheiro'}],
  ['vai ser um gasto de 70 reais com corte de cabelo, e a conta vai ser a do Nubank, forma de pagamento vai ser Pix',{d:'Corte de cabelo',v:70,f:'pix',c:'n'}],
  ['O lançamento é de uma compra de material de construção no valor de R$ 640, forma de pagamento crédito, cartão do Itaú, em quatro vezes',{d:'Material de construção',v:640,f:'credito',c:'i',p:4}],
  ['Gasto: farmácia. Valor: 32,50. Pagamento: Pix. Conta: Nubank.',{d:'Farmácia',v:32.5,f:'pix',c:'n'}],
  // as palavras que também são conteúdo ficam
  ['conta de água 80 reais no pix do Itaú',{d:'Conta de água',v:80}],
  ['taxa de lançamento de imóvel 300 reais',{d:'Taxa de lançamento de imóvel',v:300}],
  ['pagamento da Isabela 200 reais no pix',{d:'Pagamento da Isabela',v:200}],
  ['gastei 40 reais com um favor pro João',{d:'Favor pro João',v:40}],
  ['presente para mim 90 reais',{d:'Presente para mim',v:90}],
  ['nome sujo acordo Serasa 200 reais',{d:'Nome sujo acordo Serasa',v:200}],
  ['curso de forma de bolo 60 reais',{d:'Curso de forma de bolo',v:60}],
  ['ganhei 100 reais de presente da minha avó',{v:100,n:'Receita'}],
  ['Oi Claude, tudo bem? Por favor, coloque para mim um lançamento. É uma despesa. O nome é plano de saúde. O valor é de 480 reais. Todo mês, no dia 15. Conta do Itaú, no débito.',{d:'Plano de saúde',v:480,c:'i',f:'debito'}],
  ['Então eu quero lançar o seguinte: comprei um fone de ouvido, foi 199,90, no Pix, saiu do Nubank',{d:'Fone de ouvido',v:199.9,f:'pix',c:'n'}],
  ['no valor de 300 reais, no pix do Itaú, coloca pra mim aí a conta do dentista',{d:'Conta do dentista',v:300,f:'pix',c:'i'}],
  ['Pix de 80 reais pra Maria, é da faxina, coloca aí',{v:80,f:'pix'}],
  ['anota aí que eu gastei 27 reais com lanche',{d:'Lanche',v:27}],
  ['registra que eu paguei 90 reais na conta de internet hoje no débito do Itaú',{d:'Conta de internet',v:90,f:'debito',c:'i'}],
  ['lança uma despesa com descrição de material escolar, valor de R$ 230,00, na conta do Nubank, por favor, tá?',{d:'Material escolar',v:230,c:'n'}],
  ['A despesa se chama revisão da moto, custou 400 reais, foi paga no Pix pela conta do Itaú',{d:'Revisão da moto',v:400,f:'pix',c:'i'}],
  ['Coloca aí pra mim, a data é ontem, o valor é 65 reais, o nome é lavagem do carro, foi no Pix',{d:'Lavagem do carro',v:65,f:'pix',dt:'24/12/2026'}],
  ['Me faz um favor, lança 15 reais de estacionamento, obrigado',{d:'Estacionamento',v:15}],
  ['Poderia anotar uma receita de 1.200 reais referente à venda do sofá, entrou no Itaú?',{d:'Venda do sofá',v:1200,c:'i',n:'Receita'}],
  ['Quero que coloque uma conta a pagar, descrição IPTU, valor 890 reais, vencimento dia 10 de janeiro, na conta Itaú, forma de pagamento Pix, observação: primeira parcela',{d:'IPTU',v:890,c:'i',f:'pix',o:'Primeira parcela'}],
  ['É um gasto de 1.000 reais por mês. De 20 de março de 2027 até 20 de outubro de 2027. É a taxa de obra da casa 289T. Pix. Itaú.',{d:T,...P}],
  ['o gasto é de 50 reais com gasolina no cartão de crédito do Itaú',{d:'Gasolina',v:50,f:'credito',c:'i'}],
  ['Valor de 45 reais, farmácia, coloca aí por gentileza, foi hoje no débito',{d:'Farmácia',v:45,f:'debito'}],
  ['Título: Netflix. Valor: 55,90. Todo mês. Cartão de crédito Itaú.',{d:'Netflix',v:55.9,f:'credito',c:'i'}],
  ['por favor lança cabeleireiro 80 reais observação foi com a Isabela',{d:'Cabeleireiro',v:80,o:'Foi com a Isabela'}],
  ['adicione um novo gasto, padaria, doze reais e cinquenta centavos, em dinheiro',{d:'Padaria',v:12.5,f:'dinheiro'}],
  ['bota pra mim 60 reais de presente pro Dia das Mães no pix',{d:'Presente pro dia das Mães',v:60,f:'pix'}],
  ['quero registrar a compra de uma geladeira por 3.200 reais em 10 vezes no cartão de crédito do Itaú',{d:'Geladeira',v:3200,f:'credito',p:10}],
  ['coloca pra mim o pagamento da diarista, 180 reais, no Pix do Itaú',{d:'Pagamento da diarista',v:180}],
  ['Descrição, aluguel. Valor, mil e duzentos reais. Forma de pagamento, Pix. Conta, Itaú. Vencimento, dia 5 de janeiro.',{d:'Aluguel',v:1200,f:'pix',c:'i'}],
  ['tá, coloca então uma despesa aí de cem reais, é que eu comprei uma blusa, foi no Pix',{d:'Blusa',v:100,f:'pix'}],
  ['queria que você colocasse pra mim um gasto de 75 reais que eu tive com o veterinário',{d:'Veterinário',v:75}],
  ['lança aí, almoço de domingo, 95 reais, e a observação é que o João vai devolver metade',{d:'Almoço de domingo',v:95,o:'O João vai devolver metade'}],  ['bom dia, eu preciso lançar uma despesa que eu tive ontem, foi no mercado, deu 230 reais, paguei no débito do Itaú', { d: 'Mercado', v: 230, c: 'i', f: 'debito', dt: '24/12/2026' }],
  ['Lança aí o aluguel, dois mil reais, todo dia 5, começando em janeiro de 2027 até dezembro de 2027, na conta do Itaú, no Pix', { d: 'Aluguel', v: 2000, c: 'i', f: 'pix', de: '05/01/2027', ate: '05/12/2027' }],
  ['O valor é 70 reais, a forma de pagamento é Pix, a conta é o Nubank e a descrição é presente do Pedro', { d: 'Presente do Pedro', v: 70, c: 'n', f: 'pix' }],
  ['Coloca assim: na descrição, passagem de ônibus; no valor, 45 reais; e na observação, viagem para Santos', { d: 'Passagem de ônibus', v: 45, o: 'Viagem para Santos' }],
  ['anota pra mim aí na conta do Itaú o gasto com a manicure de quarenta e cinco reais', { d: 'Manicure', v: 45, c: 'i' }],
  ['Olha, faz o seguinte, lança vinte reais de pão na padaria, foi em dinheiro, só isso', { d: 'Pão na padaria', v: 20, f: 'dinheiro' }],
  ['marca aí pra mim 30 reais de uber', { d: 'Uber', v: 30 }],
];

const campos = (x) => ({ d: x.descricao, v: x.valor, c: x.contaId, f: x.forma, de: x.vencimento, ate: x.ate, o: x.observacao, cat: x.categoria, p: x.parcelas, n: x.natureza, dt: x.dataLancamento });
const conferir = (f, esperado, frase) => {
  assert.ok(f, `nada entendido: ${frase}`);
  const g = campos(f);
  assert.deepEqual(Object.fromEntries(Object.keys({ o: '', ...esperado }).map((k) => [k, g[k]])), { o: '', ...esperado }, frase);
};

test('fala natural: no formulário, cada informação vai para o seu campo', () => {
  for (const [frase, esperado] of FALAS) conferir(entenderFala(frase, dados, hoje, { parcial: true }), esperado, frase);
});

test('fala natural: no assistente também, e sem confundir com correção', () => {
  for (const [frase, esperado] of FALAS) {
    assert.equal(lerPedidoDeMudanca(frase, dados, { hoje }), null, frase);
    if (pedeLancamento(frase)) conferir(entender(frase, dados, { hoje }).rascunho, esperado, frase);
  }
});

test('dito inteiro de novo com um cartão aberto é outro lançamento; um campo só é correção', () => {
  const sobre = { rascunho: entenderFala(FALAS[0][0], dados, hoje) };
  assert.equal(lerPedidoDeMudanca(FALAS[0][0], dados, { hoje, sobre }), null);
  assert.equal(lerPedidoDeMudanca('a descrição é taxa da prefeitura', dados, { hoje, sobre }).rascunho.descricao, 'Taxa da prefeitura');
});

test('pergunta com valor continua pergunta', () => {
  for (const t of ['quanto eu gastei com a conta: Itaú?', 'como coloco um gasto de 50 reais?', 'posso gastar 50 reais?', 'por favor, e se eu ganhar um aumento de 500 pra mim', 'dá pra viver com 3 mil por mês', 'gastos acima de 500 em agosto por favor', 'qual é o valor: 50 ou 60?']) assert.equal(pedeLancamento(t), false, t);
});

test('a IA só arruma o nome que ainda parece conversa', () => {
  assert.ok(pareceFala('Coloca para mim um gasto de pão') && pareceFala('Descrição pão') && !pareceFala('Taxa de obra - Casa 289T'));
  const f = { natureza: 'Despesa', descricao: 'Coloca para mim um gasto de pão', observacao: '', categoria: 'Alimentação', subcategoria: '' };
  assert.equal(juntarLapidado(f, { descricao: 'Pão' }, 'coloca para mim um gasto de pão', []).descricao, 'Pão');
  assert.equal(juntarLapidado(f, { descricao: 'Bolo de cenoura' }, 'coloca para mim um gasto de pão', []).descricao, undefined);
});
