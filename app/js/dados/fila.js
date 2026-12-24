// Fila de envio: a tela muda na hora e o Firebase recebe por trás, uma mudança
// de cada vez, na ordem em que foram feitas. O que ainda não chegou fica também
// guardado no aparelho: se o app fechar no meio, segue no próximo acesso.
import { escrever, donoConferido } from '../firebase.js';
import { montarEnvios } from './registro.js';
import { confirmarNaCopia } from './copia.js';

const chave = (uid) => `norte:a-enviar:${uid}`;
const lerGuardado = (uid) => { try { return JSON.parse(localStorage.getItem(chave(uid))) || []; } catch { return []; } };
function guardar(uid, lista) {
  try { lista.length ? localStorage.setItem(chave(uid), JSON.stringify(lista)) : localStorage.removeItem(chave(uid)); } catch { /* sem espaço: segue só na memória */ }
}

let fila = Promise.resolve();
let esperando = 0;
let contador = 0;

/** Há mudança que ainda não chegou ao Firebase? */
export const temPendentes = () => esperando > 0;
export const quantosPendentes = () => esperando;
/** Quantas mudanças já foram pedidas nesta visita: serve para saber se houve alguma no meio de uma leitura. */
export const quantasPedidas = () => contador;
/** Resolve quando tudo o que foi pedido até agora chegou (ou foi desfeito). */
export const entregue = () => fila;

const semRede = (e) => ['unavailable', 'deadline-exceeded'].includes(e?.code);
const pausa = (ms) => new Promise((ok) => { const t = setTimeout(ok, ms); addEventListener('online', () => { clearTimeout(t); ok(); }, { once: true }); });

/** Sem conexão, tenta de novo até ela voltar; qualquer outro erro sobe. */
export async function insistir(fn) {
  for (let espera = 2000; ; espera = Math.min(espera * 2, 30000)) {
    try { return await fn(); } catch (e) { if (!semRede(e)) throw e; }
    await pausa(espera);
  }
}

/** Mudanças na lista do documento principal (dados/registro.js), até onde este aparelho sabe. */
let naLista = 0;
export const lembrarLista = (n) => { naLista = n; };

/** Primeiro grava tudo, só depois apaga; cada envio leva o registro do que mudou. */
async function executar(uid, passos) {
  for (const { passos: envio, id } of montarEnvios(uid, passos, naLista)) {
    await escrever.juntos(envio);
    if (id) naLista += 1; else if (envio.some((p) => p.dados?.mudancas)) naLista = 0;
    // antes de sair da fila: sem internet, a próxima abertura só tem a cópia e a fila
    await confirmarNaCopia(uid, envio, id);
  }
}

/**
 * Põe uma mudança na fila. `antes`: o que precisa dar certo primeiro (o backup);
 * `desfazer`: volta a memória se o Firebase recusar. Avisa com o evento
 * "vard:nao-salvou" (main.js mostra o erro e refaz a tela).
 */
export function enfileirar(uid, passos, { antes, desfazer, id }) {
  contador += 1;
  id ||= `${Date.now()}-${contador}`;
  const guardadas = lerGuardado(uid);
  if (!guardadas.some((o) => o.id === id)) guardar(uid, [...guardadas, { id, passos }]);
  esperando += 1;
  const demora = setTimeout(() => { if (!navigator.onLine) dispatchEvent(new CustomEvent('vard:sem-rede')); }, 1500);
  fila = fila.then(async () => {
    let fica = false; // continua guardada no aparelho para a próxima vez
    // o app pode ter aberto sem internet: só envia com a mesma pessoa na conta
    const outroDono = async () => await donoConferido() !== uid;
    try {
      if (await outroDono()) { fica = true; return; }
      await antes?.();
      await insistir(() => executar(uid, passos));
    } catch (erro) {
      if (await outroDono()) { fica = true; return; }
      console.warn('Norte: falha ao gravar', erro);
      desfazer?.();
      dispatchEvent(new CustomEvent('vard:nao-salvou'));
    } finally {
      clearTimeout(demora);
      if (!fica) guardar(uid, lerGuardado(uid).filter((o) => o.id !== id));
      esperando -= 1;
      if (!esperando && !fica) dispatchEvent(new CustomEvent('vard:entregou'));
    }
  });
}

/** O que ficou no aparelho sem chegar ao Firebase no último uso. */
export const naoEnviados = (uid) => lerGuardado(uid);
