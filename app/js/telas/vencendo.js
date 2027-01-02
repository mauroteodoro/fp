// Contas vencendo ou atrasadas: quantas são e o número no ícone do app (a lista é o "Fique de olho"). Regras em motor/vencimentos.js.
import { aVencer } from '../motor/vencimentos.js';

export const ANTECEDENCIA = 'norte:avisar';
const IGNORADOS = 'norte:avisos-ignorados';
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };

export const avisosIgnorados = () => ler(IGNORADOS, []);
export const diasDeAviso = () => ler(ANTECEDENCIA, 3);
export const contasDaVez = (dados, hoje = new Date()) => aVencer(dados, hoje, { antes: diasDeAviso(), ignorados: ler(IGNORADOS, []) });

/** O número no ícone, quando o iPhone deixa (precisa da permissão de avisos). */
export function numeroNoIcone(dados, extra = 0) {
  if (!navigator.setAppBadge || globalThis.Notification?.permission !== 'granted') return;
  const n = contasDaVez(dados).length + extra;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge?.())?.catch?.(() => {});
}
