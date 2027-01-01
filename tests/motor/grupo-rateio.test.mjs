import test from 'node:test';
import assert from 'node:assert/strict';
import { acertos, contasDoGrupo, salvarGrupo, salvarGasto, EU } from '../../app/js/motor/rateio.js';

const novo = () => salvarGrupo(null, { nome: 'Praia', orcamento: '1.500,00', pessoas: [{ nome: 'Ana' }, { nome: 'Bruno' }] }).grupo;

test('três pessoas, divisão igual e com valores próprios, sem perder centavo', () => {
  const g = novo();
  const igual = salvarGasto(null, { descricao: 'Mercado', valor: '100,00', quem: 'Ana', data: '2026-12-30', modo: 'igual', entre: g.pessoas }, g.pessoas).gasto;
  const proprio = salvarGasto(null, { descricao: 'Casa', valor: '900,00', quem: EU, data: '2026-12-30', modo: 'valores', partes: { [EU]: '500,00', Ana: '250,00', Bruno: '150,00' } }, g.pessoas).gasto;
  const c = contasDoGrupo({ ...g, gastos: [igual, proprio] });
  assert.deepEqual([c.total, c.orcamento, c.resta, c.minhaParte], [1000, 1500, 500, 533.34]);
  assert.equal(c.pessoas.reduce((s, p) => s + Math.round(p.cabe * 100), 0), 100000);
  assert.deepEqual(c.acertos.map((a) => [a.de, a.para, a.valor]).sort(), [['Ana', EU, 183.33], ['Bruno', EU, 183.33]]);
});

test('valores próprios têm de fechar com o total', () => {
  const p = [EU, 'Ana'], base = { descricao: 'X', valor: '100,00', quem: EU, data: '', modo: 'valores' };
  assert.match(salvarGasto(null, { ...base, partes: { [EU]: '60,00', Ana: '30,00' } }, p).erro, /faltam R\$ 10,00/);
  assert.match(salvarGasto(null, { ...base, partes: { [EU]: '60,00', Ana: '50,00' } }, p).erro, /Passou R\$ 10,00/);
  assert.match(salvarGasto(null, { ...base, modo: 'igual', entre: [] }, p).erro, /entre quem/);
  assert.match(salvarGasto(null, { ...base, quem: '' }, p).erro, /quem pagou/);
});

test('o acerto usa o menor número de transferências', () => {
  // dois pares que se anulam entre si: duas transferências, e não três
  assert.equal(acertos([{ nome: 'A', v: 700 }, { nome: 'B', v: 500 }, { nome: 'C', v: -500 }, { nome: 'D', v: -700 }]).length, 2);
  // trios que somam zero: quatro em vez de cinco
  assert.equal(acertos([{ nome: 'A', v: 600 }, { nome: 'B', v: -250 }, { nome: 'C', v: -350 }, { nome: 'D', v: 500 }, { nome: 'E', v: -100 }, { nome: 'F', v: -400 }]).length, 4);
  for (const n of [5, 11, 15]) {
    const xs = Array.from({ length: n }, (_, i) => ({ nome: `P${i}`, v: (i * 137) % 400 - 200 }));
    xs[0].v -= xs.reduce((s, x) => s + x.v, 0);
    const fica = new Map(xs.map((x) => [x.nome, x.v])), r = acertos(xs);
    for (const a of r) { fica.set(a.de, fica.get(a.de) + Math.round(a.valor * 100)); fica.set(a.para, fica.get(a.para) - Math.round(a.valor * 100)); }
    assert.ok([...fica.values()].every((v) => v === 0) && r.length < n);
  }
});

test('mudar o nome leva os gastos junto; quem está num gasto não some; quem chega depois não paga o que passou', () => {
  const g = { ...novo(), gastos: [{ id: 'g1', descricao: 'Gás', valor: 90, quem: 'Ana' }] };
  const r = salvarGrupo(g, { nome: 'Praia', orcamento: 0, pessoas: [{ antes: 'Ana', nome: 'Aninha' }, { antes: 'Bruno', nome: 'Bruno' }, { nome: 'Caio' }] }).grupo;
  assert.equal(r.gastos[0].quem, 'Aninha');
  assert.equal(contasDoGrupo(r).pessoas.find((p) => p.nome === 'Caio').cabe, 0);
  assert.match(salvarGrupo(g, { nome: 'Praia', orcamento: 0, pessoas: [{ antes: 'Bruno', nome: 'Bruno' }] }).erro, /Ana está em gastos/);
  assert.match(salvarGrupo(null, { nome: 'X', orcamento: 0, pessoas: [{ nome: 'você' }] }).erro, /iguais/);
});
