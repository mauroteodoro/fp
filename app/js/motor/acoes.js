// Ações que mudam lançamentos, como funções puras: recebem os documentos como
// estão no Firebase e devolvem as novas versões, no MESMO formato que o app
// atual grava. Quem grava é app/js/dados/gravacao.js.
// Portado de window.togglePago (js/features/lancamento-tipo.js).

const dois = (n) => String(n).padStart(2, '0');

/** "12/12/2026 às 10:05", o carimbo que o app atual usa em pagamentos. */
export const carimboAgora = (d = new Date()) =>
  `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;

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
  if (item.pago && !item.dataEfetivacao) item.dataEfetivacao = item.vencimento;
  return [item];
}
