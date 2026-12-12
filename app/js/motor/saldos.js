// Saldos das contas. Portado de js/core/utils.js.
// Regra decidida pelo Mauro: cada mês pago de uma despesa fixa (recorrente)
// movimenta o saldo uma vez (pagamentos["AAAAMM"]).

import { paraNumero, arredondar } from './dinheiro.js';
import { chaveMesCompacta } from './datas.js';

export const CONTA_PADRAO = 'c_padrao';

export const ehReceita = (l) => l.tipo === 'Receita' || l.natureza === 'Receita';

/**
 * Recorrentes antigos guardavam o 1º mês pago em `pago`. Devolve uma cópia com
 * esse pagamento no mapa por mês. Não altera o objeto recebido nem o Firebase.
 */
export function normalizarRecorrenteLegado(l) {
  if (!l || !l.isRecorrente || !l.pago) return l;
  const copia = { ...l, pagamentos: { ...(l.pagamentos || {}) } };
  const p = (l.vencimentoOriginal || '').split('/');
  if (p.length === 3) {
    const chave = `${p[2]}${p[1].padStart(2, '0')}`;
    if (copia.pagamentos[chave] === undefined) copia.pagamentos[chave] = l.dataPagamento || true;
  }
  copia.pago = false;
  copia.dataPagamento = null;
  return copia;
}

/** Pago no mês (`mes` 0–11)? Para não recorrentes o mês não importa. */
export function estaPagoNoMes(l, ano, mes) {
  if (l.isRecorrente) return !!(l.pagamentos && l.pagamentos[chaveMesCompacta(ano, mes)]);
  return !!l.pago;
}

/** Quanto o lançamento já movimentou a conta, com sinal. */
export function valorEfetivado(l) {
  const valor = paraNumero(l.valor);
  const vezes = l.isRecorrente
    ? Object.values(l.pagamentos || {}).filter(Boolean).length
    : (l.pago ? 1 : 0);
  if (!vezes) return 0;
  return (ehReceita(l) ? valor : -valor) * vezes;
}

/** Saldo real da conta: saldo inicial + tudo que já foi efetivado nela. */
export function saldoDaConta(conta, lancamentos) {
  let saldo = paraNumero(conta?.saldoInicial);
  for (const l of lancamentos) {
    if ((l.contaId || CONTA_PADRAO) === conta.id) saldo += valorEfetivado(l);
  }
  return arredondar(saldo);
}

/** Soma dos saldos de todas as contas. */
export function saldoTotal(contas, lancamentos) {
  return arredondar(contas.reduce((s, c) => s + saldoDaConta(c, lancamentos), 0));
}
