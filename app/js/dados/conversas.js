// As conversas com o assistente, para a pessoa rever e continuar. Ficam só neste
// aparelho, separadas por conta; não vão para o servidor.
import * as motor from '../motor/conversas.js';

const INICIO = 'norte:conversas:';
const chave = (uid) => `${INICIO}${uid || ''}`;

export function conversas(uid) {
  try { const l = JSON.parse(localStorage.getItem(chave(uid)) || '[]'); return Array.isArray(l) ? l.filter((c) => c?.id && Array.isArray(c.falas)) : []; } catch { return []; }
}

function gravar(uid, lista) {
  // sem espaço no aparelho: abre mão das mais antigas
  for (let l = lista; ; l = l.slice(0, Math.floor(l.length / 2))) {
    try { if (l.length) localStorage.setItem(chave(uid), JSON.stringify(l)); else localStorage.removeItem(chave(uid)); return; } catch { if (!l.length) return; }
  }
}

export const guardarConversa = (uid, conversa) => gravar(uid, motor.guardarConversa(conversas(uid), conversa));
export const apagarConversa = (uid, id) => gravar(uid, conversas(uid).filter((c) => c.id !== id));
export const apagarConversas = (uid) => gravar(uid, []);
/** Saiu da conta: nenhuma conversa fica no aparelho. */
export const esquecerConversas = () => { try { Object.keys(localStorage).filter((k) => k.startsWith(INICIO)).forEach((k) => localStorage.removeItem(k)); } catch { /* sem armazenamento */ } };
