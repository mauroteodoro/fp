// Simulador de holerite (CLT e PJ). Portado de js/features/ferias.js
// (calcularMotorFolha + botão "Salvar Projeção") e js/features/holerite.js
// (carregarOuCalcularFolha). Mesmas contas e mesmo formato gravado em
// configHolerite["MM/AAAA"] e saldoBaseMensal["MM/AAAA"]. O 13º fica em
// decimo.js; a média de horas extras (13º e férias) só entra se for informada.

import { calcularINSS, calcularIRRF } from './impostos.js';
import { calendarioDoMes, quintoDiaUtil, diaDoVale, feriados, CIDADE_PADRAO } from './calendario.js';
import { chaveMesBarra, diasNoMes, nomeMes, dataBR, dataISO } from './datas.js';
import { paraNumero } from './dinheiro.js';
import { calcularDecimo, valorDaMedia, mediaDasFerias, limparParametros } from './decimo.js';

export const QTD_DESCONTOS = 5;

const mesAnterior = (ano, mes) => (mes === 0 ? { ano: ano - 1, mes: 11 } : { ano, mes: mes - 1 });

/** Quantos dias, de 30, a pessoa trabalhou no mês (férias tiram dias). */
export function diasTrabalhadosDoMes(configHolerite, ano, mes) {
  const ant = mesAnterior(ano, mes);
  const cfgAnt = configHolerite?.[chaveMesBarra(ant.ano, ant.mes)];
  if (cfgAnt && cfgAnt.temFerias) {
    const dias = parseInt(cfgAnt.diasFerias, 10) || 30;
    const inicio = parseInt(cfgAnt.diaInicioFerias, 10) || 1;
    const sobra = Math.max(0, inicio + dias - 1 - diasNoMes(ant.ano, ant.mes));
    return sobra > 0 ? 30 - sobra : 30;
  }
  const cfg = configHolerite?.[chaveMesBarra(ano, mes)];
  if (cfg && cfg.diasTrabalhadosNoMes !== undefined) return cfg.diasTrabalhadosNoMes;
  return 30;
}

/** Média de horas extras das férias gravada na projeção (só os campos usados). */
const CAMPOS_MEDIA = { media50: 'feriasMedia50', media100: 'feriasMedia100', mediaValor: 'feriasMediaValor' };
const mediasDeFerias = (hol) => Object.fromEntries(Object.entries(CAMPOS_MEDIA).filter(([, c]) => paraNumero(hol[c]) > 0).map(([k, c]) => [k, paraNumero(hol[c])]));

/**
 * Valores iniciais do simulador para o mês: os da projeção salva ou, sem
 * ela, o salário do perfil. Dias úteis/DSR vêm do mês apurado (o anterior).
 */
export function entradaDoMes({ configHolerite = {}, perfil = {} }, ano, mes) {
  const apurado = mesAnterior(ano, mes);
  const cal = calendarioDoMes(apurado.ano, apurado.mes, perfil.cidade || CIDADE_PADRAO);
  const hol = configHolerite[chaveMesBarra(ano, mes)];
  const descontos = Array.from({ length: QTD_DESCONTOS }, (_, i) => ({
    nome: hol?.[`descNome${i + 1}`] || '',
    valor: paraNumero(hol?.[`descVal${i + 1}`]),
  }));
  return {
    bruto: paraNumero(hol?.bruto ?? perfil.salario),
    horas: paraNumero(hol?.horasMensais || perfil.horas || '220'),
    convMed: hol ? paraNumero(hol.convMed) : 0,
    convOdo: hol ? paraNumero(hol.convOdo) : 0,
    fretadoPct: hol ? paraNumero(hol.fretadoPct) : 0,
    ext50: hol ? paraNumero(hol.ext50) : 0,
    ext100: hol ? paraNumero(hol.ext100) : 0,
    bonusNome: hol?.bonusNome || '',
    bonusVal: hol ? paraNumero(hol.bonusVal) : 0,
    descontos,
    despesasPJ: hol ? paraNumero(hol.despesasPJ) : 0,
    diasUteis: cal.uteis,
    diasNaoUteis: cal.dsr,
    ferias: hol?.temFerias
      ? { ativa: true, dias: hol.diasFerias || 30, inicio: hol.diaInicioFerias || 1, ...mediasDeFerias(hol) }
      : { ativa: false, dias: 30, inicio: 1 },
    apurado: { ...apurado, uteis: cal.uteis, dsr: cal.dsr, feriados: cal.feriados, dias: diasNoMes(apurado.ano, apurado.mes) },
    salvo: !!hol,
  };
}

/** Por que o vale foi antecipado (dia 20 em domingo ou feriado), ou null. */
export function motivoDoVale(ano, mes, cidade = CIDADE_PADRAO) {
  const nomes = Object.fromEntries(feriados(ano, cidade).map((f) => [f.data, f.nome]));
  const efetivo = diaDoVale(ano, mes, cidade).getDate();
  const motivos = [];
  for (let d = 20; d > efetivo; d--) {
    const dt = new Date(ano, mes, d);
    if (dt.getDay() === 0) motivos.push(`dia ${d} cai no domingo`);
    else if (nomes[dataISO(dt)]) motivos.push(`dia ${d} é ${nomes[dataISO(dt)]}`);
  }
  return motivos.length ? `${motivos.join(' e ')}, por isso foi antecipado` : null;
}

/**
 * Calcula o holerite do mês. Devolve as linhas (proventos e descontos), os
 * totais, as datas de crédito e `simulacao`, o objeto que o app atual grava.
 */
export function calcularFolha(e, { perfil = {}, configHolerite = {}, decimoTerceiro = {} }, ano, mes) {
  const clt = perfil.regime !== 'PJ';
  const sB = paraNumero(e.bruto);
  const hM = paraNumero(e.horas) || 220;
  const cM = paraNumero(e.convMed), cO = paraNumero(e.convOdo), fP = paraNumero(e.fretadoPct);
  const he50 = paraNumero(e.ext50), he100 = paraNumero(e.ext100);
  const bN = e.bonusNome || '', bV = paraNumero(e.bonusVal);
  const dU = paraNumero(e.diasUteis), dNU = paraNumero(e.diasNaoUteis);
  const desc = Array.from({ length: QTD_DESCONTOS }, (_, i) => ({ nome: e.descontos?.[i]?.nome || '', valor: paraNumero(e.descontos?.[i]?.valor) }));
  const dPJ = paraNumero(e.despesasPJ);

  // Férias: o mês anterior com férias reduz o salário deste; as férias deste mês somam férias + 1/3.
  const ant = mesAnterior(ano, mes);
  const cfgAnt = configHolerite[chaveMesBarra(ant.ano, ant.mes)];
  let sBMes = sB;
  let rotuloSalario = 'Salário base';
  const diasTrabAnt = diasTrabalhadosDoMes(configHolerite, ant.ano, ant.mes);
  if (diasTrabAnt < 30) {
    const brutoAnt = parseFloat(cfgAnt?.bruto) || sB;
    sBMes = (brutoAnt / 30) * diasTrabAnt;
    rotuloSalario = `Salário base (${diasTrabAnt} de 30 dias em ${nomeMes(ant.mes).toLowerCase()})`;
  }
  let diasFerias = 0, vF = 0, vMF = 0, vTF = 0, inssFerias = 0, irrfFerias = 0;
  if (e.ferias?.ativa && clt) {
    diasFerias = parseInt(e.ferias.dias, 10) || 30;
    vF = (sB / 30) * diasFerias;
    vMF = (valorDaMedia(e.ferias, { bruto: sB, horas: hM }, mediaDasFerias(configHolerite, ano, mes).meses, perfil.cidade || CIDADE_PADRAO).total / 30) * diasFerias;
    vTF = (vF + vMF) / 3;
    inssFerias = calcularINSS(vF + vMF + vTF);
    irrfFerias = calcularIRRF(vF + vMF + vTF, perfil.dependentes);
  }

  // 13º: metade em novembro; a outra metade, com INSS e IRRF, em dezembro.
  let v13P1 = 0, v13P2 = 0, inss13 = 0, irrf13 = 0;
  const tem13 = clt && (mes === 10 || mes === 11);
  const decimo = clt ? calcularDecimo({ bruto: sB, horas: hM }, decimoTerceiro?.[ano], {
    perfil, parcela1Salva: mes === 11 ? configHolerite[chaveMesBarra(ano, 10)]?.valor13 : 0,
  }, ano) : null;
  if (clt && mes === 10) v13P1 = decimo.parcela1;
  if (clt && mes === 11) { v13P2 = decimo.parcela2; inss13 = decimo.inss; irrf13 = decimo.irrf; }

  let vH50 = 0, vH100 = 0, dsr = 0, vale = 0, inss = 0, irrf = 0, fret = 0, descC = 0;
  let tribut = sBMes;
  let tempCm = cM, tempCo = cO;
  if (clt) {
    descC = desc.reduce((s, d) => s + d.valor, 0);
    tribut += bV;
    const vH = sB / hM;
    vH50 = vH * 1.5 * he50;
    vH100 = vH * 2 * he100;
    const tE = vH50 + vH100;
    dsr = dU > 0 && tE > 0 ? (tE / dU) * dNU : 0;
    tribut += tE + dsr;
    if (perfil.temVale === 'Sim') {
      const brutoAnt = parseFloat(cfgAnt?.bruto) || sB;
      vale = (brutoAnt / 30) * diasTrabAnt * 0.4;
    }
    inss = calcularINSS(tribut);
    irrf = calcularIRRF(tribut, perfil.dependentes);
    fret = sBMes * (fP / 100);
  } else {
    descC = dPJ;
    tempCm = 0; tempCo = 0;
  }

  const proventos = clt ? tribut + v13P1 + v13P2 + vF + vMF + vTF : sB + bV;
  const descontos = clt ? inss + irrf + inss13 + irrf13 + inssFerias + irrfFerias + vale + tempCm + tempCo + fret + descC : descC;
  const liquido = proventos - descontos;

  const linhas = [];
  const linha = (rotulo, provento, valor, grupo) => {
    if (valor <= 0 && !rotulo.startsWith('Salário') && !rotulo.startsWith('Faturamento')) return;
    linhas.push({ rotulo, tipo: provento ? 'provento' : 'desconto', valor, grupo });
  };
  if (clt) {
    linha(rotuloSalario, true, sBMes, 'salario');
    linha('Horas extras 50%', true, vH50, 'extras');
    linha('Horas extras 100%', true, vH100, 'extras');
    linha('DSR sobre extras', true, dsr, 'extras');
    linha(bN || 'Bônus/premiação', true, bV, 'extras');
    linha(`Férias (${diasFerias} dias)`, true, vF, 'ferias');
    linha('Média de horas extras nas férias', true, vMF, 'ferias');
    linha('1/3 constitucional', true, vTF, 'ferias');
    linha('13º salário (1ª parcela)', true, v13P1, 'decimo');
    linha('13º salário (2ª parcela)', true, v13P2, 'decimo');
    linha('INSS', false, inss, 'impostos');
    linha('IRRF', false, irrf, 'impostos');
    linha('INSS sobre férias', false, inssFerias, 'ferias');
    linha('IRRF sobre férias', false, irrfFerias, 'ferias');
    linha('INSS sobre 13º', false, inss13, 'decimo');
    linha('IRRF sobre 13º', false, irrf13, 'decimo');
    linha('Vale (adiantamento)', false, vale, 'vale');
    linha('Fretado', false, fret, 'beneficios');
    linha('Convênio médico', false, tempCm, 'beneficios');
    linha('Convênio odontológico', false, tempCo, 'beneficios');
    desc.forEach((d, i) => linha(d.nome || `Desconto ${i + 1}`, false, d.valor, 'outros'));
  } else {
    linha('Faturamento bruto', true, sB, 'salario');
    if (bV > 0) linha(bN || 'Receita extra', true, bV, 'extras');
    linha('Custos e despesas do mês', false, dPJ, 'outros');
  }

  const cidade = perfil.cidade || CIDADE_PADRAO;
  const dataVale = diaDoVale(ano, mes, cidade);
  const dataSalario = quintoDiaUtil(ano, mes, cidade);

  const simulacao = {
    ano, mes,
    valeAdiantamento: vale,
    valeDescontado: vale,
    valor13: v13P1 + v13P2 - (inss13 + irrf13),
    diaValeStr: dataBR(dataVale), salarioLiquido: liquido, diaSalarioStr: dataBR(dataSalario),
    bruto: sB, horasMensais: hM, convMed: tempCm, convOdo: tempCo, fretadoPct: fP,
    ext50: he50, ext100: he100, bonusNome: bN, bonusVal: bV,
    ...Object.fromEntries(desc.flatMap((d, i) => [[`descNome${i + 1}`, d.nome], [`descVal${i + 1}`, d.valor]])),
    despesasPJ: dPJ,
  };

  // Diferença para a projeção salva (o que muda se salvar).
  const salvo = configHolerite[chaveMesBarra(ano, mes)];
  const diferencas = salvo
    ? [
      { rotulo: 'Salário líquido', valor: liquido - parseFloat(salvo.salarioLiquido || 0) },
      { rotulo: 'Vale', valor: vale - parseFloat(salvo.valeAdiantamento || 0) },
      { rotulo: 'Bruto', valor: sB - parseFloat(salvo.bruto || 0) },
    ].filter((x) => Math.abs(x.valor) > 0.005)
    : [];

  return {
    clt, linhas, proventos, descontos, liquido, vale, tem13, decimo,
    // O líquido do mês em partes: o 13º e as férias caem em datas próprias.
    liquido13: simulacao.valor13,
    liquidoFerias: vF + vMF + vTF - inssFerias - irrfFerias,
    impostos: inss + irrf + inss13 + irrf13 + inssFerias + irrfFerias,
    datas: { vale: dataVale, salario: dataSalario, motivoVale: clt ? motivoDoVale(ano, mes, cidade) : null },
    simulacao, diferencas, salvo: !!salvo,
  };
}

/**
 * Salvar projeção: devolve os novos configHolerite e saldoBaseMensal (cópias),
 * exatamente como o botão "Salvar Projeção" do app atual grava.
 */
export function salvarProjecao(calc, e, { perfil = {}, configHolerite = {}, saldoBaseMensal = {} }, ano, mes) {
  const sim = { ...calc.simulacao };
  if (e.ferias?.ativa && perfil.regime !== 'PJ') {
    const dias = parseInt(e.ferias.dias, 10) || 30;
    const inicio = parseInt(e.ferias.inicio, 10) || 1;
    const sobra = Math.max(0, inicio + dias - 1 - diasNoMes(ano, mes));
    const noMes = Math.min(dias, 30 - (inicio - 1));
    Object.assign(sim, { temFerias: true, diasFerias: dias, diaInicioFerias: inicio, diasTrabalhadosNoMes: 30 - noMes, spilloverDias: sobra, brutoFerias: sim.bruto });
    for (const [k, c] of Object.entries(CAMPOS_MEDIA)) if (paraNumero(e.ferias[k]) > 0) sim[c] = paraNumero(e.ferias[k]);
  } else {
    sim.temFerias = false;
    const ant = mesAnterior(ano, mes);
    const cfgAnt = configHolerite[chaveMesBarra(ant.ano, ant.mes)];
    let sobraAnt = 0;
    if (cfgAnt && cfgAnt.temFerias) {
      const df = parseInt(cfgAnt.diasFerias, 10) || 30;
      const di = parseInt(cfgAnt.diaInicioFerias, 10) || 1;
      sobraAnt = Math.max(0, di + df - 1 - diasNoMes(ant.ano, ant.mes));
    }
    sim.diasTrabalhadosNoMes = 30 - sobraAnt;
    sim.spilloverDias = 0;
  }
  const chave = chaveMesBarra(ano, mes);
  const base = { ...(saldoBaseMensal[chave] || {}) };
  base.vale = sim.valeAdiantamento || 0;
  base.salario = sim.salarioLiquido || 0;
  base.valor13 = sim.valor13 || 0;
  return {
    configHolerite: { ...configHolerite, [chave]: sim },
    saldoBaseMensal: { ...saldoBaseMensal, [chave]: base },
  };
}

/** Zerar o mês (como no app antigo): tira a projeção e o saldo base do mês. */
export function zerarProjecao({ configHolerite = {}, saldoBaseMensal = {} }, ano, mes) {
  const chave = chaveMesBarra(ano, mes);
  const sem = ({ [chave]: _fora, ...resto }) => resto;
  return { configHolerite: sem(configHolerite), saldoBaseMensal: sem(saldoBaseMensal) };
}

/**
 * Salvar o 13º do ano (média, avos, 1ª parcela já recebida). As projeções de
 * novembro e dezembro já salvas são recalculadas, menos as de meses que já
 * passaram. Devolve os campos a gravar e quais meses mudaram.
 */
export function salvarDecimo(params, dados, ano, hoje = new Date()) {
  const decimoTerceiro = { ...(dados.decimoTerceiro || {}) };
  const limpo = limparParametros(params);
  if (limpo) decimoTerceiro[ano] = limpo; else delete decimoTerceiro[ano];
  let ctx = { ...dados, decimoTerceiro };
  const meses = [];
  for (const mes of [10, 11]) {
    if (ano * 12 + mes < hoje.getFullYear() * 12 + hoje.getMonth()) continue;
    if (!ctx.configHolerite?.[chaveMesBarra(ano, mes)]) continue;
    const e = entradaDoMes(ctx, ano, mes);
    ctx = { ...ctx, ...salvarProjecao(calcularFolha(e, ctx, ano, mes), e, ctx, ano, mes) };
    meses.push(mes);
  }
  const campos = { decimoTerceiro };
  if (meses.length) { campos.configHolerite = ctx.configHolerite; campos.saldoBaseMensal = ctx.saldoBaseMensal; }
  return { campos, meses };
}
