import { desgrudar } from '../../app/js/motor/fala.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { numerosFalados, entenderFala } from '../../app/js/motor/assistente.js';
import { V } from '../../app/js/ui/marca.js';

const dados = {
  lancamentos: [], perfil: {},
  contas: [{ id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }, { id: 'n', nome: 'Nubank', banco: 'nubank' }],
  cartoes: [{ id: 'x', tipo: 'credito', contaId: 'n', final: '1234', fechamento: 5, vencimento: 12 }],
};
const falar = (t) => entenderFala(t, dados, new Date(2026, 11, 23));

test('números ditados por extenso viram algarismos', () => {
  assert.equal(numerosFalados('quinze reais e noventa'), '15,90 reais');
  assert.equal(numerosFalados('mil e duzentos de aluguel'), '1200 de aluguel');
  assert.equal(numerosFalados('mercado vinte e cinco e cinquenta'), 'mercado 25,50 reais');
  assert.equal(numerosFalados('um café'), 'um café');
});

test('o que foi falado vira um rascunho para confirmar', () => {
  const gasto = falar('combustível R$ 15 hoje');
  assert.deepEqual([gasto.natureza, gasto.descricao, gasto.valor, gasto.categoria, gasto.dataLancamento], ['Despesa', 'Combustível', 15, 'Transporte', '23/12/2026']);
  const entrada = falar('recebi quinhentos reais de freela');
  assert.deepEqual([entrada.natureza, entrada.valor], ['Receita', 500]);
  const parcelado = falar('tênis trezentos reais em dez vezes no cartão Nubank');
  assert.deepEqual([parcelado.tipo, parcelado.parcelas, parcelado.forma, parcelado.contaId], ['A Prazo', 10, 'credito', 'n']);
  assert.equal(falar('um café'), null);
});

test('o V do primeiro quadro (index.html) é o mesmo do logo', () => {
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`M${V.certo.map((p) => p.join(' ')).join('L')}`));
});

test('conta, forma, data e parcelas não entram na descrição', () => {
  const contas = [...dados.contas, { id: 'mp', nome: 'Mercado Pago', banco: 'mp' }, { id: 'b', nome: 'BTG', banco: 'btg' }, { id: 'v', nome: 'Viagem', banco: 'nubank' }];
  const d = (t) => entenderFala(t, { ...dados, contas }, new Date(2026, 11, 23));
  const casos = {
    'combustível, R$ 25 com a conta do Mercado Pago no débito': 'Combustível',
    'combustível 25 reais com a conta do Mercado Pago que era no débito': 'Combustível',
    'gastei 25 reais de combustível pela conta do Mercado Pago, no débito': 'Combustível',
    'combustível para ir na casa do João 25 reais no débito do Mercado Pago': 'Combustível para ir na casa do João',
    'conta de luz 120 reais no pix do Nubank': 'Conta de luz',
    'mercado 80 reais no cartão de crédito do BTG Pactual': 'Mercado',
    'farmácia 30 reais no débito do BTG': 'Farmácia',
    'padaria 12 reais no cartão do Pan': 'Padaria',
    'luz neon 50 reais no débito do Neon': 'Luz neon',
    'paguei a conta de água 80 reais com o cartão de crédito Nubank': 'Conta de água',
    'almoço 30 reais, forma de pagamento foi dinheiro': 'Almoço',
    'peça original 50 reais na conta Viagem': 'Peça original',
    'caixa de ferramentas 90 reais no cartão da Caixa': 'Caixa de ferramentas',
    'tênis 300 reais parcelado em 10 vezes no cartão Nubank': 'Tênis',
    'mercado 40 reais no Mercado Pago': 'Mercado',
  };
  for (const [fala, esperado] of Object.entries(casos)) assert.equal(d(fala).descricao, esperado, fala);
  const f = d('combustível, R$ 25 com a conta do Mercado Pago no débito');
  assert.deepEqual([f.valor, f.categoria, f.contaId, f.forma], [25, 'Transporte', 'mp', 'debito']);
});

test('descrição, observação, conta, forma e valor vão cada um para o seu campo', () => {
  const contas = [...dados.contas, { id: 'i', nome: 'Inter', banco: 'inter' }];
  const d = (t) => entenderFala(t, { ...dados, contas }, new Date(2026, 11, 23));
  const f = d('Combustível R$25 festa Artefacto no Pix com o Banco Inter nas observações coloque que o pagamento será feito para minha mãe');
  assert.deepEqual([f.descricao, f.observacao, f.valor, f.forma, f.contaId, f.categoria, f.subSugerida, f.subcategoria],
    ['Combustível - Festa Artefacto', 'Pagar a minha mãe', 25, 'pix', 'i', 'Transporte', 'Combustível', '']);
  const casos = {
    'Combustível R$ 25,00 festa Artefacto no Pix com o banco Inter. Nas observações, coloque que o pagamento será feito para a minha mãe.': ['Combustível - Festa Artefacto', 'Pagar a minha mãe'],
    'combustível festa Artefacto vinte e cinco reais no pix do Inter observação pagar minha mãe': ['Combustível - Festa Artefacto', 'Pagar minha mãe'],
    'coloca aí combustível 25 reais, festa Artefacto, observação: pagar minha mãe, no Pix com o Banco Inter': ['Combustível - Festa Artefacto', 'Pagar minha mãe'],
    'nas observações coloque pagar minha mãe, combustível 25 reais festa Artefacto no Pix do Inter': ['Combustível - Festa Artefacto', 'Pagar minha mãe'],
    '25 reais de combustível no pix do Inter e coloca nas observações que eu vou pagar pro João': ['Combustível', 'Pagar ao João'],
    'mercado 40 reais com pão e leite no Pix do Inter e anota que foi para o churrasco': ['Mercado com pão e leite', 'Foi para o churrasco'],
    'almoço 50 reais com a família no pix do Inter': ['Almoço com a família', ''],
    'telefone novo 900 reais no pix do Inter': ['Telefone novo', ''],
    'sofá 1200 reais no pix do Inter observação faltam duas parcelas de 100 reais': ['Sofá', 'Faltam duas parcelas de 100 reais'],
  };
  for (const [fala, esperado] of Object.entries(casos)) {
    const r = d(fala);
    assert.deepEqual([r.descricao, r.observacao, r.contaId, r.forma], [...esperado, 'i', 'pix'], fala);
  }
  assert.equal(d('almoço 50 reais com a família').categoria, 'Alimentação');
});

test('categoria dita, vencimento e “ainda não paguei” são respeitados', () => {
  const p = falar('presente 80 reais aniversário do João categoria lazer');
  assert.deepEqual([p.descricao, p.categoria], ['Presente - Aniversário do João', 'Lazer']);
  const c = falar('conta de luz 120 reais vence dia 10 ainda não paguei');
  assert.deepEqual([c.descricao, c.dataLancamento, c.vencimento, c.pago], ['Conta de luz', '23/12/2026', '10/01/2027', false]);
  assert.equal(falar('entrada do cinema 30 reais').natureza, 'Despesa');
  assert.equal(falar('remédio 60 reais amanhã').dataLancamento, '24/12/2026');
});

test('nomes que o ditado escreve errado voltam como a pessoa já escreveu', () => {
  const antes = { ...dados, lancamentos: [{ id: 1, descricao: 'Almoço Artefacto', categoria: 'Alimentação', tipo: 'Despesa' }] };
  const d = (t) => entenderFala(t, antes, new Date(2026, 11, 23));
  for (const dito of ['festa da artefacto', 'festa da Artefato', 'festa da arte facto', 'festa da arte fato']) assert.equal(d(`${dito} 25 reais`).descricao, 'Festa da Artefacto', dito);
  assert.equal(d('carteira nova 25 reais no pix do Nu bank').contaId, 'n');
  assert.equal(falar('festa da arte moderna 25 reais').descricao, 'Festa da arte moderna');
});

test('fala incompleta diz o que falta, em vez de ser recusada', () => {
  const p = (t, natureza) => entenderFala(t, dados, new Date(2026, 11, 23), { parcial: true, natureza });
  assert.deepEqual([p('festa da artefacto').descricao, p('festa da artefacto').falta, p('festa da artefacto').valor], ['Festa da artefacto', 'valor', 0]);
  assert.equal(p('25 reais no pix').falta, 'descricao');
  assert.deepEqual([p('festa da artefacto, 25 reais no pix').falta, p('festa da artefacto, 25 reais no pix').descricao], ['', 'Festa da artefacto']);
  assert.equal(p('no pix'), null);
  assert.equal(p('bolo 80 reais', 'Receita').natureza, 'Receita');
  assert.equal(p('gastei 80 reais com bolo', 'Receita').natureza, 'Despesa');
});

// ---------- Os casos do documento do Mauro (24/12/2026) ----------

const casa = {
  lancamentos: [], perfil: {},
  contas: [{ id: 'c_padrao', nome: 'Carteira', banco: 'carteira' }, { id: 'i', nome: 'Itaú', banco: 'itau' }, { id: 'n', nome: 'Nubank', banco: 'nubank' }],
  cartoes: [{ id: 'ci', tipo: 'credito', contaId: 'i', final: '1111', fechamento: 28, vencimento: 5 }, { id: 'cn', tipo: 'credito', contaId: 'n', final: '2222', fechamento: 5, vencimento: 12 }],
};
const doc = (t, dados_ = casa) => entenderFala(t, dados_, new Date(2026, 11, 24), { parcial: true });

test('caso 1: notebook com número no modelo', () => {
  for (const t of [
    'Notebook Lenovo IdeaPad 3 Slim 4.299,90 em 10 parcelas no cartão de crédito do Itaú comprado no dia 22 de dezembro de 2026 e coloque nas observações Mercado Livre.',
    'notebook leno idea pad três slim quatro mil duzentos e noventa e nove reais e noventa centavos em dez parcelas no cartão de crédito do itaú comprado no dia vinte e dois de dezembro de dois mil e vinte e seis e coloque nas observações mercado livre',
  ]) {
    const f = doc(t);
    assert.deepEqual([f.descricao, f.valor, f.parcelas, f.tipoValor, f.forma, f.cartaoId, f.dataLancamento, f.observacao, f.categoria, f.subSugerida],
      ['Notebook Lenovo IdeaPad 3 Slim', 4299.9, 10, 'total', 'credito', 'ci', '22/12/2026', 'Mercado Livre', 'Compras', 'Eletrônicos'], t);
  }
  assert.equal(doc('Notebook Lenovo IdeaPad 3 Slim em 10 vezes no cartão do Itaú').falta, 'valor'); // o 3 não é R$ 3,00
});

test('caso 2: Air Fryer no cartão é da Casa, e não dívida', () => {
  for (const meio of ['data da compra 20 de dezembro', 'compra foi feita no dia 20 de dezembro', 'comprado em 20/12', 'a compra foi feita dia 20 de dezembro']) {
    const f = doc(`air fryer philco R$ 399,90 em 5 vezes no cartão de crédito Itaú, ${meio} e observações Amazon`);
    assert.deepEqual([f.descricao, f.valor, f.parcelas, f.cartaoId, f.dataLancamento, f.observacao, f.categoria, f.subSugerida],
      ['Air Fryer Philco', 399.9, 5, 'ci', '20/12/2026', 'Amazon', 'Casa', 'Eletrodomésticos'], meio);
  }
  const errado = { ...casa, lancamentos: [{ descricao: 'Air Fryer Philco - Compra foi feita', categoria: 'Pagto. Dívida', subcategoria: 'Cartão de Crédito', tipo: 'Despesa' }] };
  assert.equal(doc('air fryer philco 399,90 no cartão de crédito do Itaú', errado).categoria, 'Casa'); // o erro antigo não ensina
});

test('valor: com ou sem centavos, por parcela, e nunca a medida nem o modelo', () => {
  const v = (t) => { const f = doc(t); return [f.descricao, f.valor, f.parcelas, f.tipoValor]; };
  assert.deepEqual(v('Geladeira Brastemp duas portas 4.331 e 90 centavos em 10x no cartão do Itaú'), ['Geladeira Brastemp duas portas', 4331.9, 10, 'total']);
  assert.deepEqual(v('sofá 10 parcelas de 430 reais no cartão Nubank'), ['Sofá', 430, 10, 'parcela']);
  assert.deepEqual(v('sofá 4.299,90 em 10x de 429,99 no cartão Nubank'), ['Sofá', 4299.9, 10, 'total']);
  assert.deepEqual(v('TV Samsung 50 polegadas 2300 no crédito do Nubank'), ['TV Samsung 50 polegadas', 2300, 1, 'total']);
  assert.deepEqual(v('iphone 15 pro 7.500 em 12 vezes no nubank'), ['iPhone 15 Pro', 7500, 12, 'total']);
  assert.deepEqual(v('mercado 99 reais'), ['Mercado', 99, 1, 'total']);
  assert.deepEqual(v('quatro pneus 3 mil e 200 no pix'), ['Quatro pneus', 3200, 1, 'total']);
});

test('data que ainda não chegou é a da 1ª parcela, sem marcar como pago', () => {
  const f = doc('geladeira electrolux 4000 reais em 10 parcelas no cartão de crédito do Itaú dia 1º de janeiro de 2027');
  assert.deepEqual([f.pago, f.vencimento, f.primeira, f.parcelas], [false, '01/01/2027', true, 10]);
  assert.equal(doc('já paguei academia 90 reais no pix dia 1º de janeiro de 2027').pago, false);
  assert.equal(doc('tênis 300 reais comprado no dia 28 de dezembro').dataLancamento, '28/12/2025'); // sem ano e já comprado: a última vez
  assert.equal(doc('presente 80 reais dia 5 de janeiro').dataLancamento, '05/01/2027'); // chega em 12 dias
  const g = doc('guarda-roupa 900 reais em 3 vezes no cartão do Itaú, primeira parcela em 10 de janeiro');
  assert.deepEqual([g.descricao, g.dataLancamento, g.vencimento, g.primeira], ['Guarda-roupa', '24/12/2026', '10/01/2027', true]);
});

test('fala com pausa, gaguejo e correção sai limpa', () => {
  const f = doc('então, é, comprei uma gela... geladeira geladeira brastemp, 3 mil reais, quer dizer, 3 mil e 500 reais, no cartão de crédito do itaú');
  assert.deepEqual([f.descricao, f.valor], ['Geladeira Brastemp', 3500]);
  assert.equal(doc('Combustível Carro 50 reais no pix').descricao, 'Combustível carro');
  assert.equal(doc('pagamento para isabela 200 reais no pix').descricao, 'Pagamento para Isabela');
});

test('pagar a fatura continua sendo dívida, e sai da conta', () => {
  const f = doc('paguei o cartão de crédito do Itaú 500 reais');
  assert.deepEqual([f.descricao, f.categoria, f.subSugerida, f.forma === 'credito', f.contaId], ['Fatura do cartão', 'Pagto. Dívida', 'Cartão de Crédito', false, 'i']);
});

test('datas ditas com nome não viram descrição, e a observação sai em frases', () => {
  const f = (t) => { const x = doc(t); return [x.descricao, x.valor, x.dataLancamento, x.vencimento, x.pago, x.forma, x.contaId, x.observacao]; };
  const obs = 'Ida à casa da Isa. Natal na casa do tio Rubens. Pagamento para a mãe.';
  const certo = ['Combustível', 14, '24/12/2026', '25/12/2026', false, 'pix', 'i', obs];
  const comeco = 'combustível, R$ 14, data da compra, 24 de dezembro, data de vencimento, 25 de dezembro, ainda não paguei. Será no Pix, conta Itaú. Coloque nas observações: ';
  for (const o of ['ida à casa da Isa, ponto final. Natal na casa do tio Rubens, ponto final. Pagamento para a mãe.',
    'ida à casa da Isa ¶ Natal na casa do tio Rubens ¶ pagamento para a mãe', 'ida à casa da Isa. Natal na casa do tio Rubens. Pagamento para a mãe.',
    'ida à casa da Isa, Natal na casa do tio Rubens, pagamento para a mãe']) assert.deepEqual(f(comeco + o), certo, o);
  for (const t of ['a data da compra foi ontem e a data de vencimento é amanhã', 'data de hoje', 'comprado em 24/12 vencimento dia 25/12', 'data do pagamento 25 de dezembro']) assert.equal(doc(`combustível 14 reais, ${t}`).descricao, 'Combustível', t);
  // uma lista de coisas continua sendo uma lista
  assert.equal(doc('mercado 40 reais, observações: arroz, feijão e carne').observacao, 'Arroz, feijão e carne');
});

// a frase que a apresentação mostra tem de sair do motor como o recibo dela diz (telas/entrada.js)
test('a frase de exemplo da apresentação é entendida', () => {
  const [, frase] = readFileSync(new URL('../../app/js/telas/entrada.js', import.meta.url), 'utf8').match(/const FRASE = '([^']+)';/);
  const contas = [{ id: 'i', nome: 'Itaú', banco: 'itau' }];
  const r = entenderFala(frase, { ...dados, contas, cartoes: [{ id: 'x', tipo: 'credito', contaId: 'i', final: '1234', fechamento: 5, vencimento: 12 }] }, new Date(2026, 2, 13));
  assert.deepEqual([r.descricao, r.valor, r.parcelas, r.forma, r.cartaoId, r.subSugerida], ['Geladeira Brastemp', 4000, 10, 'credito', 'x', 'Eletrodomésticos']);
  assert.match(r.observacao, /casa nova/i);
});

test('frase escrita tudo junto ou com espaço invisível volta a ter espaços', () => {
  assert.equal(desgrudar('gastei50reaisnomercado'), 'gastei 50 reais no mercado');
  assert.equal(desgrudar('Cartão\u200bTeste'), 'Cartão Teste');
  assert.equal(desgrudar('PlayStation5'), 'PlayStation5');
});

test('parcelas já pagas, parcela inicial e vencimento ditos na frase', () => {
  const contas = [...dados.contas, { id: 'i', nome: 'Itaú', banco: 'itau' }];
  const f = entenderFala('geladeira nova de três mil e seiscentos reais, parcelada em quarenta e oito vezes, no débito da conta do Itaú, já paguei as nove primeiras, registra a partir da décima parcela, vencendo todo dia dez a partir de 10/01/2027', { ...dados, contas }, new Date(2026, 11, 31));
  assert.deepEqual([f.descricao, f.valor, f.tipo, f.parcelas, f.parcelaAtual, f.pagas, f.dataLancamento, f.vencimento, f.forma, f.contaId],
    ['Geladeira nova', 3600, 'A Prazo', 48, 1, [1, 2, 3, 4, 5, 6, 7, 8, 9], '10/04/2026', '10/04/2026', 'debito', 'i']);
  const terceira = entenderFala('bicicleta 2400 reais em 12 vezes, começando na terceira parcela', dados, new Date(2026, 11, 31));
  assert.deepEqual([terceira.descricao, terceira.parcelaAtual, terceira.pagas], ['Bicicleta', 3, undefined]);
});

test('o valor não vaza para a descrição e a loja vai para o campo dela', () => {
  assert.equal(falar('taxa de obra 1250 R$ 1.250 no pix').descricao, 'Taxa de obra');
  assert.equal(falar('bicicleta ergométrica de 1200 reais, começando dia 10').descricao, 'Bicicleta ergométrica');
  const loja = falar('fone de ouvido 200 reais na Magazine Luiza no pix');
  assert.deepEqual([loja.descricao, loja.loja], ['Fone de ouvido', 'Magazine Luiza']);
  assert.equal(falar('mouse 80 reais para o trabalho').categoria, 'Trabalho');
});
