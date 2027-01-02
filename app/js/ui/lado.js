// Arrastar para a direita volta: a parte que as janelas dividem (ui/folha.js, ui/opcoes.js,
// ui/calculadora.js e as imagens em ui/visor.js). As telas têm o gesto delas em ui/deslizar.js.

/** Na beirada, o gesto é sempre de voltar, mesmo em cima de uma fila que rola de lado. */
export const BEIRA = 28;

/** Rola para os lados por conta própria? Então o gesto é dele. */
export function rolaDeLado(el, ate) {
  for (; el && el !== ate; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/** O dedo está mexendo em algo que anda de lado (o controle de valor, o texto sendo escrito)? */
export const ocupado = (el) => !!el.closest('[type=range]') || (el.matches('input, textarea') && el === document.activeElement);

/** Passou do ponto de voltar? Um terço da largura, ou um empurrão rápido. */
export const passou = (dx, ms) => dx > innerWidth * 0.33 || (dx > 40 && dx / Math.max(1, ms) > 0.4);

/** Janela simples, de um passo só: arrastar para a direita leva `peca` junto e chama `fechar`. */
export function fecharDeLado(fundo, peca, fechar) {
  let g = null;
  fundo.addEventListener('touchstart', (e) => {
    const { clientX: x, clientY: y } = e.touches[0];
    g = e.touches.length === 1 && !ocupado(e.target) && (x < BEIRA || !rolaDeLado(e.target, fundo)) ? { x, y, t: e.timeStamp, dx: 0, anda: false } : null;
  }, { passive: true });
  fundo.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.anda) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dx <= Math.abs(dy) * 1.2) { g = null; return; }
      g.anda = true;
    }
    if (e.cancelable) e.preventDefault();
    g.dx = Math.max(0, dx);
    peca.style.transition = 'none';
    peca.style.transform = `translateX(${g.dx}px)`;
  }, { passive: false });
  const fim = (e) => {
    const f = g; g = null;
    if (!f?.anda) return;
    const vai = e.type === 'touchend' && passou(f.dx, e.timeStamp - f.t);
    peca.style.transition = 'transform .2s var(--suave)';
    peca.style.transform = vai ? 'translateX(110%)' : '';
    if (vai) setTimeout(fechar, 160);
  };
  fundo.addEventListener('touchend', fim);
  fundo.addEventListener('touchcancel', fim);
}
