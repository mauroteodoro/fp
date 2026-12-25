// Quem usa o Vard (servidor/pessoas.js): a contagem, para todos, e o controle, que o
// servidor só entrega ao dono do app. Nada disso fica guardado no aparelho.
import { usuarioAtual } from '../firebase.js';

async function chamar(caminho = '', corpo) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`/pessoas${caminho}`, {
    method: corpo ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo && JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`pessoas ${r.status}`), { codigo: dados.erro || '', dono: dados.dono === true });
  return dados;
}

/** { total, novas, lugar, desde, dono } */
export const contarPessoas = () => chamar();
/** { pessoas, espera } */
export const listarPessoas = () => chamar('/lista');
export const congelarPessoa = (uid, congelar) => chamar('/congelar', { uid, congelar });
/** Uma conta grande não sai num pedido só: repete enquanto o servidor disser que falta. */
export async function apagarPessoa(uid, email) {
  for (let volta = 0; volta < 40; volta++) if (!(await chamar('/apagar', { uid, email })).falta) return;
  throw new Error('pessoas: não terminou');
}
