// Ensinar o app (opcional, começa desligado): as perguntas que ele não entendeu, já sem nomes
// nem valores (motor/mascarar.js), esperam neste aparelho até a pessoa ver e mandar.
// Sem o sim dela, nada é separado. O servidor (servidor/ensino.js) não guarda quem mandou.
import { usuarioAtual } from '../firebase.js';
import { gravarRaiz } from './gravacao.js';
import { mascarar } from '../motor/mascarar.js';
import { cuidado } from '../motor/consultas.js';
import { semAcento } from '../motor/assistente.js';

const INICIO = 'norte:a-ensinar:', CABEM = 20; // o mesmo do servidor, por envio
const ler = (uid) => { try { const l = JSON.parse(localStorage.getItem(INICIO + uid)); return Array.isArray(l) ? l : []; } catch { return []; } };
const guardar = (uid, l) => { try { if (l.length) localStorage.setItem(INICIO + uid, JSON.stringify(l)); else localStorage.removeItem(INICIO + uid); } catch { /* sem espaço: a pergunta se perde, o app segue */ } };

export const ensinoAceito = (dados) => dados.brutos.raiz.ensinar?.aceite === true;
export const ensinoSemResposta = (dados) => !dados.brutos.raiz.ensinar;
export const perguntasGuardadas = (dados) => (ensinoAceito(dados) ? ler(dados.uid) : []);

/** O app não entendeu `pergunta`. Assunto de sofrimento nunca entra. */
export function separarPergunta(dados, pergunta) {
  if (!ensinoAceito(dados) || cuidado(semAcento(pergunta))) return;
  const limpa = mascarar(pergunta, dados), l = ler(dados.uid);
  if (limpa && !l.includes(limpa)) guardar(dados.uid, [...l, limpa].slice(-CABEM));
}
export const tirarPergunta = (dados, texto) => guardar(dados.uid, ler(dados.uid).filter((p) => p !== texto));
export const esquecerPerguntas = () => { try { Object.keys(localStorage).filter((k) => k.startsWith(INICIO)).forEach((k) => localStorage.removeItem(k)); } catch { /* sem armazenamento */ } };

export async function responderEnsino(dados, aceite) {
  if (!aceite) guardar(dados.uid, []); // desligou: o que esperava some já
  await gravarRaiz(dados, { ensinar: { aceite, em: new Date().toISOString() } });
}

async function chamar(caminho = '', corpo) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`/ensino${caminho}`, {
    method: corpo ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo && JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`ensino ${r.status}`), { codigo: dados.erro || '' });
  return dados;
}

/** Manda só as que a pessoa viu na tela. */
export async function mandarPerguntas(dados, vistas) {
  await chamar('', { perguntas: vistas });
  guardar(dados.uid, ler(dados.uid).filter((p) => !vistas.includes(p)));
}
export const listarPerguntas = async () => (await chamar()).perguntas;
/** `id`, ou nada para apagar todas. */
export const apagarPergunta = (id) => chamar('/apagar', id ? { id } : { tudo: true });
