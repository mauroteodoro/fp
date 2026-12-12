import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pascoa, feriados, calendarioDoMes, quintoDiaUtil, diaDoVale, origemDoLancamento } from '../../app/js/motor/calendario.js';
import { dataISO } from '../../app/js/motor/datas.js';
import { carregarLegado } from '../legado.mjs';

const CIDADES = ['Iperó - SP', 'Sorocaba - SP', 'Outra'];

test('Páscoa em anos conhecidos', () => {
  assert.equal(dataISO(pascoa(2025)), '2025-04-20');
  assert.equal(dataISO(pascoa(2026)), '2026-04-05');
  assert.equal(dataISO(pascoa(2027)), '2027-03-28');
});

test('feriados de 2026 iguais ao app atual', () => {
  const legado = carregarLegado().__;
  for (const c of CIDADES) {
    const norm = (l) => JSON.parse(JSON.stringify(l)).map((f) => `${f.data} ${f.nome}`).sort();
    assert.deepEqual(norm(feriados(2026, c)), norm(legado.obterFeriados(2026, c)));
  }
});

test('em 2027 a Paixão e o Corpus Christi acompanham a Páscoa (correção)', () => {
  const nomes = Object.fromEntries(feriados(2027).map((f) => [f.nome, f.data]));
  assert.equal(nomes['Paixão de Cristo'], '2027-03-26');
  assert.equal(nomes['Corpus Christi'], '2027-05-27');
});

test('dias úteis, 5º dia útil e vale de 2026 iguais ao app atual', () => {
  for (const cidade of CIDADES) {
    const legado = carregarLegado({ meuPerfil: { cidade } }).__;
    for (let mes = 0; mes < 12; mes++) {
      const novo = calendarioDoMes(2026, mes, cidade);
      const velho = legado.calcularMotorCalendario(2026, mes);
      assert.equal(novo.uteis, velho.uteis, `úteis ${mes + 1}/2026 ${cidade}`);
      assert.equal(novo.dsr, velho.dsr, `dsr ${mes + 1}/2026 ${cidade}`);
      assert.equal(novo.feriados.length, velho.listaFeriados.length);
      assert.equal(dataISO(quintoDiaUtil(2026, mes, cidade)), dataISO(legado.getQuintoDiaUtil(2026, mes)), `5º dia útil ${mes + 1}`);
      assert.equal(dataISO(diaDoVale(2026, mes, cidade)), dataISO(legado.getDiaValeEfetivo(2026, mes)), `vale ${mes + 1}`);
    }
  }
});

test('origem (Salário x Vale) igual ao app atual em todos os dias de 2026', () => {
  const perfis = [
    { regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP' },
    { regime: 'CLT', temVale: 'Não', cidade: 'Iperó - SP' },
    { regime: 'PJ', temVale: 'Sim', cidade: 'Iperó - SP' },
  ];
  for (const perfil of perfis) {
    const legado = carregarLegado({ meuPerfil: perfil }).__;
    for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
      const s = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/2026`;
      for (const nat of ['Despesa', 'Receita']) {
        assert.equal(origemDoLancamento(s, perfil, nat), legado.determinarOrigem(s, nat), `${s} ${nat} ${perfil.regime}/${perfil.temVale}`);
      }
    }
    assert.equal(origemDoLancamento('', perfil), legado.determinarOrigem(''));
    assert.equal(origemDoLancamento('01/01/2026', perfil, 'Despesa', 'Extra'), 'Extra');
  }
});
