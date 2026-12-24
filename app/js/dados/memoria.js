// Onde fica o que o assistente aprendeu com a IA (motor/aprender.js): só neste
// aparelho, separado por conta. Não vai para o servidor nem para outras pessoas.
import { usuarioAtual } from '../firebase.js';
import * as motor from '../motor/aprender.js';

const chave = () => `norte:aprendido:${usuarioAtual()?.uid || ''}`;
let lida = { de: null, memoria: new Map() };

export function memoria() {
  const de = chave();
  if (lida.de !== de) {
    let m = new Map();
    try { m = new Map(JSON.parse(localStorage.getItem(de) || '[]')); } catch { /* sem armazenamento ou estragado: começa vazia */ }
    lida = { de, memoria: m };
  }
  return lida.memoria;
}
const guardar = () => { try { localStorage.setItem(chave(), JSON.stringify([...memoria()])); } catch { /* sem armazenamento */ } };

export const quantasAprendidas = () => [...memoria().values()].filter((m) => !m.nao).length;
export function recusar(pergunta) { motor.recusar(memoria(), pergunta); guardar(); }
export function aprender(pergunta, licao, hoje) { if (motor.aprender(memoria(), pergunta, licao, hoje)) guardar(); }
export function esquecer(pergunta) { if (motor.esquecer(memoria(), pergunta)) guardar(); }
export function esquecerTudo() { memoria().clear(); guardar(); }
