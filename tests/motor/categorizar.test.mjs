import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sugerirCategoria } from '../../app/js/motor/categorizar.js';
import { CATEGORIAS_PADRAO as categorias } from '../../app/js/dados/categorias.js';

const s = (d, o = {}) => { const r = sugerirCategoria(d, { categorias, ...o }); return r && `${r.categoria}/${r.subcategoria}`; };

test('categoria pela descrição', () => {
  assert.equal(s('Mercado do mês'), 'Alimentação/Supermercado');
  assert.equal(s('Gasolina'), 'Transporte/Combustível');
  assert.equal(s('Conta de luz'), 'Moradia/Energia');
  assert.equal(s('Ração do cachorro'), 'Pets/Ração');
  assert.equal(s('Netflix'), 'Assinaturas/');
  assert.equal(s('Freela do site', { receita: true }), 'Renda Extra/Freelance');
  assert.equal(s('xyz qualquer'), null);
});

test('o que a pessoa fez antes vale mais', () => {
  const lancamentos = [{ descricao: 'Padaria do Zé', categoria: 'Trabalho', subcategoria: '' }];
  assert.equal(s('padaria do zé', { lancamentos }), 'Trabalho/');
});
