// A cópia dos lançamentos, contas e categorias guardada neste aparelho (IndexedDB),
// para não reler tudo do Firebase a cada abertura. Só entra aqui o que o Firebase já
// confirmou; o que ainda está a caminho fica em dados/fila.js. Existe uma cópia só, da
// pessoa que está na conta, e ela sai ao sair da conta ou apagar a conta.
// Sem IndexedDB o app funciona igual: apenas lê tudo, como antes.
import { aplicarNaCopia } from './registro.js';

const FORMATO = 1; // mudou o que se guarda? subir o número: a cópia antiga é ignorada
const ESPERA_MAX = 1500; // o Safari às vezes nunca responde

/** Muda a cada limpeza: uma leitura que começou antes não pode guardar nada depois. */
let vez = 0;
export const vezAtual = () => vez;

let banco = null;
function abrir() {
  banco ||= new Promise((ok, erro) => {
    const r = indexedDB.open('vard-copia', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copias');
    r.onsuccess = () => {
      r.result.onclose = r.result.onversionchange = () => { r.result.close(); banco = null; };
      ok(r.result);
    };
    r.onerror = () => erro(r.error);
  }).catch((e) => { banco = null; throw e; });
  return banco;
}

/** Uma transação; `fn` recebe o armazém e pode devolver um pedido, cujo resultado volta. */
async function usar(modo, fn) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction('copias', modo);
    const pedido = fn(t.objectStore('copias'));
    t.oncomplete = () => ok(pedido?.result);
    t.onerror = t.onabort = () => erro(t.error);
  });
}
const comLimite = (promessa) => Promise.race([promessa, new Promise((_, erro) => { setTimeout(() => erro(new Error('o aparelho demorou')), ESPERA_MAX); })]);
const semCopia = (e) => { console.warn('Vard: cópia no aparelho', e?.name || e); return null; };

/** A cópia desta pessoa, ou null. */
export async function lerCopia(uid) {
  try {
    const c = await comLimite(usar('readonly', (s) => s.get(uid)));
    return c?.formato === FORMATO ? c : null;
  } catch (e) { return semCopia(e); }
}

/** Troca a cópia do aparelho por esta (a de qualquer outra conta sai junto). */
export async function guardarCopia(uid, copia, quando) {
  try {
    // retrato tirado agora: a tela pode mudar os mesmos objetos logo em seguida
    const retrato = structuredClone({ ...copia, formato: FORMATO });
    await usar('readwrite', (s) => { if (quando === vez) { s.clear(); s.put(retrato, uid); } });
  } catch (e) { semCopia(e); }
}

/** O Firebase confirmou estes passos: a cópia passa a tê-los. */
export async function confirmarNaCopia(uid, passos, id) {
  try {
    await usar('readwrite', (s) => {
      const r = s.get(uid);
      r.onsuccess = () => {
        const c = r.result;
        if (c?.formato !== FORMATO) return;
        aplicarNaCopia(c, passos, id);
        s.put(c, uid);
      };
    });
  } catch (e) { semCopia(e); } // sem a marca de vista, a próxima abertura relê estes
}

/** Tira do aparelho tudo o que foi guardado aqui. */
export async function limparCopias() {
  vez += 1;
  try { await comLimite(usar('readwrite', (s) => { s.clear(); })); } catch (e) { semCopia(e); }
}
