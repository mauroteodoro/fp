// A casa compartilhada (servidor/casa.js): só as despesas em comum, nunca as pessoais.
import { usuarioAtual } from '../firebase.js';

async function chamar(caminho, corpo) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`/casa${caminho}`, {
    method: corpo ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo && JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`casa ${r.status}`), { codigo: dados.erro || '' });
  return dados;
}

/** `mes`: AAAA-MM. Devolve a casa, ou null se a pessoa não mora em nenhuma. */
export const lerCasa = async (mes) => (await chamar(`?mes=${mes}`)).casa;
/** `acao` e o que ela pede; devolve a resposta inteira ({ casa } ou { convite }). */
export const mudarCasa = (acao, corpo = {}) => chamar('', { ...corpo, acao });
