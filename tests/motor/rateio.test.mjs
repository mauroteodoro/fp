import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateio } from '../../app/js/motor/viagem.js';
import { criarLancamento } from '../../app/js/motor/lancamentos.js';

const meu = (valor) => ({ viagem: 'v1', natureza: 'Despesa', valor: String(valor) });

test('rateio em partes iguais diz quem passa quanto para quem, sem perder centavo', () => {
  const r = rateio({ id: 'v1', pessoas: ['Ana', 'Bruno'], doGrupo: [{ quem: 'Ana', valor: 40 }] }, [meu(60)]);
  assert.equal(r.total, 100);
  assert.deepEqual(r.pessoas.map((p) => p.parte), [33.34, 33.33, 33.33]);
  assert.deepEqual(r.acertos, [{ de: 'Bruno', para: 'Você', valor: 26.66 }, { de: 'Bruno', para: 'Ana', valor: 6.67 }]);
  assert.equal(rateio({ id: 'v1' }, [meu(10)]), null);
});

test('"Para quem" é guardado no lançamento', () => {
  const r = criarLancamento({ descricao: 'Ração', valor: 50, categoria: 'Pets', dataLancamento: '31/12/2026', vencimento: '31/12/2026', para: ' Rex ' });
  assert.equal(r.docs[0].para, 'Rex');
});
