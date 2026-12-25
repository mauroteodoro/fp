// A peneira das notificações. O erro grave é barrar uma movimentação de verdade:
// a primeira lista é a mais importante. Fora as duas que chegaram ao Mauro (Itaú e
// PagBank), os textos são escritos para o teste no jeito dos bancos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peneirar, separarApp, ehMovimento } from '../../app/js/motor/peneira.js';

const tipo = (t) => peneirar(separarApp(t).texto).tipo;
const errados = (lista, ...certos) => lista.filter((t) => !certos.includes(tipo(t))).map((t) => `${tipo(t)}: ${t}`);

const MOVIMENTOS = [
  'Itaú | Pix recebido | Você recebeu R$ 0,01 de Mauro, CPF XXX.123.456-XX.',
  'Nubank | Compra no débito aprovada | Compra de R$ 17,00 em ACADEMIA CEMI',
  'Nubank | Compra no crédito aprovada | Compra de R$ 1.250,90 APROVADA em LOJA SOL para o cartão com final 1234.',
  'Nubank | Transferência recebida | Você recebeu uma transferência de R$ 300,00 de ANA LIMA.',
  'Nubank | Transferência recebida | Recebemos sua transferência de R$ 300,00.',
  'Nubank | Pagamento realizado | Boleto de R$ 187,30 pago com sucesso',
  'Itaú | Compra aprovada | Compra aprovada no cartão final 1234, no valor de R$ 45,90 em 24/12 às 14:32, em POSTO SHELL. Limite disponível: R$ 3.000,00',
  'Itaú | Pix enviado | Você enviou R$ 50,00 para Maria.',
  'Inter | Pix enviado | Pix de R$ 500,00 enviado para Mauro Teodoro',
  'Inter | Compra | Compra no débito de R$ 5,00 em LOJA',
  'Mercado Pago | Você pagou R$ 32,50 | Pagamento para Farmácia Central com Pix',
  'Mercado Pago | Ana Paula te enviou R$ 20,00 | Já está na sua conta',
  'PagBank | Venda aprovada | Venda no crédito de R$ 120,00 aprovada',
  'PagBank | Pix recebido | R$ 80,00 de JOAO SOUZA',
  'C6 Bank | Salário | Salário de R$ 4.200,00 caiu na sua conta corrente.',
  'Caixa | Débito | Foi debitado R$ 89,90 da sua conta: CONTA DE LUZ',
  'Bradesco | Saque | Saque de R$ 200,00 realizado em 24/12',
  'Santander | Transação | Transação de R$ 60,00 aprovada em UBER',
  'Banco do Brasil | Pagamento | Pagamento de R$ 99,90 efetuado para CLARO',
  // palavras de propaganda que não podem derrubar uma compra
  'Nubank | Compra no débito aprovada | Compra de R$ 45,00 em SUPER OFERTAS MERCADO',
  'Inter | Compra aprovada | Compra de R$ 30,00 aprovada em GANHE MAIS ATACADO',
  'Inter | Compra aprovada | Compra de R$ 80,00 aprovada em CASA DO DESCONTO. Aproveite e ganhe cashback!',
  'Itaú | Compra aprovada | Compra de R$ 900,00 aprovada em MAGAZINE LUIZA. Aproveite e parcele a fatura em até 12x.',
  'PicPay | Cashback | Você recebeu R$ 5,00 de cashback!',
  'PicPay | Pix recebido | Você recebeu R$ 10,00 de Ana. Indique amigos e ganhe R$ 20,00!',
  'Mercado Pago | Pagamento aprovado | Você pagou R$ 58,00 com código QR em BAR DO ZE',
  'Nubank | Estorno | Compra cancelada. Estorno de R$ 50,00 recebido.',
  'Itaú | Pix agendado enviado | Seu Pix agendado de R$ 70,00 para Ana foi realizado',
  'Itaú | Compra aprovada | Compra de R$ 70,00 aprovada em POSTO. Se não reconhece, ela pode ser cancelada no app.',
  'Itaú | Compra aprovada | Pagamento de R$ 50,00 aprovado em LOJA. Entra na sua fatura atual.',
  // avisos de envio e pagamento, no jeito dos principais bancos
  'Nubank | Transferência realizada | Você transferiu R$ 50,00 para ANA LIMA.',
  'Nubank | Pix enviado | Sua transferência de R$ 50,00 para ANA LIMA foi enviada com sucesso.',
  'Inter | Pix enviado com sucesso | Você enviou um Pix de R$ 50,00 para ANA LIMA - Itaú',
  'Itaú | Pix realizado | Pix de R$ 50,00 para Ana realizado com sucesso.',
  'Itaú | Transferência via Pix | Você fez um Pix de R$ 50,00 para Ana Lima',
  'Mercado Pago | Transferência enviada | Você enviou R$ 50,00 para Ana Lima',
  'PagBank | Pix enviado | Seu Pix de R$ 50,00 para Ana Lima foi enviado',
  'PicPay | Pagamento feito | Você pagou R$ 50,00 a Ana Lima',
  'Bradesco | Pix | Pix enviado no valor de R$ 50,00 para Ana Lima',
  'Santander | Pix enviado | Pix no valor de R$ 50,00 enviado para Ana Lima',
  'Caixa | Pix | Pix efetuado no valor de R$ 50,00 para Ana Lima',
  'Banco do Brasil | Pix enviado | Pix de R$ 50,00 enviado para Ana Lima em 24/12',
  'C6 Bank | Pix enviado | Transferência Pix de R$ 50,00 realizada para Ana Lima',
  'Revolut | Pagamento | Você enviou R$ 50,00 para Ana Lima',
];
const PROPAGANDA = [
  'PagBank | 🚨 Não perca seu cashback! | Ainda dá tempo de atingir seu desafio mensal de R$ 2.310,00 em vendas, cadastrar sua chave Pix e ganhar R$ 10,00 de cashback exclusivo.',
  'Inter | Oferta | Ganhe até R$ 50,00 de cashback',
  'PicPay | Convide amigos | Indique um amigo e ganhe R$ 20,00 por indicação',
  'Itaú | Crédito para você | Empréstimo pré-aprovado de R$ 5.000,00. Simule agora!',
  'Nubank | Aproveite | R$ 3.000,00 de limite extra no empréstimo esperando por você',
  'Mercado Pago | Cupom | Aproveite R$ 15,00 de desconto na sua próxima compra',
  'PagBank | Últimos dias | Participe da campanha e concorra a R$ 10.000,00',
  'Santander | Que tal um consórcio? | Parcelas a partir de R$ 199,00',
  'Inter | Só hoje | Invista a partir de R$ 100,00 no CDB que rende 110% do CDI',
  'Inter | Crédito | Você tem R$ 2.000,00 de limite. Aproveite!',
  'PicPay | Presente | Você recebeu um cupom de R$ 20,00. Aproveite!',
];

test('nenhuma movimentação é barrada nem vira dúvida', () => assert.deepEqual(errados(MOVIMENTOS, 'movimento'), []));

test('propaganda clara é barrada', () => {
  assert.deepEqual(errados(PROPAGANDA, 'barrada'), []);
  for (const t of PROPAGANDA) assert.equal(ehMovimento(t), false);
});

test('na dúvida aparece, sem certeza', () => {
  assert.deepEqual(errados([
    'Inter | Aviso | R$ 19,90 NETFLIX', 'Inter | Aviso | R$ 19,90 SUPER OFERTAS DESCONTOS', 'PagBank | Novidade | R$ 50,00 esperando por você',
    'PagBank | Pix | Ganhe R$ 10,00 de cashback com Pix enviado hoje', 'Nubank | Resumo | Você gastou R$ 1.200,00 este mês',
    'Itaú | Fatura paga | Recebemos o pagamento da sua fatura de R$ 1.200,00', 'Caixa | Boleto | Seu boleto de luz no valor de R$ 187,30 vence em 3 dias.',
    'Itaú | Compra aprovada | Compra de R$ 70,00 em POSTO. Transação cancelada',
    // movimento sem o valor: aparece, e a pessoa completa
    'Inter | Pix recebido | Você recebeu um Pix de Ana', 'BTG Pactual | Transferência recebida | Você recebeu uma transferência de Ana Lima',
  ], 'duvida'), []);
});

test('recusada, agendada e aviso de fatura são barradas; código e texto sem valor somem', () => {
  assert.deepEqual(errados([
    'Itaú | Compra não aprovada | Compra de R$ 45,90 em POSTO SHELL não foi aprovada', 'Itaú | Compra recusada | Compra de R$ 45,90 em POSTO',
    'Inter | Pix agendado | Pix de R$ 50,00 agendado para 26/12', 'Itaú | Sua fatura fechou | Valor R$ 1.200,00 vence dia 12',
  ], 'barrada'), []);
  assert.deepEqual(errados(['', ' |  | ', 'Vard | Teste | Teste do Varde', 'Inter | Oi | Novidades', 'Itaú | Código | Seu código de segurança é 123456. Compra de R$ 50,00', 'Inter | Novo acesso | Sua conta foi acessada',
    'Inter | Mensagem | Você recebeu uma mensagem do gerente', 'Itaú | Pix agendado | Seu Pix foi agendado', 'Inter | Pix | Seu Pix não foi realizado', 'PicPay | Cashback | Pix enviado hoje rende cashback'], 'nada'), []);
});
