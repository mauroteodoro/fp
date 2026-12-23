// Deslizar o dedo para os lados troca de tela: nas abas, vai para a vizinha;
// numa tela aberta por dentro (Perfil, Cartões…), para a direita volta. O
// conteúdo acompanha o dedo; a barra de baixo e o botão Novo ficam parados.

const NAO_PUXA = 'input, select, textarea, .folha, .folha-fundo, .barra-telas, .botao-novo, .cc-fila, .cc-carrossel, .as-sugestoes';

/** Rola para os lados por conta própria? Então o gesto é dele. */
function rolaDeLado(el, ate) {
  for (; el && el !== ate; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/**
 * `vizinha(sentido)` diz para onde se vai puxando o dedo: sentido 1 = dedo para
 * a esquerda (próxima), -1 = para a direita (anterior/voltar). Devolve uma
 * função que faz a troca, ou null se não há para onde ir.
 */
export function ligarDeslizar(raiz, vizinha) {
  let gesto = null;
  const conteudo = () => raiz.querySelector(':scope > div section');

  const soltar = (el, animar) => {
    if (!el) return;
    el.style.transition = animar ? 'transform .22s cubic-bezier(.22,.9,.28,1), opacity .22s' : '';
    el.style.transform = '';
    el.style.opacity = '';
  };

  raiz.addEventListener('touchstart', (e) => {
    gesto = null;
    if (e.touches.length !== 1 || document.documentElement.classList.contains('com-folha')) return;
    if (e.target.closest(NAO_PUXA) || rolaDeLado(e.target, raiz)) return;
    const { clientX: x, clientY: y } = e.touches[0];
    // fora do app instalado, a beirada é do "voltar" do próprio navegador
    if (!navigator.standalone && (x < 20 || x > innerWidth - 20)) return;
    gesto = { x, y, t: e.timeStamp, dx: 0, lado: false, el: conteudo() };
  }, { passive: true });

  raiz.addEventListener('touchmove', (e) => {
    if (!gesto) return;
    const dx = e.touches[0].clientX - gesto.x, dy = e.touches[0].clientY - gesto.y;
    if (!gesto.lado) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { gesto = null; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      gesto.lado = true;
    }
    if (e.cancelable) e.preventDefault();
    gesto.dx = dx;
    const tem = vizinha(dx < 0 ? 1 : -1);
    const puxa = tem ? dx : dx * 0.15; // sem vizinha, só estica um pouco
    if (gesto.el) {
      gesto.el.style.transition = 'none';
      gesto.el.style.transform = `translate3d(${puxa}px, 0, 0)`;
      gesto.el.style.opacity = String(1 - Math.min(0.5, Math.abs(puxa) / innerWidth));
    }
  }, { passive: false });

  const fim = (e) => {
    const g = gesto;
    gesto = null;
    if (!g?.lado) return;
    const veloz = Math.abs(g.dx) / Math.max(1, e.timeStamp - g.t) > 0.4;
    const ir = e.type === 'touchend' && (Math.abs(g.dx) > innerWidth * 0.25 || (veloz && Math.abs(g.dx) > 40))
      ? vizinha(g.dx < 0 ? 1 : -1) : null;
    if (ir) ir(); else soltar(g.el, true);
  };
  raiz.addEventListener('touchend', fim);
  raiz.addEventListener('touchcancel', fim);
}

/** A tela nova entra pelo lado de onde o dedo a puxou. */
export function entrarPeloLado(el, sentido) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate(
    [{ transform: `translate3d(${sentido * 56}px, 0, 0)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 240, easing: 'cubic-bezier(.22,.9,.28,1)' },
  );
}
