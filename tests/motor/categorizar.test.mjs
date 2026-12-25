import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sugerirCategoria } from '../../app/js/motor/categorizar.js';
import { CATEGORIAS_PADRAO as categorias, listaDeCategorias, marcarEmDia } from '../../app/js/dados/categorias.js';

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
    'Guarda-roupa': 'Casa/Móveis', 'Geladeira Brastemp': 'Casa/Eletrodomésticos', 'Micro-ondas Panasonic': 'Casa/Eletrodomésticos', 'Jogo de lençol': 'Casa/Cama, mesa e banho',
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
  assert.deepEqual(lista[0].subcategorias, ['Aluguel', 'Móveis e reforma', 'Seguro residencial']);
  assert.deepEqual(lista[1].subcategorias, ['Dentista', 'Minha', 'Terapia', 'Ótica', 'Suplementos']);
  assert.ok(lista.find((c) => c.nome === 'Casa').subcategorias.includes('Eletrodomésticos'));
  // depois da primeira mudança dela, vale só o que ela deixou
  const depois = lista.filter((c) => c.nome !== 'Casa').map(marcarEmDia);
  assert.equal(listaDeCategorias({ categorias: depois }).some((c) => c.nome === 'Casa'), false);
});
