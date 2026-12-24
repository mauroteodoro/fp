// Pente fino do simulador (24/12/2026): cada valor esperado foi calculado à parte, a
// partir das normas, e escrito aqui como número. Fontes: CLT (arts. 64, 142, 143 e
// 145), EC 141/2026, Decreto 13.173/2026 (divisores 210 e 200), Portaria MTE
// 2.041/2026 (DSR de um sexto), Decreto 10.854/2021 (13º), Súmulas 340 e 347 do TST.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularFolha, entradaDoMes, salvarProjecao } from '../../app/js/motor/holerite.js';
import { explicarLinha } from '../../app/js/motor/explicacoes.js';
import { mediaDasFerias, mediaDoAno } from '../../app/js/motor/decimo.js';
import { horasNoturnasPorDia, salvarTrabalho } from '../../app/js/motor/trabalho.js';

/** Salva os meses `passos` ([ano, mês, mudanças]) e devolve uma função que lê um holerite. */
function pessoa(perfil, passos = [], extra = {}) {
  let d = { perfil: { regime: 'CLT', cidade: 'Sorocaba - SP', temVale: 'Sim', dependentes: '0', horas: '220', ...perfil }, configHolerite: {}, saldoBaseMensal: {}, decimoTerceiro: {}, ...extra };
  for (const [a, m, x] of passos) {
    const e = { ...entradaDoMes(d, a, m), ...x, ...(x.ferias ? { ferias: { ativa: true, ...x.ferias } } : {}) };
    d = { ...d, ...salvarProjecao(calcularFolha(e, d, a, m), e, d, a, m) };
  }
  return (a, m) => {
    const c = calcularFolha(entradaDoMes(d, a, m), d, a, m);
    return Object.assign(c, { v: (id) => c.linhas.find((l) => l.id === id)?.valor ?? 0, cai: (t) => c.recebimentos.find((r) => r.tipo === t)?.valor });
  };
}
const confere = (c, esperado) => { for (const [id, n] of Object.entries(esperado)) assert.ok(Math.abs((id.startsWith('cai') ? c.cai(id.slice(3).toLowerCase()) : c.v(id)) - n) < 0.011, `${id}: ${c.v(id) || c.cai(id.slice(3).toLowerCase())} ≠ ${n}`); };

test('hora extra e DSR: 44, 42 e 40 horas por semana', () => {
  confere(pessoa({ salario: '4400' }, [[2026, 11, { ext50: 10, ext100: 4 }]])(2026, 11), { ext50: 300, ext100: 160, dsr: 140, inss: 501.5, vale: 1760, caiSalario: 2738.5 });
  confere(pessoa({ salario: '4200' }, [[2027, 0, { ext50: 10, ext100: 4 }]])(2027, 0), { ext50: 300, ext100: 160, dsr: 76.67, inss: 464.63, caiSalario: 2592.04 });
  confere(pessoa({ salario: '4200' }, [[2028, 0, { ext50: 10 }]])(2028, 0), { ext50: 315, dsr: 52.5, inss: 440.95, caiSalario: 2446.55 });
  // Quem disse que a empresa paga pelos dias do mês continua assim (dez/2026: 26 úteis, 5 descansos).
  confere(pessoa({ salario: '4200', norte: { dsr: 'dias' } }, [[2027, 0, { ext50: 10, ext100: 4 }]])(2027, 0), { dsr: 88.46 });
});

test('férias que atravessam o mês: férias, volta e vale', () => {
  const h = pessoa({ salario: '6000' }, [[2027, 0, { ferias: { dias: 20, inicio: 20 } }]]);
  confere(h(2027, 0), { inssFerias: 440.25, irrfFerias: 122.44, caiFerias: 4770.64, caiSalario: 2573.39, caiVale: 1520 });
  confere(h(2027, 1), { salario: 3800, inss: 508.92, vale: 1520, caiSalario: 1771.08, caiVale: 1760 });
  confere(h(2027, 2), { salario: 4400, inss: 548.49, vale: 1760, caiSalario: 2091.51, caiVale: 2400 });
});

test('férias com menos de 15 dias trabalhados: sem vale no mês', () => {
  const h = pessoa({ salario: '6000' }, [[2027, 2, { ferias: { dias: 30, inicio: 8 } }]]);
  assert.equal(h(2027, 2).cai('vale'), undefined);
  confere(h(2027, 2), { caiFerias: 6116.04 });
  confere(h(2027, 3), { salario: 1400, inss: 196, vale: 0, caiSalario: 1204, caiVale: 1920 });
  confere(h(2027, 4), { salario: 4800, vale: 1920, caiSalario: 2302.5 });
});

test('venda de 10 dias com média de horas extras', () => {
  const h = pessoa({ salario: '9000' }, [[2027, 3, { ferias: { dias: 20, inicio: 5, vendidos: 10, media50: 6 } }]]);
  confere(h(2027, 3), { inssFerias: 979.3, irrfFerias: 1135.51, caiFerias: 10504.55 });
  confere(h(2027, 4), { salario: 3000, inss: 8.77, caiSalario: 2991.23 });
});

test('férias divididas em dois períodos', () => {
  const h = pessoa({ salario: '5000' }, [[2027, 1, { ferias: { dias: 15, inicio: 1 } }], [2027, 6, { ferias: { dias: 15, inicio: 20 } }]]);
  confere(h(2027, 1), { caiFerias: 3044.75, caiVale: 1000 });
  confere(h(2027, 2), { salario: 2500, caiSalario: 1170.42 });
  confere(h(2027, 6), { caiFerias: 3067.66, caiVale: 1266.67 });
  confere(h(2027, 7), { caiSalario: 1497.51 });
  confere(h(2027, 8), { caiSalario: 2225.17 });
});

test('mês da admissão: só os dias trabalhados, e sem descontar vale que não caiu', () => {
  const h = pessoa({ salario: '6000', norte: { admissao: '2027-05-10' } });
  confere(h(2027, 5), { salario: 4200, inss: 392.58, vale: 0, caiSalario: 3807.42 });
  confere(h(2027, 10), { decimo1: 2000 });
  confere(h(2027, 11), { decimo2: 2000, inss13: 368.58 });
});

test('horista: recebe pelos dias de cada mês', () => {
  const h = pessoa({ salario: '4200', norte: { regras: { recebe: 'hora' } } }, [[2027, 1, { ferias: { dias: 20, inicio: 20 } }]]);
  confere(h(2027, 1), { salario: 4340, caiSalario: 2250.62, caiFerias: 3445.98 });
  confere(h(2027, 2), { salario: 2660, caiSalario: 1313.5 });
  confere(h(2027, 3), { salario: 2800, caiSalario: 1415.51 });
});

test('comissão: entra no DSR, na hora extra (Súmula 340), no 13º e nas férias', () => {
  const perfil = { salario: '2100', norte: { regras: { comissao: true, comissaoMes: 2600 } } };
  const h = pessoa(perfil, [[2027, 1, { ext50: 10 }], [2027, 5, { ferias: { dias: 30, inicio: 1 } }]]);
  confere(h(2027, 1), { comissao: 2600, ext50: 220.27, dsr: 470.05, inss: 556.14, irrf: 145.7, caiSalario: 3848.48 });
  confere(h(2027, 11), { decimo2: 2566.66 });
  assert.ok(h(2027, 5).ferias.media.comissao === 2600 && h(2027, 5).ferias.media.horas === 0, 'a média de horas extras continua esperando a pessoa pedir');
  // Só comissão, sem salário fixo, também calcula.
  assert.ok(pessoa({ ...perfil, salario: '' })(2027, 1).cai('salario') > 0);
});

test('faltas e atrasos tiram o dia, o descanso e a base do INSS', () => {
  confere(pessoa({ salario: '3000' }, [[2027, 3, { faltas: 2, faltasSemanas: 1, atrasos: 3 }]])(2027, 3), { faltas: 300, atrasos: 42.86, inss: 214.82, caiSalario: 1242.32 });
});

test('percentuais da convenção valem no mês, nas férias e no nome da linha', () => {
  const regras = { pct50: 60, pct100: 120, pct3: 75 };
  const c = pessoa({ salario: '4200', norte: { regras } }, [[2027, 3, { ext50: 10, ext100: 5, ext3: 4, ferias: { dias: 30, inicio: 1, media50: 10 } }]])(2027, 3);
  confere(c, { ext50: 320, ext100: 220, ext3: 140, dsr: 113.33 });
  assert.equal(c.linhas.find((l) => l.id === 'ext50').rotulo, 'Horas extras 60%');
  assert.equal(c.ferias.media.horas, 320);
});

test('salário mínimo de 2027 e insalubridade sobre o salário', () => {
  confere(pessoa({ salario: '3000', norte: { adicionais: { insalubridade: 20 } } })(2027, 5), { insalubridade: 348.6 });
  confere(pessoa({ salario: '3000', norte: { adicionais: { insalubridade: 20, baseIns: 'salario', tempo: 5 } } })(2027, 5), { insalubridade: 600, tempo: 150 });
});

test('adicional noturno não aumenta a hora da média; 12x36 e hora de 60 minutos', () => {
  const noturno = { pct: 20, entrada: '22:00', saida: '05:00' };
  const f = (adicionais) => pessoa({ salario: '4200', norte: { adicionais } }, [[2027, 3, { ferias: { dias: 30, inicio: 1, media50: 10 } }]])(2027, 3).ferias.media.horas;
  assert.equal(f({ noturno }), 300);
  assert.equal(f({}), 300);
  assert.equal(horasNoturnasPorDia({ entrada: '19:00', saida: '07:00', escala: '12x36' }), 8);
  assert.equal(horasNoturnasPorDia({ entrada: '22:00', saida: '05:00', reduzida: false }), 7);
});

test('média das férias: período aquisitivo quando há data de admissão', () => {
  const cfg = {};
  for (let i = 0; i < 24; i++) { const d = new Date(2025, 1 + i, 1); cfg[`${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`] = { ext50: i < 12 ? 10 : 20 }; }
  // Entrou em 01/01/2024; férias em junho de 2026 são do período de 2025 (10 h por mês).
  const com = mediaDasFerias(cfg, 2026, 5, { norte: { admissao: '2024-01-01' } });
  assert.deepEqual([com.aquisitivo, com.media50, com.meses[0].mes, com.meses[11].mes], [true, 10, 0, 11]);
  assert.equal(mediaDasFerias(cfg, 2026, 5).aquisitivo, false);
  assert.equal(mediaDoAno({ '03/2026': { ext50: 11 } }, 2026).semRegistro, 10);
});

test('INSS das férias corrigido à mão é o que se abate no mês seguinte; FGTS inclui o 13º', () => {
  const h = (manual) => pessoa({ salario: '6000' }, [[2027, 3, { manual, ferias: { dias: 10, inicio: 5 } }]])(2027, 4).v('inss');
  assert.ok(Math.abs(h({ inssFerias: 100 }) - h({}) - (216 - 100)) < 0.6, `${h({ inssFerias: 100 })} e ${h({})}`);
  assert.equal(pessoa({ salario: '6000' })(2027, 10).fgts, 720);
});

test('toda linha nova tem a conta e termina no valor certo; o INSS soma as partes', () => {
  const h = pessoa({ salario: '3000', norte: { regras: { comissao: true, comissaoMes: 900, pct3: 75, recebe: 'hora' }, adicionais: { tempo: 5 } } }, [[2027, 3, { ext50: 3, ext3: 2, faltas: 1, atrasos: 2, bonusVal: 500 }]])(2027, 3);
  for (const l of h.linhas) {
    const x = explicarLinha(l.id, h);
    if (['bonus', 'comissao'].includes(l.id)) continue;
    assert.ok(Math.abs(x.passos.at(-1).valor - l.valor) < 0.011, l.id);
  }
  const passos = explicarLinha('inss', h).passos, fim = passos.findIndex((p) => p.subtotal);
  assert.ok(Math.abs(passos.slice(0, fim).reduce((s, p) => s + p.valor * (p.sinal || 1), 0) - passos[fim].valor) < 0.011);
});

test('regras da empresa são gravadas no Perfil', () => {
  const perfil = { regime: 'CLT', salario: '3000', horas: '220' };
  assert.deepEqual(salvarTrabalho({ regras: { pct50: 60 }, dsr: '' }, { perfil }, '2027-02').perfilNorte.regras, { pct50: 60 });
});
