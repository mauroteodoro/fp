import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { numerosFalados, entenderFala } from '../../app/js/motor/assistente.js';
import { PEDRAS } from '../../app/js/ui/marca.js';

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
  for (const pedra of Object.values(PEDRAS)) assert.ok(html.includes(pedra));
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
  assert.deepEqual([f.descricao, f.observacao, f.valor, f.forma, f.contaId, f.categoria, f.subcategoria],
    ['Combustível - Festa Artefacto', 'Pagar a minha mãe', 25, 'pix', 'i', 'Transporte', 'Combustível']);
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
