// O que o assistente entende sem a IA: as frases de tests/assistente, as mesmas ditas
// de outros jeitos, as contas que olham para trás e o que ele aprende com o uso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entender } from '../../app/js/motor/entender.js';
import { aprender, recusar, recordar, sinonimosAprendidos } from '../../app/js/motor/aprender.js';
import { SUGESTOES } from '../../app/js/motor/assistente.js';
import { formatarMoeda } from '../../app/js/motor/dinheiro.js';
import { dados, hoje } from '../assistente/dados-dois-anos.mjs';
import { lerFrases, variar, medir } from '../assistente/medir.mjs';

const perguntar = (t, mais = {}) => entender(t, dados, { hoje, ...mais });

test('frases escritas à mão: nenhuma errada, quase todas sem a IA', () => {
  const casos = lerFrases(), r = medir(casos);
  assert.deepEqual(r.erradas, []);
  assert.ok(casos.length > 1100 && r.foiParaIA.length <= 8, `${r.foiParaIA.length} de ${casos.length} foram para a IA`);
});

test('as mesmas frases com outros meses, assuntos, começos e finais', () => {
  const base = lerFrases(), casos = Array.from({ length: 1500 }, (_, i) => variar(base[(i * 7) % base.length])), r = medir(casos);
  assert.ok(r.erradas.length <= 5, JSON.stringify(r.erradas.slice(0, 8)));
  assert.ok(r.foiParaIA.length < 45, `${r.foiParaIA.length} foram para a IA`);
});

test('os exemplos da tela saem do próprio app', () => {
  for (const s of SUGESTOES) { const r = perguntar(s); assert.ok(r.certo || r.rascunho, s); }
});

test('as contas batem com uma soma feita por fora', () => {
  const soma = (ano, meses, serve = () => true) => dados.lancamentos.filter((l) => l.natureza === 'Despesa' && l.vencimento && !l.isRecorrente && serve(l)).filter((l) => { const [, m, a] = l.vencimento.split('/').map(Number); return a === ano && meses.includes(m); }).reduce((s, l) => s + Number(l.valor), 0);
  const tem = (t, ...v) => { const { texto, certo } = perguntar(t); assert.ok(certo, t); for (const x of v) assert.ok(texto.includes(formatarMoeda(Math.round(x * 100) / 100)), `${t}: faltou ${formatarMoeda(x)} em ${texto}`); };
  const mercado = (l) => l.descricao === 'Mercado', uber = (l) => l.descricao === 'Uber';
  tem('gastei mais em março ou em abril?', soma(2026, [3]), soma(2026, [4]), Math.abs(soma(2026, [3]) - soma(2026, [4])));
  tem('compara março com março do ano passado', soma(2026, [3]), soma(2025, [3]));
  tem('compara o primeiro trimestre com o segundo', soma(2026, [1, 2, 3]), soma(2026, [4, 5, 6]));
  tem('primeiro semestre desse ano contra o primeiro semestre do ano passado', soma(2026, [1, 2, 3, 4, 5, 6]), soma(2025, [1, 2, 3, 4, 5, 6]));
  tem('gastei mais com mercado em maio ou em junho', soma(2026, [5], mercado), soma(2026, [6], mercado));
  tem('uber ou mercado em julho, onde gastei mais?', soma(2026, [7], uber), soma(2026, [7], mercado));
  tem('quanto gastei com mercado no segundo bimestre', soma(2026, [3, 4], mercado));
  tem('quanto gastei no primeiro semestre de 2025', soma(2025, [1, 2, 3, 4, 5, 6]));
  tem('quanto gastei com mercado e uber em julho', soma(2026, [7], (l) => mercado(l) || uber(l)), soma(2026, [7], mercado), soma(2026, [7], uber));
  tem('quanto gastei em julho sem contar o mercado', soma(2026, [7], (l) => !mercado(l)), soma(2026, [7]));
});

test('na dúvida, é da IA: o que muda a conta não é ignorado', () => {
  for (const t of ['quanto gastei fora de casa em julho', 'quanto gastei com mercado no nubank em julho', 'quanto gastei com mercado e o João em julho', 'como fica março se eu gastar 500 em fevereiro', 'quanto vou gastar com uber em março', 'dá pra viver com 3 mil por mês?']) {
    const r = perguntar(t); assert.ok(!r.certo && !r.rascunho, `${t} => ${r.texto}`);
  }
});

test('gasto continua virando lançamento', () => {
  for (const [t, v] of [['gastei 25 no mercado', 25], ['torrei 80 de uber ontem', 80], ['paguei 120 de luz', 120], ['recebi 300 do João', 300]]) assert.equal(perguntar(t).rascunho?.valor, v, t);
});

test('aprende com o uso: outra frase, outro mês e palavra nova; "Não era isso" desfaz', () => {
  const memoria = new Map(), opcoes = { memoria };
  assert.ok(!perguntar('março vai ser osso pra mim', opcoes).certo);
  aprender(memoria, 'março vai ser osso pra mim', { forma: 'como fica março' }, hoje);
  assert.match(perguntar('abril vai ser osso pra mim', opcoes).texto, /Em abril/);
  // duas perguntas iguais, menos numa palavra: "cambito" passa a valer "sobrar"
  for (const [a, b] of [['sobra bufê em março', 'cambito bufê em março'], ['sobra fubá em março', 'cambito fubá em março']]) { aprender(memoria, a, { forma: 'como fica março' }, hoje); aprender(memoria, b, { forma: 'como fica março' }, hoje); }
  assert.ok(sinonimosAprendidos(memoria).some(([a]) => a === 'cambito'));
  recusar(memoria, 'março vai ser osso pra mim');
  assert.ok(!perguntar('março vai ser osso pra mim', opcoes).certo);
  assert.equal(recordar(memoria, 'março vai ser osso pra mim'), null);
});
