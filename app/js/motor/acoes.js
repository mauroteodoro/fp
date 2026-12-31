// Ações que mudam lançamentos, como funções puras: recebem os documentos como
// estão no Firebase e devolvem as novas versões, no MESMO formato que o app
// atual grava. Quem grava é app/js/dados/gravacao.js.
// Portado de window.togglePago (js/features/lancamento-tipo.js).

import { lerDataBR, dataBR } from './datas.js';

const dois = (n) => String(n).padStart(2, '0');

/** "12/12/2026 às 10:05", o carimbo que o app atual usa em pagamentos. */
export const carimboAgora = (d = new Date()) =>
  `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;

/** O dia em que uma parcela ou mês já pago conta: o do vencimento; pago adiantado, hoje. */
export function diaDoPagamento(venc, hoje = new Date()) {
  const v = lerDataBR(venc);
  return v && v > hoje ? dataBR(hoje) : venc;
}

/**
 * Quando um lançamento foi pago, para mostrar: a data informada (ou a do vencimento, ao
 * marcar um antigo), sem a hora; o carimbo vale quando é anterior a ela. `chaveMes`
 * ("AAAAMM") é o mês da fixa.
 */
export function dataDoPagamento(l, chaveMes) {
  const carimbo = l.isRecorrente ? l.pagamentos?.[chaveMes] : l.dataPagamento;
  const marcado = typeof carimbo === 'string' ? lerDataBR(carimbo) : null;
  const informado = l.isRecorrente ? null : lerDataBR(l.dataEfetivacao);
  if (informado && (!marcado || informado <= marcado)) return dataBR(informado);
  return marcado ? dataBR(marcado) : null;
}

/** Ajustes nascem pagos e não podem ser alternados. */
export const podeAlternarPago = (doc) => !!doc && doc.subcategoria !== 'Ajuste Manual' && !doc.isAjuste;

/**
 * Marca ou desmarca como pago. `chaveMes` é "AAAAMM" (só conta para fixas).
 * Transferência entre contas próprias alterna os dois lados juntos.
 * Devolve a lista de documentos alterados (cópias); vazia se nada muda.
 */
export function alternarPago(doc, todos, chaveMes, carimbo = carimboAgora()) {
  if (!podeAlternarPago(doc)) return [];
  const item = structuredClone(doc);
  const efData = item.dataEfetivacao || item.vencimento || item.vencimentoOriginal || item.dataLancamento;

  if (item.isTransferencia) {
    const novo = !item.pago;
    const marcar = (d) => {
      d.pago = novo;
      d.dataPagamento = novo ? carimbo : null;
      if (novo && !d.dataEfetivacao) d.dataEfetivacao = efData;
      return d;
    };
    const parOriginal = item.isTerceiro ? null : todos.find((d) => d.transferenciaId === item.transferenciaId && d.id !== item.id);
    return parOriginal ? [marcar(item), marcar(structuredClone(parOriginal))] : [marcar(item)];
  }
  if (item.isRecorrente) {
    if (!item.pagamentos) item.pagamentos = {};
    if (item.pagamentos[chaveMes]) item.pagamentos[chaveMes] = false;
    else { item.pagamentos[chaveMes] = carimbo; item.dataEfetivacao = efData; }
    return [item];
  }
  item.pago = !item.pago;
  item.dataPagamento = item.pago ? carimbo : null;
  // pago antes de vencer conta no dia em que foi marcado; um antigo, no vencimento
  if (item.pago && !item.dataEfetivacao) item.dataEfetivacao = diaDoPagamento(item.vencimento, lerDataBR(carimbo) || new Date());
  return [item];
}
