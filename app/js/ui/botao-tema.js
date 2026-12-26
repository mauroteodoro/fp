// Tema no cabeçalho: uma pílula com o sol e a lua (como a pílula do alto da XP).
// Cada toque alterna claro ↔ escuro e o tema novo se abre num círculo a partir
// dela (js/ui/tema.js).
import { seguro } from './dom.js';
import { escolherTema, temaAtual } from './tema.js';
import { icone } from './icones.js';

const rotulo = (t) => (t === 'escuro' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro');

export function botaoTema() {
  const t = temaAtual();
  return seguro(`<button type="button" class="botao-tema" aria-label="${rotulo(t)}" title="${rotulo(t)}">
    <span class="botao-tema__sol">${icone('sol', 16).__html}</span><span class="botao-tema__lua">${icone('lua', 16).__html}</span>
  </button>`);
}

/** Liga o botão: troca o tema a partir do centro dele, ou `direto`, sem a foto da tela. */
export function ligarBotaoTema(raiz, { direto = false } = {}) {
  const botao = raiz.querySelector('.botao-tema');
  if (!botao) return;
  const sincronizar = () => { const r = rotulo(temaAtual()); botao.setAttribute('aria-label', r); botao.title = r; };
  // Sem trava: cada toque troca na hora (um toque no meio da troca encerra a anterior).
  botao.addEventListener('click', () => {
    const r = botao.getBoundingClientRect();
    escolherTema(temaAtual() === 'claro' ? 'escuro' : 'claro', direto ? undefined : { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  });
  // O tema muda também por fora (preferência "sistema"): o rótulo acompanha.
  new MutationObserver(sincronizar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
}
