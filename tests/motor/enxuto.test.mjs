// O que vai junto de cada pergunta à IA: só o que ela pede, para a cota grátis render.
import test from 'node:test';
import assert from 'node:assert/strict';
import { falaDoApp, querMexer } from '../../app/js/motor/enxuto.js';
import { mensagensDe, respostaGuardada, guardarConversa } from '../../app/js/motor/conversas.js';
import { conversar } from '../../servidor/app.js';

test('o manual do app só vai quando se fala do app', () => {
  for (const t of ['como eu cadastro um cartão?', 'onde vejo minhas metas', 'tem como dividir a conta com amigos?', 'como mudo a cor do app']) assert.ok(falaDoApp(t), t);
  for (const t of ['onde posso economizar?', 'consigo viver com 3 mil por mês ganhando mais?', 'como economizar com ifood', 'vale a pena parcelar?']) assert.ok(!falaDoApp(t), t);
});

test('as ferramentas de lançar só vão quando pode haver um lançamento', () => {
  for (const t of ['apaga o uber de ontem', 'muda o valor do aluguel', 'coloca 50 de padaria', 'gastei uns 30 na padoca', 'vou pagar 200 pro João amanhã', 'o valor está errado', 'joga aí 30 da padoca pra mim', 'tira aquele gasto do cinema', 'padoca 30 conto']) assert.ok(querMexer(t), t);
  for (const t of ['onde posso economizar?', 'quanto gastei com besteira esse mês', 'me explica por que março fica negativo', 'devo investir ou pagar a dívida', 'é melhor pagar à vista ou parcelar?']) assert.ok(!querMexer(t), t);
  // no meio da conversa sobre um lançamento, a resposta curta ainda é sobre ele
  assert.ok(querMexer('foi 40', [{ role: 'user', content: 'lança um gasto de padaria' }, { role: 'assistant', content: 'Qual foi o valor?' }]));
  assert.ok(querMexer('foi 40', [{ role: 'user', content: 'paguei a padaria' }, { role: 'assistant', content: 'Qual foi o valor?' }]));
  assert.ok(querMexer('tá certo isso?', [{ role: 'assistant', content: 'Confere?\n[Na tela: lançamento de gasto]' }]));
});

test('o pedido enxuto é bem menor, e a IA pode pedir o completo', async () => {
  const mandar = async (mexer, diz = 'ok') => { let n; const r = await conversar({ async run(_, x) { n = x; return { response: diz }; } }, { conversa: [], contexto: '', app: false, mexer }); return { r, n: JSON.stringify([n.messages, n.tools]).length, nomes: n.tools.map((f) => f.function.name) }; };
  const cheio = await mandar(undefined), enxuto = await mandar(false); // versões antigas do app não mandam o campo
  assert.ok(enxuto.n < cheio.n * 0.6, `${enxuto.n} de ${cheio.n}`);
  assert.ok(cheio.nomes.includes('apagar_lancamento') && !enxuto.nomes.includes('apagar_lancamento'));
  assert.deepEqual((await mandar(false, '[mexer]')).r, { texto: '', pedidos: [], mexer: true });
  assert.ok(!(await mandar(true, '[mexer]')).r.mexer); // uma vez só: não fica indo e voltando
});

test('da conversa vão as últimas falas inteiras e as de antes cortadas', () => {
  const longa = 'a'.repeat(900);
  const l = mensagensDe(Array.from({ length: 14 }, (_, i) => ({ de: i % 2 ? 'ele' : 'voce', texto: longa })));
  assert.equal(l.length, 8);
  assert.equal(l[1].content.length, 280);
  assert.equal(l.at(-1).content.length, 700);
});

test('a mesma pergunta, com os mesmos números, não gasta a IA de novo', () => {
  const falas = [{ de: 'ele', texto: 'Oi' }, { de: 'voce', texto: 'Onde posso economizar?' }, { de: 'ele', texto: 'No delivery.', ia: true, tom: 'acolhedor', marca: 'm1' }];
  const lista = guardarConversa([], { id: 'a', falas });
  const op = { marca: 'm1', tom: 'acolhedor', atual: 'b' };
  assert.equal(respostaGuardada(lista, 'onde posso economizar', op), 'No delivery.');
  assert.equal(respostaGuardada(lista, 'onde posso economizar', { ...op, marca: 'm2' }), ''); // os números mudaram
  assert.equal(respostaGuardada(lista, 'onde posso economizar', { ...op, tom: 'sincerao' }), '');
  assert.equal(respostaGuardada(lista, 'onde posso economizar', { ...op, atual: 'a' }), ''); // repetiu na mesma conversa: quer outra resposta
  assert.equal(respostaGuardada(lista, 'e onde posso economizar', op), '');
});
