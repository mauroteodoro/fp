// Notificação do banco vira rascunho; o que não é movimento é descartado. Os
// textos são exemplos escritos para o teste, não cópias de avisos reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerNotificacao, prepararChegadas } from '../../app/js/motor/notificacao.js';

const dados = {
  lancamentos: [], perfil: { nome: 'Mauro Teodoro' },
  contas: [{ id: 'n', nome: 'Nubank', banco: 'nubank' }, { id: 'i', nome: 'Inter', banco: 'inter' }, { id: 'mp', nome: 'Mercado Pago', banco: 'mp' }, { id: 'it', nome: 'Itaú', banco: 'itau' }],
  cartoes: [{ id: 'x', tipo: 'credito', contaId: 'it', final: '1234', fechamento: 5, vencimento: 12 }],
};
const quando = new Date(2026, 11, 24, 14);
const ler = (t) => lerNotificacao(t, dados, quando);

test('compra, Pix e entrada: valor, loja, conta e forma', () => {
  const casos = {
    'Nubank | Compra no débito aprovada | Compra de R$ 17,00 em ACADEMIA CEMI': ['Despesa', 'Academia Cemi', 17, 'n', 'debito'],
    'Itaú | Compra aprovada | Compra aprovada no cartão final 1234, no valor de R$ 45,90 em 24/12 às 14:32, em POSTO SHELL. Limite disponível: R$ 3.000,00': ['Despesa', 'Posto Shell', 45.9, 'it', 'credito'],
    'Itaú | Compra aprovada | Compra de R$ 1.250,90 APROVADA em LOJA SOL para o cartão com final 1234.': ['Despesa', 'Loja Sol', 1250.9, 'it', 'credito'],
    'Inter | Compra aprovada | Compra no cartão de débito de R$ 25,00 em PAG*PADARIA SOL LTDA às 08:10': ['Despesa', 'Padaria Sol', 25, 'i', 'debito'],
    'Inter | Pix enviado | Você enviou um Pix de R$ 50,00 para MARIA DA SILVA.': ['Despesa', 'Maria da Silva', 50, 'i', 'pix'],
    'Mercado Pago | Você pagou R$ 32,50 | Pagamento para Farmácia Central com Pix': ['Despesa', 'Farmácia Central', 32.5, 'mp', 'pix'],
    'Inter | Pix recebido | Você recebeu um Pix de R$ 80,00 de JOAO SOUZA': ['Receita', 'Joao Souza', 80, 'i', ''],
    'Mercado Pago | Pix recebido | Ana Paula te enviou R$ 20,00': ['Receita', 'Ana Paula', 20, 'mp', ''],
  };
  for (const [t, esperado] of Object.entries(casos)) {
    const { f, avisos, falta } = ler(t);
    assert.deepEqual([f.natureza, f.descricao, f.valor, f.contaId, f.forma], esperado, t);
    // o nome de uma pessoa não diz a categoria: o app pergunta, não inventa
    assert.deepEqual([avisos, falta], f.categoria ? [[], ''] : [['Falta a categoria'], 'categoria'], t);
  }
  const p = ler('Itaú | Itaú | Compra de R$ 300,00 em 3x aprovada no seu cartão final 1234 em MAGAZINE LUIZA').f;
  assert.deepEqual([p.descricao, p.parcelas, p.tipo, p.cartaoId, p.vencimento, p.pago], ['Magazine Luiza', 3, 'A Prazo', 'x', '12/01/2027', false]);
});

test('recusada, fatura e propaganda são barradas com o motivo; sem valor é descartada', () => {
  for (const t of ['Itaú | Compra não aprovada | Compra de R$ 45,90 em POSTO SHELL não foi aprovada', 'Itaú | Sua fatura fechou | Valor R$ 1.200,00 vence dia 12',
    'Inter | Oferta | Ganhe até R$ 50,00 de cashback']) assert.deepEqual([ler(t).tipo, !!ler(t).motivo], ['barrada', true], t);
  for (const t of ['Vard | Teste | Teste do Vard', '']) assert.equal(ler(t), null, t);
});

test('na dúvida, avisa em vez de adivinhar', () => {
  assert.match(ler('Inter | Pix enviado | Pix de R$ 500,00 enviado para Mauro Teodoro').avisos.join(), /contas suas/);
  assert.match(ler('Banco X | Compra | Compra no débito de R$ 5,00 em LOJA').avisos.join(), /conta/);
  assert.match(ler('Inter | Compra | Compra no crédito de R$ 5,00 em LOJA').avisos.join(), /Cadastre/);
  const semForma = ler('Inter | Compra aprovada | Compra de R$ 5,00 em PADARIA SOL');
  assert.deepEqual([semForma.f.forma, semForma.falta, semForma.avisos], ['', 'forma', ['Foi débito ou crédito?']]);
  assert.match(ler('Inter | Aviso | R$ 19,90 NETFLIX').avisos.join(), /Não reconheci/);
});

test('repetida e já lançada são avisadas; a mais nova vem primeiro', () => {
  const t = 'Inter | Compra | Compra no débito de R$ 25,00 em PADARIA SOL';
  const itens = [{ id: 'a', texto: t, quando }, { id: 'b', texto: t, quando: new Date(+quando + 60000) }, { id: 'c', texto: 'Inter | Oi | Novidades', quando }];
  const r = prepararChegadas(itens, dados);
  assert.deepEqual([r.lista.map((x) => x.id), r.descartar], [['b', 'a'], ['c']]);
  assert.deepEqual([r.lista[0].avisos, r.lista[1].avisos], [['Pode ser repetida'], []]);
  const com = { ...dados, lancamentos: [{ id: 1, descricao: 'Pão', valor: '25.00', natureza: 'Despesa', contaId: 'i', dataLancamento: '23/12/2026' }] };
  assert.deepEqual(prepararChegadas([itens[0]], com).lista[0].avisos, ['Parece que já foi lançado']);
});

test('Pix de verdade do Itaú (24/12/2026): acha banco e valor e lembra que pode ser transferência', () => {
  const r = ler('Itaú | Pix recebido | Você recebeu R$ 0,01 de Mauro, CPF XXX.123.456-XX.');
  assert.deepEqual([r.banco, r.f.valor, r.f.natureza, r.f.descricao], ['itau', 0.01, 'Receita', 'Mauro']);
  assert.match(r.avisos.join(), /Se foi você/);
  assert.equal(ler('BB | Pix recebido | Você recebeu R$ 5,00 de Ana Lima').banco, 'bb');
  assert.equal(ler('Investimentos | Pix recebido | Você recebeu R$ 5,00 de Ana Lima').banco, 'xp');
  assert.equal(ler('BTG Pactual | Pix recebido | Você recebeu R$ 5,00 de Ana Lima').banco, 'btg');
  assert.equal(ler('Neon | Pix recebido | Você recebeu R$ 5,00 de Ana Lima').banco, 'neon');
  assert.equal(ler('Agi | Pix recebido | Você recebeu R$ 5,00 de Ana Lima').banco, 'agibank');
});

test('banco sem conta no Vard: não chuta a conta nem o cartão de outro', () => {
  const r = ler('PagBank | Compra aprovada | Compra no crédito de R$ 30,00 aprovada em PADARIA SOL');
  assert.deepEqual([r.banco, r.falta, r.f.contaId, r.f.cartaoId], ['pagbank', 'conta', '', '']);
  assert.match(r.avisos.join(), /não tem conta PagBank/);
  assert.equal(ler('Inter | Pix enviado | Você enviou um Pix de R$ 50,00 para ANA').falta, 'categoria');
});

test('barradas ficam 7 dias, no máximo 30, fora da lista', () => {
  const de = (id, dias) => ({ id, texto: 'Inter | Oferta | Ganhe até R$ 50,00 de cashback', quando: new Date(+quando - dias * 86400000) });
  const r = prepararChegadas([de('nova', 1), de('velha', 8)], dados, quando);
  assert.deepEqual([r.lista, r.barradas.map((x) => x.id), r.descartar], [[], ['nova'], ['velha']]);
  const muitas = prepararChegadas(Array.from({ length: 32 }, (_, i) => de(`m${i}`, i / 10)), dados, quando);
  assert.deepEqual([muitas.barradas.length, muitas.descartar.sort()], [30, ['m30', 'm31']]);
});

test('envio, no jeito de cada banco: é saída, com valor e quem recebeu', async () => {
  const fonte = await import('node:fs').then((fs) => fs.readFileSync(new URL('./peneira.test.mjs', import.meta.url), 'utf8'));
  const envios = [...fonte.split('// avisos de envio')[1].split('];')[0].matchAll(/^  '(.+)',$/gm)].map((m) => m[1]);
  assert.ok(envios.length > 12);
  for (const t of envios) {
    const { f, tipo } = ler(t);
    assert.deepEqual([tipo, f.natureza, f.valor], ['movimento', 'Despesa', 50], t);
    assert.match(f.descricao, /^Ana/i, t);
  }
});
