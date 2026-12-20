// Botão de tema do cabeçalho: um botão só, redondo. Cada toque alterna claro ↔ escuro.
// O ícone vira de sol para lua (os raios se recolhem girando e uma sombra corta o
// miolo em crescente) e o tema novo se abre num círculo a partir do botão (js/ui/tema.js).
import { seguro } from './dom.js';
import { escolherTema, temaAtual } from './tema.js';

const RAIOS = Array.from({ length: 8 }, (_, i) => `<line x1="12" y1="1.8" x2="12" y2="3.8" transform="rotate(${i * 45} 12 12)"/>`).join('');
const rotulo = (t) => (t === 'escuro' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro');

export function botaoTema() {
  const t = temaAtual();
  return seguro(`<button type="button" class="botao-redondo botao-tema" aria-label="${rotulo(t)}" title="${rotulo(t)}">
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <defs><mask id="botao-tema-lua"><rect width="24" height="24" fill="#fff"/><circle class="botao-tema__sombra" cx="25" cy="-1" r="6.4" fill="#000"/></mask></defs>
      <g class="botao-tema__raios" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">${RAIOS}</g>
      <circle class="botao-tema__miolo" cx="12" cy="12" r="4.4" fill="currentColor" mask="url(#botao-tema-lua)"/>
    </svg>
  </button>`);
}

/** Liga o botão: troca o tema a partir do centro dele. */
export function ligarBotaoTema(raiz) {
  const botao = raiz.querySelector('.botao-tema');
  if (!botao) return;
  const sincronizar = () => { const r = rotulo(temaAtual()); botao.setAttribute('aria-label', r); botao.title = r; };
  let ocupado = false;
  botao.addEventListener('click', () => {
    if (ocupado) return;
    ocupado = true;
    const r = botao.getBoundingClientRect();
    escolherTema(temaAtual() === 'claro' ? 'escuro' : 'claro', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setTimeout(() => { ocupado = false; }, 720);
  });
  // O tema muda também por fora (preferência "sistema"): o rótulo acompanha.
  new MutationObserver(sincronizar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
}
