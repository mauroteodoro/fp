// O app se atualiza sozinho: pergunta ao app/sw.js se saiu versão nova (ao abrir,
// ao voltar para o app e de tempos em tempos) e recarrega na mesma tela. Nunca com
// uma janela aberta, algo sendo digitado ou gravado: aí espera a pessoa terminar.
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

const emUso = () => ocupado() || digitou
  || !!document.querySelector('.folha-fundo, .calc-fundo, .opc-fundo, .visor, .guia, .per-foco, .abertura, .bloqueio')
  || !!document.activeElement?.matches('input, textarea, select');

/** `voltou`: a pessoa acabou de voltar ao app, o melhor momento para trocar. */
function tentar(voltou = false) {
  if (!pendente || document.hidden || emUso()) return;
  if (!voltou && Date.now() - ultimoToque < PARADO) return;
  if (Date.now() - (ultimaRecarga()?.em || 0) < 60 * 1000) return; // nunca em ciclo
  recarregar();
}

async function conferir(voltou = false) {
  const inicio = Date.now();
  if (!pendente) pendente = !!(await procurarVersao()).nova;
  tentar(voltou && ultimoToque < inicio); // já mexeu no app? então não é mais "acabou de voltar"
}

/** Depois de recarregar por atualização: volta ao ponto da tela e avisa. */
export function telaPronta() {
  registro?.active?.postMessage('pronto');
  const r = ultimaRecarga();
  if (!r || r.avisou || Date.now() - r.em > 30 * 1000) return;
  sessionStorage.setItem(RECARREGOU, JSON.stringify({ ...r, avisou: true }));
  scrollTo(0, r.y || 0);
  avisar('Vard atualizado.', 'sucesso');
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
    console.warn('Vard: sem atualização automática', e);
    return;
  }
  setTimeout(() => conferir(), 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(true); });
  setInterval(() => { if (!document.hidden) conferir(); }, DE_TEMPOS_EM_TEMPOS);
  setInterval(() => tentar(), 5000);
}
