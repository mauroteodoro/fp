// 13º salário do ano, com as duas parcelas e a média de horas extras separadas.
// Sem nada configurado, dá exatamente o que o app antigo calcula: metade do
// bruto em novembro, sem desconto, e a outra metade em dezembro, com o INSS e o
// IRRF do 13º inteiro. O que o Norte acrescenta (campo `decimoTerceiro[ano]`):
// - média de horas extras: horas extras de janeiro a novembro ÷ 11 (regra do
//   salário variável no 13º), pagas pelo valor da hora de agora, mais o DSR; ou o
//   valor em reais que vem no holerite;
// - meses trabalhados no ano (avos);
// - dia em que cada parcela cai (`dia1`, `dia2`), se não for o último prazo;
// - valor que já veio na 1ª parcela: a 2ª é o total menos ele.

import { detalharINSS, detalharIRRF } from './impostos.js';
import { calendarioDoMes, ultimoDiaDeBanco, CIDADE_PADRAO } from './calendario.js';
import { faixasExtra, descansoPorSexto, comissaoPadrao, admissaoDe } from './trabalho.js';
import { chaveMesBarra } from './datas.js';
import { paraNumero, arredondar } from './dinheiro.js';

/** O que variou no mês trabalhado (ano, mes): está no holerite do mês seguinte, que o paga. */
function doMes(configHolerite, perfil, ano, mes) {
  const d = new Date(ano, mes, 1), paga = new Date(ano, mes + 1, 1);
  const h = configHolerite?.[chaveMesBarra(paga.getFullYear(), paga.getMonth())];
  return {
    ano: d.getFullYear(), mes: d.getMonth(), salvo: !!h,
    ext50: paraNumero(h?.ext50), ext100: paraNumero(h?.ext100), ext3: paraNumero(h?.ext3),
    comissao: paraNumero(h?.comissao ?? comissaoPadrao(perfil)),
  };
}

const resumir = (meses, divisor) => {
  const soma = (k) => meses.reduce((s, m) => s + m[k], 0);
  return {
    meses, divisor,
    comHoras: meses.filter((m) => m.ext50 || m.ext100 || m.ext3).length,
    semRegistro: meses.filter((m) => !m.salvo).length,
    media50: soma('ext50') / divisor,
    media100: soma('ext100') / divisor,
    media3: soma('ext3') / divisor,
    mediaComissao: soma('comissao') / divisor,
  };
};

/** Meses trabalhados, de 1 a 12 (vazio = ano inteiro). */
export const avosDe = (v) => Math.min(12, Math.max(1, parseInt(v, 10) || 12));

/** Média do 13º: horas feitas de janeiro a novembro (holerites de fevereiro a dezembro). */
export function mediaDoAno(configHolerite, ano, avos = 12, perfil = {}) {
  const divisor = avos >= 12 ? 11 : Math.max(1, avos - 1);
  const todos = Array.from({ length: 11 }, (_, m) => doMes(configHolerite, perfil, ano, m));
  // Quem entrou no meio do ano não tem comissão nos meses de antes.
  return resumir(todos.map((m, i) => (i < 11 - divisor && !m.salvo ? { ...m, comissao: 0 } : m)), divisor);
}

/**
 * Média das férias. A lei manda usar o período aquisitivo (CLT, art. 142, § 6º): o
 * último ano completo de empresa antes da saída. Sem a data de admissão, ou sem nada
 * registrado naquele período, valem os 12 holerites antes do mês das férias.
 */
export function mediaDasFerias(configHolerite, ano, mes, perfil = {}, inicio = 1) {
  const janela = (a, m) => resumir(Array.from({ length: 12 }, (_, i) => doMes(configHolerite, perfil, a, m + i)), 12);
  const ad = admissaoDe(perfil);
  if (ad) {
    const saida = new Date(ano, mes, inicio);
    let fim = ano;
    if (new Date(fim, ad.mes, ad.dia) > saida) fim--;
    if (fim > ad.ano) {
      // O mês da admissão conta se teve a maior parte trabalhada.
      const r = janela(fim - 1, ad.mes + (ad.dia > 15 ? 1 : 0));
      if (r.meses.some((m) => m.salvo)) return { ...r, aquisitivo: true };
    }
  }
  return { ...janela(ano, mes - 13), aquisitivo: false };
}

/**
 * Valor mensal da média do que varia. `m` = { media50, media100, media3, mediaComissao,
 * mediaValor }: com `mediaValor` (em reais, já com DSR) o resto não conta. As horas valem
 * pelo preço da hora de agora (Súmula 347 do TST). O DSR segue a regra de cada um dos
 * `meses` dados e também entra na média (OJ 394 do TST, desde março de 2023).
 */
export function valorDaMedia(m, { bruto, horas, hora = paraNumero(bruto) / (paraNumero(horas) || 220) }, meses, perfil = {}) {
  const direto = paraNumero(m?.mediaValor);
  if (direto > 0) return { horas: 0, comissao: 0, dsr: 0, total: direto, direto: true };
  const extras = faixasExtra(perfil).reduce((s, f) => s + hora * (1 + f.pct / 100) * paraNumero(m?.[f.media]), 0);
  const comissao = paraNumero(m?.mediaComissao);
  const valor = extras + comissao;
  if (!(valor > 0)) return { horas: 0, comissao: 0, dsr: 0, total: 0, direto: false };
  let uteis = 0, descanso = 0;
  for (const x of meses) { 
    const c = calendarioDoMes(x.ano, x.mes, perfil.cidade || CIDADE_PADRAO);
    uteis += c.uteis; descanso += descansoPorSexto(perfil, x.ano, x.mes) ? c.uteis / 6 : c.dsr;
  }
  const dsr = uteis > 0 ? (valor / uteis) * descanso : 0;
  return { horas: extras, comissao, dsr, total: valor + dsr, direto: false };
}

/**
 * O 13º do ano a partir do bruto e da jornada. `parcela1Salva` é a 1ª parcela
 * que já foi registrada (novembro ou férias); `brutoParcela1` é o salário do
 * mês dela, se for outro; `avosPadrao` vem da data de admissão. `manual` troca o
 * INSS ou o IRRF calculado pelo valor do holerite.
 */
export function calcularDecimo({ bruto, horas, hora }, params, { perfil = {}, parcela1Salva = 0, brutoParcela1 = bruto, avosPadrao = 12, comFerias = false, manual = {}, comissao = 0 }, ano) {
  const cidade = perfil.cidade || CIDADE_PADRAO;
  const p = params || {};
  const avos = p.avos ? avosDe(p.avos) : avosPadrao;
  const prop = (v) => arredondar(avos === 12 ? v : (v * avos) / 12);
  const media = valorDaMedia({ ...p, mediaComissao: p.mediaComissao ?? comissao }, { bruto, horas, hora }, Array.from({ length: 11 }, (_, mes) => ({ ano, mes })), perfil);
  const salario = prop(bruto), mediaNoTotal = prop(media.total);
  const total = arredondar(salario + mediaNoTotal);
  const informada = paraNumero(p.parcela1);
  const jaPaga = informada > 0 ? informada : paraNumero(parcela1Salva);
  const parcela1 = arredondar(Math.min(total, jaPaga > 0 ? jaPaga : prop(brutoParcela1 + media.total) / 2));
  const parcela2 = arredondar(total - parcela1);
  const detINSS = detalharINSS(total, { ano, mes: 11 });
  const inss = manual.inss13 ?? detINSS.valor;
  const detIRRF = detalharIRRF({ rendimento: total, inss, dependentes: perfil.dependentes }, { ano, mes: 11 });
  const irrf = manual.irrf13 ?? detIRRF.valor;
  return {
    ano, avos, media, salario, mediaNoTotal, total, parcela1, parcela2, inss, irrf, detINSS, detIRRF,
    parcela2Liquida: arredondar(parcela2 - inss - irrf),
    liquido: arredondar(total - inss - irrf),
    origemParcela1: informada > 0 ? 'informada' : comFerias ? 'ferias' : jaPaga > 0 ? 'novembro' : 'metade',
    datas: { parcela1: p.dia1 ? new Date(ano, 10, Math.min(30, p.dia1)) : ultimoDiaDeBanco(new Date(ano, 10, 30), cidade), parcela2: p.dia2 ? new Date(ano, 11, Math.min(31, p.dia2)) : ultimoDiaDeBanco(new Date(ano, 11, 20), cidade) },
  };
}

/** Limpa o que a tela digitou. Tudo no padrão devolve null (volta ao cálculo simples). */
export function limparParametros({ avos, media50, media100, media3, mediaValor, mediaComissao, parcela1, dia1, dia2 }) {
  const r = {};
  if (avosDe(avos) !== 12) r.avos = avosDe(avos);
  for (const [k, v] of Object.entries({ media50, media100, media3, mediaValor, mediaComissao, parcela1, dia1, dia2 })) if (paraNumero(v) > 0) r[k] = paraNumero(v);
  return Object.keys(r).length ? r : null;
}
