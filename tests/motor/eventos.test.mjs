// Calendário inteligente: previsão pelo histórico, reserva no "pode gastar" e o rolê que aperta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ev from '../../app/js/motor/eventos.js';
import { contaDoEvento, seGastar, avisoAntesDeGastar, visaoDosEventos } from '../../app/js/motor/cabe.js';
import { possoGastar } from '../../app/js/motor/caixa.js';
import { projecaoMensal, explicarMes } from '../../app/js/motor/projecao.js';
import { agendaDoMes } from '../../app/js/motor/agenda.js';
import { converterLancamento } from '../../app/js/motor/lancamentos.js';
import { marcaDosNumeros } from '../../app/js/motor/emdia.js';

const hoje = new Date(2027, 0, 5);
const gasto = (id, valor, data, extra = {}) => ({ id, transacaoId: id, descricao: `Gasto ${id}`, natureza: 'Despesa', categoria: 'Lazer', valor: String(valor), vencimento: data, vencimentoOriginal: data, dataLancamento: data, contaId: 'c_padrao', ...extra });
const pago = (id, valor, data, extra = {}) => gasto(id, valor, data, { pago: true, dataEfetivacao: data, ...extra });
const base = (saldo, { lancamentos = [], eventos = [], ...resto } = {}) => ({ contas: [{ id: 'c_padrao', nome: 'Itaú', saldoInicial: saldo }], lancamentos, eventos, perfil: {}, configHolerite: {}, saldoBaseMensal: {}, metas: [], cartoes: [], ...resto });
const aberto = (id, data, estimativa = null, extra = {}) => ({ id, titulo: id, tipo: 'churrasco', data, estimativa, fechado: null, ...extra });
const feito = (id, real, tipo = 'churrasco') => ({ id, titulo: id, tipo, data: '2026-10-10', estimativa: null, fechado: { em: '11/10/2026', previsto: 90, n: 0, estimado: true, informado: real } });
const quatro = [80, 90, 110, 300].map((v, i) => feito(`h${i}`, v));

test('aceite: saldo 200, nada entra, churrasco de 100 dia 16: pode gastar 100', () => {
  const dados = base(200, { eventos: [...quatro, aberto('ch', '2027-01-16')] });
  const g = possoGastar(dados, hoje), c = contaDoEvento(dados, 'ch', hoje);
  assert.deepEqual([g.valor, g.livre, g.totalSaidas], [100, 200, 100]);
  assert.deepEqual([c.previsto, c.reserva, c.podeGastar, c.noDia, c.semEntrada, c.previsao.base], [100, 100, 100, 100, true, 'baseado em 4 churrascos']);
  assert.deepEqual([c.previsao.minimo, c.previsao.maximo, c.previsao.poucaBase], [80, 300, false]);
  assert.equal(seGastar(dados, 100, hoje).cabe, true);
  const x = seGastar(dados, 130, hoje);
  assert.deepEqual([x.cabe, x.falta, x.evento.id, x.quando.getDate()], [false, 30, 'ch', 16]);
});

test('o rolê do mês que vem também reserva, com as contas que vêm antes dele', () => {
  const dados = base(200, { lancamentos: [gasto(1, 30, '03/02/2027')], eventos: [aberto('ch', '2027-02-05', 100)] });
  assert.equal(possoGastar(dados, hoje).valor, 70);
  // e o de daqui a seis meses, além dos 90 dias
  const longe = base(200, { eventos: [aberto('ch', '2027-07-05', 100)] });
  const g = possoGastar(longe, hoje);
  assert.equal(g.valor, 100);
  assert.equal(g.livre + g.totalEntradas - g.totalSaidas, 100);
});

test('gasto ligado consome a reserva, não soma por cima; além do previsto, pesa o que passou', () => {
  const e = aberto('ch', '2027-01-16', 100);
  const com = (...l) => base(200, { eventos: [e], lancamentos: l });
  assert.equal(possoGastar(com(pago(1, 40, '05/01/2027', { eventoId: 'ch' })), hoje).valor, 100);
  assert.equal(possoGastar(com(pago(1, 40, '05/01/2027')), hoje).valor, 60);
  // no cartão, a pagar depois: sai da reserva e entra como conta, uma vez só
  assert.equal(possoGastar(com(gasto(1, 40, '20/01/2027', { eventoId: 'ch' })), hoje).valor, 100);
  const passou = com(pago(1, 130, '05/01/2027', { eventoId: 'ch' }));
  assert.equal(possoGastar(passou, hoje).valor, 70);
  assert.deepEqual([contaDoEvento(passou, 'ch', hoje).reserva, contaDoEvento(passou, 'ch', hoje).passou], [0, 30]);
  // entrada e transferência entre contas não contam como custo
  assert.equal(ev.gastosDoEvento([gasto(1, 5, '05/01/2027', { eventoId: 'ch', natureza: 'Receita' }), gasto(2, 5, '05/01/2027', { eventoId: 'ch', isTransferencia: true })], 'ch').length, 0);
});

test('passou do dia e não fechou: segue contando; fechado, solta o que sobrou', () => {
  const dados = base(200, { eventos: [aberto('ch', '2027-01-03', 100)], lancamentos: [pago(1, 60, '03/01/2027', { eventoId: 'ch' })] });
  assert.equal(possoGastar(dados, hoje).valor, 100);
  assert.equal(contaDoEvento(dados, 'ch', hoje).fase, 'fechar');
  const r = ev.fecharEvento(dados, 'ch', { hoje });
  const depois = { ...dados, eventos: r.eventos };
  assert.equal(possoGastar(depois, hoje).valor, 140);
  const s = ev.situacaoDoEvento(depois, r.evento, hoje);
  assert.deepEqual([s.previsto, s.real, s.diferenca], [100, 60, -40]);
  // a próxima previsão aprende com o real
  assert.deepEqual([ev.previsaoDoTipo(depois, 'churrasco').valor, ev.previsaoDoTipo(depois, 'churrasco').poucaBase], [60, true]);
  // corrigir um gasto depois corrige o real
  const mais = { ...depois, lancamentos: [...depois.lancamentos, pago(2, 15, '04/01/2027', { eventoId: 'ch' })] };
  assert.equal(ev.previsaoDoTipo(mais, 'churrasco').valor, 75);
  assert.equal(ev.reabrirEvento(depois, 'ch')[0].fechado, null);
});

test('sem histórico exige a estimativa da pessoa; com um ou dois, avisa pouca base', () => {
  const f = { tipo: 'churrasco', data: '2027-01-16' };
  const op = { novoId: 'n', hoje };
  assert.match(ev.salvarEvento(base(0), f, null, op).erro, /quanto acha/);
  const r = ev.salvarEvento(base(0), { ...f, estimativa: 120 }, null, op);
  assert.deepEqual([r.evento.titulo, r.evento.estimativa, r.evento.marcado.valor], ['Churrasco', 120, 120]);
  assert.equal(ev.previsaoDoEvento(base(0, { eventos: r.eventos }), r.evento).de, 'pessoa');
  for (const [n, pouca] of [[1, true], [2, true], [3, false]]) assert.equal(ev.previsaoDoTipo(base(0, { eventos: quatro.slice(0, n) }), 'churrasco').poucaBase, pouca);
  // a estimativa dela manda, e o histórico continua à vista
  const dela = ev.previsaoDoEvento(base(0, { eventos: quatro }), aberto('a', '2027-01-16', 50));
  assert.deepEqual([dela.valor, dela.historico, dela.n], [50, 100, 4]);
  // o histórico sumiu: fica a previsão de quando marcou, dita como tal
  const m = ev.previsaoDoEvento(base(0), aberto('a', '2027-01-16', null, { marcado: { valor: 77, n: 3 } }));
  assert.deepEqual([m.valor, m.de], [77, 'marcado']);
  for (const ruim of [{ data: '2027-02-30' }, { data: '2031-01-01' }, { tipo: 'nada' }, { tipo: '' }]) assert.ok(ev.salvarEvento(base(0), { ...f, estimativa: 1, ...ruim }, null, op).erro, JSON.stringify(ruim));
  assert.match(ev.fecharEvento(base(0, { eventos: [aberto('a', '2027-01-16', 9)] }), 'a', { hoje }).erro, /ainda não aconteceu/);
  assert.match(ev.fecharEvento(base(0, { eventos: [aberto('a', '2027-01-02', 9)] }), 'a', { hoje }).erro, /quanto gastou/);
});

test('vários rolês: quantos cabem, qual aperta e em quanto', () => {
  const dados = base(250, { eventos: [...quatro, aberto('a', '2027-01-10'), aberto('b', '2027-01-16'), aberto('c', '2027-01-23', 80), aberto('fev', '2027-02-10', 10)] });
  const v = visaoDosEventos(dados, hoje);
  assert.deepEqual([v.eventos.length, v.custo, v.sobra, v.cabem, v.aperta.id, v.aperta.falta], [3, 280, 250, 2, 'c', 30]);
  const so = visaoDosEventos(base(250, { eventos: [...quatro, aberto('a', '2027-01-10')] }), hoje);
  assert.deepEqual([so.aperta, so.resta, so.mais.find((t) => t.id === 'churrasco').quantos], [null, 150, 1]);
  // já faltava sem rolê nenhum: a culpa não é de um deles
  const ruim = visaoDosEventos(base(50, { lancamentos: [gasto(1, 80, '08/01/2027')], eventos: [aberto('a', '2027-01-10', 10)] }), hoje);
  assert.deepEqual([ruim.jaFalta, ruim.aperta], [30, null]);
});

test('avisa antes de salvar o gasto que come a reserva, e só ele', () => {
  const dados = base(200, { eventos: [aberto('ch', '2027-01-16', 100)] });
  const a = avisoAntesDeGastar(dados, [pago(9, 130, '05/01/2027')], hoje);
  assert.deepEqual([a.evento.id, a.falta, a.podia], ['ch', 30, 100]);
  assert.equal(avisoAntesDeGastar(dados, [pago(9, 100, '05/01/2027')], hoje), null);
  assert.equal(avisoAntesDeGastar(dados, [pago(9, 130, '05/01/2027', { eventoId: 'ch' })], hoje), null);
  assert.equal(avisoAntesDeGastar(dados, [pago(9, 250, '05/01/2027')], hoje), null); // faltaria até sem o rolê: outro aviso
  assert.equal(avisoAntesDeGastar(base(200), [pago(9, 130, '05/01/2027')], hoje), null);
});

test('Calendário: o dia traz o evento e a reserva, sem mexer na sobra do mês', () => {
  const dados = base(200, { eventos: [aberto('ch', '2027-01-16', 100), feito('h', 70)] });
  const a = agendaDoMes(dados, 2027, 0, hoje);
  assert.deepEqual([a.dias[16].eventos[0].id, a.dias[16].reservado, a.reservado, a.totais.saldo], ['ch', 100, 100, 0]);
  assert.equal(agendaDoMes(dados, 2026, 9, hoje).dias[10].eventos[0].real, 70);
  const m = projecaoMensal(dados, hoje).meses[0];
  assert.deepEqual([m.eventosMes, m.saidasContas, m.fim], [100, 0, 100]);
  assert.ok(explicarMes(m).join('').includes('para eventos marcados'));
  assert.notEqual(marcaDosNumeros(dados, hoje), marcaDosNumeros({ ...dados, eventos: [] }, hoje));
});

test('memória: itens da nota, sem nota o próprio gasto, e a parcela não repete a compra', () => {
  const itens = [{ nome: 'Cerveja', qtd: 12, un: 'un', preco: 3.49, valor: 41.88 }, { nome: 'Carvão', valor: 20 }];
  const l = [pago(1, 30, '05/01/2027', { eventoId: 'ch', transacaoId: 7, itens }), gasto(2, 30, '05/02/2027', { eventoId: 'ch', transacaoId: 7 }), pago(3, 50, '05/01/2027', { eventoId: 'ch', descricao: 'Combustível' }), pago(4, 9, '05/01/2027')];
  assert.deepEqual(ev.memoriaDoEvento(l, 'ch').map((x) => [x.nome, x.valor]), [['Cerveja', 41.88], ['Carvão', 20], ['Combustível', 50]]);
  // o custo é o dos lançamentos, não a soma dos itens
  assert.equal(ev.situacaoDoEvento(base(0, { lancamentos: l }), aberto('ch', '2027-01-16', 200), hoje).gasto, 110);
});

test('ligar, apagar o evento e converter o lançamento não perdem nem deixam etiqueta solta', () => {
  const [d] = ev.ligarAoEvento([gasto(1, 10, '05/01/2027')], 'ch');
  assert.equal(d.eventoId, 'ch');
  assert.equal('eventoId' in ev.ligarAoEvento([d], null)[0], false);
  const r = ev.apagarEvento(base(0, { eventos: [aberto('ch', '2027-01-16', 1)] }), 'ch', [d, gasto(2, 5, '05/01/2027')]);
  assert.deepEqual([r.eventos.length, r.docs.length, 'eventoId' in r.docs[0]], [0, 1, false]);
  const c = converterLancamento(d, [d], { descricao: 'x', valor: 10, categoria: 'Lazer', tipo: 'A Prazo', parcelas: 2, dataLancamento: '05/01/2027', vencimento: '05/01/2027' }, { ano: 2027, mes: 0, hoje });
  assert.deepEqual(c.docs.map((x) => x.eventoId), ['ch', 'ch']);
  // com foto da nota: a etiqueta fica em todas as parcelas, e os itens só na primeira
  const lida = { ...d, itens: [{ nome: 'Carvão', qtd: 2, un: 'un', preco: 5, valor: 10 }], nota: { data: '05/01/2027' } };
  const n = converterLancamento(lida, [lida], { descricao: 'x', valor: 10, categoria: 'Lazer', tipo: 'A Prazo', parcelas: 2, dataLancamento: '05/01/2027', vencimento: '05/01/2027' }, { ano: 2027, mes: 0, hoje });
  assert.deepEqual(n.docs.map((x) => [x.eventoId, x.itens?.length || 0]), [['ch', 1], ['ch', 0]]);
  assert.deepEqual(ev.memoriaDoEvento(n.docs, 'ch').map((x) => x.nome), ['Carvão']);
  assert.deepEqual(ev.eventosPerto(base(0, { eventos: [aberto('longe', '2027-01-30', 1), aberto('ch', '2027-01-08', 1)] }), '05/01/2027').map((e) => e.id), ['ch']);
});

test('tipos: criar, renomear, tirar e trazer de volta, com o nome no plural certo', () => {
  const dados = base(0, { eventos: quatro });
  assert.match(ev.salvarTipo(dados, ' churrasco ').erro, /Já existe/);
  const novo = ev.salvarTipo(dados, 'Futebol', null, 't1');
  assert.equal(ev.nomeDoTipo({ ...dados, tiposEvento: novo.tipos }, 't1'), 'Futebol');
  const sem = { ...dados, tiposEvento: ev.tirarTipo(dados, 'churrasco') };
  assert.equal(ev.tiposDeEvento(sem).some((t) => t.id === 'churrasco'), false);
  assert.equal(ev.nomeDoTipo(sem, 'churrasco'), 'Churrasco');
  const volta = ev.salvarTipo(sem, 'Churrasco');
  assert.equal(volta.id, 'churrasco');
  assert.equal(ev.previsaoDoTipo({ ...sem, tiposEvento: volta.tipos }, 'churrasco').n, 4);
  assert.deepEqual(['Mercado de festa', 'Viagem curta', 'Rolê livre', 'Reunião', 'Bar', 'Futebol', 'Viagem'].map((n) => ev.contarTipo(2, n)), ['2 mercados de festa', '2 viagens curtas', '2 rolês livres', '2 reuniões', '2 bares', '2 futebóis', '2 viagens']);
});
