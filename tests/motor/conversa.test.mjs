// "Como você está?" virava o resumo do mês, e a segunda vez ficava sem resposta (print de 24/dez).
import test from 'node:test';
import assert from 'node:assert/strict';
import { entender } from '../../app/js/motor/entender.js';
import { lerConversa } from '../../app/js/motor/conversa.js';
import { frasesDoTom } from '../../app/js/motor/frases.js';
import { dados, hoje } from '../assistente/dados-dois-anos.mjs';

for (const tom of ['acolhedor', 'sincerao']) {
  test(`${tom}: perguntar várias vezes como ele está tem sempre resposta, sem repetir a anterior`, () => {
    let ctx = {}; const ditas = [];
    for (const f of ['Oi, tudo bem?', 'Como você está?', 'como você está?', 'e você?', 'Como você está?', 'tudo bem?']) {
      const r = entender(f, dados, { hoje, tom, ctx });
      assert.equal(r.papo, 'comovai', f); assert.ok(r.certo); assert.doesNotMatch(r.texto, /R\$|Resumo|não entendi/);
      ditas.push(r.texto); ctx = r.ctx;
    }
    assert.equal(new Set(ditas).size, ditas.length);
    assert.ok(frasesDoTom(tom, 'comovaiDeNovo').includes(ditas[2]));
  });
}
test('"tudo bem" é resposta depois da pergunta dele', () => {
  assert.equal(lerConversa('tudo bem', 'comovai'), 'estoubem');
  assert.equal(lerConversa('tudo bem'), 'comovai');
  assert.equal(lerConversa('tudo bem?', 'comovai'), 'comovai');
});
test('a conversa não engole a pergunta nem o assunto de antes', () => {
  assert.match(entender('oi, tudo bem? quanto gastei este mês?', dados, { hoje }).texto, /R\$/);
  assert.match(entender('como eu estou?', dados, { hoje }).texto, /Resumo/);
  assert.equal(entender('como você está calculando isso?', dados, { hoje }).certo, false);
  const a = entender('quanto gastei com uber em julho?', dados, { hoje });
  const b = entender('valeu', dados, { hoje, ctx: a.ctx });
  assert.match(entender('e em agosto?', dados, { hoje, ctx: b.ctx }).texto, /agosto/);
  assert.ok(entender('gastei 25 no mercado', dados, { hoje }).rascunho);
});
