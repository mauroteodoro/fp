// Que empresa aparece em cada lançamento, e se todo logo da lista tem dono e arquivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { marcaDoLancamento } from '../../app/js/motor/marcas-lancamento.js';
import { marcasSugeridas } from '../../app/js/motor/marcas-sugeridas.js';
import { MARCAS } from '../../app/js/motor/marcas.js';
import { sugerirCategoria } from '../../app/js/motor/categorizar.js';
import { CATEGORIAS_PADRAO } from '../../app/js/dados/categorias.js';
import { COM_LOGO, CHEIAS_DE_COR, logoEUA, logoB3 } from '../../app/js/dados/logos.js';

const quem = (descricao, observacao = '') => marcaDoLancamento({ descricao, observacao })?.id || null;
const raiz = new URL('../../', import.meta.url);

test('serviço, loja ou plataforma escrita na descrição ganha o logo', () => {
  assert.equal(quem('99Pop'), '99');
  assert.equal(quem('uber para o trabalho'), 'uber');
  assert.equal(quem('Amazon Prime'), 'prime-video');
  assert.equal(quem('compra na shopee'), 'shopee');
  assert.equal(quem('C&A'), 'cea');
  assert.equal(quem('Casas Bahia'), 'casas-bahia');
});

test('a operadora aparece na conta de celular, e a palavra comum não', () => {
  for (const t of ['Claro', 'Conta da Claro', 'Claro celular', 'Claro Móvel', 'claro pós', 'Internet Claro']) assert.equal(quem(t), 'claro', t);
  assert.equal(quem('Vivo Fibra'), 'vivo');
  for (const t of ['tecido azul claro', 'claro que sim', 'peixe vivo']) assert.equal(quem(t), null, t);
  assert.ok(COM_LOGO.has('claro') && CHEIAS_DE_COR.has('claro'));
});

test('fabricante nunca vira logo; a loja da observação, sim', () => {
  assert.equal(quem('Geladeira Electrolux'), null);
  assert.equal(quem('Air Fryer Philco'), null);
  assert.equal(quem('Geladeira Electrolux', 'Casas Bahia'), 'casas-bahia');
  assert.equal(quem('Tênis Nike', 'comprado na Netshoes'), 'netshoes');
});

test('palavra comum não vira empresa', () => {
  for (const t of ['99 reais de pão', 'mercado', 'dia de feira', 'conta de luz', 'padaria', 'reserva do hotel', 'tomate extra']) assert.equal(quem(t), null, t);
});

test('todo logo tem arquivo e é de uma empresa da lista', () => {
  const empresas = new Set(MARCAS.filter((m) => m.tipo === 'empresa').map((m) => m.id));
  for (const id of COM_LOGO) {
    assert.ok(empresas.has(id), `${id} não é empresa em marcas.js`);
    assert.ok(fs.existsSync(new URL(`assets/marcas/${id}.webp`, raiz)), id);
  }
  for (const id of CHEIAS_DE_COR) assert.ok(COM_LOGO.has(id), id);
  assert.equal(fs.readdirSync(new URL('assets/marcas', raiz)).length, COM_LOGO.size);
});

test('os atalhos existem na lista de empresas e seguem a categoria', () => {
  const todas = { has: () => true };
  for (const c of ['Streaming', 'Música', 'Games', 'Apps e nuvem', 'Assinaturas', 'Aplicativo', 'Combustível', 'Delivery', 'Lanches', 'Supermercado', 'Farmácia', 'Academia', 'Pets', 'Internet', 'Roupas e calçados', 'Compras', 'Móveis', 'Passagens', 'Hospedagem', 'Aluguel de carro']) {
    const lista = marcasSugeridas(c, '', todas);
    assert.ok(lista.length > 1 && lista.every((m) => m?.tipo === 'empresa'), c);
  }
  assert.equal(marcasSugeridas('Assinaturas', 'Música', COM_LOGO)[0].id, 'spotify');
  assert.deepEqual(marcasSugeridas('Moradia', 'Condomínio', COM_LOGO), []);
  assert.deepEqual(marcasSugeridas('', '', COM_LOGO), []);
});

test('Bolsa: endereço do logo só para quem tem', () => {
  assert.equal(logoEUA({ c: 'AAPL' }), '../assets/acoes/AAPL.webp');
  assert.equal(logoEUA({ c: 'NAOEXISTE' }), null);
  assert.equal(logoB3({ c: 'PETR4', l: 1 }), '../logo/PETR4');
  assert.equal(logoB3({ c: 'PETR4' }), null);
});

test('a empresa escrita leva à categoria certa, mesmo com nome parecido no histórico', () => {
  const antes = [{ descricao: 'Mercado do mês', categoria: 'Alimentação' }, { descricao: 'Uber', categoria: 'Transporte' }];
  const cat = (t) => { const s = sugerirCategoria(t, { categorias: CATEGORIAS_PADRAO, lancamentos: antes }); return `${s?.categoria}/${s?.subcategoria}`; };
  assert.equal(cat('Mercado Livre'), 'Compras/Online');
  assert.match(cat('Mercado da esquina'), /^Alimentação/);
  assert.equal(cat('99Pop'), 'Transporte/Aplicativo');
  assert.equal(cat('Uber Eats'), 'Alimentação/Delivery');
});

test('o nome completado não perde a marca', async () => {
  const { acharMarca } = await import('../../app/js/motor/marcas.js');
  for (const [dito, id] of [['PlayStation 5', 'playstation'], ['PS5', 'playstation'], ['Claude Pro', 'claude'], ['PS5 na Amazon', 'amazon']]) assert.equal(acharMarca(dito, { tipo: 'empresa' })?.id, id, dito);
});
