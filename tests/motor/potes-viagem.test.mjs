import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarPotes, potesPadrao, dividir } from '../../app/js/motor/potes.js';
import { separar, validarSeparacao } from '../../app/js/motor/separar.js';
import { resumoDaViagem, emReais, validarViagem } from '../../app/js/motor/viagem.js';

test('potes: a soma dá 100% e a entrada é dividida', () => {
  assert.equal(validarPotes(potesPadrao()), '');
  assert.match(validarPotes({ essenciais: 50, lazer: 10, reserva: 10, independencia: 10 }), /100%/);
  assert.equal(dividir(2000, potesPadrao())[0].valor, 1100);
});

test('separar: imposto, pró-labore e o que fica', () => {
  assert.deepEqual(separar(1000, { imposto: 6, prolabore: 28 }), { imposto: 60, prolabore: 280, resto: 660 });
  assert.ok(validarSeparacao({ imposto: 60, prolabore: 50 }));
});

test('viagem: gasto, sobra e por dia que resta', () => {
  const v = { id: 'v1', nome: 'Chile', inicio: '2026-12-20', fim: '2026-12-29', orcamento: 1000, moeda: 'USD', cotacao: 5 };
  assert.equal(validarViagem(v), '');
  assert.equal(emReais('10', v), 50);
  const l = [{ viagem: 'v1', valor: '200.00', subcategoria: 'Passeios' }, { viagem: 'v2', valor: '999.00' }];
  const r = resumoDaViagem(v, l, new Date(2026, 11, 22));
  assert.deepEqual([r.gasto, r.resta, r.restam, r.porDia, r.fase], [200, 800, 8, 100, 'durante']);
});
