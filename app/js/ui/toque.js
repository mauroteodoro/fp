// Toque que responde na hora: age quando o dedo sai do botão, sem esperar o
// clique, que o iPhone às vezes não manda (lista ainda deslizando, teclado
// fechando). O clique continua valendo para mouse e leitor de tela.
const FOLGA = 12; // px que o dedo pode escorregar e ainda ser um toque

/**
 * `achar(alvo)` devolve o elemento que responde, ou null. `fazer(el, comDedo)` é
 * chamado uma vez por toque ou clique. `aoClique: false` deixa o clique de lado.
 */
export function aoTocar(raiz, achar, fazer, { aoClique = true } = {}) {
  let toque = null;
  let ultimo = -Infinity;
  raiz.addEventListener('touchstart', (e) => {
    const el = e.touches.length === 1 ? achar(e.target) : null;
    toque = el ? { el, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  raiz.addEventListener('touchcancel', () => { toque = null; });
  raiz.addEventListener('touchend', (e) => {
    const t = toque;
    toque = null;
    if (!t) return;
    const { clientX, clientY } = e.changedTouches[0];
    if (Math.hypot(clientX - t.x, clientY - t.y) > FOLGA) return;
    if (e.cancelable) e.preventDefault(); // sem clique atrasado e sem o menu do sistema
    ultimo = e.timeStamp;
    fazer(t.el, true);
  }, { passive: false });
  if (!aoClique) return;
  raiz.addEventListener('click', (e) => {
    const el = achar(e.target);
    if (el && e.timeStamp - ultimo > 700) fazer(el, false);
  });
}
