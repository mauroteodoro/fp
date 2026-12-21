// 13º do Norte: sem nada configurado é igual ao app antigo (ver holerite.test.mjs,
// casos de novembro e dezembro); aqui, o que o Norte acrescenta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularDecimo, mediaDoAno, mediaDasFerias, limparParametros } from '../../app/js/motor/decimo.js';
import { calcularFolha, entradaDoMes, salvarProjecao, salvarDecimo, zerarProjecao } from '../../app/js/motor/holerite.js';
import { calcularINSS, calcularIRRF } from '../../app/js/motor/impostos.js';

const perfil = { regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', dependentes: '0', salario: '6.600,00', horas: '220' };
const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} ≠ ${b}`);

test('13º: sem configuração, metade em cada parcela e impostos só na 2ª', () => {
  const d = calcularDecimo({ bruto: 6600, horas: 220 }, null, { perfil }, 2026);
  assert.equal(d.parcela1, 3300);
  assert.equal(d.parcela2, 3300);
  assert.equal(d.media.total, 0);
  perto(d.inss, calcularINSS(6600));
  perto(d.irrf, calcularIRRF(6600, 0));
  perto(d.liquido, d.parcela1 + d.parcela2Liquida);
});

test('13º: média de horas extras entra na base com DSR', () => {
  // Hora = 30; 10 h a 50% = 450; 2 h a 100% = 120.
  const d = calcularDecimo({ bruto: 6600, horas: 220 }, { media50: 10, media100: 2 }, { perfil }, 2026);
  perto(d.media.horas, 570);
  assert.ok(d.media.dsr > 570 * 0.15 && d.media.dsr < 570 * 0.3);
  perto(d.total, 6600 + d.media.total);
  perto(d.inss, calcularINSS(d.total));
  // O valor em reais do holerite substitui as horas.
  assert.equal(calcularDecimo({ bruto: 6600, horas: 220 }, { media50: 10, mediaValor: 500 }, { perfil }, 2026).total, 7100);
});

test('13º: avos e 1ª parcela já recebida', () => {
  const d = calcularDecimo({ bruto: 6600, horas: 220 }, { avos: 6, parcela1: 1500 }, { perfil, parcela1Salva: 999 }, 2026);
  assert.equal(d.total, 3300);
  assert.equal(d.parcela1, 1500);
  assert.equal(d.parcela2, 1800);
  assert.equal(d.origemParcela1, 'informada');
  // Aumento em dezembro: a 2ª parcela completa o 13º novo a partir do que novembro pagou.
  const a = calcularDecimo({ bruto: 7000, horas: 220 }, null, { perfil, parcela1Salva: 3300 }, 2026);
  assert.equal(a.parcela1 + a.parcela2, 7000);
  assert.equal(a.parcela2, 3700);
});

test('13º: prazos fogem de fim de semana e feriado', () => {
  const d = calcularDecimo({ bruto: 6600, horas: 220 }, null, { perfil }, 2026);
  assert.equal(d.datas.parcela1.getDate(), 30); // segunda
  assert.equal(d.datas.parcela2.getDate(), 18); // dia 20 é domingo → sexta
});

test('médias: 13º usa as horas de jan a nov ÷ 11; férias, os 12 holerites anteriores', () => {
  // O holerite de janeiro paga dezembro do ano anterior: fica fora do 13º.
  const cfg = { '01/2026': { ext50: 100 }, '02/2026': { ext50: 11 }, '12/2026': { ext50: '11', ext100: '5,5' }, '01/2027': { ext50: 90 } };
  const m = mediaDoAno(cfg, 2026);
  assert.equal(m.media50, 2);
  assert.equal(m.media100, 0.5);
  assert.equal(m.comHoras, 2);
  assert.equal(mediaDoAno(cfg, 2026, 6).divisor, 5);
  assert.equal(mediaDasFerias(cfg, 2026, 11).media50, 111 / 12); // dez/25 a nov/26
});

test('limparParametros: tudo no padrão volta a null', () => {
  assert.equal(limparParametros({ avos: 12, media50: 0, media100: '', mediaValor: 0, parcela1: 0 }), null);
  assert.deepEqual(limparParametros({ avos: 7, media50: 3 }), { avos: 7, media50: 3 });
});

test('férias: média entra nas férias e no 1/3, e volta ao reabrir', () => {
  const base = { ...entradaDoMes({ perfil }, 2026, 6), ferias: { ativa: true, dias: 30, inicio: 1 } };
  const sem = calcularFolha(base, { perfil }, 2026, 6);
  const e = { ...base, ferias: { ...base.ferias, mediaValor: 300 } };
  const com = calcularFolha(e, { perfil }, 2026, 6);
  perto(com.proventos - sem.proventos, 400);
  const { configHolerite } = salvarProjecao(com, e, { perfil }, 2026, 6);
  assert.equal(entradaDoMes({ perfil, configHolerite }, 2026, 6).ferias.mediaValor, 300);
  perto(calcularFolha(entradaDoMes({ perfil, configHolerite }, 2026, 6), { perfil, configHolerite }, 2026, 6).liquido, com.liquido);
});

test('salvar 13º: recalcula dezembro salvo e não mexe em novembro que já passou', () => {
  let dados = { perfil, configHolerite: {}, saldoBaseMensal: {}, decimoTerceiro: {} };
  for (const mes of [10, 11]) { const e = entradaDoMes(dados, 2026, mes); dados = { ...dados, ...salvarProjecao(calcularFolha(e, dados, 2026, mes), e, dados, 2026, mes) }; }
  const nov = structuredClone(dados.configHolerite['11/2026']);
  const { campos, meses } = salvarDecimo({ avos: 12, mediaValor: 600 }, dados, 2026, new Date(2026, 11, 21));
  assert.deepEqual(meses, [11]);
  assert.deepEqual(campos.configHolerite['11/2026'], nov);
  assert.deepEqual(campos.decimoTerceiro, { 2026: { mediaValor: 600 } });
  const d = { ...dados, ...campos };
  const dez = calcularFolha(entradaDoMes(d, 2026, 11), d, 2026, 11);
  assert.equal(dez.decimo.parcela1, 3300);
  assert.equal(dez.decimo.parcela2, 3900);
  assert.equal(dez.diferencas.length, 0);
  assert.equal(campos.saldoBaseMensal['12/2026'].valor13, dez.liquido13);
});

test('partes do líquido somam o líquido, e zerar tira só o mês', () => {
  const e = { ...entradaDoMes({ perfil }, 2026, 11), ferias: { ativa: true, dias: 20, inicio: 5 } };
  const c = calcularFolha(e, { perfil }, 2026, 11);
  perto(c.linhas.reduce((s, l) => s + (l.tipo === 'provento' ? l.valor : -l.valor), 0), c.liquido);
  assert.ok(c.liquido13 > 0 && c.liquidoFerias > 0);
  assert.deepEqual(zerarProjecao({ configHolerite: { '12/2026': 1, '11/2026': 2 }, saldoBaseMensal: { '12/2026': 1 } }, 2026, 11), { configHolerite: { '11/2026': 2 }, saldoBaseMensal: {} });
});
