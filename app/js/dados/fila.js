// Fila de envio: a tela muda na hora e o Firebase recebe por trás, uma mudança
// de cada vez, na ordem em que foram feitas. O que ainda não chegou fica também
// guardado no aparelho: se o app fechar no meio, segue no próximo acesso.
import { escrever } from '../firebase.js';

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

const passo = ({ tipo, caminho, dados }) => (tipo === 'apagar' ? escrever.apagar(caminho) : tipo === 'campos' ? escrever.campos(caminho, dados) : escrever.documento(caminho, dados));
/** Primeiro grava tudo, só depois apaga. */
async function executar(passos) {
  await Promise.all(passos.filter((p) => p.tipo !== 'apagar').map(passo));
  await Promise.all(passos.filter((p) => p.tipo === 'apagar').map(passo));
}

/**
 * Põe uma mudança na fila. `antes`: o que precisa dar certo primeiro (o backup);
 * `desfazer`: volta a memória se o Firebase recusar. Avisa com o evento
 * "vard:nao-salvou" (main.js mostra o erro e refaz a tela).
 */
export function enfileirar(uid, passos, { antes, desfazer, id = `${Date.now()}-${contador += 1}` }) {
  const guardadas = lerGuardado(uid);
  if (!guardadas.some((o) => o.id === id)) guardar(uid, [...guardadas, { id, passos }]);
  esperando += 1;
  const demora = setTimeout(() => { if (!navigator.onLine) dispatchEvent(new CustomEvent('vard:sem-rede')); }, 1500);
  fila = fila.then(async () => {
    try {
      await antes?.();
      await insistir(() => executar(passos));
    } catch (erro) {
      console.warn('Norte: falha ao gravar', erro);
      desfazer?.();
      dispatchEvent(new CustomEvent('vard:nao-salvou'));
    } finally {
      clearTimeout(demora);
      guardar(uid, lerGuardado(uid).filter((o) => o.id !== id));
      esperando -= 1;
    }
  });
}

/** O que ficou no aparelho sem chegar ao Firebase no último uso. */
export const naoEnviados = (uid) => lerGuardado(uid);
