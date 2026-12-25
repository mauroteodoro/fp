import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sugerirCategoria } from '../../app/js/motor/categorizar.js';
import { CATEGORIAS_PADRAO as categorias, listaDeCategorias, marcarEmDia } from '../../app/js/dados/categorias.js';
import { adaptarLancamento } from '../../app/js/dados/adaptador.js';

const s = (d, o = {}) => { const r = sugerirCategoria(d, { categorias, ...o }); return r && `${r.categoria}/${r.subcategoria}`; };

test('categoria pela descrição', () => {
  assert.equal(s('Mercado do mês'), 'Alimentação/Supermercado');
  assert.equal(s('Gasolina'), 'Transporte/Combustível');
  assert.equal(s('Conta de luz'), 'Moradia/Energia');
  assert.equal(s('Ração do cachorro'), 'Pets/Ração');
  assert.equal(s('Netflix'), 'Assinaturas/Streaming');
  assert.equal(s('Freela do site', { receita: true }), 'Renda Extra/Freelance');
  assert.equal(s('xyz qualquer'), null);
});

test('o que a pessoa fez antes vale mais', () => {
  const lancamentos = [{ descricao: 'Padaria do Zé', categoria: 'Trabalho', subcategoria: '' }];
  assert.equal(s('padaria do zé', { lancamentos }), 'Trabalho/');
});

test('cada compra na categoria do item', () => {
  const casos = {
    'Guarda-roupa': 'Casa/Móveis/Decoração', 'Cortina da sala': 'Casa/Móveis/Decoração', 'Móveis da sala': 'Casa/Móveis/Decoração', 'Geladeira Brastemp': 'Casa/Eletrodomésticos', 'Micro-ondas Panasonic': 'Casa/Eletrodomésticos', 'Jogo de lençol': 'Casa/Cama, mesa e banho',
    'Conta de luz da casa': 'Moradia/Energia', 'iPhone 15': 'Compras/Celulares', 'Capinha do celular': 'Compras/Acessórios', 'Recarga de celular': 'Moradia/Celular',
    'Fatura do cartão': 'Pagto. Dívida/Cartão de Crédito', 'Fatura da Vivo': 'Moradia/Celular', 'Empréstimo do banco': 'Pagto. Dívida/Empréstimo', 'Spotify': 'Assinaturas/Música',
    'Aluguel de carro': 'Viagem/Aluguel de carro', 'Aluguel': 'Moradia/Aluguel', 'IPVA': 'Impostos e taxas/IPVA', 'Tênis Nike': 'Compras/Roupas e calçados',
  };
  for (const [d, esperado] of Object.entries(casos)) assert.equal(s(d), esperado, d);
  assert.equal(s('Aluguel da garagem', { receita: true }), 'Renda Extra/Aluguel recebido');
  assert.equal(s('Geladeira nova', { lancamentos: [{ descricao: 'Geladeira', categoria: 'Moradia', subcategoria: 'Móveis e reforma' }] }), 'Casa/Eletrodomésticos');
});

test('quem já tem categorias ganha as que faltam, sem perder nem ver voltar nada', () => {
  const minhas = [{ id: 'c1', nome: 'Moradia', subcategorias: ['Aluguel', 'Móveis e reforma'] }, { id: 'x', nome: 'Saúde', subcategorias: ['Dentista', 'Minha'] }, { id: 'c_9', nome: 'Barco', subcategorias: [] }];
  const copia = structuredClone(minhas);
  const lista = listaDeCategorias({ categorias: minhas });
  assert.deepEqual(minhas, copia); // nada muda no que está guardado
  assert.deepEqual(lista[0].subcategorias, ['Aluguel', 'Móveis e reforma', 'Seguro residencial', 'Compra do imóvel']);
  assert.deepEqual(lista[1].subcategorias, ['Dentista', 'Minha', 'Terapia', 'Ótica', 'Suplementos']);
  assert.ok(lista.find((c) => c.nome === 'Casa').subcategorias.includes('Eletrodomésticos'));
  // depois da primeira mudança dela, vale só o que ela deixou
  const depois = lista.filter((c) => c.nome !== 'Casa').map(marcarEmDia);
  assert.equal(listaDeCategorias({ categorias: depois }).some((c) => c.nome === 'Casa'), false);
});

test('subcategoria que diz a mesma coisa não aparece duas vezes', () => {
  const casaDe = (subcategorias, padroes) => {
    const categorias = [{ id: 'c1', nome: 'Casa', subcategorias, ...(padroes ? { padroes } : {}) }];
    return listaDeCategorias({ categorias }).find((c) => c.nome === 'Casa').subcategorias;
  };
  const moveis = (subs) => subs.filter((s) => /m[óo]ve|decora/i.test(s));
  // a da pessoa fica; as que o app pôs ao lado saem, já gravadas ou não
  assert.deepEqual(moveis(casaDe(['Móveis/Decoração'])), ['Móveis/Decoração']);
  assert.deepEqual(casaDe(['Móveis/Decoração', 'Eletrodomésticos', 'Móveis', 'Decoração'], 1), ['Móveis/Decoração', 'Eletrodomésticos']);
  assert.deepEqual(listaDeCategorias({ categorias: [{ id: 'm', nome: 'Moradia', subcategorias: ['Aluguel'], padroes: 2 }] })[0].subcategorias, ['Aluguel', 'Compra do imóvel']); // tirou as outras: só entra a nova
  assert.deepEqual(moveis(casaDe(['Móveis e decoração', 'Móveis', 'Decoração'])), ['Móveis e decoração']);
  assert.deepEqual(casaDe(['Eletrodomésticos', 'Móveis', 'Decoração'], 1), ['Eletrodomésticos', 'Móveis/Decoração']);
  assert.deepEqual(casaDe(['Móveis', 'Limpeza'], 1), ['Móveis', 'Limpeza']); // tirou Decoração: não volta
  assert.deepEqual(casaDe(['Móveis', 'Decoração'], 2), ['Móveis', 'Decoração']); // separou depois: vale o que ela fez
  // nas outras categorias
  const c = (nome, subcategorias, padroes) => listaDeCategorias({ categorias: [{ id: 'x', nome, subcategorias, padroes }] })[0].subcategorias;
  assert.deepEqual(c('Lazer', ['Cinema']), ['Cinema']);
  assert.deepEqual(c('Educação', ['Livro', 'Livros', 'Idiomas'], 1), ['Livro', 'Idiomas']);
  assert.deepEqual(c('Educação', ['Livros', 'Livros e cursos']), ['Livros', 'Livros e cursos', 'Escola', 'Idiomas']); // as duas são dela
});

test('lançamento com o nome antigo aparece na subcategoria que ficou, sem mudar o que está guardado', () => {
  const dados = { categorias: [{ id: 'c1', nome: 'Casa', subcategorias: ['Móveis/Decoração'] }] };
  const bruto = (categoria, subcategoria) => ({ id: '1', descricao: 'x', valor: '10', categoria, subcategoria });
  const ver = (c, x, d = dados) => adaptarLancamento(bruto(c, x), d).subcategoria;
  assert.equal(ver('Casa', 'Móveis'), 'Móveis/Decoração');
  assert.equal(ver('Casa', 'Decoração'), 'Móveis/Decoração');
  assert.equal(ver('Casa', 'Decoração', { categorias: [] }), 'Móveis/Decoração');
  assert.equal(ver('Casa', 'Minha'), 'Minha');
  assert.equal(ver('Moradia', 'Móveis e reforma'), 'Móveis e reforma');
  const b = bruto('Casa', 'Móveis'); adaptarLancamento(b, dados); assert.equal(b.subcategoria, 'Móveis');
  assert.equal(sugerirCategoria('Sofá novo', { categorias: listaDeCategorias(dados) }).subcategoria, 'Móveis/Decoração');
});
