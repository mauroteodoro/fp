// Folha: painel que sobe de baixo no celular e abre no meio da tela no computador.
// Uma folha à vista por vez. Quem abre um passo a mais (`avancar`, ou outra folha
// com `sobre`) ganha a seta de voltar no alto; o X fecha tudo. Fecha pelo X, tocando fora,
// com Esc ou, no celular, arrastando a folha para baixo quando ela está no topo. A folha
// com formulário só fecha pelo X ou Esc: um toque fora não pode apagar o que foi digitado
// (formulário que só calcula leva `data-livre` e fecha como as outras).
// Arrastar para a direita faz o que a seta faz: volta um passo e, no primeiro, fecha.
// Com a folha aberta, a tela de trás não rola.
import { avisar, montar } from './dom.js';
import { icone } from './icones.js';
import { BEIRA, ocupado, passou, rolaDeLado } from './lado.js';

let atual = null;

/**
 * Abre uma folha com `conteudo` (html``). `aoClicar(evento, folha)` recebe os
 * cliques de dentro. Com `sobre`, a folha aberta espera por baixo e a seta volta
 * a ela. Devolve { el, corpo, fechar, trocar, avancar, voltar, aoVoltar, refazer }.
 * O conteúdo pode ser uma função: aí ele é refeito com os dados de agora ao
 * voltar e em refazer().
 */
export function abrirFolha(conteudo, { aoClicar, aoFechar, antesDeSair, rotulo = 'Detalhe', sobre = false } = {}) {
  const anterior = sobre ? atual : null;
  if (!anterior) fecharFolha(true);
  const fundo = document.createElement('div');
  fundo.className = `folha-fundo${anterior ? ' folha-fundo--sobre' : ''}`;
  fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true"><div class="folha__corpo"></div></div>`;
  fundo.querySelector('.folha').setAttribute('aria-label', rotulo);
  const corpo = fundo.querySelector('.folha__corpo');
  const caixa = fundo.querySelector('.folha');
  const pilha = []; // passos de dentro desta folha: { fazer, nos, rolagem }
  let fazer = conteudo, voltarProprio = null;
  const porSeta = () => {
    const topo = corpo.querySelector('.folha__topo');
    if (!topo || topo.querySelector('[data-folha-voltar]') || !(pilha.length || voltarProprio || anterior)) return;
    topo.classList.add('folha__topo--volta');
    topo.insertAdjacentHTML('afterbegin', `<button type="button" class="botao-ic botao-ic--p" data-folha-voltar aria-label="Voltar">${icone('voltar', 18).__html}</button>`);
  };
  const desenhar = (novo) => { fazer = novo; montar(corpo, typeof novo === 'function' ? novo() : novo); porSeta(); };
  // `antesDeSair(sair)` devolve false para segurar a saída (há o que perder) e chama `sair` se a pessoa confirmar
  const tentarSair = (sair) => { if (!antesDeSair || antesDeSair(sair) !== false) sair(); };
  const aoTeclar = (e) => { if (e.key === 'Escape') tentarSair(() => fecharFolha()); };
  const folha = {
    el: fundo,
    corpo,
    /** Troca o conteúdo no mesmo passo. `manterRolagem` para só atualizar o que se vê. */
    trocar: (novo, { manterRolagem = false } = {}) => { desenhar(novo); if (!manterRolagem) caixa.scrollTop = 0; },
    /** Abre um passo a mais; a seta volta ao conteúdo de agora, como ele ficou. */
    avancar: (novo) => {
      pilha.push({ fazer, nos: [...corpo.childNodes], rolagem: caixa.scrollTop });
      corpo.replaceChildren();
      desenhar(novo);
      caixa.scrollTop = 0;
    },
    voltar: () => {
      const p = pilha.pop();
      if (p) {
        if (typeof p.fazer === 'function') desenhar(p.fazer); else { fazer = p.fazer; corpo.replaceChildren(...p.nos); }
        caixa.scrollTop = p.rolagem;
      } else if (voltarProprio) voltarProprio();
      else if (anterior) {
        folha._limpar();
        anterior.el.classList.add('folha-fundo--parada'); // reaparece sem repetir a entrada
        fundo.replaceWith(anterior.el);
        atual = anterior;
        anterior._rolar();
      } else fecharFolha();
    },
    /** A seta deste conteúdo chama `fn` (passo a passo que cuida da própria ordem). */
    aoVoltar: (fn) => { voltarProprio = fn; corpo.querySelector('[data-folha-voltar]')?.remove(); porSeta(); },
    /** Redesenha com os dados de agora, se o conteúdo for uma função. */
    refazer: () => { if (typeof fazer === 'function') { const y = caixa.scrollTop; desenhar(fazer); caixa.scrollTop = y; } },
    _anterior: anterior,
    _rolar: () => { caixa.scrollTop = rolagem; },
    _guardar: () => { rolagem = caixa.scrollTop; },
    fechar: () => fecharFolha(),
    _limpar: () => { document.removeEventListener('keydown', aoTeclar); aoFechar?.(); },
  };
  let rolagem = 0;
  desenhar(conteudo);
  // `data-livre`: o formulário só calcula ou procura, e não há o que perder ao fechar
  const CONTA = 'form:not([data-livre])';
  const temForm = () => !!corpo.querySelector(CONTA) || pilha.some((p) => p.nos.some((n) => n.matches?.(CONTA) || n.querySelector?.(CONTA)));
  fundo.addEventListener('click', (e) => {
    if (e.target.closest('[data-folha-voltar]')) { if (pilha.length || voltarProprio) folha.voltar(); else tentarSair(() => folha.voltar()); return; }
    if ((e.target === fundo && !temForm()) || e.target.closest('button[data-fechar]')) { tentarSair(() => fecharFolha()); return; }
    aoClicar?.(e, folha);
  });
  document.addEventListener('keydown', aoTeclar);
  // o que foi escrito não se perde num arraste sem querer: o primeiro avisa, o segundo sai
  let escreveu = null, avisado = 0;
  corpo.addEventListener('input', (e) => { escreveu = e.target.closest('form'); });
  const perde = () => {
    if (antesDeSair || escreveu?.matches('[data-livre]') || !escreveu?.isConnected || Date.now() - avisado < 5000) return false;
    avisado = Date.now();
    avisar('Arraste de novo para sair sem salvar.');
    return true;
  };
  ligarArraste(fundo, fundo.querySelector('.folha'), temForm, {
    corpo,
    temPasso: () => !!(pilha.length || voltarProprio || anterior),
    podeVoltar: () => !perde(),
    voltar: () => { if (pilha.length || voltarProprio) folha.voltar(); else tentarSair(() => folha.voltar()); },
    sair: () => tentarSair(() => fecharFolha()),
  });
  if (anterior) { anterior._guardar(); anterior.el.replaceWith(fundo); } else document.body.append(fundo);
  // a faixa da barra de rolagem some com a janela aberta: no computador a tela guarda o lugar dela (estilo/computador.css)
  if (!document.body.classList.contains('com-folha')) document.documentElement.style.setProperty('--rolagem', `${innerWidth - document.documentElement.getBoundingClientRect().width}px`);
  document.body.classList.add('com-folha');
  document.documentElement.classList.add('com-folha');
  atual = folha;
  return folha;
}

export function fecharFolha(imediato = false) {
  if (!atual) return;
  const f = atual; atual = null;
  for (let x = f; x; x = x._anterior) x._limpar(); // as que esperavam por baixo também se vão
  const soltar = () => { if (!atual) for (const x of [document.body, document.documentElement]) x.classList.remove('com-folha'); };
  if (imediato) { soltar(); f.el.remove(); return; }
  f.el.classList.add('saindo');
  // no computador a barra de rolagem só volta depois: antes, ela empurrava a janela que ainda sumia
  const computador = matchMedia('(min-width: 1024px)').matches;
  if (!computador) soltar();
  setTimeout(() => { f.el.remove(); if (computador) soltar(); }, 150);
}

export const folhaAberta = () => atual;

const CAMPOS = 'input, textarea, select, [contenteditable]';

/**
 * Arrastar para baixo fecha a folha; e nenhum toque dentro do fundo rola a tela
 * de trás. Usa eventos de toque (e não de ponteiro) para poder cancelar a
 * rolagem nativa assim que o gesto vira arraste.
 */
function ligarArraste(fundo, folha, firme, passo) {
  let ini = null; // { x, y, t, modo: null | 'arraste' | 'lado' | 'livre' }
  let dy = 0;
  let dx = 0;

  // De lado: havendo passo anterior só o conteúdo anda; no primeiro, a folha inteira sai.
  const aoLado = (x, anima) => {
    const el = passo.temPasso() ? passo.corpo : folha;
    el.style.transition = anima ? 'transform .2s var(--suave)' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
    if (el === folha) fundo.style.setProperty('--folha-esmaece', String(Math.max(0, 1 - x / innerWidth)));
  };
  const soltarLado = (vai) => {
    if (!vai || !passo.podeVoltar()) { aoLado(0, true); return; }
    const havia = passo.temPasso();
    aoLado(innerWidth, true);
    setTimeout(() => {
      if (!havia) { passo.sair(); if (!fundo.classList.contains('saindo')) aoLado(0, true); return; }
      const { corpo } = passo;
      passo.voltar();
      corpo.style.transition = 'none';
      corpo.style.transform = 'translateX(-24%)';
      void corpo.offsetWidth;
      corpo.style.transition = 'transform .2s var(--suave)';
      corpo.style.transform = '';
    }, 150);
  };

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
    // no X e nos comprovantes o toque é só toque: o dedo pode escorregar um pouco
    // sem virar arraste (cancelar o movimento faz o iPhone perder o clique)
    if (e.target.closest('button[data-fechar], .comp')) { ini = { modo: 'toque' }; return; }
    const t = e.touches[0];
    ini = { x: t.clientX, y: t.clientY, t: e.timeStamp, modo: null };
    dy = dx = 0;
    ini.lado = !ocupado(e.target) && (t.clientX < BEIRA || !rolaDeLado(e.target, folha));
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
      if (ini.lado && mx > Math.abs(my) * 1.2) { ini.modo = 'lado'; document.activeElement?.closest?.('.folha')?.querySelector(':focus')?.blur(); }
      const vertical = Math.abs(my) >= Math.abs(mx);
      const noTopo = folha.scrollTop <= 0;
      if (ini.modo) { /* já é de lado */ } else if (vertical && my > 0 && dentro && noTopo && !e.target.closest(CAMPOS) && !firme()) ini.modo = 'arraste';
      else ini.modo = 'livre';
    }
    if (ini.modo === 'arraste') {
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, my);
      mover(dy);
      return;
    }
    if (ini.modo === 'lado') {
      if (e.cancelable) e.preventDefault();
      dx = Math.max(0, mx);
      aoLado(dx, false);
      return;
    }
    // Rolagem livre: só a folha rola, e só se ela tiver o que rolar naquele sentido.
    if (!dentro) { if (e.cancelable) e.preventDefault(); return; }
    const escrita = e.target.closest('textarea');
    if (escrita && escrita.scrollHeight > escrita.clientHeight + 1) return; // texto comprido rola dentro do campo
    const rola = folha.scrollHeight > folha.clientHeight + 1;
    const noTopo = folha.scrollTop <= 0;
    const noFim = folha.scrollTop + folha.clientHeight >= folha.scrollHeight - 1;
    if (Math.abs(my) > Math.abs(mx) && (!rola || (noTopo && my > 0) || (noFim && my < 0)) && e.cancelable) e.preventDefault();
  }, { passive: false });

  const fim = (e) => {
    if (!ini) return;
    const { modo, t } = ini;
    ini = null;
    if (modo === 'lado') { soltarLado(e.type === 'touchend' && passou(dx, e.timeStamp - t)); return; }
    if (modo !== 'arraste') { folha.style.transition = ''; return; }
    const velocidade = dy / Math.max(1, e.timeStamp - t); // px por ms
    soltar(dy > Math.min(140, folha.offsetHeight * 0.3) || (velocidade > 0.5 && dy > 30));
  };
  fundo.addEventListener('touchend', fim);
  fundo.addEventListener('touchcancel', fim);
  // Roda do mouse/trackpad fora da folha não rola a tela de trás.
  fundo.addEventListener('wheel', (e) => { if (!folha.contains(e.target)) e.preventDefault(); }, { passive: false });
}
