import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentos, filtrarDocumentos, legendaDoDocumento } from '../../app/js/motor/documentos.js';

test('junta os anexos, adivinha o tipo e não repete o mesmo arquivo', () => {
  const a = (url, nome) => ({ url, nome, tipo: 'imagem' });
  const l = [
    { id: 1, descricao: 'Geladeira', dataLancamento: '10/11/2026', valor: '2000.00', anexos: [a('u1', 'garantia.jpg'), a('u2', 'nota fiscal.pdf')] },
    { id: 2, descricao: 'Geladeira', dataLancamento: '10/12/2026', valor: '2000.00', anexos: [a('u1', 'garantia.jpg')] },
    { id: 3, descricao: 'Mercado', dataLancamento: '01/12/2026', valor: '50.00', anexos: [a('u3', 'Foto.jpg')] },
  ];
  const d = documentos(l);
  assert.deepEqual(d.map((x) => x.tipo).sort(), ['comprovante', 'garantia', 'nota']);
  assert.equal(filtrarDocumentos(d, { texto: 'gelad', tipo: 'nota' }).length, 1);
});

test('a legenda diz de onde é, o tipo, a data e o valor, e nunca fica vazia', () => {
  const foto = { url: 'u', nome: 'IMG_1.jpg', tipo: 'imagem' };
  assert.deepEqual(legendaDoDocumento(foto, { descricao: 'Mercado', dataLancamento: '01/12/2026', valor: '50.00' }), { nome: 'Mercado', detalhe: 'Comprovante · 01/12/2026 · R$\u00a050,00' });
  assert.deepEqual(legendaDoDocumento(foto, { descricao: '', valor: '' }), { nome: 'Comprovante', detalhe: '' });
  assert.equal(legendaDoDocumento(foto).nome, 'Comprovante');
});
