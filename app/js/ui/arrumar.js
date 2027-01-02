// Segurar um item e arrastar para mudar a ordem: ele sobe um pouco, e os outros abrem espaço
// deslizando, cada um para o seu lugar. Ao soltar, ele encaixa e a ordem nova vai para `aoSoltar`.
const SEGURAR = 320;
const CURVA = 'transform .28s cubic-bezier(.22,.9,.28,1)';

export function arrumarArrastando(raiz, { lista, item, aoSoltar }) {
  let g = null, espera = 0, segura = false;
  const soltarEspera = () => { clearTimeout(espera); espera = 0; };
  const comecar = (el, y) => {
    const itens = [...el.closest(lista).querySelectorAll(item)];
    if (itens.length < 2) return;
    const caixas = itens.map((x) => { const r = x.getBoundingClientRect(); return { topo: r.top, alto: r.height }; });
    const de = itens.indexOf(el);
    g = { el, itens, caixas, de, para: de, y, rolagem: scrollY, vao: caixas[1].topo - caixas[0].topo - caixas[0].alto };
    itens.forEach((x) => { x.style.transition = CURVA; });
    el.style.transition = 'box-shadow .2s, scale .2s';
    el.classList.add('arrumando'); navigator.vibrate?.(8);
  };
  const mover = (y) => {
    const d = y - g.y + scrollY - g.rolagem, { caixas, de } = g, meu = caixas[de];
    g.el.style.transform = `translate3d(0, ${d}px, 0)`;
    const meio = meu.topo + d + meu.alto / 2;
    let para = de;
    caixas.forEach((c, i) => { const m = c.topo + c.alto / 2; if (i > de && meio > m) para = Math.max(para, i); if (i < de && meio < m) para = Math.min(para, i); });
    if (para === g.para && g.moveu) return;
    g.para = para; g.moveu = true;
    const passo = meu.alto + g.vao;
    g.itens.forEach((x, i) => { if (i !== de) x.style.transform = i > de && i <= para ? `translate3d(0, ${-passo}px, 0)` : i < de && i >= para ? `translate3d(0, ${passo}px, 0)` : ''; });
  };
  const fim = (vale) => {
    soltarEspera();
    if (!g) return;
    const f = g; g = null; segura = true; setTimeout(() => { segura = false; }, 400);
    const { caixas, de, el, itens } = f, para = vale ? f.para : de;
    // onde ele encaixa: depois de todos os que passaram para o outro lado
    const anda = para === de ? 0 : para > de ? caixas[para].topo + caixas[para].alto - caixas[de].alto - caixas[de].topo : caixas[para].topo - caixas[de].topo;
    el.style.transition = `${CURVA}, box-shadow .28s, scale .28s`;
    el.style.transform = anda ? `translate3d(0, ${anda}px, 0)` : '';
    if (!vale) itens.forEach((x) => { if (x !== el) x.style.transform = ''; });
    el.classList.remove('arrumando');
    setTimeout(() => {
      const nova = [...itens]; nova.splice(para, 0, nova.splice(de, 1)[0]);
      if (para !== de) el.parentElement.append(...nova);
      itens.forEach((x) => { x.style.transition = x.style.transform = ''; });
      if (para !== de) aoSoltar(nova);
    }, 290);
  };
  raiz.addEventListener('pointerdown', (e) => {
    const el = e.button ? null : e.target.closest(item);
    if (!el || g || !el.closest(lista)) return;
    const { clientX: x, clientY: y, pointerId } = e;
    soltarEspera();
    espera = setTimeout(() => { espera = 0; comecar(el, y); }, SEGURAR);
    const anda = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (espera && Math.hypot(ev.clientX - x, ev.clientY - y) > 8) soltarEspera();
      if (g) mover(ev.clientY);
    };
    const para = (ev) => {
      if (ev.pointerId !== pointerId) return;
      removeEventListener('pointermove', anda); removeEventListener('pointerup', para); removeEventListener('pointercancel', para);
      fim(ev.type === 'pointerup');
    };
    addEventListener('pointermove', anda); addEventListener('pointerup', para); addEventListener('pointercancel', para);
  });
  // com um item na mão a tela não rola, e soltar não conta como toque na conta
  raiz.addEventListener('touchmove', (e) => { if (g && e.cancelable) e.preventDefault(); }, { passive: false });
  raiz.addEventListener('contextmenu', (e) => { if (e.target.closest(lista)) e.preventDefault(); });
  raiz.addEventListener('click', (e) => { if (segura && e.target.closest(lista)) { e.stopPropagation(); e.preventDefault(); } }, true);
}
