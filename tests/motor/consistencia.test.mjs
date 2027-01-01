// Rodada 4, 1.1: o mesmo dinheiro em toda parte. Carteira e Análise desenham possoGastar;
// aqui se confere que o assistente, a conversa reaberta, o resumo da IA, o Extrato, o
// Calendário e o À frente dizem o mesmo, com os números do aceite e com outros sorteados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { possoGastar, previsaoDiaria } from '../../app/js/motor/caixa.js';
import { saldoTotal } from '../../app/js/motor/saldos.js';
import { projecaoMensal, saldosDeHoje } from '../../app/js/motor/projecao.js';
import { responder } from '../../app/js/motor/assistente.js';
import { conferirFalas, falasEmDia, marcaDosNumeros, valoresDeAgora } from '../../app/js/motor/emdia.js';
import { extratoDoMes } from '../../app/js/motor/extrato.js';
import { agendaDoMes } from '../../app/js/motor/agenda.js';
import { formatarMoeda } from '../../app/js/motor/dinheiro.js';
import { contaDoEvento } from '../../app/js/motor/cabe.js';
import { reservasDeEventos } from '../../app/js/motor/eventos.js';
import { telaDoAssunto, caminhoCerto } from '../../app/js/motor/mapa.js';

const hoje = new Date(2026, 11, 31);
const conta = (id, descricao, valor, vencimento, extra = {}) => ({ id, descricao, natureza: 'Despesa', valor: String(valor), vencimento, dataLancamento: vencimento, contaId: 'c_padrao', ...extra });
const base = (saldo, lancamentos) => ({ contas: [{ id: 'c_padrao', nome: 'Itaú', banco: 'itau', saldoInicial: saldo }, { id: 'cofre', nome: 'Cofrinho', saldoInicial: 300, cofrinho: true }], lancamentos, perfil: {}, configHolerite: {}, saldoBaseMensal: {}, metas: [], cartoes: [] });
const aceite = base(1674.79, [conta(1, 'Fatura Itaú', 400, '10/01/2027'), conta(2, 'Fatura PJ', 500, '17/01/2027'), conta(3, 'Salário', 2000, '31/01/2027', { natureza: 'Receita', compoeResumo: true })]);
const limpo = (t) => t.replace(/\u00a0/g, ' ');
const reais = (v) => limpo(formatarMoeda(v));
const br = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Tudo o que tem de bater, para um conjunto de dados. */
function confere(dados, onde) {
  const g = possoGastar(dados, hoje);
  const livre = projecaoMensal(dados, hoje, { meses: 1 }).hoje.livre;
  assert.equal(g.livre, livre, `${onde}: livre`);
  assert.ok(Math.abs(g.livre + g.totalEntradas - g.totalSaidas - (g.falta > 0 ? -g.falta : g.valor)) < 0.01, `${onde}: a conta explicada fecha`);
  // Extrato e Calendário: o que vence até o dia mais apertado é o que foi descontado
  let extrato = 0, calendario = 0;
  for (let m = 0; m <= 3; m++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + m, 1), a = d.getFullYear(), mes = d.getMonth();
    extrato += extratoDoMes(dados.lancamentos, a, mes, hoje).saidas.pendentes.filter((l) => l._data <= g.quando).reduce((s, l) => s + l._valor, 0);
    agendaDoMes(dados, a, mes, hoje).dias.forEach((x, dia) => { if (x && new Date(a, mes, dia) <= g.quando) calendario += x.vaiSair + x.reservado; });
  }
  // o Extrato só tem o que foi lançado: a reserva dos rolês é a diferença, e tem de ser exatamente ela
  extrato += reservasDeEventos(dados, hoje).filter((e) => e.data <= g.quando).reduce((s, e) => s + e.reserva, 0);
  // a tela de cada evento usa o mesmo número
  for (const e of dados.eventos || []) { const c = contaDoEvento(dados, e.id, hoje); assert.deepEqual([c.podeGastar, c.falta, c.livre], [g.valor, g.falta, g.livre], `${onde}: tela do evento`); }
  assert.ok(Math.abs(extrato - g.totalSaidas) < 0.01, `${onde}: Extrato ${extrato}, Carteira ${g.totalSaidas}`);
  assert.ok(Math.abs(calendario - g.totalSaidas) < 0.01, `${onde}: Calendário ${calendario}, Carteira ${g.totalSaidas}`);
  // a sobra do mês e o que há nas contas: uma conta só em cada tela
  const ex = extratoDoMes(dados.lancamentos, hoje.getFullYear(), hoje.getMonth(), hoje).totais, cal = agendaDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje);
  assert.ok(Math.abs(ex.saldo - cal.totais.saldo) < 0.01, `${onde}: sobra no Extrato ${ex.saldo}, no Calendário ${cal.totais.saldo}`);
  const porDia = cal.dias.reduce((s, x) => s + (x ? x.entrou + x.vaiEntrar - x.saiu - x.vaiSair : 0), 0);
  assert.ok(Math.abs(porDia - ex.saldo) < 0.01, `${onde}: os dias do Calendário somam ${porDia}, a sobra é ${ex.saldo}`);
  const tem = saldoTotal(dados.contas, dados.lancamentos);
  assert.ok(Math.abs(saldosDeHoje(dados.contas, dados.lancamentos).total - tem) < 0.01, `${onde}: contas`);
  assert.ok(limpo(responder('qual meu saldo?', dados, { hoje }).texto).includes(reais(tem)), `${onde}: saldo no Assistente`);
  // À frente: a linha do dia mais apertado
  const pior = previsaoDiaria(dados, hoje, { dias: 90 }).dias.find((d) => +d.data === +g.quando);
  if (pior) assert.ok(Math.abs(pior.saldo - (g.falta > 0 ? -g.falta : g.valor)) < 0.01, `${onde}: À frente`);
  // assistente: valor, por dia e a mesma data
  if (g.valor > 0) for (const p of ['quanto posso gastar?', 'quanto posso gastar por dia?']) {
    const t = limpo(responder(p, dados, { hoje }).texto);
    for (const x of [reais(g.valor), reais(g.porDia), br(g.ate)]) assert.ok(t.includes(x), `${onde}: ${p} sem ${x}: ${t}`);
  }
  assert.ok(limpo(responder('quanto tenho livre?', dados, { hoje }).texto).startsWith(`Livre hoje: ${reais(g.livre)}`), `${onde}: livre`);
  return g;
}

test('os números do aceite: livre 1.674,79, contas 900,00, pode gastar 774,79 até 31/01', () => {
  const g = confere(aceite, 'aceite');
  assert.deepEqual([g.livre, g.totalSaidas, g.valor, g.porDia, br(g.ate)], [1674.79, 900, 774.79, 24.99, '31/01']);
});

test('com valores e datas diferentes, Carteira, Assistente, Extrato, Calendário e À frente batem', () => {
  let s = 7;
  const n = (max) => { s = (s * 16807) % 2147483647; return s % max; };
  for (let k = 0; k < 25; k++) {
    const itens = Array.from({ length: 1 + n(6) }, (_, i) => {
      const d = new Date(2026, 11, 31 + n(60));
      return conta(i + 1, `Conta ${i}`, (n(90000) + 100) / 100, `${br(d)}/${d.getFullYear()}`, n(4) === 0 ? { natureza: 'Receita', compoeResumo: true } : {});
    });
    confere(base((n(400000)) / 100, itens), `sorteio ${k}`);
  }
});

test('com rolês marcados, as mesmas telas continuam batendo', () => {
  let s = 11;
  const n = (max) => { s = (s * 16807) % 2147483647; return s % max; };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let pesaram = 0;
  for (let k = 0; k < 25; k++) {
    const eventos = Array.from({ length: 1 + n(4) }, (_, i) => ({ id: `e${i}`, titulo: `Rolê ${i}`, tipo: 'churrasco', data: iso(new Date(2026, 11, 31 + n(60))), estimativa: (n(40000) + 100) / 100, fechado: null }));
    const itens = Array.from({ length: 1 + n(6) }, (_, i) => {
      const d = new Date(2026, 11, 31 + n(60)), quando = `${br(d)}/${d.getFullYear()}`;
      const tipo = n(4);
      if (tipo === 0) return conta(i + 1, `Entrada ${i}`, (n(90000) + 100) / 100, quando, { natureza: 'Receita', compoeResumo: true });
      // parte dos gastos é de um rolê: consome a reserva, pago ou ainda não
      return conta(i + 1, `Conta ${i}`, (n(50000) + 100) / 100, quando, tipo === 1 ? { eventoId: eventos[0].id, ...(n(2) ? { pago: true, dataEfetivacao: '31/12/2026' } : {}) } : {});
    });
    const dados = { ...base(n(400000) / 100, itens), eventos };
    if (possoGastar(dados, hoje).valor !== possoGastar({ ...dados, eventos: [] }, hoje).valor) pesaram++;
    confere(dados, `rolês ${k}`);
  }
  assert.ok(pesaram > 10, `a reserva mudou o número em ${pesaram} de 25`);
});

test('conversa antiga reaberta: o número velho é marcado e o novo é o da Carteira', () => {
  const falas = [{ de: 'voce', texto: 'quanto posso gastar?' }, { de: 'ele', texto: 'Dá para gastar até R$ 1.674,79. Dá R$ 54,03 por dia até 31/01.' }, { de: 'voce', texto: 'qual meu saldo?' }, { de: 'ele', texto: 'Você tem R$ 9.999,00 hoje.' }];
  const [, a, , b] = conferirFalas(falas, aceite, hoje);
  assert.match(limpo(a.agora), /R\$ 774,79 até 31\/01/);
  assert.match(limpo(b.agora), /R\$ 1\.974,79/);
  assert.match(limpo(falasEmDia(falas, aceite, hoje)[1].texto), /774,79/); // a IA também não recebe o velho
  // o que ainda vale não é marcado
  const certa = [{ de: 'voce', texto: 'quanto posso gastar?' }, { de: 'ele', texto: responder('quanto posso gastar?', aceite, { hoje }).texto }];
  assert.equal(conferirFalas(certa, aceite, hoje)[1], null);
  // a da IA vale enquanto nada mudou; depois, traz os valores de agora do mesmo assunto
  const daIA = { de: 'ele', ia: true, texto: 'Seu limite disponível é R$ 50,00 e a reserva pessoal é R$ 10,00.', marca: marcaDosNumeros(aceite, hoje) };
  assert.equal(conferirFalas([daIA], aceite, hoje)[0], null);
  const mudou = { ...aceite, lancamentos: aceite.lancamentos.slice(1) };
  assert.match(limpo(conferirFalas([daIA], mudou, hoje)[0].agora), /Reserva pessoal por mês: R\$ 0,00/);
  assert.match(limpo(valoresDeAgora('sua fatura', aceite, hoje)), /cartão de crédito/);
});

test('toda resposta com número ou caminho tem para onde ir, e o caminho existe no aparelho', () => {
  for (const [p, hash] of [['quanto posso gastar?', '#/inicio'], ['qual meu saldo?', '#/inicio'], ['onde ficam as metas?', '#/metas'], ['onde fica a análise?', '#/analise']]) {
    assert.equal(telaDoAssunto(responder(p, aceite, { hoje }).texto, p)?.hash, hash, `${p}: ${responder(p, aceite, { hoje }).texto}`);
  }
  assert.equal(telaDoAssunto('Foram R$ 10,00.', 'quanto gastei no mês?').hash, '#/analise');
  assert.equal(caminhoCerto('Fica em Mais → Análise.', true), 'Fica no menu do lado, em Análise.');
  assert.equal(caminhoCerto('Fica em Mais → Análise.', false), 'Fica em Mais, Análise.');
  assert.equal(caminhoCerto('Em Mais, toque em Ajustes e depois em Backup.', true), 'No menu do lado, em Ajustes e depois em Backup.');
});
