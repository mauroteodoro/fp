import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarLancamentos } from '../../app/js/motor/busca.js';

const hoje = new Date(2026, 11, 22);
const lista = [
  { id: 1, descricao: 'Console', observacao: 'PlayStation 5 usado', valor: '2.000,00', tipo: 'despesa', vencimento: '10/11/2026' },
  { id: 2, descricao: 'Assinatura PlayStation Plus', valor: '34,90', tipo: 'despesa', isRecorrente: true, vencimentoOriginal: '05/03/2026' },
  { id: 3, descricao: 'Fone', valor: '50,00', tipo: 'despesa', totalParcelas: 3, parcelaAtual: 1, vencimento: '10/11/2026' },
  { id: 4, descricao: 'Fone', valor: '50,00', tipo: 'despesa', totalParcelas: 3, parcelaAtual: 2, vencimento: '10/12/2026' },
  { id: 5, descricao: 'Fone', valor: '50,00', tipo: 'despesa', totalParcelas: 3, parcelaAtual: 3, vencimento: '10/01/2027' },
];

test('acha pelo começo do nome e pela observação, sem acento nem maiúscula', () => {
  const r = buscarLancamentos(lista, 'playsta', hoje);
  assert.deepEqual(r.map((x) => x.id).sort(), [1, 2]);
  assert.match(r.find((x) => x.id === 1).observacao, /PlayStation 5/);
});

test('fixa aparece uma vez, no mês atual; parcelado mostra a parcela do mês', () => {
  const [fixa] = buscarLancamentos(lista, 'plus', hoje);
  assert.deepEqual([fixa.fixa, fixa.ano, fixa.mes], [true, 2026, 11]);
  const fone = buscarLancamentos(lista, 'fone', hoje);
  assert.deepEqual(fone.map((x) => [x.id, x.parcela]), [[4, 2]]);
});

test('uma letra só não busca', () => assert.equal(buscarLancamentos(lista, 'p', hoje).length, 0));
