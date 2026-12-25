import { test } from 'node:test';
import assert from 'node:assert/strict';
import { precisaLapidar, juntarLapidado } from '../../app/js/motor/lapidar.js';
import { MARCAS, acharMarca, escreverMarcas } from '../../app/js/motor/marcas.js';
import { CATEGORIAS_PADRAO as categorias } from '../../app/js/dados/categorias.js';
import servidor, { lancar, ouvir } from '../../servidor/app.js';

const base = { natureza: 'Despesa', descricao: 'Geladeira Brastemp', observacao: '', categoria: 'Casa', subcategoria: 'Eletrodomésticos' };

test('a IA só é chamada quando o app não deu conta', () => {
  assert.equal(precisaLapidar(base), false);
  assert.equal(precisaLapidar({ ...base, descricao: 'Aquela geladeira que eu vi' }), true);
  assert.equal(precisaLapidar({ ...base, categoria: 'Outros', subcategoria: '' }), true);
  assert.equal(precisaLapidar({ ...base, observacao: 'chega sexta feira de manha tem que ligar antes pro porteiro' }), true);
});

test('da resposta da IA só entra o que foi dito', () => {
  const fala = 'aquela geladeira que eu vi brastempi duas portas 4000 reais no cartão';
  const f = { ...base, descricao: 'Aquela geladeira que eu vi brastempi duas portas' };
  const junta = (r, f_ = f, fala_ = fala) => juntarLapidado(f_, r, fala_, categorias);
  assert.deepEqual(junta({ descricao: 'Geladeira Brastemp duas portas' }), { descricao: 'Geladeira Brastemp duas portas' });
  for (const ruim of ['Fogão Consul', 'Geladeira 5000', 'Geladeira no cartão', '']) assert.deepEqual(junta({ descricao: ruim }), {}, ruim);
  assert.deepEqual(junta({ descricao: 'Geladeira' }, base), {}); // já estava limpa
  assert.deepEqual(junta({ observacao: 'Comprada na promoção' }), {}); // ninguém pediu observação
  const outros = { ...base, descricao: 'Kombucha', categoria: 'Outros', subcategoria: '' };
  assert.deepEqual(junta({ categoria: 'Alimentação', subcategoria: 'Bebidas' }, outros, 'kombucha 20 no cartão'), { categoria: 'Alimentação', subcategoria: 'Bebidas' });
  assert.deepEqual(junta({ categoria: 'Pagto. Dívida', subcategoria: 'Cartão de Crédito' }, outros, 'kombucha 20 no cartão de crédito'), {});
  assert.deepEqual(junta({ categoria: 'Inventada' }, outros, 'kombucha 20'), {});
});

test('servidor: no lançamento só ouve, e a limpeza volta nos campos certos', async () => {
  let vezes = 0;
  const texto = 'Geladeira Brastemp quatro mil reais em dez vezes no cartão do Itaú';
  assert.equal(await ouvir({ run: async (_, p) => { vezes += 1; assert.match(p.initial_prompt, /Casas Bahia/); return { text: texto }; } }, 'x', { lancamento: true }), texto);
  assert.equal(vezes, 1);
  const r = await lancar({ run: async () => ({ response: '```json\n{"descricao":"Geladeira","categoria":"Casa","valor":3}\n```' }) }, texto);
  assert.deepEqual(r, { descricao: 'Geladeira', observacao: '', categoria: 'Casa', subcategoria: '' });
  const porta = await servidor.fetch(new Request('https://x/lancar', { method: 'POST', body: '{}' }), { AI: { run: () => assert.fail('chamou') } });
  assert.equal(porta.status, 401);
});

test('marcas: um id por marca, escrita certa e palavra comum só com contexto', () => {
  assert.equal(new Set(MARCAS.map((m) => m.id)).size, MARCAS.length);
  assert.equal(escreverMarcas('geladeira eletrolux e air fraier filco'), 'geladeira Electrolux e Air Fryer Philco');
  assert.equal(escreverMarcas('compra no magalu'), 'compra no Magalu');
  assert.equal(acharMarca('compra no magalu', { tipo: 'empresa' }).id, 'magazine-luiza');
  assert.equal(acharMarca('geladeira Electrolux', { tipo: 'empresa' }), null);
  assert.equal(acharMarca('conta da claro').id, 'claro');
  assert.equal(acharMarca('tinta azul claro'), null);
  assert.equal(acharMarca('gastei 99 no mercado'), null);
  assert.equal(acharMarca('corrida 99').id, '99');
});
