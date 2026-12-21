// 13º salário do ano, com as duas parcelas e a média de horas extras separadas.
// Sem nada configurado, dá exatamente o que o app antigo calcula: metade do
// bruto em novembro, sem desconto, e a outra metade em dezembro, com o INSS e o
// IRRF do 13º inteiro. O que o Norte acrescenta (campo `decimoTerceiro[ano]`):
// - média de horas extras: horas extras de janeiro a novembro ÷ 11 (regra do
//   salário variável no 13º), pagas pelo valor da hora de agora, mais o DSR; ou o
//   valor em reais que vem no holerite;
// - meses trabalhados no ano (avos);
// - valor que já veio na 1ª parcela: a 2ª é o total menos ele.

import { calcularINSS, calcularIRRF } from './impostos.js';
import { calendarioDoMes, feriados, CIDADE_PADRAO } from './calendario.js';
import { chaveMesBarra, dataISO } from './datas.js';
import { paraNumero } from './dinheiro.js';

/** Horas extras das projeções salvas; o holerite de um mês paga as horas do mês anterior. */
function horasSalvas(configHolerite, ano, mes) {
  const h = configHolerite?.[chaveMesBarra(ano, mes)];
  return { salvo: !!h, ext50: paraNumero(h?.ext50), ext100: paraNumero(h?.ext100) };
}

const resumir = (meses, divisor) => {
  const soma = (k) => meses.reduce((s, m) => s + m[k], 0);
  return {
    meses, divisor,
    comHoras: meses.filter((m) => m.ext50 || m.ext100).length,
    media50: soma('ext50') / divisor,
    media100: soma('ext100') / divisor,
  };
};

/** Meses trabalhados, de 1 a 12 (vazio = ano inteiro). */
export const avosDe = (v) => Math.min(12, Math.max(1, parseInt(v, 10) || 12));

/** Média do 13º: horas feitas de janeiro a novembro (holerites de fevereiro a dezembro). */
export function mediaDoAno(configHolerite, ano, avos = 12) {
  const meses = Array.from({ length: 11 }, (_, m) => ({ ano, mes: m, ...horasSalvas(configHolerite, ano, m + 1) }));
  return resumir(meses, avos >= 12 ? 11 : Math.max(1, avos - 1));
}

/** Média das férias: horas dos 12 holerites antes do mês das férias. */
export function mediaDasFerias(configHolerite, ano, mes) {
  const meses = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(ano, mes - 12 + i, 1);
    return { ano: d.getFullYear(), mes: d.getMonth(), ...horasSalvas(configHolerite, d.getFullYear(), d.getMonth()) };
  });
  return resumir(meses, 12);
}

/**
 * Valor mensal da média de horas extras. `m` = { media50, media100, mediaValor }:
 * com `mediaValor` (em reais, já com DSR) as horas não contam. O DSR usa a
 * proporção de descanso por dia útil dos `meses` dados.
 */
export function valorDaMedia(m, { bruto, horas }, meses, cidade = CIDADE_PADRAO) {
  const direto = paraNumero(m?.mediaValor);
  if (direto > 0) return { horas: 0, dsr: 0, total: direto, direto: true };
  const vH = paraNumero(bruto) / (paraNumero(horas) || 220);
  const valor = vH * 1.5 * paraNumero(m?.media50) + vH * 2 * paraNumero(m?.media100);
  if (!(valor > 0)) return { horas: 0, dsr: 0, total: 0, direto: false };
  let uteis = 0, descanso = 0;
  for (const x of meses) { const c = calendarioDoMes(x.ano, x.mes, cidade); uteis += c.uteis; descanso += c.dsr; }
  const dsr = uteis > 0 ? (valor / uteis) * descanso : 0;
  return { horas: valor, dsr, total: valor + dsr, direto: false };
}

/** Último dia de banco até `dia` (prazo que cai em sábado, domingo ou feriado é antecipado). */
function prazo(ano, mes, dia, cidade) {
  const lista = feriados(ano, cidade).map((f) => f.data);
  let d = new Date(ano, mes, dia);
  while (d.getDay() === 0 || d.getDay() === 6 || lista.includes(dataISO(d))) d = new Date(ano, mes, d.getDate() - 1);
  return d;
}

/**
 * O 13º do ano a partir do bruto e da jornada. `parcela1Salva` é o que a
 * projeção de novembro já registrou (só interessa em dezembro).
 */
export function calcularDecimo({ bruto, horas }, params, { perfil = {}, parcela1Salva = 0 }, ano) {
  const cidade = perfil.cidade || CIDADE_PADRAO;
  const p = params || {};
  const avos = avosDe(p.avos);
  const prop = (v) => (avos === 12 ? v : (v * avos) / 12);
  const media = valorDaMedia(p, { bruto, horas }, Array.from({ length: 11 }, (_, mes) => ({ ano, mes })), cidade);
  const total = prop(bruto + media.total);
  const informada = paraNumero(p.parcela1);
  const jaPaga = informada > 0 ? informada : paraNumero(parcela1Salva);
  const parcela1 = jaPaga > 0 ? Math.min(jaPaga, total) : total / 2;
  const parcela2 = total - parcela1;
  const inss = calcularINSS(total);
  const irrf = calcularIRRF(total, perfil.dependentes);
  return {
    ano, avos, media,
    salario: prop(bruto), mediaNoTotal: prop(media.total),
    total, parcela1, parcela2, inss, irrf,
    parcela2Liquida: parcela2 - inss - irrf,
    liquido: total - inss - irrf,
    origemParcela1: informada > 0 ? 'informada' : jaPaga > 0 ? 'novembro' : 'metade',
    datas: { parcela1: prazo(ano, 10, 30, cidade), parcela2: prazo(ano, 11, 20, cidade) },
  };
}

/** Limpa o que a tela digitou. Tudo no padrão devolve null (volta ao cálculo simples). */
export function limparParametros({ avos, media50, media100, mediaValor, parcela1 }) {
  const r = {};
  if (avosDe(avos) !== 12) r.avos = avosDe(avos);
  for (const [k, v] of Object.entries({ media50, media100, mediaValor, parcela1 })) if (paraNumero(v) > 0) r[k] = paraNumero(v);
  return Object.keys(r).length ? r : null;
}
