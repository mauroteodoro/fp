// Parte da tela que fica fechada e abre ao tocar: à vista só o título e o resumo.
// No computador, onde sobra espaço, já vem aberta. O que a pessoa abre continua
// aberto quando a tela é redesenhada, até o app fechar.
import { html } from './dom.js';
import { icone } from './icones.js';

const escolhas = new Map();
const largo = matchMedia('(min-width: 1024px)');

document.addEventListener('toggle', (e) => {
  const id = e.target.dataset?.dobra;
  if (id) escolhas.set(id, e.target.open);
}, true); // "toggle" não sobe: só dá para ouvir na descida

// quem abre quer ver o que abriu: se não coube embaixo, a tela sobe junto até mostrar
document.addEventListener('click', (e) => {
  const caixa = e.target.closest?.('.dobra > summary')?.parentElement;
  if (!caixa || caixa.open) return;
  const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  caixa.addEventListener('toggle', () => requestAnimationFrame(() => {
    if (!caixa.open) return;
    if (caixa.closest('.folha')) { caixa.scrollIntoView({ block: 'nearest', behavior: suave }); return; }
    const r = caixa.getBoundingClientRect();
    const alto = (document.querySelector('.cabecalho')?.getBoundingClientRect().bottom || 0) + 12;
    const barra = largo.matches ? null : document.querySelector('.barra-telas');
    const falta = Math.min(r.bottom + 20 - (barra ? barra.getBoundingClientRect().top : innerHeight), r.top - alto);
    if (falta > 0) scrollBy({ top: falta, behavior: suave });
  }), { once: true });
});

/** `resumo` fica à direita do título; `id` identifica a dobra no app inteiro. */
export const dobra = (id, titulo, resumo, conteudo, classe = '') => html`
  <details class="dobra ${classe}" data-dobra="${id}" ${(escolhas.get(id) ?? largo.matches) ? 'open' : ''}>
    <summary><h2>${titulo}</h2>${resumo ? html`<span class="dobra__resumo">${resumo}</span>` : ''}${icone('seta', 16)}</summary>
    <div class="dobra__dentro">${conteudo}</div>
  </details>`;
