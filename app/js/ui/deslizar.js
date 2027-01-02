// Arrastar o dedo para os lados: para a direita volta para a tela de antes; para
// a esquerda, só refaz o que foi voltado (nunca abre tela nova). Enquanto o dedo
// anda, a tela de destino aparece junto, como no "voltar" do iPhone.

import { BEIRA, ocupado, rolaDeLado } from './lado.js';

const NAO_PUXA = '.cc-leque, .folha, .folha-fundo, .barra-telas, .cc-fila, .cc-carrossel, .as-sugestoes, [data-pagina]';
const CURVA = 'transform .26s cubic-bezier(.22,.9,.28,1)';

/** A tela nova já desenhou o que está à vista? Foto de logo que ainda não chegou piscava. */
function pronta(raiz) {
  const fotos = [...raiz.querySelectorAll(':scope > div:not(.barra-telas):not(.previa) img')].filter((i) => { const r = i.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
  return Promise.race([Promise.all(fotos.map((i) => i.decode().catch(() => {}))), new Promise((ok) => { setTimeout(ok, 320); })]);
}

/**
 * `lado`: -1 = voltar (dedo para a direita), 1 = avançar (dedo para a esquerda).
 * `previa(lado)` devolve { no, y } (a tela de destino como ficou) ou null se não
 * há para onde ir; `ir(lado)` faz a troca. Devolve { assentar, arrastou }:
 * `arrastou()` diz se a troca veio do dedo, e `assentar()` (chamar com a tela nova já
 * montada e na posição) tira a prévia só quando o que está embaixo dela ficou pronto.
 */
export function ligarDeslizar(raiz, { previa, ir, aoSoltar, aoMontar }) {
  let gesto = null, fundo = null, chapa = null, espera = 0, indo = false, perdeSeta = false;
  const TELA = ':scope > div:not(.barra-telas):not(.previa)';
  // o que anda: a tela atual. A seta de voltar fica parada no lugar, como o menu
  const partes = () => [...raiz.querySelectorAll(`${TELA} > :not(.voltar-tela)`)];
  const seta = () => raiz.querySelector(`${TELA} > .voltar-tela`);

  function limpar() {
    clearTimeout(espera);
    fundo?.remove();
    chapa?.remove();
    fundo = chapa = null;
    indo = false;
    for (const el of partes()) { el.classList.remove('arrastando'); el.style.transition = el.style.transform = ''; }
    const s = seta();
    if (s) { s.classList.remove('parada'); s.style.transition = s.style.opacity = ''; }
  }

  function montarPrevia(lado, foto) {
    const { no, y } = foto;
    const topo = Math.max(0, document.querySelector('.cabecalho')?.getBoundingClientRect().bottom || 0);
    const origem = raiz.getBoundingClientRect().top + scrollY;
    fundo = document.createElement('div');
    fundo.className = `previa previa--${lado < 0 ? 'voltar' : 'avancar'}`;
    fundo.setAttribute('aria-hidden', 'true');
    fundo.inert = true;
    fundo.style.top = `${topo}px`;
    // a própria tela de antes, e não uma cópia: as fotos e os desenhos já estão prontos
    fundo.style.setProperty('--sobe', `${origem - y - topo}px`);
    fundo.append(no);
    // o fundo da tela que sai: inteiro, sem deixar a de baixo aparecer nos vãos
    chapa = document.createElement('div');
    chapa.className = 'previa previa--chapa';
    chapa.style.top = `${topo}px`;
    raiz.append(fundo, chapa);
    aoMontar?.(foto);
    for (const el of partes()) el.classList.add('arrastando');
    seta()?.classList.add('parada');
    perdeSeta = !no.querySelector(':scope > .voltar-tela'); // indo para uma aba do menu, ela some com o dedo
  }

  /** Voltando, a de antes está embaixo e anda um pouco; avançando, ela vem por cima. */
  function mover(dx, animar) {
    const larg = innerWidth, p = Math.min(1, Math.abs(dx) / larg);
    const atual = gesto?.lado ?? (dx > 0 ? -1 : 1);
    for (const el of partes()) {
      el.style.transition = animar ? CURVA : 'none';
      el.style.transform = `translate3d(${atual < 0 || !fundo ? dx : dx * 0.3}px, 0, 0)`;
    }
    const s = fundo && perdeSeta && seta();
    if (s) { s.style.transition = animar ? 'opacity .2s' : 'none'; s.style.opacity = Math.max(0, 1 - p * 1.6); }
    if (chapa) {
      chapa.style.transition = animar ? CURVA : 'none';
      chapa.style.transform = `translate3d(${atual < 0 ? dx * (p === 1 ? 1.15 : 1) : dx * 0.3}px, 0, 0)`; // no fim sai com a sombra e tudo
    }
    if (fundo) {
      fundo.style.transition = animar ? CURVA : 'none';
      fundo.style.transform = `translate3d(${atual < 0 ? (p - 1) * larg * 0.3 : (1 - p) * larg}px, 0, 0)`;
    }
  }

  // no documento inteiro: numa tela curta, o vazio embaixo também é lugar de arrastar
  const daTela = (el) => raiz.contains(el) || el.contains(raiz);
  document.addEventListener('touchstart', (e) => {
    gesto = null;
    if (!daTela(e.target)) return;
    if (indo && fundo?.classList.contains('previa--assenta')) limpar(); // outro gesto logo em seguida não espera
    if (fundo || e.touches.length !== 1 || document.documentElement.classList.contains('com-folha')) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (ocupado(e.target) || (x >= BEIRA && (e.target.closest(NAO_PUXA) || rolaDeLado(e.target, raiz)))) return;
    // fora do app instalado, a beirada é do "voltar" do próprio navegador
    if (!navigator.standalone && (x < 20 || x > innerWidth - 20)) return;
    // no app instalado, o iPhone também tem o "voltar" dele na beirada: os dois juntos mostravam
    // a tela antiga outra vez no fim. Segurando o toque aqui, só o do Vard acontece
    const beirada = !!navigator.standalone && (x < BEIRA || x > innerWidth - BEIRA) && e.cancelable;
    if (beirada) e.preventDefault();
    gesto = { x, y, t: e.timeStamp, dx: 0, lado: 0, tem: false, toque: beirada ? e.target : null };
  }, { passive: false });

  document.addEventListener('touchmove', (e) => {
    if (!gesto) return;
    const dx = e.touches[0].clientX - gesto.x, dy = e.touches[0].clientY - gesto.y;
    if (!gesto.lado) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { gesto = null; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      gesto.lado = dx > 0 ? -1 : 1;
      const destino = previa(gesto.lado);
      gesto.tem = !!destino;
      if (destino) montarPrevia(gesto.lado, destino);
    }
    if (e.cancelable) e.preventDefault();
    // não muda de lado no meio do gesto
    gesto.dx = gesto.lado < 0 ? Math.max(0, dx) : Math.min(0, dx);
    // sem para onde ir, só estica um pouco
    mover(gesto.tem ? gesto.dx : gesto.dx * 0.12, false);
  }, { passive: false });

  const fim = (e) => {
    const g = gesto;
    if (!g?.lado) {
      gesto = null;
      // foi só um toque na beirada: o clique que o aparelho daria é dado aqui
      if (g?.toque?.isConnected && e.type === 'touchend') { e.preventDefault(); g.toque.closest('input, select, textarea')?.focus(); g.toque.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: g.x, clientY: g.y })); }
      return;
    }
    const veloz = Math.abs(g.dx) / Math.max(1, e.timeStamp - g.t) > 0.4;
    const vai = g.tem && e.type === 'touchend' && (Math.abs(g.dx) > innerWidth * 0.33 || (veloz && Math.abs(g.dx) > 40));
    mover(vai ? -g.lado * innerWidth : 0, true);
    if (vai) aoSoltar?.(g.lado);
    gesto = null;
    espera = setTimeout(() => {
      if (!vai) return limpar();
      indo = true;
      ir(g.lado);
      espera = setTimeout(limpar, 800); // rede de segurança: a troca chama limpar antes
    }, 260);
  };
  document.addEventListener('touchend', fim);
  document.addEventListener('touchcancel', fim);

  async function assentar() {
    if (!indo || !fundo) return limpar();
    clearTimeout(espera);
    const este = fundo;
    chapa?.remove();
    chapa = null;
    este.classList.add('previa--assenta');
    este.style.transition = 'none';
    este.style.transform = 'none';
    const sair = () => { if (fundo === este) limpar(); };
    addEventListener('scroll', rolou, { passive: true });
    const y = scrollY;
    function rolou() { if (Math.abs(scrollY - y) > 2) { removeEventListener('scroll', rolou); sair(); } }
    if (este.firstElementChild?.childElementCount) await pronta(raiz);
    await new Promise((ok) => { requestAnimationFrame(() => requestAnimationFrame(ok)); });
    if (fundo === este) await este.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
    removeEventListener('scroll', rolou);
    sair();
  }
  return { assentar, arrastou: () => indo };
}
