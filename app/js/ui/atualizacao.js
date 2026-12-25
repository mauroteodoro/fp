// O app se atualiza sozinho: pergunta ao app/sw.js se saiu versão nova (ao abrir,
// ao voltar para o app e de tempos em tempos) e recarrega na mesma tela depois de um
// minuto sem toque. Nunca com uma janela aberta, algo sendo digitado ou gravado, nem
// na hora em que a pessoa volta ao app: recarregar ali é uma piscada bem na abertura.
import { avisar } from './dom.js';
import { cobrirTela } from './abertura.js';

const PARADO = 60 * 1000;       // sem toque por este tempo, pode recarregar
const DE_TEMPOS_EM_TEMPOS = 2 * 60 * 1000;
const RECARREGOU = 'norte:atualizou';

let registro = null;
let pendente = false;
let ultimoToque = Date.now();
let digitou = false;            // há algo digitado na tela atual?
let ocupado = () => false;

export const temAtualizacao = () => !!registro;

/** Pergunta ao service worker. { nova, publicada } ou { falhou: true }. */
export function procurarVersao() {
  const sw = registro?.active;
  if (!sw) return Promise.resolve({ falhou: true });
  return new Promise((ok) => {
    const canal = new MessageChannel();
    const desiste = setTimeout(ok, 15000, { falhou: true });
    canal.port1.onmessage = (e) => { clearTimeout(desiste); ok(e.data); };
    sw.postMessage('conferir', [canal.port2]);
  });
}

export function recarregar() {
  try { sessionStorage.setItem(RECARREGOU, JSON.stringify({ em: Date.now(), y: scrollY })); } catch { /* sem armazenamento */ }
  Promise.race([cobrirTela(), new Promise((ok) => setTimeout(ok, 400))]).then(() => location.reload());
}
const ultimaRecarga = () => { try { return JSON.parse(sessionStorage.getItem(RECARREGOU)); } catch { return null; } };

/** Há janela aberta, algo digitado ou gravação a caminho? */
export const emUso = () => ocupado() || digitou
  || !!document.querySelector('.folha-fundo, .calc-fundo, .opc-fundo, .visor, .guia, .entrada, .per-foco, .abertura, .bloqueio')
  || !!document.activeElement?.matches('input, textarea, select');

function tentar() {
  if (!pendente || document.hidden || emUso()) return;
  if (Date.now() - ultimoToque < PARADO) return;
  if (Date.now() - (ultimaRecarga()?.em || 0) < 60 * 1000) return; // nunca em ciclo
  recarregar();
}

async function conferir() {
  if (!pendente) pendente = !!(await procurarVersao()).nova;
  tentar();
}

/** Depois de recarregar por atualização: volta ao ponto da tela e avisa. */
export function telaPronta() {
  registro?.active?.postMessage('pronto');
  const r = ultimaRecarga();
  if (!r || r.avisou || Date.now() - r.em > 30 * 1000) return;
  sessionStorage.setItem(RECARREGOU, JSON.stringify({ ...r, avisou: true }));
  scrollTo(0, r.y || 0);
  avisar('Varde atualizado.', 'sucesso');
}

/** `estaOcupado` diz se há algo que não pode ser interrompido (gravação, login). */
export async function ligarAtualizacao(estaOcupado) {
  ocupado = estaOcupado;
  // no computador de quem desenvolve o cache só atrapalha
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !localStorage.getItem('norte:sw');
  if (local || !('serviceWorker' in navigator)) return;
  for (const ev of ['touchstart', 'pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { ultimoToque = Date.now(); }, { passive: true, capture: true });
  // o que se digita numa janela já é protegido por ela estar aberta
  addEventListener('input', (e) => { if (!e.target.closest?.('.folha-fundo, .calc-fundo')) digitou = true; }, true);
  addEventListener('hashchange', () => { digitou = false; });
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    registro = await navigator.serviceWorker.ready;
  } catch (e) {
    console.warn('Varde: sem atualização automática', e);
    return;
  }
  // depois da conferência, o service worker guarda os arquivos que faltam para abrir sem internet
  setTimeout(() => conferir().then(() => registro.active?.postMessage('pronto')), 4000);
  // instalado, o iPhone não joga fora o que foi guardado
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; ultimoToque = Date.now(); conferir(); });
  setInterval(() => { if (!document.hidden) conferir(); }, DE_TEMPOS_EM_TEMPOS);
  setInterval(() => tentar(), 5000);
}
