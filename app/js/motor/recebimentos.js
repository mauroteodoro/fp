// Entradas do mês que vêm do simulador (salário, vale, férias, 13º, bônus), sem
// ninguém lançar nada, e os saldos de cada uma ("períodos").
//
// Uma entrada calculada não pode somar com o mesmo dinheiro lançado à mão. Então
// cada receita do mês é comparada com elas: se for a mesma (campo `recebimento`,
// nome parecido, ou valor e data quase iguais), vale a lançada e a calculada sai.
// `recebimento: 'outro'` num lançamento diz que ele não é o salário da pessoa.
// Em `recebimentos["MM/AAAA"][tipo]` fica a data do que caiu sem lançamento
// (a pessoa disse que o saldo da conta já inclui).

import { paraNumero, arredondar } from './dinheiro.js';
import { chaveMesBarra, lerDataBR } from './datas.js';
import { lancamentosDoMes, contaComoDespesa } from './mes.js';
import { ehReceita, estaPagoNoMes } from './saldos.js';
import { recebimentosCalculados } from './holerite.js';
import { origemDoLancamento } from './calendario.js';
import { percentualDoVale, recebeVariado, mediaDoPJ } from './trabalho.js';
import { dadosEm, perfilEm } from './fases.js';

/** Nome de cada saldo; é o que fica no campo `origem` dos gastos. */
export const SALDOS = { salario: 'Salário', vale: 'Vale', ferias: 'Férias', decimo: '13º', bonus: 'Bônus' };
export const EXTRAS = ['ferias', 'decimo', 'bonus'];

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Que recebimento o texto parece ser, ou null. */
export function tipoPeloTexto(texto) {
  const t = semAcento(texto);
  if (/decimo terceiro|(^|\D)13\s?(º|o|°|ro)?\s*(salario|parcela|$)|(^|\D)13\s?[º°]/.test(t)) return 'decimo';
  if (/\bferias\b/.test(t)) return 'ferias';
  if (/\badiantamento\b|\bvale\b(?![\s-]*(refeicao|alimentacao|transporte|combustivel|presente|gas|cultura|compra))/.test(t)) return 'vale';
  if (/\b(bonus|plr|ppr|premiacao)\b|participacao nos lucros/.test(t)) return 'bonus';
  if (/\b(salario|holerite|contracheque)\b/.test(t)) return 'salario';
  return null;
}

const dias = (a, b) => Math.abs(a - b) / 864e5;

/**
 * Entradas calculadas do mês com o que já aconteceu com cada uma:
 * { ...recebimento, chave, lancados: [lançamentos], recebido, marcado }.
 * Em `ids` vão os lançamentos que são uma delas.
 */
export function entradasDoTrabalho(dados, ano, mes) {
  dados = dadosEm(dados, ano, mes);
  const calculadas = recebimentosCalculados(dados, ano, mes).map((r) => ({ ...r, chave: `${r.tipo}`, lancados: [] }));
  const receitas = lancamentosDoMes(dados.lancamentos || [], ano, mes)
    .filter((l) => ehReceita(l) && !l.isAjuste && !l.isTransferencia && l.recebimento !== 'outro');
  const livres = [];
  const candidatos = new Map();
  for (const l of receitas) {
    // no PJ, uma entrada chamada "Faturamento" é a mesma que o simulador já conta
    const tipo = l.recebimento || (dados.perfil?.regime === 'PJ' && /\bfaturamento\b/.test(semAcento(l.descricao)) ? 'salario' : null) || tipoPeloTexto(l.descricao) || tipoPeloTexto(l.subcategoria) || tipoPeloTexto(l.categoria);
    const r = calculadas.find((x) => x.tipo === tipo);
    if (r) candidatos.set(r, [...(candidatos.get(r) || []), l]); else if (!tipo) livres.push(l);
  }
  for (const [r, lista] of candidatos) {
    const certos = lista.filter((l) => l.recebimento);
    const soma = lista.reduce((s, l) => s + paraNumero(l.valor), 0);
    // Dois lançamentos só são o mesmo salário se juntos dão o valor dele (salário em
    // duas partes); senão, fica o mais próximo (o outro pode ser de outra pessoa).
    if (certos.length) r.lancados = certos;
    else if (lista.length === 1 || soma <= r.valor * 1.15) r.lancados = lista;
    else r.lancados = [[...lista].sort((a, b) => Math.abs(paraNumero(a.valor) - r.valor) - Math.abs(paraNumero(b.valor) - r.valor))[0]];
  }
  for (const r of calculadas) {
    if (r.lancados.length) continue;
    const i = livres.findIndex((l) => Math.abs(paraNumero(l.valor) - r.valor) <= r.valor * 0.02 && dias(lerDataBR(l.vencimento) || 0, r.data) <= 6);
    if (i >= 0) r.lancados = livres.splice(i, 1);
  }
  const marcados = dados.recebimentos?.[chaveMesBarra(ano, mes)] || {};
  const lista = calculadas.map((r) => {
    const lancado = r.lancados.length > 0;
    return {
      ...r,
      previsto: r.valor,
      data: (lancado && lerDataBR(r.lancados[0].vencimento)) || r.data,
      valor: lancado ? arredondar(r.lancados.reduce((s, l) => s + paraNumero(l.valor), 0)) : r.valor,
      marcado: marcados[r.tipo] || null,
      recebido: lancado ? r.lancados.every((l) => estaPagoNoMes(l, ano, mes)) : !!marcados[r.tipo],
    };
  });
  return { lista, ids: new Set(lista.flatMap((r) => r.lancados.map((l) => String(l.id)))) };
}

/** O que o PJ de dias variados lançou como recebimento no mês, no formato das entradas acima. */
export function recebimentosLancados(dados, ano, mes) {
  return lancamentosDoMes(dados.lancamentos || [], ano, mes)
    .filter((l) => ehReceita(l) && !l.isAjuste && (!l.isTransferencia || l.isTerceiro))
    .map((l) => ({ tipo: 'salario', chave: String(l.id), nome: l.descricao || 'Recebimento', valor: paraNumero(l.valor), previsto: paraNumero(l.valor), data: lerDataBR(l.vencimento || l.dataLancamento), lancados: [l], marcado: null, recebido: estaPagoNoMes(l, ano, mes) }))
    .sort((a, b) => (a.data || 0) - (b.data || 0));
}

/** As que ainda não têm lançamento, no formato do extrato. */
export function previstasDoMes(dados, ano, mes, hoje = new Date()) {
  const lista = entradasDoTrabalho(dados, ano, mes).lista.filter((r) => !r.lancados.length);
  // PJ de ganho variado: nos meses à frente, o que falta para a média entra como previsão
  const media = ano * 12 + mes > hoje.getFullYear() * 12 + hoje.getMonth() ? mediaDoPJ(perfilEm(dados.perfil || {}, ano, mes)) : 0;
  const falta = media > 0 ? arredondar(media - recebimentosLancados(dados, ano, mes).reduce((s, r) => s + r.valor, 0)) : 0;
  if (falta > 0.005) lista.push({ tipo: 'media', nome: 'Previsão pela sua média', valor: falta, data: new Date(ano, mes + 1, 0), recebido: false, lancados: [] });
  return lista;
}

/** Marca (ou desmarca) que caiu, sem criar lançamento. Devolve o campo inteiro. */
export function marcarRecebido(recebimentos = {}, ano, mes, tipo, dataTexto) {
  const chave = chaveMesBarra(ano, mes);
  const doMes = { ...(recebimentos[chave] || {}) };
  if (dataTexto) doMes[tipo] = dataTexto; else delete doMes[tipo];
  const novo = { ...recebimentos, [chave]: doMes };
  if (!Object.keys(doMes).length) delete novo[chave];
  return novo;
}

/**
 * Quanto sobra ou falta em cada dinheiro do mês. Salário e vale aparecem sempre
 * (vale só para quem recebe); férias, 13º e bônus só no mês em que o dinheiro cai.
 * `guardado` é o que a pessoa disse que já separou deste dinheiro (metas e
 * cofrinhos), então não é sobra para gastar.
 * Cada um: { tipo, nome, data, valor, extras, guardado, gasto, pago, aPagar, saldo, itens, entradas }.
 */
export function saldosDoMes(dados, ano, mes) {
  dados = dadosEm(dados, ano, mes);
  const { perfil = {} } = dados;
  const variado = recebeVariado(perfil);
  const { lista, ids } = variado ? { lista: recebimentosLancados(dados, ano, mes), ids: new Set() } : entradasDoTrabalho(dados, ano, mes);
  if (variado) for (const r of lista) ids.add(String(r.lancados[0].id));
  const comVale = percentualDoVale(perfil) > 0;
  const doMes = lancamentosDoMes(dados.lancamentos || [], ano, mes);
  const saldos = new Map();
  const abrir = (tipo, r) => {
    if (!saldos.has(tipo)) saldos.set(tipo, { tipo, nome: SALDOS[tipo], data: r?.data || null, valor: 0, extras: 0, guardado: 0, gasto: 0, pago: 0, itens: [], entradas: [] });
    return saldos.get(tipo);
  };
  if (lista.length || (variado && doMes.some(contaComoDespesa))) { abrir('salario'); if (comVale) abrir('vale'); }
  for (const r of lista) {
    const s = abrir(r.tipo, r);
    s.data ||= r.data;
    s.valor += r.valor;
    s.entradas.push(r);
  }
  if (!saldos.size) return [];
  if (variado) saldos.get('salario').data = (lista.find((r) => !r.recebido) || lista.at(-1))?.data || null; // o próximo a cair

  const guardados = dados.recebimentos?.[chaveMesBarra(ano, mes)]?.guardado || {};
  for (const s of saldos.values()) s.guardado = paraNumero(guardados[s.tipo]);

  const tipoDaOrigem = (l) => {
    const achado = Object.keys(SALDOS).find((t) => SALDOS[t] === l.origem);
    if (achado && saldos.has(achado)) return achado;
    const auto = origemDoLancamento(l.vencimento || l.vencimentoOriginal || l.dataLancamento, perfil, l.natureza || l.tipo);
    return auto === 'Vale' && saldos.has('vale') ? 'vale' : 'salario';
  };
  for (const l of doMes) {
    const v = paraNumero(l.valor);
    if (l.isAjuste) {
      // Ajuste feito no app antigo direto no saldo do salário ou do vale.
      const t = l.alvoAjuste === 'Vale' && saldos.has('vale') ? 'vale' : ['Vale', 'Salário'].includes(l.alvoAjuste) ? 'salario' : null;
      if (t) saldos.get(t).extras += ehReceita(l) ? v : -v;
    } else if (contaComoDespesa(l)) {
      const s = saldos.get(tipoDaOrigem(l));
      s.gasto += v;
      const pago = estaPagoNoMes(l, ano, mes);
      if (pago) s.pago += v;
      s.itens.push({ id: l.id, descricao: l.descricao || 'Sem descrição', valor: v, vencimento: l.vencimento || l.dataLancamento, pago, receita: false });
    } else if (ehReceita(l) && l.compoeResumo && !ids.has(String(l.id)) && (!l.isTransferencia || l.isTerceiro)) {
      const s = saldos.get(tipoDaOrigem(l));
      s.extras += v;
      s.itens.push({ id: l.id, descricao: l.descricao || 'Sem descrição', valor: v, vencimento: l.vencimento || l.dataLancamento, pago: estaPagoNoMes(l, ano, mes), receita: true });
    }
  }
  const ordem = Object.keys(SALDOS);
  return [...saldos.values()].sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo)).map((s) => ({
    ...s,
    nome: s.tipo === 'salario' && perfil.regime === 'PJ' ? 'Faturamento' : s.nome,
    valor: arredondar(s.valor), guardado: arredondar(s.guardado), extras: arredondar(s.extras), gasto: arredondar(s.gasto), pago: arredondar(s.pago),
    aPagar: arredondar(s.gasto - s.pago),
    saldo: arredondar(s.valor + s.extras - s.guardado - s.gasto),
    itens: s.itens.sort((a, b) => (lerDataBR(a.vencimento) || 0) - (lerDataBR(b.vencimento) || 0)),
  }));
}

/** Guarda (ou tira, com 0) quanto deste dinheiro já foi separado. Devolve o campo inteiro. */
export function marcarGuardado(recebimentos = {}, ano, mes, tipo, valor) {
  const chave = chaveMesBarra(ano, mes);
  const doMes = { ...(recebimentos[chave] || {}) };
  const guardado = { ...(doMes.guardado || {}) };
  if (valor > 0) guardado[tipo] = arredondar(valor); else delete guardado[tipo];
  if (Object.keys(guardado).length) doMes.guardado = guardado; else delete doMes.guardado;
  const novo = { ...recebimentos, [chave]: doMes };
  if (!Object.keys(doMes).length) delete novo[chave];
  return novo;
}

/** De onde um gasto que vence no mês pode sair: ['Salário', 'Vale', '13º'…]. */
export const origensDoMes = (dados, ano, mes) => saldosDoMes(dados, ano, mes).map((s) => SALDOS[s.tipo]);
