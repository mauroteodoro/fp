// O pote de vidro com moedas e notas. O quanto está cheio é a porcentagem que a
// pessoa escolheu para aquela parte.
import { seguro } from './dom.js';

const FUNDO = 116, ALTO = 80, PASSO = 5; // o chão do pote, o quanto cabe e a altura de uma fileira de moedas

const moeda = (x, y, i) => `<g class="pote__moeda" style="--i:${i}"><ellipse cx="${x}" cy="${y + 2}" rx="9.5" ry="3.6" fill="#9a6b17"/><ellipse cx="${x}" cy="${y}" rx="9.5" ry="3.6" fill="#f0c254" stroke="#b9851f" stroke-width=".8"/><ellipse cx="${x}" cy="${y - .3}" rx="5.6" ry="1.7" fill="none" stroke="#fbe29a" stroke-width=".8"/></g>`;
const nota = (x, y, giro, i) => `<g class="pote__moeda" style="--i:${i}"><g transform="rotate(${giro} ${x} ${y})"><rect x="${x - 11}" y="${y - 19}" width="22" height="38" rx="2.5" fill="#7fbf8e" stroke="#3f7e55" stroke-width=".9"/><rect x="${x - 7.5}" y="${y - 15}" width="15" height="30" rx="1.5" fill="none" stroke="#cdeccf" stroke-width=".8"/><circle cx="${x}" cy="${y - 7}" r="4.2" fill="#cdeccf"/></g></g>`;

/** Moedas empilhadas até a porcentagem; a partir de um quarto do pote, aparecem notas atrás. */
export function poteDeMoedas(pct) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const fileiras = p ? Math.max(1, Math.round((ALTO * p) / 100 / PASSO)) : 0;
  const topo = FUNDO - fileiras * PASSO;
  let n = 0, moedas = '';
  for (let f = 0; f < fileiras; f++) {
    const impar = f % 2, y = FUNDO - 2 - f * PASSO;
    const xs = impar ? [28, 45, 62] : [20, 36.5, 53.5, 70];
    for (const x of f === fileiras - 1 && fileiras > 1 ? xs.slice(impar ? 0 : 1, impar ? 2 : 3) : xs) moedas += moeda(x + ((f * 7) % 3 - 1), y, n++);
  }
  const notas = p < 25 ? '' : nota(33, topo + 9, -13, n * .3) + nota(56, topo + 6, 10, n * .5) + (p >= 45 ? nota(46, topo + 14, -3, n * .7) : '');
  return seguro(`<svg class="pote__vidro" viewBox="0 0 90 124" aria-hidden="true">
    <path class="pote__fundo" d="M22 18H68V24C68 28 82 30 82 44V106C82 116 76 120 66 120H24C14 120 8 116 8 106V44C8 30 22 28 22 24Z"/>
    ${notas}${moedas}
    <path class="pote__borda" d="M22 18H68V24C68 28 82 30 82 44V106C82 116 76 120 66 120H24C14 120 8 116 8 106V44C8 30 22 28 22 24Z"/>
    <path class="pote__luz" d="M17 46V104"/><path class="pote__luz pote__luz--fina" d="M74 50V76"/>
    <rect class="pote__gargalo" x="20" y="13" width="50" height="7" rx="2"/>
    <rect class="pote__tampa" x="18" y="2" width="54" height="12" rx="4"/>
  </svg>`);
}
