// O leque da tela Cartões na mão da pessoa (pedido do Mauro, 24/dez e 02/jan): o dedo passa e o
// cartão debaixo dele se levanta, com os vizinhos abrindo espaço. Tocar num deles puxa o cartão
// para cima até sair inteiro do monte; só então ele vem para a frente e abre. Ao fechar, volta
// pelo mesmo caminho. Nenhum passa por dentro de outro, e tudo anda só por `transform`.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const vaivem = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const EIXOS = ['a', 'l', 'y', 's']; // ângulo, quanto saiu do monte, altura e tamanho
const SAI = 240, FRENTE = 250;

/** `palco`: o .cc-leque. `aoAbrir(id)`: o cartão já está na frente. Devolve { fechar() }. */
export function ligarLeque(palco, { aoAbrir }) {
  const els = [...palco.querySelectorAll('.cc-leque__um')], n = els.length, meio = (n - 1) / 2;
  const abre = parseFloat(palco.style.getPropertyValue('--abre')) || 13;
  const lugar = (i) => ({ a: (i - meio) * abre, l: 0, y: 0, s: 1 });
  const c = els.map((_, i) => ({ v: lugar(i), alvo: lugar(i), vel: { a: 0, l: 0, y: 0, s: 0 }, z: i }));
  let foco = null, aberto = null, voo = null, quadro = 0, antes = 0, toque = null, tomado = false;

  const pintar = () => els.forEach((el, i) => {
    const { v, z } = c[i], R = el.offsetHeight;
    el.style.transform = `translate3d(0, ${(v.y + R).toFixed(2)}px, 0) rotate(${v.a.toFixed(3)}deg) translate3d(0, ${(-R - v.l).toFixed(2)}px, 0) scale(${v.s.toFixed(4)})`;
    el.style.zIndex = z;
  });
  /** A partir do primeiro toque quem manda é daqui, e não a entrada do CSS. */
  function tomar() {
    if (tomado) return;
    tomado = true;
    for (const el of els) { el.style.animation = 'none'; el.style.transformOrigin = '50% 50%'; }
    pintar();
  }
  function mirar() {
    c.forEach((m, i) => {
      m.alvo = lugar(i);
      if (foco === null) return;
      const sob = Math.exp(-((i - foco) ** 2) / 0.5);
      m.alvo.a += Math.tanh((i - foco) * 1.4) * 2;
      m.alvo.l = sob * 30;
      m.alvo.s = 1 + sob * 0.05;
    });
  }
  function andar(agora) {
    quadro = 0;
    if (!palco.isConnected) return;
    let dt = Math.min(0.04, antes ? (agora - antes) / 1000 : 1 / 60);
    antes = agora;
    if (voo) {
      voo.t += dt * 1000;
      const passo = voo.passos[voo.k], f = vaivem(limitar(voo.t / passo.ms, 0, 1));
      c.forEach((m, i) => { const para = passo.para(i); for (const e of EIXOS) { m.v[e] = voo.de[i][e] + (para[e] - voo.de[i][e]) * f; m.vel[e] = 0; } });
      if (voo.t >= passo.ms) {
        passo.fim?.();
        voo.k += 1; voo.t = 0; voo.de = c.map((m) => ({ ...m.v }));
        if (voo.k >= voo.passos.length) { const { fim } = voo; voo = null; palco.classList.remove('cc-leque--voando'); mirar(); pintar(); fim?.(); if (aberto !== null) return; }
      }
    }
    let parados = !voo;
    if (!voo) {
      // passos curtos: a mola fica igual em telas de 60 e de 120 Hz
      for (; dt > 0; dt -= 1 / 240) for (const m of c) for (const e of EIXOS) { m.vel[e] += ((m.alvo[e] - m.v[e]) * 230 - m.vel[e] * 24) * Math.min(dt, 1 / 240); m.v[e] += m.vel[e] * Math.min(dt, 1 / 240); }
      parados = c.every((m) => EIXOS.every((e) => Math.abs(m.alvo[e] - m.v[e]) < 0.004 && Math.abs(m.vel[e]) < 0.02));
      if (parados) for (const m of c) m.v = { ...m.alvo };
    }
    pintar();
    if (parados) { antes = 0; return; }
    quadro = requestAnimationFrame(andar);
  }
  const mexer = () => { tomar(); if (!voo) mirar(); if (calmo()) { c.forEach((m) => { m.v = { ...m.alvo }; }); pintar(); } else if (!quadro) { antes = 0; quadro = requestAnimationFrame(andar); } };

  // o que fica no monte abaixa, para o outro ter por onde passar
  const baixo = (i) => ({ a: (i - meio) * abre * 0.8, l: 0, y: 46, s: 0.94 });
  const fora = { a: 0, l: 0, y: -158, s: 0.94 }, frente = { a: 0, l: 0, y: 6, s: 1.14 };
  function voar(passos, fim) { voo = { k: 0, t: 0, passos, fim, de: c.map((m) => ({ ...m.v })) }; palco.classList.add('cc-leque--voando'); mexer(); }
  function abrir(i) {
    if (voo || aberto !== null) return;
    foco = null;
    const avisar = () => aoAbrir(els[i].dataset.cartao);
    if (calmo()) { avisar(); return; }
    aberto = i;
    voar([{ ms: SAI, para: (k) => (k === i ? fora : baixo(k)), fim: () => { c[i].z = n + 1; } }, { ms: FRENTE, para: (k) => (k === i ? frente : baixo(k)) }], avisar);
  }
  function fechar() {
    if (aberto === null || voo) return;
    const i = aberto;
    aberto = null;
    voar([{ ms: SAI, para: (k) => (k === i ? fora : baixo(k)), fim: () => { c[i].z = i; } }, { ms: FRENTE, para: lugar }]);
  }

  /** Posição contínua do dedo entre os cartões: o meio da parte visível de cada um vale um inteiro. */
  function sobre(e) {
    const r = palco.getBoundingClientRect(), h = els[0].offsetHeight, x = e.clientX - r.left - r.width / 2, y = Math.max(40, els[0].offsetTop + h * 1.5 - (e.clientY - r.top));
    const beira = Math.atan(els[0].offsetWidth / 2 / h) * 57.3;
    return limitar((Math.atan2(x, y) * 57.3 + beira - abre / 2) / abre + meio, 0, n - 1);
  }
  const ouvir = {
    pointerdown(e) { if (e.button || voo || aberto !== null) return; toque = { id: e.pointerId, x: e.clientX, y: e.clientY, andou: false }; foco = sobre(e); mexer(); },
    pointermove(e) {
      if (voo || aberto !== null || (toque ? toque.id !== e.pointerId : e.pointerType !== 'mouse')) return;
      if (toque && !toque.andou && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 8) { toque.andou = true; palco.setPointerCapture?.(e.pointerId); }
      foco = sobre(e); mexer();
    },
    pointerup(e) { if (toque?.id !== e.pointerId) return; const { andou } = toque; toque = null; if (andou) { if (e.pointerType !== 'mouse') { foco = null; mexer(); } } else abrir(Math.round(sobre(e))); },
    pointercancel() { toque = null; if (aberto === null && !voo) { foco = null; mexer(); } }, // virou rolagem da página
    pointerleave(e) { if (e.pointerType === 'mouse' && !toque && aberto === null && !voo) { foco = null; mexer(); } },
    // quem abre é o pointerup; o clique só vale quando vem sem ponteiro (leitor de tela)
    click(e) { e.stopPropagation(); const i = els.indexOf(e.target.closest('.cc-leque__um')); if (e.detail === 0 && i >= 0) abrir(i); },
  };
  for (const [ev, fn] of Object.entries(ouvir)) palco.addEventListener(ev, fn);
  palco.addEventListener('dragstart', (e) => e.preventDefault());
  return { fechar };
}
