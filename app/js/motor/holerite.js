// Simulador de holerite (CLT e PJ). Nasceu de js/features/ferias.js do app antigo
// e grava no mesmo formato em configHolerite["MM/AAAA"] e saldoBaseMensal["MM/AAAA"],
// com três diferenças de dezembro de 2026:
// - o INSS segue o mês trabalhado: férias e saldo de salário do mesmo mês somam na
//   mesma conta, e o que já foi descontado nas férias é abatido;
// - o vale que cai no mês é do trabalho deste mês; o descontado é o do mês anterior;
// - cada linha é arredondada em centavos, como no holerite.
// O holerite do mês M paga o trabalho de M−1. Nada precisa ser salvo: mês sem
// projeção usa o Perfil. `manual` guarda os valores que a pessoa corrigiu à mão.

import { detalharINSS, detalharIRRF, detalharPLR, tabelaProvisoria } from './impostos.js';
import { calendarioDoMes, dataDoSalario, dataDoVale, diaMarcadoDoVale, ultimoDiaDeBanco, feriados, diasDeSegundaASexta, CIDADE_PADRAO } from './calendario.js';
import { chaveMesBarra, diasNoMes, nomeMes, dataBR, dataISO } from './datas.js';
import { paraNumero, arredondar } from './dinheiro.js';
import { calcularDecimo, valorDaMedia, mediaDasFerias, mediaDoAno, limparParametros } from './decimo.js';
import { recebeVariado, salarioVigente, fixosDoPerfil, percentualDoVale, valorDoVale, avosPelaAdmissao, trabalhavaEm, horasNoMes, adicionaisCheios, noitesNoMes, faixasExtra, descansoPorSexto, comissaoPadrao, ehHorista, admissaoDe } from './trabalho.js';
import { dadosEm } from './fases.js';

export const QTD_DESCONTOS = 5;

const mesAnterior = (ano, mes) => (mes === 0 ? { ano: ano - 1, mes: 11 } : { ano, mes: mes - 1 });
const mesSeguinte = (ano, mes) => (mes === 11 ? { ano: ano + 1, mes: 0 } : { ano, mes: mes + 1 });

/** Dias de férias de um holerite: no mês em que começam e os que passam para o seguinte. */
function diasDeFerias(cfg, ano, mes) {
  if (!cfg?.temFerias) return { dias: 0, noMes: 0, sobra: 0 };
  const dias = parseInt(cfg.diasFerias, 10) || 30;
  const inicio = parseInt(cfg.diaInicioFerias, 10) || 1;
  const sobra = Math.min(dias, Math.max(0, inicio + dias - 1 - diasNoMes(ano, mes)));
  return { dias, noMes: dias - sobra, sobra, comercial: Math.max(0, Math.min(dias, 30 - (inicio - 1))) };
}

/** Dias do mês antes de a pessoa entrar na empresa (0 se ela já estava nele). */
const diasAntesDaAdmissao = (perfil, ano, mes) => {
  const ad = admissaoDe(perfil);
  return ad && ad.ano === ano && ad.mes === mes ? ad.dia - 1 : 0;
};

/**
 * Quantos dias, de 30, a pessoa trabalhou no mês: férias e os dias antes da admissão
 * não contam. O mês do mensalista tem sempre 30 dias (CLT, art. 64), até o de 31.
 */
export function diasTrabalhadosDoMes(configHolerite, ano, mes, perfil) {
  const ant = mesAnterior(ano, mes);
  const cfgAnt = configHolerite?.[chaveMesBarra(ant.ano, ant.mes)];
  const cfg = configHolerite?.[chaveMesBarra(ano, mes)];
  const antes = Math.min(29, diasAntesDaAdmissao(perfil, ano, mes));
  return Math.max(0, 30 - antes - diasDeFerias(cfgAnt, ant.ano, ant.mes).sobra - (diasDeFerias(cfg, ano, mes).comercial || 0));
}

/** Dias que o horista recebe no mês: os do calendário (28 a 31), menos férias e admissão. */
function diasDoHorista(configHolerite, ano, mes, perfil) {
  const ant = mesAnterior(ano, mes);
  const sobra = diasDeFerias(configHolerite?.[chaveMesBarra(ant.ano, ant.mes)], ant.ano, ant.mes).sobra;
  return Math.max(0, diasNoMes(ano, mes) - diasAntesDaAdmissao(perfil, ano, mes) - sobra - diasDeFerias(configHolerite?.[chaveMesBarra(ano, mes)], ano, mes).noMes);
}

/** Médias das férias gravadas na projeção (só os campos usados). */
const CAMPOS_MEDIA = { media50: 'feriasMedia50', media100: 'feriasMedia100', media3: 'feriasMedia3', mediaComissao: 'feriasMediaComissao', mediaValor: 'feriasMediaValor' };
const mediasDeFerias = (hol) => Object.fromEntries(Object.entries(CAMPOS_MEDIA).filter(([, c]) => paraNumero(hol[c]) > 0).map(([k, c]) => [k, paraNumero(hol[c])]));

function feriasDaProjecao(hol) {
  if (!hol?.temFerias) return { ativa: false, dias: 30, inicio: 1 };
  const f = { ativa: true, dias: hol.diasFerias || 30, inicio: hol.diaInicioFerias || 1, ...mediasDeFerias(hol) };
  if (hol.feriasVendidos > 0) f.vendidos = hol.feriasVendidos;
  if (hol.feriasAdiantar13) f.adiantar13 = true;
  if (hol.feriasVolta) f.volta = hol.feriasVolta;
  return f;
}

/**
 * Valores do mês: os da projeção salva ou, sem ela, os do Perfil (salário
 * vigente e descontos fixos). Dias úteis/DSR vêm do mês trabalhado.
 */
export function entradaDoMes({ configHolerite = {}, perfil = {} }, ano, mes) {
  const apurado = mesAnterior(ano, mes);
  const cal = calendarioDoMes(apurado.ano, apurado.mes, perfil.cidade || CIDADE_PADRAO);
  const hol = configHolerite[chaveMesBarra(ano, mes)];
  // Projeção salva sem os campos do simulador (só totais) não diz os descontos.
  const fixos = hol && hol.bruto !== undefined ? null : fixosDoPerfil(perfil, configHolerite, ano, mes);
  const descontos = Array.from({ length: QTD_DESCONTOS }, (_, i) => ({
    nome: (fixos ? fixos.descontos[i]?.nome : hol[`descNome${i + 1}`]) || '',
    valor: paraNumero(fixos ? fixos.descontos[i]?.valor : hol[`descVal${i + 1}`]),
  }));
  const campo = (k) => paraNumero(fixos ? fixos[k] : hol[k]);
  return {
    bruto: paraNumero(hol?.bruto ?? salarioVigente(perfil, ano, mes)),
    horas: horasNoMes(hol?.horasMensais || perfil.horas, apurado.ano, apurado.mes),
    convMed: campo('convMed'), convOdo: campo('convOdo'), fretadoPct: campo('fretadoPct'), pensao: campo('pensao'),
    ext50: paraNumero(hol?.ext50), ext100: paraNumero(hol?.ext100), ext3: paraNumero(hol?.ext3),
    comissao: paraNumero(hol?.comissao ?? comissaoPadrao(perfil)),
    faltas: paraNumero(hol?.faltas), faltasSemanas: paraNumero(hol?.faltasSemanas), atrasos: paraNumero(hol?.atrasos),
    bonusNome: hol?.bonusNome || '', bonusVal: paraNumero(hol?.bonusVal),
    bonusTipo: hol?.bonusTipo || 'salario', bonusDia: parseInt(hol?.bonusDia, 10) || 0,
    descontos,
    despesasPJ: paraNumero(hol?.despesasPJ),
    diasUteis: cal.uteis,
    diasNaoUteis: cal.dsr,
    ferias: feriasDaProjecao(hol),
    manual: { ...(hol?.manual || {}) },
    apurado: { ...apurado, uteis: cal.uteis, dsr: cal.dsr, feriados: cal.feriados, dias: diasNoMes(apurado.ano, apurado.mes) },
    salvo: !!hol,
  };
}

/** Por que o vale foi antecipado (dia marcado em domingo ou feriado), ou null. */
export function motivoDoVale(ano, mes, cidade = CIDADE_PADRAO, perfil = { cidade }) {
  const nomes = Object.fromEntries(feriados(ano, cidade).map((f) => [f.data, f.nome]));
  const efetivo = dataDoVale(perfil, ano, mes).getDate();
  const motivos = [];
  for (let d = Math.min(diaMarcadoDoVale(perfil), diasNoMes(ano, mes)); d > efetivo; d--) {
    const dt = new Date(ano, mes, d);
    if (dt.getDay() === 0) motivos.push(`dia ${d} cai no domingo`);
    else if (nomes[dataISO(dt)]) motivos.push(`dia ${d} é ${nomes[dataISO(dt)]}`);
  }
  return motivos.length ? `${motivos.join(' e ')}, por isso foi antecipado` : null;
}

/** Salário com os adicionais fixos (a base das férias e do 13º) e o valor da hora que paga as extras. */
function comAdicionais(perfil, bruto, horas, ano) {
  const ad = adicionaisCheios(perfil, bruto, horas, { ano });
  return { bruto: arredondar(bruto + ad.total), hora: ad.hora, horas };
}

/** Férias que começam em (ano, mes): valores, impostos e a parte de cada mês. */
function calcularFerias(f, { bruto, hora, horas, manual = {} }, { perfil, configHolerite }, ano, mes) {
  const dias = Math.min(30, parseInt(f.dias, 10) || 30);
  const inicio = parseInt(f.inicio, 10) || 1;
  const vendidos = Math.min(10, 30 - dias, parseInt(f.vendidos, 10) || 0);
  // A média de horas extras só entra quando a pessoa pede; a de comissão faz parte do salário dela.
  const auto = mediaDasFerias(configHolerite, ano, mes, perfil, inicio);
  const contaMedia = valorDaMedia({ ...f, mediaComissao: f.mediaComissao ?? auto.mediaComissao }, { bruto, hora, horas }, auto.meses, perfil);
  const media = contaMedia.total;
  const valor = arredondar((bruto / 30) * dias);
  const valorMedia = arredondar((media / 30) * dias);
  const terco = arredondar((valor + valorMedia) / 3);
  const abono = arredondar(((bruto + media) / 30) * vendidos);
  const tercoAbono = arredondar(abono / 3);
  const tributavel = arredondar(valor + valorMedia + terco);
  const { noMes } = diasDeFerias({ temFerias: true, diasFerias: dias, diaInicioFerias: inicio }, ano, mes);
  const prox = mesSeguinte(ano, mes);
  const partes = [];
  const primeira = arredondar((tributavel / dias) * noMes);
  if (noMes > 0) partes.push({ ano, mes, dias: noMes, base: primeira });
  if (dias > noMes) partes.push({ ...prox, dias: dias - noMes, base: arredondar(tributavel - primeira) });
  for (const p of partes) p.det = detalharINSS(p.base, p);
  const calculado = arredondar(partes.reduce((s, p) => s + p.det.valor, 0));
  const inss = manual.inssFerias ?? calculado;
  const data = ultimoDiaDeBanco(new Date(ano, mes, inicio - 2), perfil.cidade || CIDADE_PADRAO);
  const detIRRF = detalharIRRF({ rendimento: tributavel, inss, dependentes: perfil.dependentes, pensao: 0 }, { ano: data.getFullYear(), mes: data.getMonth() });
  const irrf = manual.irrfFerias ?? detIRRF.valor;
  return { dias, inicio, vendidos, bruto, media: contaMedia, valor, valorMedia, terco, abono, tercoAbono, tributavel, partes, inss, irrf, detIRRF, data, liquido: arredondar(tributavel + abono + tercoAbono - inss - irrf) };
}

/** Parte das férias que cai no mês trabalhado (ano, mes), de um ou dois holerites. */
function feriasNaCompetencia(ctx, ano, mes) {
  const total = { base: 0, inss: 0 };
  for (const m of [mesAnterior(ano, mes), { ano, mes }]) {
    const hol = ctx.configHolerite[chaveMesBarra(m.ano, m.mes)];
    if (!hol?.temFerias) continue;
    const bruto = paraNumero(hol.bruto ?? salarioVigente(ctx.perfil, m.ano, m.mes));
    const horas = horasNoMes(hol.horasMensais || ctx.perfil.horas, m.ano, m.mes);
    const f = calcularFerias(feriasDaProjecao(hol), { ...comAdicionais(ctx.perfil, bruto, horas, m.ano), manual: hol.manual }, ctx, m.ano, m.mes);
    // Abate o que saiu de verdade nas férias, também quando a pessoa corrigiu o valor.
    const calculado = f.partes.reduce((s, p) => s + p.det.valor, 0);
    for (const p of f.partes) if (p.ano === ano && p.mes === mes) { total.base += p.base; total.inss += calculado > 0 ? f.inss * (p.det.valor / calculado) : 0; }
  }
  return { base: arredondar(total.base), inss: arredondar(total.inss) };
}

/** 1ª parcela do 13º paga junto com as férias no ano: { ano, mes, valor } ou null. */
function parcelaNasFerias({ configHolerite, perfil, decimoTerceiro }, ano) {
  for (let mes = 0; mes < 11; mes++) {
    const hol = configHolerite[chaveMesBarra(ano, mes)];
    if (!hol?.temFerias || !hol.feriasAdiantar13) continue;
    const bruto = paraNumero(hol.bruto ?? salarioVigente(perfil, ano, mes));
    const horas = horasNoMes(hol.horasMensais || perfil.horas, ano, mes);
    const avosPadrao = avosPelaAdmissao(perfil, ano);
    const d = calcularDecimo(comAdicionais(perfil, bruto, horas, ano), decimoTerceiro?.[ano], { perfil, avosPadrao, comissao: mediaDoAno(configHolerite, ano, avosPadrao, perfil).mediaComissao }, ano);
    return { ano, mes, valor: hol.manual?.liqDecimo ?? d.parcela1 };
  }
  return null;
}

/** Holerites com as férias que estão na tela, mesmo antes de salvar. */
function comEntrada(configHolerite, e, ano, mes) {
  const chave = chaveMesBarra(ano, mes);
  const f = e.ferias;
  const hol = { ...(configHolerite[chave] || {}), bruto: paraNumero(e.bruto), horasMensais: paraNumero(e.horas) || 220, manual: e.manual };
  delete hol.temFerias; delete hol.feriasAdiantar13; delete hol.feriasVendidos;
  if (f?.ativa) Object.assign(hol, camposDeFerias(f));
  return { ...configHolerite, [chave]: hol };
}

function camposDeFerias(f) {
  const c = { temFerias: true, diasFerias: parseInt(f.dias, 10) || 30, diaInicioFerias: parseInt(f.inicio, 10) || 1 };
  for (const [k, campo] of Object.entries(CAMPOS_MEDIA)) if (paraNumero(f[k]) > 0) c[campo] = paraNumero(f[k]);
  if (parseInt(f.vendidos, 10) > 0) c.feriasVendidos = parseInt(f.vendidos, 10);
  if (f.adiantar13) c.feriasAdiantar13 = true;
  if (f.volta) c.feriasVolta = f.volta;
  return c;
}

/**
 * Calcula o holerite do mês. Devolve as linhas (com `id`), os totais, `det`
 * (as contas abertas, para explicar), `recebimentos` (o que cai na conta, com
 * a data de cada um) e `simulacao`, o objeto gravado.
 */
export function calcularFolha(e, dados, ano, mes) {
  const { perfil = {}, configHolerite: salvos = {}, decimoTerceiro = {} } = dados;
  const clt = perfil.regime !== 'PJ';
  const cidade = perfil.cidade || CIDADE_PADRAO;
  const configHolerite = comEntrada(salvos, e, ano, mes);
  const ctx = { perfil, configHolerite, decimoTerceiro };
  const manual = clt ? (e.manual || {}) : {};
  const calculado = {};
  /** Valor em centavos, ou o que a pessoa corrigiu. */
  const v = (id, valor) => { calculado[id] = arredondar(valor); return manual[id] ?? calculado[id]; };

  const sB = paraNumero(e.bruto);
  const hM = paraNumero(e.horas) || 220;
  const cM = clt ? paraNumero(e.convMed) : 0, cO = clt ? paraNumero(e.convOdo) : 0;
  const fP = paraNumero(e.fretadoPct), pensao = clt ? paraNumero(e.pensao) : 0;
  const he50 = paraNumero(e.ext50), he100 = paraNumero(e.ext100);
  const comissaoMes = clt ? paraNumero(e.comissao) : 0;
  const bN = e.bonusNome || '', bV = paraNumero(e.bonusVal);
  const bTipo = e.bonusTipo || 'salario', bDia = parseInt(e.bonusDia, 10) || 0;
  const dU = paraNumero(e.diasUteis), dNU = paraNumero(e.diasNaoUteis);
  const desc = Array.from({ length: QTD_DESCONTOS }, (_, i) => ({ nome: e.descontos?.[i]?.nome || '', valor: paraNumero(e.descontos?.[i]?.valor) }));
  const dPJ = paraNumero(e.despesasPJ);
  const ant = mesAnterior(ano, mes);
  const linhas = [];
  const linha = (id, rotulo, provento, valor, grupo) => {
    if (valor <= 0 && id !== 'salario' && manual[id] === undefined) return;
    linhas.push({ id, rotulo, tipo: provento ? 'provento' : 'desconto', valor, grupo, editado: manual[id] !== undefined, calculado: calculado[id] });
  };
  const dataVale = dataDoVale(perfil, ano, mes);
  const dataSalario = dataDoSalario(perfil, ano, mes);
  const recebimentos = [];
  const det = { bruto: sB, horas: hM, apurado: { ...ant, uteis: dU, dsr: dNU }, provisoria: tabelaProvisoria(ano), pagamento: { ano, mes } };

  let proventos, descontos, vale = 0, valeCredito = 0, ferias = null, decimo = null, tem13 = false, v13 = 0, bonusLiquido = 0, fgts = 0;
  let impostos = 0;
  if (!clt) {
    linha('salario', 'Faturamento bruto', true, sB, 'salario');
    linha('bonus', bN || 'Receita extra', true, bV, 'extras');
    linha('custos', 'Custos e despesas do mês', false, dPJ, 'outros');
    proventos = sB + bV; descontos = dPJ;
    if (sB + bV > 0) recebimentos.push({ tipo: 'salario', nome: 'Faturamento', valor: arredondar(proventos - descontos), data: dataSalario });
  } else {
    // Salário do mês trabalhado; férias no mês anterior tiram dias dele.
    const dias = diasTrabalhadosDoMes(configHolerite, ant.ano, ant.mes, perfil);
    det.dias = dias;
    const horista = ehHorista(perfil);
    const diasSalario = horista ? diasDoHorista(configHolerite, ant.ano, ant.mes, perfil) : dias;
    const diasCheios = horista ? det.diasDoMes = diasNoMes(ant.ano, ant.mes) : 30;
    Object.assign(det, { horista, diasSalario, incompleto: diasSalario < diasCheios, entrou: diasAntesDaAdmissao(perfil, ant.ano, ant.mes) > 0 });
    const sBMes = arredondar((sB / 30) * diasSalario);
    const uteis5x2 = diasDeSegundaASexta(ant.ano, ant.mes, cidade);
    const diasNoite = noitesNoMes(perfil, diasNoMes(ant.ano, ant.mes), uteis5x2);
    const ad = adicionaisCheios(perfil, sB, hM, { ano: ant.ano, diasNoite });
    const tempo = v('tempo', (ad.tempo / 30) * diasSalario);
    const periculosidade = v('periculosidade', (ad.periculosidade / 30) * diasSalario), insalubridade = v('insalubridade', (ad.insalubridade / 30) * dias);
    const noturno = v('noturno', (ad.noturno / 30) * dias);
    det.adicionais = { ...ad, diasNoite };
    const vH = ad.hora;
    det.hora = vH;
    // Sobre a comissão, a hora extra paga só o adicional, pela comissão média por hora (Súmula 340 do TST).
    const faixas = faixasExtra(perfil).map((f) => ({ ...f, horas: paraNumero(e[f.campo]) }));
    const horasExtras = faixas.reduce((s, f) => s + f.horas, 0);
    const horasTrabalhadas = (hM / 30) * dU + horasExtras;
    const horaComissao = comissaoMes > 0 && horasExtras > 0 ? comissaoMes / horasTrabalhadas : 0;
    for (const f of faixas) f.valor = v(f.campo, (vH * (1 + f.pct / 100) + horaComissao * (f.pct / 100)) * f.horas);
    const extras = arredondar(faixas.reduce((s, f) => s + f.valor, 0));
    const comissao = v('comissao', comissaoMes);
    // Falta sem justificativa: o dia e o descanso da semana (Lei 605/1949, art. 6º).
    const porDia = (sB + ad.tempo + ad.periculosidade + ad.insalubridade) / 30;
    const nFaltas = paraNumero(e.faltas), semanas = nFaltas > 0 ? Math.min(nFaltas, paraNumero(e.faltasSemanas) || 1) : 0;
    const faltas = v('faltas', porDia * (nFaltas + semanas)), atrasos = v('atrasos', vH * paraNumero(e.atrasos));
    det.faltas = { dias: nFaltas, semanas, porDia, horas: paraNumero(e.atrasos) };
    // Descanso sobre o que varia: pelos dias do mês ou um sexto (Portaria MTE 2.041/2026).
    const sexto = descansoPorSexto(perfil, ant.ano, ant.mes);
    const variavel = extras + noturno + comissao;
    const dsr = v('dsr', sexto ? variavel / 6 : dU > 0 ? (variavel / dU) * dNU : 0);
    det.extras = { faixas, horasTrabalhadas, horaComissao, comissao, valor: extras, noturno, sexto };

    // Bônus: no salário (INSS e IRRF), PLR (tabela própria) ou sem imposto.
    const bonusNoSalario = bTipo === 'salario' ? bV : 0;
    const base = arredondar(Math.max(0, sBMes + tempo + periculosidade + insalubridade + noturno + extras + comissao + dsr - faltas - atrasos) + bonusNoSalario);
    const comFerias = feriasNaCompetencia(ctx, ant.ano, ant.mes);
    const contaINSS = (b) => {
      const d = detalharINSS(arredondar(b + comFerias.base), ant);
      return { ...d, ferias: comFerias, valor: arredondar(Math.max(0, d.valor - comFerias.inss)) };
    };
    det.inss = contaINSS(base);
    const inss = v('inss', det.inss.valor);
    const contaIRRF = (rendimento, i) => detalharIRRF({ rendimento, inss: i, dependentes: perfil.dependentes, pensao }, { ano, mes });
    det.irrf = contaIRRF(base, inss);
    const irrf = v('irrf', det.irrf.valor);
    det.plr = bTipo === 'plr' && bV > 0 ? detalharPLR(bV) : null;
    const irrfPLR = det.plr ? v('irrfPLR', det.plr.valor) : 0;

    // Vale: o descontado é o do mês trabalhado; o que cai agora é o deste mês.
    const pct = percentualDoVale(perfil);
    const fixo = perfil.norte?.tipoVale === 'valor' ? paraNumero(perfil.norte.valorVale) : 0;
    det.vale = { pct, fixo, dias, bruto: sB };
    if (pct > 0) {
      const valeAnterior = salvos[chaveMesBarra(ant.ano, ant.mes)]?.manual?.valeCredito;
      // No mês em que entrou na empresa a pessoa não recebeu vale: não há o que descontar.
      const recebeuVale = trabalhavaEm(perfil, ant.ano, ant.mes);
      vale = v('vale', valeAnterior ?? (recebeuVale ? valorDoVale(perfil, sB, dias) : 0));
      const seg = mesSeguinte(ano, mes);
      const brutoAgora = paraNumero(salvos[chaveMesBarra(seg.ano, seg.mes)]?.bruto) || salarioVigente(perfil, seg.ano, seg.mes) || sB;
      const diasAgora = diasTrabalhadosDoMes(configHolerite, ano, mes, perfil);
      valeCredito = v('valeCredito', valorDoVale(perfil, brutoAgora, diasAgora));
      det.valeCredito = { pct, fixo, dias: diasAgora, bruto: brutoAgora };
    }
    const fret = v('fretado', sBMes * (fP / 100));
    det.fretado = { pct: fP, base: sBMes };

    // 13º: 1ª parcela em novembro (ou com as férias) e o resto, com INSS e IRRF, em dezembro.
    const adiantada = parcelaNasFerias(ctx, ano);
    const brutoNov = mes === 11 ? paraNumero(salvos[chaveMesBarra(ano, 10)]?.bruto ?? sB) : sB;
    const avosPadrao = avosPelaAdmissao(perfil, ano);
    const horas13 = horasNoMes(hM, ano, mes);
    decimo = calcularDecimo(comAdicionais(perfil, sB, horas13, ano), decimoTerceiro?.[ano], {
      perfil, manual, avosPadrao, brutoParcela1: comAdicionais(perfil, brutoNov, horas13, ano).bruto, comissao: mediaDoAno(configHolerite, ano, avosPadrao, perfil).mediaComissao, comFerias: !!adiantada,
      parcela1Salva: adiantada ? adiantada.valor : mes === 11 ? salvos[chaveMesBarra(ano, 10)]?.valor13 : 0,
    }, ano);
    calculado.inss13 = decimo.detINSS.valor; calculado.irrf13 = decimo.detIRRF.valor;
    const p1Aqui = adiantada ? adiantada.mes === mes : mes === 10;
    tem13 = avosPadrao > 0 && (p1Aqui || mes === 11);
    const v13P1 = tem13 && p1Aqui ? decimo.parcela1 : 0;
    const v13P2 = tem13 && mes === 11 ? decimo.parcela2 : 0;
    const inss13 = v13P2 || (tem13 && mes === 11) ? decimo.inss : 0;
    const irrf13 = tem13 && mes === 11 ? decimo.irrf : 0;
    v13 = arredondar(v13P1 + v13P2 - inss13 - irrf13);

    if (e.ferias?.ativa) {
      ferias = calcularFerias(e.ferias, { ...comAdicionais(perfil, sB, horasNoMes(hM, ano, mes), ano), manual }, ctx, ano, mes);
      calculado.inssFerias = arredondar(ferias.partes.reduce((s, p) => s + p.det.valor, 0));
      calculado.irrfFerias = ferias.detIRRF.valor;
    }

    const emMes = nomeMes(ant.mes).toLowerCase();
    linha('salario', horista ? `Salário (${diasSalario} dias em ${emMes})` : det.incompleto ? `Salário (${dias} de 30 dias em ${emMes})` : 'Salário base', true, sBMes, 'salario');
    linha('tempo', 'Adicional por tempo de serviço', true, tempo, 'salario');
    linha('periculosidade', 'Periculosidade', true, periculosidade, 'salario');
    linha('insalubridade', 'Insalubridade', true, insalubridade, 'salario');
    linha('noturno', 'Adicional noturno', true, noturno, 'salario');
    linha('comissao', 'Comissão', true, comissao, 'salario');
    for (const f of faixas) linha(f.campo, `Horas extras ${f.pct}%`, true, f.valor, 'extras');
    linha('dsr', [extras, noturno, comissao].filter((x) => x > 0).length > 1 ? 'DSR sobre o que variou' : comissao > 0 ? 'DSR sobre comissão' : extras > 0 ? 'DSR sobre extras' : 'DSR sobre adicional noturno', true, dsr, 'extras');
    linha('bonus', bN || (bTipo === 'plr' ? 'PLR' : 'Bônus'), true, bV, 'bonus');
    if (ferias) {
      linha('ferias', `Férias (${ferias.dias} dias)`, true, ferias.valor, 'ferias');
      linha('feriasMedia', ferias.media.comissao > 0 ? 'Médias nas férias' : 'Média de horas extras nas férias', true, ferias.valorMedia, 'ferias');
      linha('feriasTerco', '1/3 constitucional', true, ferias.terco, 'ferias');
      linha('abono', `Dias vendidos (${ferias.vendidos})`, true, ferias.abono, 'ferias');
      linha('abonoTerco', '1/3 dos dias vendidos', true, ferias.tercoAbono, 'ferias');
      linha('inssFerias', 'INSS sobre férias', false, ferias.inss, 'ferias');
      linha('irrfFerias', 'IRRF sobre férias', false, ferias.irrf, 'ferias');
    }
    linha('decimo1', '13º salário (1ª parcela)', true, v13P1, 'decimo');
    linha('decimo2', '13º salário (2ª parcela)', true, v13P2, 'decimo');
    linha('inss13', 'INSS sobre 13º', false, inss13, 'decimo');
    linha('irrf13', 'IRRF sobre 13º', false, irrf13, 'decimo');
    linha('faltas', nFaltas === 1 ? 'Falta e descanso' : 'Faltas e descanso', false, faltas, 'faltas');
    linha('atrasos', 'Atrasos', false, atrasos, 'faltas');
    linha('inss', 'INSS', false, inss, 'impostos');
    linha('irrf', 'IRRF', false, irrf, 'impostos');
    linha('irrfPLR', 'IRRF da PLR', false, irrfPLR, 'impostos');
    linha('vale', 'Vale (adiantamento)', false, vale, 'vale');
    linha('fretado', 'Fretado', false, fret, 'beneficios');
    linha('convMed', 'Convênio médico', false, cM, 'beneficios');
    linha('convOdo', 'Convênio odontológico', false, cO, 'beneficios');
    linha('pensao', 'Pensão alimentícia', false, pensao, 'beneficios');
    desc.forEach((d, i) => linha(`desc${i + 1}`, d.nome || `Desconto ${i + 1}`, false, d.valor, 'outros'));

    // Bônus com data própria: o que ele rende é o líquido dele (o imposto a mais que ele traz).
    const bonusSeparado = bV > 0 && bDia > 0;
    if (bonusSeparado) {
      let custo = irrfPLR;
      if (bTipo === 'salario') {
        const semBase = arredondar(base - bV);
        const inssSem = contaINSS(semBase).valor;
        custo = (det.inss.valor - inssSem) + (det.irrf.valor - contaIRRF(semBase, inssSem).valor);
      }
      bonusLiquido = arredondar(bV - custo);
      det.bonus = { bruto: bV, custo: arredondar(custo) };
    }

    const soma = (tipo) => arredondar(linhas.filter((l) => l.tipo === tipo).reduce((s, l) => s + l.valor, 0));
    proventos = soma('provento'); descontos = soma('desconto');

    // O que cai na conta, cada parte na sua data. `liq*` é o valor que a pessoa disse que caiu.
    const partes = [
      { tipo: 'vale', nome: 'Vale', campo: 'valeCredito', valor: valeCredito, data: dataVale },
      { tipo: 'ferias', nome: 'Férias', campo: 'liqFerias', valor: ferias?.liquido || 0, data: ferias?.data },
      { tipo: 'decimo', nome: `13º, ${mes === 11 ? '2ª' : '1ª'} parcela`, campo: 'liqDecimo', valor: v13, data: mes === 11 ? decimo.datas.parcela2 : adiantada && ferias ? ferias.data : decimo.datas.parcela1 },
      { tipo: 'bonus', nome: bN || (bTipo === 'plr' ? 'PLR' : 'Bônus'), campo: 'liqBonus', valor: bonusLiquido, data: new Date(ano, mes, Math.min(bDia || 1, diasNoMes(ano, mes))) },
    ];
    const salario = arredondar(proventos - descontos - v13 - (ferias?.liquido || 0) - bonusLiquido);
    partes.unshift({ tipo: 'salario', nome: 'Salário', campo: 'liqSalario', valor: salario, data: dataSalario });
    for (const p of partes) {
      const calc = p.campo === 'valeCredito' ? calculado.valeCredito ?? 0 : p.valor;
      const valor = manual[p.campo] ?? p.valor;
      if (valor <= 0.005 && p.tipo !== 'salario') continue;
      if (p.tipo === 'salario' && !(sB + comissao > 0)) continue;
      recebimentos.push({ ...p, valor, calculado: calc, editado: manual[p.campo] !== undefined });
      if (p.campo === 'valeCredito') { valeCredito = valor; continue; }
      const dif = arredondar(valor - p.valor);
      if (!dif) continue;
      // A diferença vira uma linha, para o recibo fechar com o que caiu.
      linhas.push({ id: `dif-${p.campo}`, rotulo: `Acerto do valor de ${p.nome}`, tipo: dif > 0 ? 'provento' : 'desconto', valor: Math.abs(dif), grupo: p.tipo === 'salario' ? 'outros' : p.tipo, editado: true });
      if (p.tipo === 'decimo') v13 = valor;
    }
    proventos = soma('provento'); descontos = soma('desconto');
    impostos = arredondar(inss + irrf + irrfPLR + inss13 + irrf13 + (ferias ? ferias.inss + ferias.irrf : 0));
    fgts = arredondar((base + comFerias.base + v13P1 + v13P2) * 0.08);
  }
  recebimentos.sort((a, b) => a.data - b.data);
  const liquido = arredondar(proventos - descontos);
  const quanto = (tipo) => recebimentos.find((r) => r.tipo === tipo)?.valor || 0;

  const simulacao = {
    ano, mes,
    valeAdiantamento: clt ? valeCredito : 0,
    valeDescontado: vale,
    valor13: quanto('decimo') || v13,
    diaValeStr: dataBR(dataVale), salarioLiquido: liquido, diaSalarioStr: dataBR(dataSalario),
    bruto: sB, horasMensais: hM, convMed: cM, convOdo: cO, fretadoPct: fP,
    ext50: he50, ext100: he100, bonusNome: bN, bonusVal: bV,
    ...Object.fromEntries(desc.flatMap((d, i) => [[`descNome${i + 1}`, d.nome], [`descVal${i + 1}`, d.valor]])),
    despesasPJ: dPJ,
  };

  return {
    clt, linhas, proventos, descontos, liquido, vale, valeCredito, tem13, decimo, ferias, recebimentos, det, impostos, fgts, calculado,
    liquido13: quanto('decimo'), liquidoFerias: quanto('ferias'), liquidoSalario: quanto('salario'),
    datas: { vale: dataVale, salario: dataSalario, motivoVale: clt ? motivoDoVale(ano, mes, cidade, perfil) : null },
    simulacao, salvo: !!salvos[chaveMesBarra(ano, mes)],
  };
}

/** Dias de férias (com os vendidos) já marcados no ano, sem contar o mês `menos`. */
export function feriasNoAno(configHolerite = {}, ano, menos = -1) {
  let total = 0;
  for (let mes = 0; mes < 12; mes++) {
    const h = configHolerite[chaveMesBarra(ano, mes)];
    if (h?.temFerias && mes !== menos) total += (parseInt(h.diasFerias, 10) || 30) + (parseInt(h.feriasVendidos, 10) || 0);
  }
  return total;
}

/** Devolve os novos configHolerite e saldoBaseMensal (cópias) com o mês salvo. */
export function salvarProjecao(calc, e, { perfil = {}, configHolerite = {}, saldoBaseMensal = {} }, ano, mes) {
  const sim = { ...calc.simulacao };
  const pj = perfil.regime === 'PJ';
  const ant = mesAnterior(ano, mes);
  const sobraAnt = diasDeFerias(configHolerite[chaveMesBarra(ant.ano, ant.mes)], ant.ano, ant.mes).sobra;
  if (e.ferias?.ativa && !pj) {
    Object.assign(sim, camposDeFerias(e.ferias), { brutoFerias: sim.bruto });
    const d = diasDeFerias(sim, ano, mes);
    sim.diasTrabalhadosNoMes = Math.max(0, 30 - d.comercial - sobraAnt);
    sim.spilloverDias = d.sobra;
  } else {
    sim.temFerias = false;
    sim.diasTrabalhadosNoMes = 30 - sobraAnt;
    sim.spilloverDias = 0;
  }
  // Campos do Norte: só entram quando usados (o app antigo ignora).
  if (paraNumero(e.pensao) > 0) sim.pensao = paraNumero(e.pensao);
  if (!pj) for (const k of ['ext3', 'faltas', 'faltasSemanas', 'atrasos']) if (paraNumero(e[k]) > 0) sim[k] = paraNumero(e[k]);
  if (!pj && Math.abs(paraNumero(e.comissao) - comissaoPadrao(perfil)) > 0.004) sim.comissao = paraNumero(e.comissao);
  if (e.bonusTipo && e.bonusTipo !== 'salario') sim.bonusTipo = e.bonusTipo;
  if (e.bonusDia > 0) sim.bonusDia = e.bonusDia;
  if (!pj && Object.keys(e.manual || {}).length) sim.manual = { ...e.manual };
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

/** Voltar o mês ao padrão do Perfil: tira a projeção e o saldo base dele. */
export function zerarProjecao({ configHolerite = {}, saldoBaseMensal = {} }, ano, mes) {
  const chave = chaveMesBarra(ano, mes);
  const sem = ({ [chave]: _fora, ...resto }) => resto;
  return { configHolerite: sem(configHolerite), saldoBaseMensal: sem(saldoBaseMensal) };
}

/**
 * Refaz as projeções já salvas de (ano, mes) em diante, depois de mudar algo que
 * vale para todas (salário, vale, descontos fixos): os totais gravados, que o app
 * antigo lê, acompanham o cálculo. Devolve { configHolerite, saldoBaseMensal }.
 */
export function recalcularSalvos(dados, ano, mes) {
  const { configHolerite = {}, saldoBaseMensal = {} } = dados;
  let ctx = { ...dados, configHolerite, saldoBaseMensal };
  const meses = Object.keys(configHolerite).filter((k) => configHolerite[k]?.bruto !== undefined)
    .map((k) => { const [m, a] = k.split('/').map(Number); return a * 12 + m - 1; })
    .filter((k) => k >= ano * 12 + mes).sort((a, b) => a - b);
  for (const k of meses) {
    const a = Math.floor(k / 12), m = k % 12;
    const e = entradaDoMes(ctx, a, m);
    ctx = { ...ctx, ...salvarProjecao(calcularFolha(e, ctx, a, m), e, ctx, a, m) };
  }
  return { configHolerite: ctx.configHolerite, saldoBaseMensal: ctx.saldoBaseMensal };
}

/**
 * O que cai na conta por causa dos holerites do mês, na ordem das datas.
 * Férias pagas no fim do mês anterior aparecem no mês em que caem. Devolve
 * [] sem salário no Perfil ou para o PJ que recebe em dias variados. Projeção salva só com totais (sem o bruto) usa os totais.
 */
export function recebimentosCalculados(dados, ano, mes) {
  dados = dadosEm(dados, ano, mes);
  const { perfil = {}, configHolerite = {}, saldoBaseMensal = {} } = dados;
  if (recebeVariado(perfil)) return [];
  const doHolerite = (a, m) => {
    if (!trabalhavaEm(perfil, a, m)) return [];
    const chave = chaveMesBarra(a, m);
    const cfg = configHolerite[chave];
    const sb = saldoBaseMensal[chave];
    if (cfg ? cfg.bruto === undefined : sb) {
      const total = parseFloat((cfg ? cfg.salarioLiquido : sb.salario) || 0);
      const d13 = parseFloat((cfg || sb).valor13 || 0);
      const vale = perfil.temVale === 'Não' ? 0 : parseFloat((cfg ? cfg.valeAdiantamento : sb.vale) || 0);
      return [
        { tipo: 'salario', nome: 'Salário', valor: arredondar(total - d13), data: dataDoSalario(perfil, a, m) },
        { tipo: 'vale', nome: 'Vale', valor: arredondar(vale), data: dataDoVale(perfil, a, m) },
        { tipo: 'decimo', nome: '13º salário', valor: arredondar(d13), data: ultimoDiaDeBanco(new Date(a, m, m === 11 ? 20 : 30), perfil.cidade) },
      ].filter((r) => r.valor > 0.005).map((r) => ({ ...r, calculado: r.valor, editado: false }));
    }
    const e = entradaDoMes(dados, a, m);
    return e.bruto > 0 || e.comissao > 0 ? calcularFolha(e, dados, a, m).recebimentos : [];
  };
  const prox = mesSeguinte(ano, mes);
  const cai = (r) => r.data.getFullYear() === ano && r.data.getMonth() === mes;
  const seguinte = configHolerite[chaveMesBarra(prox.ano, prox.mes)]?.temFerias ? doHolerite(prox.ano, prox.mes).filter(cai).map((r) => ({ ...r, holerite: prox })) : [];
  return [...doHolerite(ano, mes).filter(cai).map((r) => ({ ...r, holerite: { ano, mes } })), ...seguinte].sort((a, b) => a.data - b.data);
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
    if (ctx.configHolerite?.[chaveMesBarra(ano, mes)]?.bruto === undefined) continue;
    const e = entradaDoMes(ctx, ano, mes);
    ctx = { ...ctx, ...salvarProjecao(calcularFolha(e, ctx, ano, mes), e, ctx, ano, mes) };
    meses.push(mes);
  }
  const campos = { decimoTerceiro };
  if (meses.length) { campos.configHolerite = ctx.configHolerite; campos.saldoBaseMensal = ctx.saldoBaseMensal; }
  return { campos, meses };
}
