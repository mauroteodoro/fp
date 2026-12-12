import test from 'node:test';
import assert from 'node:assert/strict';
import { anexosDoDoc, comAnexos } from '../../app/js/motor/anexos.js';

test('anexo antigo vira o primeiro da lista', () => {
  assert.deepEqual(anexosDoDoc({ anexo: 'https://x/a.jpg' }).map((a) => [a.url, a.legado]), [['https://x/a.jpg', true]]);
  assert.equal(anexosDoDoc({ anexo: 'https://firebasestorage/o/anexos%2Fu%2F1.pdf?alt=media' })[0].tipo, 'pdf');
  assert.deepEqual(anexosDoDoc({}), []);
  assert.deepEqual(anexosDoDoc({ anexo: null, anexos: [] }), []);
});

test('lista do Norte e anexo trocado depois pelo app atual', () => {
  const lista = [{ url: 'u1' }, { url: 'u2' }];
  assert.deepEqual(anexosDoDoc({ anexo: 'u1', anexos: lista }).map((a) => a.url), ['u1', 'u2']);
  assert.deepEqual(anexosDoDoc({ anexo: 'u9', anexos: lista }).map((a) => a.url), ['u9', 'u1', 'u2']);
});

test('comAnexos mantém o campo antigo com o primeiro', () => {
  assert.equal(comAnexos({ id: 1 }, [{ url: 'u1' }, { url: 'u2' }]).anexo, 'u1');
  assert.equal(comAnexos({ id: 1, anexo: 'u1' }, []).anexo, null);
});

test('lançamento parcelado leva os comprovantes em todas as parcelas; edição troca a lista', async () => {
  const { criarLancamento, editarLancamento } = await import('../../app/js/motor/lancamentos.js');
  const anexos = [{ url: 'u1', nome: 'nota.jpg' }, { url: 'u2', nome: 'boleto.pdf' }];
  const { docs } = criarLancamento({ descricao: 'TV', valor: 300, categoria: 'Casa', tipo: 'A Prazo', parcelas: 3, dataLancamento: '01/12/2026', vencimento: '10/12/2026', anexos }, { idBase: 1 });
  assert.ok(docs.every((d) => d.anexo === 'u1' && d.anexos.length === 2));
  const { docs: [e] } = editarLancamento(docs[0], docs, { descricao: 'TV', valor: 100, dataLancamento: '01/12/2026', vencimento: '10/12/2026', anexos: [anexos[1]] }, { ano: 2026, mes: 11 });
  assert.equal(e.anexo, 'u2');
  assert.equal(e.anexos.length, 1);
});
