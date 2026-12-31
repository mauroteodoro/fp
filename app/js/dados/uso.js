// Contagem de uso (opcional). Junta os números no aparelho e só manda para o servidor do
// app (servidor/uso.js) se a pessoa tiver dito sim. Sem valor, nome, descrição nem texto.
import { usuarioAtual } from '../firebase.js';
import { gravarRaiz } from './gravacao.js';
import { EVENTOS, limparEventos } from '../motor/uso.js';

const BUFFER = 'vard:uso', DIAS = 'vard:uso-dias';
let resposta = null; // null: ainda não disse nem sim nem não

const ler = (chave) => { try { return JSON.parse(localStorage.getItem(chave)) || {}; } catch { return {}; } };
const guardar = (chave, v) => { try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* sem espaço: a contagem se perde, o app segue */ } };

export const usoAceito = (dados) => dados.brutos.raiz.uso?.aceite === true;
export const usoSemResposta = (dados) => !dados.brutos.raiz.uso;

export function contar(nome) {
  if (resposta === false || !EVENTOS.has(nome)) return;
  const b = ler(BUFFER);
  b[nome] = (b[nome] || 0) + 1;
  guardar(BUFFER, b);
}

/** Dias em que o app foi aberto na semana; quando ela vira, conta quantos foram. */
function contarDia(agora = new Date()) {
  const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const segunda = new Date(dia); segunda.setDate(dia.getDate() - ((dia.getDay() + 6) % 7));
  const s = segunda.toDateString(), antes = ler(DIAS);
  if (antes.s && antes.s !== s) contar(`semana.dias${Math.min(7, antes.d.length)}`);
  const d = antes.s === s ? antes.d : [];
  if (!d.includes(dia.getDay())) d.push(dia.getDay());
  guardar(DIAS, { s, d });
}

let enviando = false;
export async function enviarUso() {
  if (resposta !== true || enviando || location.hostname === 'localhost' && !globalThis.VARD_TESTAR_USO) return;
  const eventos = limparEventos(ler(BUFFER));
  if (!Object.keys(eventos).length || !navigator.onLine) return;
  enviando = true;
  try {
    const token = await usuarioAtual().getIdToken();
    localStorage.removeItem(BUFFER);
    const r = await fetch('/uso', { method: 'POST', cache: 'no-store', keepalive: true, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ eventos }) });
    if (!r.ok) throw new Error(`uso ${r.status}`);
  } catch (e) {
    console.info('Vard: uso', e?.message);
    const b = ler(BUFFER); // não chegou: volta para a próxima vez
    for (const [k, n] of Object.entries(eventos)) b[k] = (b[k] || 0) + n;
    guardar(BUFFER, b);
  } finally { enviando = false; }
}

let ligado = false;
/** Chamado a cada leitura dos dados: vale a resposta guardada na conta. */
export function sintonizarUso(dados) {
  resposta = dados.brutos.raiz.uso ? usoAceito(dados) : null;
  if (resposta === false) { localStorage.removeItem(BUFFER); return; }
  if (ligado) return;
  ligado = true;
  contarDia();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviarUso(); else contarDia(); });
  addEventListener('error', () => contar('atrito.erro'));
  addEventListener('unhandledrejection', () => contar('atrito.erro'));
  let ultimo = null, vezes = 0, quando = 0;
  addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (!b || b.closest('.calc, [data-moeda], .opc, [data-passo-mes]')) return;
    vezes = b === ultimo && e.timeStamp - quando < 700 ? vezes + 1 : 1;
    ultimo = b; quando = e.timeStamp;
    if (vezes === 4) contar('atrito.clique_repetido');
  }, true);
  setTimeout(enviarUso, 15000);
  setInterval(enviarUso, 5 * 60 * 1000);
}

export async function responderUso(dados, aceite) {
  await gravarRaiz(dados, { uso: { aceite, em: new Date().toISOString() } });
  resposta = aceite;
  if (aceite) enviarUso(); else { localStorage.removeItem(BUFFER); localStorage.removeItem(DIAS); }
}

/** Só o dono: os totais dos últimos `dias`. */
export async function lerUso(dias) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`/uso/totais?dias=${dias}`, { cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`uso ${r.status}`);
  return r.json();
}
