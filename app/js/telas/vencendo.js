// Contas vencendo ou atrasadas: quantas são e o número no ícone do app (a lista é o "Fique de olho"). Regras em motor/vencimentos.js.
import { aVencer } from '../motor/vencimentos.js';
import { numeroPedido } from '../dados/numero.js';

export const ANTECEDENCIA = 'norte:avisar';
const CONTAS_NO_NUMERO = 'norte:contas-no-numero';
const IGNORADOS = 'norte:avisos-ignorados';
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };

export const avisosIgnorados = () => ler(IGNORADOS, []);
export const diasDeAviso = () => ler(ANTECEDENCIA, 3);
const contasDaVez = (dados, hoje = new Date()) => aVencer(dados, hoje, { antes: diasDeAviso(), ignorados: ler(IGNORADOS, []) });

/** Somar as contas a pagar ao número do ícone é uma escolha à parte, em Ajustes: sem ela, o número é só o que falta confirmar. */
export const contasNoNumero = () => ler(CONTAS_NO_NUMERO, 0) === 1;
export const porContasNoNumero = (sim) => localStorage.setItem(CONTAS_NO_NUMERO, sim ? '1' : '0');

/** O número no ícone, quando o iPhone deixa (precisa da permissão de avisos). `movimentos`: os do banco que faltam confirmar. */
export function numeroNoIcone(dados, movimentos) {
  if (!navigator.setAppBadge || globalThis.Notification?.permission !== 'granted') return;
  const n = (numeroPedido() ? movimentos : 0) + (contasNoNumero() ? contasDaVez(dados).length : 0);
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge?.())?.catch?.(() => {});
}
