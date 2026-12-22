import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projecaoMensal, explicarMes, saldosDeHoje } from '../../app/js/motor/projecao.js';
import { salvarConta, contasPorBanco, ehCofrinho, tipoDaConta } from '../../app/js/motor/contas.js';

const HOJE = new Date(2026, 11, 21); // 21/12/2026 (salário e vale de dezembro já caíram)
const texto = (partes) => partes.map((p) => (typeof p === 'string' ? p : `[${p.v}]`)).join('');

const base = () => ({
  perfil: { regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP' },
  configHolerite: {
    '12/2026': { salarioLiquido: 4000, valeAdiantamento: 2000, valor13: 0 },
    '01/2027': { salarioLiquido: 1500, valeAdiantamento: 500, valor13: 0 }, // volta de férias: menos
    '02/2027': { salarioLiquido: 2500, valeAdiantamento: 1000, valor13: 0 },
    '03/2027': { salarioLiquido: 4000, valeAdiantamento: 2000, valor13: 0 },
  },
  saldoBaseMensal: {},
  contas: [
    { id: 'itau', nome: 'Itaú', banco: 'itau', saldoInicial: 3000, ordem: 0 },
    { id: 'itau_viagem', nome: 'Viagem', banco: 'itau', saldoInicial: 2000, cofrinho: true, ordem: 1 },
    { id: 'inter', nome: 'Inter', banco: 'inter', saldoInicial: 500, ordem: 2 },
  ],
  lancamentos: [
    { id: 1, descricao: 'Aluguel', valor: '2500', tipo: 'Despesa', isRecorrente: true, vencimentoOriginal: '10/10/2026', pagamentos: { 202610: 'x', 202611: 'x', 202612: 'x' }, contaId: 'itau' },
    { id: 2, descricao: 'Luz', valor: '200', tipo: 'Despesa', vencimento: '28/12/2026', pago: false, contaId: 'itau' },
    { id: 3, descricao: 'Cartão', valor: '3000', tipo: 'Despesa', vencimento: '10/01/2027', pago: false, contaId: 'inter' },
    { id: 4, descricao: 'Mercado', valor: '400', tipo: 'Despesa', vencimento: '15/12/2026', pago: true, contaId: 'itau' },
    // O salário de janeiro lançado à mão vale no lugar do calculado: não soma de novo.
    { id: 5, descricao: 'Salário jan', valor: '1500', tipo: 'Receita', vencimento: '07/01/2027', pago: false, contaId: 'itau' },
    // Receita extra marcada para o resumo: soma.
    { id: 6, descricao: 'Freela', valor: '300', tipo: 'Receita', vencimento: '20/02/2027', pago: false, compoeResumo: true, contaId: 'inter' },
    // Guardar no cofrinho em fevereiro (sai do disponível) e tirar em março (volta).
    { id: 7, descricao: 'Guardar', valor: '100', tipo: 'Despesa', isTransferencia: true, isTerceiro: false, transferenciaParId: 8, vencimento: '05/02/2027', pago: false, contaId: 'itau' },
    { id: 8, descricao: 'Guardar', valor: '100', tipo: 'Receita', isTransferencia: true, isTerceiro: false, transferenciaParId: 7, vencimento: '05/02/2027', pago: false, contaId: 'itau_viagem' },
    { id: 9, descricao: 'Resgate', valor: '1000', tipo: 'Despesa', isTransferencia: true, isTerceiro: false, transferenciaParId: 10, vencimento: '05/03/2027', pago: false, contaId: 'itau_viagem' },
    { id: 10, descricao: 'Resgate', valor: '1000', tipo: 'Receita', isTransferencia: true, isTerceiro: false, transferenciaParId: 9, vencimento: '05/03/2027', pago: false, contaId: 'itau' },
    // Transferência entre contas comuns: não muda o disponível.
    { id: 11, descricao: 'Itaú → Inter', valor: '700', tipo: 'Despesa', isTransferencia: true, isTerceiro: false, transferenciaParId: 12, vencimento: '22/12/2026', pago: false, contaId: 'itau' },
    { id: 12, descricao: 'Itaú → Inter', valor: '700', tipo: 'Receita', isTransferencia: true, isTerceiro: false, transferenciaParId: 11, vencimento: '22/12/2026', pago: false, contaId: 'inter' },
    // Despesa lançada dentro do cofrinho fica fora do disponível.
    { id: 13, descricao: 'Passagem', valor: '900', tipo: 'Despesa', vencimento: '15/01/2027', pago: false, contaId: 'itau_viagem' },
  ],
});

test('saldo de hoje separa disponível e cofrinhos', () => {
  const d = base();
  const s = saldosDeHoje(d.contas, d.lancamentos);
  // Itaú: 3000 − 2500×3 (aluguel pago out/nov/dez) − 400 = −4900; Inter 500; Viagem 2000.
  assert.equal(s.disponivel, -4400);
  assert.equal(s.guardado, 2000);
  assert.equal(s.total, -2400);
});

test('projeção acumula a sobra de um mês para o outro', () => {
  const d = base();
  d.contas[0].saldoInicial = 12000; // disponível hoje = 12000 − 7900 + 500 = 4600
  const p = projecaoMensal(d, HOJE, { meses: 6 });
  const [dez, jan, fev, mar, abr] = p.meses;
  assert.equal(dez.inicio, 4600);
  assert.deepEqual(dez.holerite, []); // salário e vale de dezembro já caíram
  assert.equal(dez.saidas, 200); // só a luz; transferência entre contas comuns fica fora
  assert.equal(dez.fim, 4400);
  // Janeiro: vale 500 + "Salário jan" 1500, que é o salário calculado; aluguel 2500 + cartão 3000; passagem no cofrinho fica fora.
  assert.equal(jan.entradas, 2000);
  assert.equal(jan.receitasForaDoResumo, 0);
  assert.deepEqual(jan.holerite.map((h) => h.nome), ['Vale']);
  assert.equal(jan.saidas, 5500);
  assert.equal(jan.inicio, 4400);
  assert.equal(jan.fim, 900);
  // Fevereiro: 3500 + freela 300 − aluguel 2500 − guardar 100.
  assert.equal(fev.entradas, 3800);
  assert.equal(fev.saidas, 2600);
  assert.equal(fev.fim, 2100);
  // Março: 6000 + resgate 1000 − 2500.
  assert.equal(mar.entradas, 7000);
  assert.equal(mar.fim, 6600);
  // Abril: sem holerite e sem receitas: não conta para "pode gastar".
  assert.equal(abr.temEntrada, false);
  assert.equal(abr.considerado, false);
  assert.equal(mar.considerado, true);
  // Mês mais apertado: janeiro.
  assert.equal(p.mesMaisApertado.mes, 0);
  assert.equal(p.podeGastar, 900);
});

test('sem holerite, toda receita lançada soma', () => {
  const d = base();
  d.configHolerite = {};
  d.contas[0].saldoInicial = 12000;
  const p = projecaoMensal(d, HOJE, { meses: 3 });
  assert.equal(p.meses[1].entradas, 1500);
  assert.equal(p.meses[1].receitasForaDoResumo, 0);
});

test('no mês atual só entra a parte do holerite que ainda vai cair', () => {
  const d = base();
  const p = projecaoMensal(d, new Date(2026, 11, 3), { meses: 1 });
  assert.deepEqual(p.meses[0].holerite.map((h) => h.nome), ['Salário', 'Vale']);
  const p2 = projecaoMensal(d, new Date(2026, 11, 15), { meses: 1 });
  assert.deepEqual(p2.meses[0].holerite.map((h) => h.nome), ['Vale']);
});

test('explicação do exemplo do Mauro: +300 em março, −100 em abril, ficam 200', () => {
  const abril = { ano: 2027, mes: 3, atual: false, inicio: 300, resultado: -100, fim: 200 };
  assert.equal(texto(explicarMes(abril)), 'Abril sozinho fecharia em [-100], mas a sobra de [300] que veio de março cobre a diferença e ainda ficam [200].');
  const ruim = { ano: 2027, mes: 3, atual: false, inicio: 300, resultado: -500, fim: -200 };
  assert.match(texto(explicarMes(ruim)), /ajuda, mas ainda faltam \[200\]/);
  const sobra = { ano: 2027, mes: 2, atual: false, inicio: 100, resultado: 300, fim: 400 };
  assert.match(texto(explicarMes(sobra)), /\[400\] passam para abril/);
  const devendo = { ano: 2027, mes: 1, atual: false, inicio: -200, resultado: 500, fim: 300 };
  assert.match(texto(explicarMes(devendo)), /começa com \[-200\] de janeiro/);
  const hoje = { ano: 2026, mes: 11, atual: true, inicio: 1000, entradas: 0, saidas: 200, fim: 800 };
  assert.equal(texto(explicarMes(hoje)), 'Você tem [1000] livres hoje. Até o fim do mês ainda saem [200] em contas. Sobram [800] para janeiro.');
});

test('cofrinho: precisa de nome, grava a marca e mantém o saldo inicial na edição', () => {
  const contas = base().contas;
  assert.ok(salvarConta({ nome: '  ', banco: 'itau', cofrinho: true }, contas).erro);
  const novo = salvarConta({ nome: 'Reserva', banco: 'itau', cofrinho: true, saldoInicial: 50 }, contas, { agora: 7 }).doc;
  assert.deepEqual(novo, { id: 'conta_7', nome: 'Reserva', saldoInicial: 50, banco: 'itau', ordem: 3, cofrinho: true });
  const edit = salvarConta({ id: 'itau_viagem', nome: 'Viagem 2027', banco: 'itau', cofrinho: false }, contas).doc;
  assert.equal(edit.saldoInicial, 2000);
  assert.equal(ehCofrinho(edit), false);
  assert.equal('cofrinho' in edit, false);
  const mantem = salvarConta({ id: 'itau_viagem', nome: 'Viagem', banco: 'itau' }, contas).doc;
  assert.equal(mantem.cofrinho, true);
});

test('tipo da conta: corrente, poupança ou cofrinho', () => {
  const contas = base().contas;
  const poup = salvarConta({ nome: 'Poupança', banco: 'itau', tipo: 'poupanca' }, contas, { agora: 9 }).doc;
  assert.equal(poup.tipo, 'poupanca');
  assert.equal(tipoDaConta(poup), 'poupanca');
  const virouCofre = salvarConta({ id: 'itau', nome: 'Itaú', banco: 'itau', tipo: 'cofrinho' }, contas).doc;
  assert.equal(virouCofre.cofrinho, true);
  assert.equal('tipo' in virouCofre, false);
  assert.equal(tipoDaConta({ id: 'x' }), 'corrente');
  assert.ok(salvarConta({ nome: '', banco: 'itau', tipo: 'cofrinho' }, contas).erro);
});

test('contas agrupadas por banco, cofrinhos depois das contas', () => {
  const contas = base().contas;
  const g = contasPorBanco(contas, new Map([['itau', 100], ['itau_viagem', 2000], ['inter', 50]]));
  assert.deepEqual(g.map((x) => x.banco), ['itau', 'inter']);
  assert.equal(g[0].total, 2100);
  assert.equal(g[0].guardado, 2000);
  assert.deepEqual(g[0].cofrinhos.map((c) => c.nome), ['Viagem']);
});

import { salvarMeta, apagarMeta, salvarReserva } from '../../app/js/motor/metas.js';

test('meta: o guardado sai do disponível e o que falta vira saída no mês dela', () => {
  const d = base();
  d.contas[0].saldoInicial = 12000; // disponível hoje 4600 (ver acima)
  // Documentação da casa em março: 3000, já tenho 1000 separados numa conta comum.
  d.metas = [{ id: 'm1', nome: 'Documentação da casa', valor: 3000, mes: '2027-03', guardado: 1000 }];
  const p = projecaoMensal(d, HOJE, { meses: 6 });
  assert.equal(p.hoje.paraMetas, 1000);
  assert.equal(p.hoje.livre, 3600);
  const [dez, jan, fev, mar] = p.meses;
  assert.equal(dez.inicio, 3600);
  assert.ok(mar.despesas.some((x) => x.meta && x.valor === 2000));
  assert.equal(mar.fim, 6600 - 1000 - 2000);
  const m = p.metas[0];
  assert.equal(m.falta, 2000);
  assert.equal(m.alvoIdx, 3);
  assert.equal(m.chega, false); // janeiro fica 100 no vermelho no caminho
  assert.equal(m.deficit, 100);
  assert.equal(m.porMes, 666.67);
  // Janeiro continua o mais apertado: 900 − 1000 = −100 → falta.
  assert.equal(jan.fim, -100);
  assert.equal(p.podeGastar, -100);
});

test('meta ligada a cofrinho: o saldo dele é o guardado e transferências para ele não contam de novo', () => {
  const d = base();
  d.contas[0].saldoInicial = 12000;
  d.metas = [{ id: 'm1', nome: 'Viagem', valor: 2500, mes: '2027-02', contaId: 'itau_viagem' }];
  const p = projecaoMensal(d, HOJE, { meses: 4 });
  const m = p.metas[0];
  assert.equal(m.guardado, 2000);
  assert.equal(p.hoje.livre, 4600); // já estava fora, no cofrinho
  assert.equal(p.hoje.paraMetas, 2000);
  assert.equal(p.hoje.cofrinhosLivres, 0);
  assert.equal(m.falta, 500);
  // Fevereiro: "Guardar 100" no cofrinho da meta não sai de novo; sai a falta (500).
  const fev = p.meses[2];
  assert.equal(fev.despesas.some((x) => x.descricao === 'Guardar'), false);
  assert.equal(fev.saidas, 2500 + 500);
});

test('reserva pessoal: sai todo mês; no mês atual só a parte dos dias que faltam', () => {
  const d = base();
  d.contas[0].saldoInicial = 12000;
  d.reservaPessoal = { valor: 400 };
  const p = projecaoMensal(d, HOJE, { meses: 3 });
  const r = (m) => m.despesas.find((x) => x.reserva).valor;
  assert.equal(r(p.meses[0]), 141.94); // 11 de 31 dias
  assert.equal(r(p.meses[1]), 400);
  assert.equal(p.meses[1].fim, 358.06);
  // A reserva fica fora das contas reais e diz quantos dias faltam.
  assert.equal(p.meses[0].reservaMes, 141.94);
  assert.equal(p.meses[0].reservaDias, 11);
  assert.equal(p.meses[0].saidasContas, 200);
  assert.match(texto(explicarMes(p.meses[0])), /saem \[200\] em contas\. Ficam reservados \[141\.94\] para o dia a dia \(estimativa\)\./);
});

test('meta separando de várias contas: comprometido por conta, sem passar do saldo', () => {
  const d = base();
  d.contas[0].saldoInicial = 12000; // Itaú 4100, Inter 500, Viagem 2000
  d.metas = [
    { id: 'm1', nome: 'Viagem', valor: 3000, mes: '2027-03', separacoes: [{ contaId: 'itau', valor: 1000 }, { contaId: 'itau_viagem', valor: 500 }] },
    // Pede 800 do Inter, mas ele só tem 500: conta 500.
    { id: 'm2', nome: 'Carro', valor: 10000, mes: '2027-12', separacoes: [{ contaId: 'inter', valor: 800 }] },
  ];
  const p = projecaoMensal(d, HOJE, { meses: 3 });
  assert.equal(p.metas[0].guardado, 1500);
  assert.equal(p.metas[0].falta, 1500);
  assert.equal(p.metas[1].guardado, 500);
  assert.equal(p.hoje.comprometido.get('itau'), 1000);
  assert.equal(p.hoje.comprometido.get('inter'), 500);
  assert.equal(p.hoje.paraMetas, 2000);
  assert.equal(p.hoje.livre, 4600 - 1500);
  assert.equal(p.hoje.cofrinhosLivres, 1500);
  assert.equal(p.hoje.livre + p.hoje.paraMetas + p.hoje.cofrinhosLivres, p.hoje.total);
  assert.equal(p.meses.length, 13); // a meta de dezembro de 2027 estende a projeção
});

test('salvar, editar e apagar meta; reserva', () => {
  assert.ok(salvarMeta({ nome: '', valor: 1, mes: '2027-03' }).erro);
  assert.ok(salvarMeta({ nome: 'Casa', valor: 0, mes: '2027-03' }).erro);
  assert.ok(salvarMeta({ nome: 'Casa', valor: 10, mes: '' }).erro);
  let { metas } = salvarMeta({ nome: ' Casa ', valor: 3000, mes: '2027-03', guardado: 500 }, [], { agora: 1 });
  assert.deepEqual(metas, [{ id: 'meta_1', nome: 'Casa', valor: 3000, mes: '2027-03', guardado: 500 }]);
  ({ metas } = salvarMeta({ id: 'meta_1', nome: 'Casa', valor: 3500, mes: '2027-04', separacoes: [{ contaId: 'c1', valor: 200 }, { contaId: 'c2', valor: 0 }] }, metas));
  assert.deepEqual(metas, [{ id: 'meta_1', nome: 'Casa', valor: 3500, mes: '2027-04', separacoes: [{ contaId: 'c1', valor: 200 }] }]);
  assert.deepEqual(apagarMeta('meta_1', metas), []);
  assert.deepEqual(salvarReserva('350'), { valor: 350 });
});

test('não dá para separar mais do que a conta tem', () => {
  const limites = new Map([['mp', 5000], ['itau', 0]]);
  const nomes = new Map([['mp', 'Mercado Pago']]);
  const r = salvarMeta({ nome: 'Viagem', valor: 9000, mes: '2027-07', separacoes: [{ contaId: 'mp', valor: 5000.01 }] }, [], { limites, nomes });
  assert.match(r.erro, /Mercado Pago só tem R\$\s?5\.000,00/);
  assert.equal(r.contaId, 'mp');
  assert.ok(salvarMeta({ nome: 'Viagem', valor: 9000, mes: '2027-07', separacoes: [{ contaId: 'itau', valor: 1 }] }, [], { limites }).erro);
  assert.ok(salvarMeta({ nome: 'Viagem', valor: 9000, mes: '2027-07', separacoes: [{ contaId: 'mp', valor: 5000 }] }, [], { limites }).metas);
});

test('meta já salva que passa do saldo: conta só o que existe e avisa o excedente', () => {
  const d = base();
  d.contas[0].saldoInicial = 12000; // Itaú 4100, Inter 500
  d.metas = [
    { id: 'm1', nome: 'A', valor: 9000, mes: '2027-03', separacoes: [{ contaId: 'inter', valor: 800 }] },
    // Antiga, sem conta: pediu 9000, mas o livre das contas comuns é 4100 + 0 (Inter já separado) = 4100.
    { id: 'm2', nome: 'B', valor: 20000, mes: '2027-05', guardado: 9000 },
  ];
  const p = projecaoMensal(d, HOJE, { meses: 3 });
  assert.equal(p.metas[0].guardado, 500);
  assert.equal(p.metas[0].excedente, 300);
  assert.equal(p.metas[1].avulso, 4100);
  assert.equal(p.metas[1].excedente, 4900);
  assert.equal(p.hoje.livre, 0);
  assert.equal(p.hoje.livre + p.hoje.paraMetas + p.hoje.cofrinhosLivres, p.hoje.total);
});
