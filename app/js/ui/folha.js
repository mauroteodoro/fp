// Folha: painel que sobe de baixo no celular e abre na lateral no computador.
// Uma folha por vez; abrir outra troca o conteúdo. Fecha pelo X, tocando fora,
// com Esc ou, no celular, arrastando a folha para baixo quando ela está no topo. Com a folha aberta, a tela de trás não rola.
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
  fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true"><div class="folha__corpo"></div></div>`;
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
  ligarArraste(fundo, fundo.querySelector('.folha'));
  document.body.append(fundo);
  document.body.classList.add('com-folha');
  document.documentElement.classList.add('com-folha');
  atual = folha;
  return folha;
}

export function fecharFolha(imediato = false) {
  if (!atual) return;
  const f = atual; atual = null;
  f._limpar();
  document.body.classList.remove('com-folha');
  document.documentElement.classList.remove('com-folha');
  if (imediato) { f.el.remove(); return; }
  f.el.classList.add('saindo');
  setTimeout(() => f.el.remove(), 150);
}

export const folhaAberta = () => atual;

const CAMPOS = 'input, textarea, select, [contenteditable]';

/**
 * Arrastar para baixo fecha a folha; e nenhum toque dentro do fundo rola a tela
 * de trás. Usa eventos de toque (e não de ponteiro) para poder cancelar a
 * rolagem nativa assim que o gesto vira arraste.
 */
function ligarArraste(fundo, folha) {
  let ini = null; // { x, y, t, modo: null | 'arraste' | 'livre' }
  let dy = 0;

  const mover = (y) => {
    folha.style.transform = `translateY(${y}px)`;
    fundo.style.setProperty('--folha-esmaece', String(Math.max(0, 1 - y / (folha.offsetHeight || 1))));
  };
  const soltar = (fechar) => {
    folha.style.transition = `transform ${fechar ? 160 : 260}ms var(--suave)`;
    fundo.style.transition = 'background-color 160ms';
    if (fechar) {
      mover(folha.offsetHeight + 24);
      fecharFolha();
    } else {
      folha.style.transform = '';
      fundo.style.removeProperty('--folha-esmaece');
      setTimeout(() => { if (!ini) folha.style.transition = ''; }, 270);
    }
  };

  fundo.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || fundo.classList.contains('saindo')) { ini = null; return; }
    // no X o toque é só toque: o dedo pode escorregar um pouco sem virar arraste
    if (e.target.closest('button[data-fechar]')) { ini = { modo: 'toque' }; return; }
    const t = e.touches[0];
    ini = { x: t.clientX, y: t.clientY, t: e.timeStamp, modo: null };
    dy = 0;
    folha.style.transition = 'none';
  }, { passive: true });

  fundo.addEventListener('touchmove', (e) => {
    if (!ini) { if (e.cancelable) e.preventDefault(); return; }
    if (ini.modo === 'toque') return;
    const t = e.touches[0];
    const mx = t.clientX - ini.x;
    const my = t.clientY - ini.y;
    const dentro = folha.contains(e.target);
    if (!ini.modo) {
      // Decide no primeiro movimento: depois disso o navegador já pode ter
      // começado a rolar e não aceita mais cancelar.
      if (!mx && !my) return;
      const vertical = Math.abs(my) >= Math.abs(mx);
      const noTopo = folha.scrollTop <= 0;
      if (vertical && my > 0 && dentro && noTopo && !e.target.closest(CAMPOS)) ini.modo = 'arraste';
      else ini.modo = 'livre';
    }
    if (ini.modo === 'arraste') {
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, my);
      mover(dy);
      return;
    }
    // Rolagem livre: só a folha rola, e só se ela tiver o que rolar naquele sentido.
    if (!dentro) { if (e.cancelable) e.preventDefault(); return; }
    const rola = folha.scrollHeight > folha.clientHeight + 1;
    const noTopo = folha.scrollTop <= 0;
    const noFim = folha.scrollTop + folha.clientHeight >= folha.scrollHeight - 1;
    if (Math.abs(my) > Math.abs(mx) && (!rola || (noTopo && my > 0) || (noFim && my < 0)) && e.cancelable) e.preventDefault();
  }, { passive: false });

  const fim = (e) => {
    if (!ini) return;
    const { modo, t } = ini;
    ini = null;
    if (modo !== 'arraste') { folha.style.transition = ''; return; }
    const velocidade = dy / Math.max(1, e.timeStamp - t); // px por ms
    soltar(dy > Math.min(140, folha.offsetHeight * 0.3) || (velocidade > 0.5 && dy > 30));
  };
  fundo.addEventListener('touchend', fim);
  fundo.addEventListener('touchcancel', fim);
  // Roda do mouse/trackpad fora da folha não rola a tela de trás.
  fundo.addEventListener('wheel', (e) => { if (!folha.contains(e.target)) e.preventDefault(); }, { passive: false });
}
