// As cotações da bolsa, pelo servidor do app (servidor/bolsa.js). A última consulta
// fica no aparelho: sem rede, a tela mostra essa e diz de quando é.
import { chamar } from './ia.js';

const CHAVE = 'norte:bolsa';
const VALIDADE = 30 * 60 * 1000; // a origem muda os preços a cada 30 minutos

const vale = (x) => x && Number.isFinite(x.em) && Array.isArray(x.papeis) && x.papeis.length > 0;
let ultima = null;
export function cotacoesGuardadas() {
  if (ultima) return ultima;
  try { const x = JSON.parse(localStorage.getItem(CHAVE)); if (vale(x)) ultima = x; } catch { /* sem armazenamento */ }
  return ultima;
}
export const estaVelha = (agora = Date.now()) => !(agora - (cotacoesGuardadas()?.em ?? 0) < VALIDADE);

/** Busca no servidor. Devolve { cotacoes, mudou, falhou }. */
export async function buscarCotacoes() {
  const antes = cotacoesGuardadas();
  try {
    const x = await chamar('/bolsa', '', 'text/plain');
    if (!vale(x)) throw new Error('bolsa vazia');
    // outra parte do servidor pode ter uma cópia mais antiga: a tela nunca anda para trás
    if (antes && x.em <= antes.em) return { cotacoes: antes, mudou: false, falhou: false };
    ultima = x;
    try { localStorage.setItem(CHAVE, JSON.stringify(x)); } catch { /* sem espaço: vale só nesta visita */ }
    return { cotacoes: x, mudou: true, falhou: false };
  } catch { return { cotacoes: antes, mudou: false, falhou: true }; }
}
