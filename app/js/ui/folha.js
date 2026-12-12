// Folha: painel que sobe de baixo no celular e abre na lateral no computador.
// Uma folha por vez; abrir outra troca o conteúdo.
import { montar } from './dom.js';

let atual = null;

/**
 * Abre uma folha com `conteudo` (html``). `aoClicar(evento, folha)` recebe os
 * cliques de dentro. Devolve { el, fechar, trocar }.
 */
export function abrirFolha(conteudo, { aoClicar, aoFechar, rotulo = 'Detalhe' } = {}) {
  fecharFolha(true);
  const fundo = document.createElement('div');
  fundo.className = 'folha-fundo';
  fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true"><div class="folha__alca"></div><div class="folha__corpo"></div></div>`;
  fundo.querySelector('.folha').setAttribute('aria-label', rotulo);
  const corpo = fundo.querySelector('.folha__corpo');
  montar(corpo, conteudo);
  const aoTeclar = (e) => { if (e.key === 'Escape') fecharFolha(); };
  const folha = {
    el: fundo,
    corpo,
    trocar: (novo) => { montar(corpo, novo); fundo.querySelector('.folha').scrollTop = 0; },
    fechar: () => fecharFolha(),
    _limpar: () => { document.removeEventListener('keydown', aoTeclar); aoFechar?.(); },
  };
  fundo.addEventListener('click', (e) => {
    if (e.target === fundo || e.target.closest('button[data-fechar]')) { fecharFolha(); return; }
    aoClicar?.(e, folha);
  });
  document.addEventListener('keydown', aoTeclar);
  document.body.append(fundo);
  document.body.classList.add('com-folha');
  atual = folha;
  return folha;
}

export function fecharFolha(imediato = false) {
  if (!atual) return;
  const f = atual; atual = null;
  f._limpar();
  document.body.classList.remove('com-folha');
  if (imediato) { f.el.remove(); return; }
  f.el.classList.add('saindo');
  setTimeout(() => f.el.remove(), 220);
}

export const folhaAberta = () => atual;
