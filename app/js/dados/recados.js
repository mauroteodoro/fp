// Os recados (servidor/recados.js): mandar um problema ou uma sugestão, sem se identificar,
// e a lista, que o servidor só entrega ao dono do app.
import { usuarioAtual } from '../firebase.js';

async function chamar(caminho = '', corpo) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`/recados${caminho}`, {
    method: corpo ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo && JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`recados ${r.status}`), { codigo: dados.erro || '' });
  return dados;
}

/** { tipo: 'problema' | 'sugestao', texto, aparelho } */
export const mandarRecado = (recado) => chamar('', recado);
export const listarRecados = async () => (await chamar()).recados;
/** `acao`: 'resolver', 'reabrir' ou 'apagar'. */
export const mudarRecado = (id, acao) => chamar('/mudar', { id, acao });
