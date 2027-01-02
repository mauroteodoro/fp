// Passar o dedo para os lados troca o mês, a fatura ou a aba, com a página
// acompanhando o dedo. O mesmo gesto em todo lugar. A área leva `data-pagina`,
// e assim o "voltar" da tela (ui/deslizar.js) não disputa o dedo com ela.

import { BEIRA } from './lado.js';

const CURVA = 'transform .2s cubic-bezier(.22,.9,.28,1), opacity .2s';
const PROPRIO = 'input, select, textarea, .cal-fita__dias';
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * `area`: seletor, dentro de `raiz`, de onde o gesto vale. `partes(el)`: o que
 * anda com o dedo. `pode(d)`: há página para esse lado? (-1 anterior, 1 próxima).
 * `ir(d)`: troca (e redesenha).
 */
export function ligarPaginas(raiz, { area, partes, pode = () => true, ir }) {
  let gesto = null, ocupado = false;
  const elementos = () => { const el = raiz.querySelector(area); return el ? partes(el) : []; };
  const por = (x, apagado, animar) => {
    for (const el of elementos()) {
      el.style.transition = animar && !calmo() ? CURVA : 'none';
      el.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
      el.style.opacity = apagado ? String(1 - apagado) : '';
    }
  };
  const limpar = () => { for (const el of elementos()) el.style.transition = el.style.transform = el.style.opacity = ''; };

  raiz.addEventListener('touchstart', (e) => {
    gesto = null;
    if (ocupado || e.touches.length !== 1) return;
    const el = e.target.closest(area);
    if (!el || e.target.closest(PROPRIO)) return;
    const { clientX: x, clientY: y } = e.touches[0];
    // na beirada o gesto é só de voltar: os dois juntos trocavam o mês por trás e ele aparecia por cima da outra tela
    if (x < BEIRA) return;
    gesto = { x, y, t: e.timeStamp, dx: 0, lado: 0, larg: el.clientWidth || innerWidth };
  }, { passive: true });

  raiz.addEventListener('touchmove', (e) => {
    if (!gesto) return;
    const dx = e.touches[0].clientX - gesto.x, dy = e.touches[0].clientY - gesto.y;
    if (!gesto.lado) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { gesto = null; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      gesto.lado = dx > 0 ? -1 : 1;
      gesto.tem = pode(gesto.lado);
    }
    if (e.cancelable) e.preventDefault();
    gesto.dx = gesto.lado < 0 ? Math.max(0, dx) : Math.min(0, dx);
    const x = gesto.tem ? gesto.dx : gesto.dx * 0.12; // sem para onde ir, só estica
    por(x, gesto.tem ? Math.min(0.5, Math.abs(x) / gesto.larg) : 0, false);
  }, { passive: false });

  const fim = (e) => {
    const g = gesto;
    gesto = null;
    if (!g?.lado) return;
    const veloz = Math.abs(g.dx) / Math.max(1, e.timeStamp - g.t) > 0.4;
    const vai = g.tem && e.type === 'touchend' && (Math.abs(g.dx) > g.larg * 0.25 || (veloz && Math.abs(g.dx) > 40));
    if (!vai) { por(0, 0, true); setTimeout(limpar, 220); return; }
    ocupado = true;
    por(-g.lado * g.larg * 0.4, 1, true);
    setTimeout(() => {
      ir(g.lado);
      por(g.lado * g.larg * 0.4, 1, false); // a nova entra pelo outro lado
      requestAnimationFrame(() => requestAnimationFrame(() => {
        por(0, 0, true);
        setTimeout(() => { limpar(); ocupado = false; }, 220);
      }));
    }, calmo() ? 0 : 160);
  };
  raiz.addEventListener('touchend', fim);
  raiz.addEventListener('touchcancel', fim);
}
