import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularFolha, entradaDoMes, recalcularSalvos, salvarProjecao } from '../../app/js/motor/holerite.js';
import { explicarLinha } from '../../app/js/motor/explicacoes.js';
import { aplicarEmDiante } from '../../app/js/motor/trabalho.js';

const perfil = { regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', salario: '7800', horas: '220', dependentes: '1', norte: {} };
const dados = { perfil, configHolerite: {}, saldoBaseMensal: {}, decimoTerceiro: {} };
const cheio = (ano, mes, extra) => {
  const e = { ...entradaDoMes(dados, ano, mes), convMed: 100, fretadoPct: 5, ext50: 10, ext100: 4, ...extra };
  return calcularFolha(e, dados, ano, mes);
};

/** Soma dos passos (sem subtotais) entre o último subtotal e o total. */
const ultimo = (x) => x.passos.at(-1);

test('toda linha calculada tem explicação que termina no valor calculado', () => {
  const casos = [
    cheio(2026, 5, { bonusVal: 1000, bonusNome: 'Prêmio' }),
    cheio(2026, 5, { bonusVal: 20000, bonusTipo: 'plr', bonusDia: 12 }),
    cheio(2026, 10, {}), cheio(2026, 11, {}),
    cheio(2027, 0, { ferias: { ativa: true, dias: 20, inicio: 20, vendidos: 10, media50: 5 } }),
  ];
  const semConta = ['bonus', 'convMed', 'convOdo', 'pensao', 'desc1'];
  for (const calc of casos) {
    for (const l of calc.linhas) {
      const x = explicarLinha(l.id, calc);
      if (semConta.includes(l.id)) continue;
      assert.ok(x, `sem explicação: ${l.id}`);
      assert.ok(Math.abs(ultimo(x).valor - (l.calculado ?? l.valor)) < 0.011, `${l.id}: ${ultimo(x).valor} ≠ ${l.calculado ?? l.valor}`);
    }
    for (const r of calc.recebimentos) {
      const x = explicarLinha(`cai-${r.tipo}`, calc);
      assert.ok(x, `sem explicação: cai-${r.tipo}`);
      assert.ok(Math.abs(ultimo(x).valor - r.calculado) < 0.011, r.tipo);
    }
  }
});

test('adicionais e vale fixo também têm a conta', () => {
  const p = { ...perfil, norte: { tipoVale: 'valor', valorVale: 900, adicionais: { insalubridade: 20, noturno: { pct: 25, entrada: '22:00', saida: '05:00' } } } };
  const d = { ...dados, perfil: p };
  for (const mes of [5, 11]) {
    const calc = calcularFolha({ ...entradaDoMes(d, 2026, mes), ext50: 5 }, d, 2026, mes);
    for (const l of calc.linhas) assert.ok(Math.abs(ultimo(explicarLinha(l.id, calc)).valor - l.calculado || 0) < 0.011 || l.calculado === undefined, l.id);
    const inss = explicarLinha('inss', calc);
    const antes = inss.passos.slice(0, inss.passos.findIndex((x) => x.subtotal));
    assert.ok(Math.abs(antes.reduce((s, x) => s + x.valor, 0) - calc.det.inss.base) < 0.011, 'as partes somam a base do INSS');
  }
});

test('os passos do líquido somam o que cai na conta', () => {
  for (const calc of [cheio(2026, 5, { bonusVal: 20000, bonusTipo: 'plr', bonusDia: 12 }), cheio(2026, 11, {}), cheio(2027, 0, { ferias: { ativa: true, dias: 30, inicio: 4 } })]) {
    for (const r of calc.recebimentos.filter((x) => ['salario', 'ferias', 'decimo'].includes(x.tipo))) {
      const x = explicarLinha(`cai-${r.tipo}`, calc);
      const soma = x.passos.slice(0, -1).reduce((s, p) => s + (p.sinal < 0 ? -p.valor : p.valor), 0);
      assert.ok(Math.abs(soma - r.calculado) < 0.011, `${r.tipo}: ${soma} ≠ ${r.calculado}`);
    }
  }
});

test('2027 avisa que a tabela ainda é a de 2026', () => {
  assert.match(JSON.stringify(explicarLinha('inss', cheio(2027, 5, {})).nota), /ainda não foi publicada/);
  assert.doesNotMatch(JSON.stringify(explicarLinha('inss', cheio(2026, 5, {})).nota), /ainda não foi publicada/);
});

test('mudança deste mês em diante refaz os totais dos meses salvos', () => {
  let ctx = dados;
  for (const mes of [3, 6]) { const e = entradaDoMes(ctx, 2027, mes); ctx = { ...ctx, ...salvarProjecao(calcularFolha(e, ctx, 2027, mes), e, ctx, 2027, mes) }; }
  const campos = aplicarEmDiante({ perfil, perfilNorte: {}, configHolerite: ctx.configHolerite }, { bruto: 9000, descontos: [{ id: 's', tipo: 'outro', nome: 'Sindicato', valores: [{ desde: '2027-06', valor: 50 }] }] }, 2027, 5);
  const novo = { ...ctx, ...campos, perfil: { ...perfil, norte: campos.perfilNorte } };
  const r = recalcularSalvos(novo, 2027, 5);
  assert.equal(r.configHolerite['04/2027'].bruto, 7800);
  assert.equal(r.configHolerite['07/2027'].bruto, 9000);
  assert.equal(r.configHolerite['07/2027'].descNome1, 'Sindicato');
  assert.equal(r.saldoBaseMensal['07/2027'].salario, calcularFolha(entradaDoMes(novo, 2027, 6), novo, 2027, 6).liquido);
  assert.equal(r.saldoBaseMensal['04/2027'].salario, ctx.saldoBaseMensal['04/2027'].salario);
});
