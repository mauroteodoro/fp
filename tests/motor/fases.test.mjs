// Trocar de CLT para PJ (e de volta) na mesma conta: o que passou não muda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trocarRegime, desfazerTroca, dadosEm, dadosAtuais, perfilEm, juntarNoMes, juntarNaAtual, primeiraTroca, momentoDaAtual } from '../../app/js/motor/fases.js';
import { saldosDoMes, entradasDoTrabalho } from '../../app/js/motor/recebimentos.js';
import { recebimentosCalculados, calcularFolha, entradaDoMes, salvarProjecao, recalcularSalvos, salvarDecimo } from '../../app/js/motor/holerite.js';
import { salvarTrabalho } from '../../app/js/motor/trabalho.js';
import { mediaDoAno } from '../../app/js/motor/decimo.js';
import { projecaoMensal } from '../../app/js/motor/projecao.js';
import { mesesDoAno } from '../../app/js/motor/ano.js';
import { origemDoLancamento } from '../../app/js/motor/calendario.js';

const HOJE = new Date(2026, 11, 24);
/** Aplica como gravacao.js: cada campo inteiro, com perfilNorte também em perfil.norte. */
const aplicar = (d, campos) => {
  const n = { ...d, ...structuredClone(campos) };
  n.perfil = { ...d.perfil, ...(campos.perfil || {}), norte: n.perfilNorte };
  return n;
};
const clt = () => {
  const norte = { foto: 'f', guia: true, admissao: '2024-03-04', diaVale: 15, reajustes: [{ desde: '0000-01', valor: 4000 }, { desde: '2026-06', valor: 5000 }], descontos: [{ id: 'convMed', tipo: 'convMed', nome: 'Convênio', valores: [{ desde: '0000-01', valor: 200 }] }] };
  let d = {
    perfil: { nome: 'M', regime: 'CLT', salario: '5000', horas: '220', dependentes: '1', temVale: 'Sim', cidade: 'Iperó - SP', email: '', foto: '', norte },
    perfilNorte: norte, configHolerite: {}, saldoBaseMensal: {}, decimoTerceiro: { 2026: { media50: 4 }, 2027: { avos: 6 } },
    recebimentos: { '12/2026': { salario: '07/12/2026' } }, contas: [{ id: 'c', nome: 'Conta', saldoInicial: 1000 }], lancamentos: [],
  };
  for (const [a, m, ext] of [[2026, 10, 12], [2027, 2, 8]]) { const e = { ...entradaDoMes(d, a, m), ext50: ext }; d = { ...d, ...salvarProjecao(calcularFolha(e, d, a, m), e, d, a, m) }; }
  return d;
};
const caixa = (d, a, m) => recebimentosCalculados(d, a, m).map((r) => [r.tipo, r.valor, r.data.getDate()]);
const passado = (d) => Array.from({ length: 15 }, (_, i) => caixa(d, 2025 + Math.floor((9 + i) / 12), (9 + i) % 12)); // out/2025 a dez/2026
const lanc = (id, valor, vencimento) => ({ id, descricao: `Cliente ${id}`, valor: String(valor), tipo: 'Receita', natureza: 'Receita', contaId: 'c', vencimento, pago: false });

test('quem nunca trocou não muda em nada', () => {
  const d = clt();
  assert.equal(dadosEm(d, 2027, 0), d);
  assert.equal(dadosAtuais(d), d);
  assert.equal(perfilEm(d.perfil, 2020, 0), d.perfil);
  const campos = { configHolerite: {} };
  assert.equal(juntarNoMes(d, campos, 2026, 1), campos);
});

test('CLT para PJ: o passado fica igual e o futuro não tem mais nada de CLT', () => {
  const antes = clt(), foto = structuredClone(antes);
  const d = aplicar(antes, trocarRegime(antes, 'PJ', '2027-01'));
  assert.deepEqual(antes, foto, 'não altera o que recebe');
  assert.deepEqual(passado(d), passado(antes));
  assert.ok(passado(d).at(-1).some(([t]) => t === 'decimo'), 'dezembro ainda tem o 13º');
  for (const m of [0, 2, 10, 11]) assert.deepEqual(caixa(d, 2027, m), []);
  assert.equal(d.perfil.norte.foto, 'f');
  assert.equal(d.perfil.nome, 'M');
  assert.equal(d.configHolerite['03/2027'], undefined);
  assert.equal(d.configHolerite['11/2026'].ext50, 12);
  assert.equal(origemDoLancamento('16/12/2026', d.perfil), 'Vale');
  assert.equal(origemDoLancamento('16/01/2027', d.perfil), 'Caixa');
  assert.ok(!JSON.stringify(d).includes('undefined') && JSON.stringify(trocarRegime(antes, 'PJ', '2027-01')).length > 0);
});

test('PJ: os recebimentos e a média só contam nos meses dele', () => {
  let d = clt(); d = aplicar(d, trocarRegime(d, 'PJ', '2027-02'));
  d = aplicar(d, { perfilNorte: { ...d.perfilNorte, mediaPJ: 6000 } });
  d.lancamentos = [lanc(1, 700, '10/02/2027'), lanc(2, 300, '12/01/2027')];
  const p = projecaoMensal(d, HOJE, { meses: 4 }).meses;
  assert.ok(p[1].holerite.some((r) => r.tipo === 'salario') && !p[1].holerite.some((r) => r.tipo === 'media'), 'janeiro ainda é CLT');
  assert.deepEqual([p[2].entradas, p[3].entradas], [6000, 6000]);
  assert.equal(saldosDoMes(d, 2027, 0)[0].nome, 'Salário');
  assert.equal(saldosDoMes(d, 2027, 1)[0].nome, 'Faturamento');
  const ano = mesesDoAno(d, 2027, HOJE);
  assert.match(ano[0].texto, /^CLT · /); assert.match(ano[1].texto, /^PJ · /);
  assert.equal(ano[1].valor, 6000);
  assert.doesNotMatch(mesesDoAno(d, 2026, HOJE)[0].texto, /CLT/);
});

test('de volta à CLT: outro emprego, sem médias, férias nem avos do anterior', () => {
  const original = clt();
  let d = aplicar(original, trocarRegime(original, 'PJ', '2027-01'));
  d = aplicar(d, { perfilNorte: { ...d.perfilNorte, mediaPJ: 6000, profissao: 'Fotografia' } });
  assert.equal(primeiraTroca(d.perfil), '2027-02');
  d = aplicar(d, trocarRegime(d, 'CLT', '2027-07'));
  assert.deepEqual([d.perfil.regime, d.perfil.salario, d.perfilNorte.admissao], ['CLT', '0', '2027-06-01']);
  assert.deepEqual(caixa(d, 2027, 6), [], 'sem salário preenchido, nada');
  const { norte: _n, ...perfilBruto } = d.perfil;
  const campos = salvarTrabalho({ salario: 3000 }, { ...dadosAtuais(d), perfilBruto }, '2027-07');
  d = aplicar(d, juntarNaAtual(d, campos));
  assert.deepEqual(passado(d), passado(original), 'o primeiro emprego continua igual');
  assert.equal(perfilEm(d.perfil, 2027, 3).norte.profissao, 'Fotografia');
  assert.equal(entradasDoTrabalho(d, 2027, 6).lista.find((r) => r.tipo === 'salario') !== undefined, true);
  assert.deepEqual(caixa(d, 2027, 5), [], 'junho ainda é PJ');
  const dez = dadosEm(d, 2027, 11);
  assert.equal(calcularFolha(entradaDoMes(dez, 2027, 11), dez, 2027, 11).decimo.avos, 7, 'junho a dezembro');
  assert.equal(mediaDoAno(dez.configHolerite, 2027, 7, dez.perfil).comHoras, 0);
  // e outra vez PJ: volta como recebia
  const e = aplicar(d, trocarRegime(d, 'PJ', '2028-01'));
  assert.deepEqual([e.perfilNorte.mediaPJ, e.perfilNorte.profissao, e.perfilNorte.recebePJ, e.perfilNorte.fases.length], [6000, 'Fotografia', 'variado', 3]);
  assert.deepEqual(passado(e), passado(original));
  assert.deepEqual(caixa(e, 2027, 9), caixa(d, 2027, 9));
});

test('mexer na fase atual não toca nos meses das outras, nem o contrário', () => {
  let d = clt(); d = aplicar(d, trocarRegime(d, 'PJ', '2027-01')); d = aplicar(d, trocarRegime(d, 'CLT', '2027-04'));
  const nov = structuredClone(d.configHolerite['11/2026']);
  // refazer "desde sempre" só alcança a fase atual
  const refeito = juntarNaAtual(d, recalcularSalvos(dadosAtuais(d), 2025, 0));
  assert.deepEqual(refeito.configHolerite['11/2026'], nov);
  // ajustar um mês do passado guarda os demais
  const v = dadosEm(d, 2026, 9), e = { ...entradaDoMes(v, 2026, 9), ext50: 3 };
  const c = juntarNoMes(d, salvarProjecao(calcularFolha(e, v, 2026, 9), e, v, 2026, 9), 2026, 9);
  assert.deepEqual(Object.keys(c.configHolerite).sort(), ['10/2026', '11/2026']);
  // o 13º do emprego antigo fica com ele
  const r = juntarNoMes(d, salvarDecimo({ media50: 9 }, dadosEm(d, 2026, 11), 2026, HOJE).campos, 2026, 11);
  assert.equal(r.decimoTerceiro, undefined);
  assert.equal(r.perfilNorte.fases[0].decimo[2026].media50, 9);
  assert.equal(dadosEm(aplicar(d, r), 2026, 11).decimoTerceiro[2026].media50, 9);
});

test('desfazer devolve tudo, com os meses que já estavam ajustados', () => {
  const original = clt();
  const d = aplicar(original, trocarRegime(original, 'PJ', '2026-12'));
  assert.deepEqual(d.recebimentos, {});
  assert.deepEqual(aplicar(d, desfazerTroca(d)), original);
  assert.equal(desfazerTroca(original), null);
});

test('troca marcada para depois: o Perfil mostra a nova fase no mês em que ela começa', () => {
  const o = clt(); const d = aplicar(o, trocarRegime(o, 'PJ', '2027-02'));
  assert.equal(perfilEm(d.perfil, 2026, 11).regime, 'CLT');
  assert.equal(momentoDaAtual(d.perfil, HOJE).getMonth(), 1);
  assert.equal(momentoDaAtual(o.perfil, HOJE), HOJE);
});
