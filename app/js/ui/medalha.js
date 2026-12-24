// Medalha em 3D: uma moeda de metal com espessura, relevo e um reflexo que passa.
// Tocar vira: atrás fica o dia em que foi conquistada ou quanto falta.
import { html } from './dom.js';
import { icone } from './icones.js';

/** `frente` e `verso` são HTML; `metal`: bronze, prata, ouro, onix ou fosca (ainda não conquistada). */
export function medalha({ metal, frente, verso, rotulo, classe = '', atraso = 0 }) {
  const face = (lado, dentro) => html`<span class="med__face med__face--${lado}"><span class="med__campo">${dentro}</span><span class="med__luz"></span></span>`;
  return html`<button type="button" class="med med--${metal} ${classe}" data-medalha aria-pressed="false" aria-label="${rotulo}" style="--atraso:${atraso}s">
    <span class="med__giro">${Array.from({ length: 7 }, (_, i) => html`<i style="--z:${i - 3}"></i>`)}${face('frente', frente)}${face('verso', verso)}</span></button>`;
}

const dois = (n) => String(n).padStart(2, '0');
const data = (d) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;

export function medalhaDaConquista(c, i) {
  const n = c.tem.toLocaleString('pt-BR'), de = c.meta.toLocaleString('pt-BR');
  return medalha({
    metal: c.feita ? c.metal : 'fosca', atraso: (i % 5) * 0.35,
    frente: icone(c.simbolo, 30),
    verso: c.feita ? html`${icone('pagar', 18)}<b>${c.quando ? data(c.quando) : 'Sua'}</b>` : html`<b>${n}</b><small>de ${de}</small>`,
    rotulo: `${c.nome}. ${c.texto}. ${c.feita ? `Conquistada${c.quando ? ` em ${data(c.quando)}` : ''}` : `${n} de ${de}`}`,
  });
}

/** Vira a medalha tocada. Devolve true se o toque foi numa delas. */
export function virarMedalha(e) {
  const b = e.target.closest('[data-medalha]');
  if (!b) return false;
  b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
  return true;
}
