// O leque de cartões (pedido do Mauro, 24/dez): todos em pé, lado a lado, um
// por cima do outro. O dedo passa e eles se mexem; o que está sob o dedo se
// levanta. Tocar num deles tira o cartão de trás, gira e o deixa deitado na
// frente. Um relógio só, com molas, e apenas `transform`: nada refaz o layout.

const RAZAO = 1.586;
const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

/** Uma mola: puxa `v` para `alvo` e amortece. */
class Mola {
  constructor(v, forca = 210, freio = 25) { Object.assign(this, { v, alvo: v, vel: 0, forca, freio }); }
  andar(dt) {
    this.vel += ((this.alvo - this.v) * this.forca - this.vel * this.freio) * dt;
    this.v += this.vel * dt;
  }
  get quieta() { return Math.abs(this.alvo - this.v) < 0.002 && Math.abs(this.vel) < 0.01; }
  pular() { this.v = this.alvo; this.vel = 0; }
}

/**
 * `palco`: o elemento com os cartões (`.lq-c`, o primeiro fica na frente).
 * `aoFocar(i | null)`: o cartão sob o dedo; `aoAbrir(i | null)`: o que deitou.
 * Devolve { abrir(i), fechar(), parar() }.
 */
export function ligarLeque(palco, { aoFocar, aoAbrir, aberto: inicial = null, entrada = true } = {}) {
  const els = [...palco.querySelectorAll('.lq-c')];
  const n = els.length;
  let larg = 0, alt = 0, L = 0, H = 0, h = 0, passo = 0, sobra = 0, pe = 0, deitadoY = 0;
  let foco = null;      // posição contínua do dedo entre os cartões
  let aberto = inicial;
  let focado = null;
  let quadro = 0, antes = 0, saiu = false;
  const pan = new Mola(0, 160, 24);
  const inclina = new Mola(0, 140, 17);
  const c = els.map(() => ({ x: new Mola(0), y: new Mola(0), e: new Mola(1), p: new Mola(0, 95, 17.5), sobe: 1 }));

  function medir() {
    larg = palco.clientWidth;
    alt = palco.clientHeight;
    if (!larg) return false;
    L = Math.min(larg - 8, 372);            // o cartão deitado, no tamanho cheio
    H = Math.min(alt - 62, L * 0.72);       // em pé, a altura
    h = H / RAZAO;                          // em pé, a largura
    passo = n > 1 ? limitar((larg - h) / (n - 1), 38, h * 0.62) : 0;
    const total = h + passo * (n - 1);
    sobra = Math.max(0, total - larg);
    pe = alt - H / 2 - 10;                  // centro dos que estão em pé
    deitadoY = alt - L / RAZAO / 2 - 4;     // centro do deitado
    palco.style.setProperty('--lq-l', `${L}px`);
    return true;
  }
  const comeco = () => (sobra ? 0 : (larg - h - passo * (n - 1)) / 2);

  /** Onde cada um deve estar agora. */
  function mirar() {
    els.forEach((el, i) => {
      const m = c[i];
      const base = comeco() + h / 2 + i * passo;
      const sob = foco === null || aberto !== null ? 0 : Math.exp(-((i - foco) ** 2) / 0.55);
      const abre = foco === null || aberto !== null ? 0 : Math.tanh((i - foco) * 1.3) * Math.min(20, passo * 0.35);
      if (i === aberto) { m.x.alvo = larg / 2; m.y.alvo = deitadoY; m.e.alvo = 1; m.p.alvo = 1; } else {
        m.x.alvo = sobra ? base + abre : limitar(base + abre, h / 2, larg - h / 2);
        // com um deitado na frente, os outros recuam e mostram a ponta por cima dele
        m.y.alvo = (aberto === null ? pe : H * 0.93 / 2 + 6) - sob * 40;
        m.e.alvo = (H / L) * (aberto === null ? 1 + sob * 0.05 : 0.93);
        m.p.alvo = 0;
      }
    });
  }

  function pintar() {
    els.forEach((el, i) => {
      const m = c[i];
      const p = m.p.v;
      // no meio do giro sai por cima dos outros; só então passa para a frente
      const arco = -Math.sin(limitar(p, 0, 1) * Math.PI) * 46 * m.sobe;
      const x = m.x.v - pan.v * (1 - limitar(p, 0, 1));
      const giro = 90 * (1 - p) + inclina.v * (1 - limitar(p, 0, 1));
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${(m.y.v + arco).toFixed(2)}px, 0) translate(-50%, -50%) rotate(${giro.toFixed(3)}deg) scale(${m.e.v.toFixed(4)})`;
      const frente = p > (m.p.alvo ? 0.3 : 0.55) || (i === 0 && m.p.alvo);
      el.style.zIndex = frente ? 200 + (i === aberto ? 1 : 0) : 100 - i;
    });
  }

  function andar(agora) {
    quadro = 0;
    if (saiu || !palco.isConnected) return;
    let dt = Math.min(0.05, antes ? (agora - antes) / 1000 : 1 / 60);
    antes = agora;
    const todas = [pan, inclina, ...c.flatMap((m) => [m.x, m.y, m.e, m.p])];
    // passos curtos: a mola fica igual em telas de 60 e de 120 Hz
    for (; dt > 0; dt -= 1 / 240) for (const m of todas) m.andar(Math.min(dt, 1 / 240));
    inclina.alvo *= 0.86;
    if (Math.abs(inclina.alvo) < 0.02) inclina.alvo = 0;
    pintar();
    if (todas.every((m) => m.quieta)) { todas.forEach((m) => m.pular()); pintar(); antes = 0; return; }
    quadro = requestAnimationFrame(andar);
  }
  function mexer() {
    mirar();
    if (parado()) { [pan, inclina, ...c.flatMap((m) => [m.x, m.y, m.e, m.p])].forEach((m) => m.pular()); pintar(); return; }
    if (!quadro) { antes = 0; quadro = requestAnimationFrame(andar); }
  }

  /** Posição contínua sob o dedo: o meio da parte visível de cada cartão vale um inteiro. */
  function sobre(x) {
    const dentro = x + pan.v - comeco();
    return limitar(dentro < h ? dentro / h - 0.5 : 0.5 + (dentro - h) / (passo || 1), 0, n - 1);
  }
  function focar(v) {
    foco = v;
    const i = v === null ? null : Math.round(v);
    if (i !== focado) { focado = i; aoFocar?.(i); }
  }
  function abrir(i) {
    if (i === aberto) return;
    if (i !== null) c[i].sobe = i === 0 ? 0.25 : 1;
    aberto = i;
    focar(null);
    els.forEach((el, k) => { el.classList.toggle('lq-c--aberto', k === i); el.setAttribute('aria-expanded', String(k === i)); });
    mexer();
    aoAbrir?.(i);
  }

  let toque = null;
  const x = (e) => e.clientX - palco.getBoundingClientRect().left;
  const ouvir = {
    pointerdown(e) {
      if (e.button) return;
      toque = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t: e.timeStamp, andou: false, noAberto: aberto !== null && els[aberto].contains(e.target) };
      if (aberto !== null) return;
      focar(sobre(x(e)));
      mexer();
    },
    pointermove(e) {
      if (toque?.id !== e.pointerId) {
        // no computador, passar o mouse já levanta
        if (e.pointerType === 'mouse' && !toque && aberto === null) { focar(sobre(x(e))); mexer(); }
        return;
      }
      if (!toque.andou && Math.hypot(e.clientX - toque.x0, e.clientY - toque.y0) > 8) {
        toque.andou = true;
        palco.setPointerCapture?.(e.pointerId);
      }
      if (aberto !== null) return;
      const dx = e.clientX - toque.x;
      toque.x = e.clientX;
      if (sobra) pan.alvo = sobra * limitar((x(e) - 30) / (larg - 60), 0, 1);
      inclina.alvo = limitar(inclina.alvo + dx * 0.16, -7, 7);
      focar(sobre(x(e)));
      mexer();
    },
    pointerup(e) {
      const t = toque;
      toque = null;
      if (!t || t.id !== e.pointerId) return;
      if (t.andou) {
        // arrastou o deitado para baixo ou para o lado: ele volta para o leque
        if (t.noAberto && Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 40) abrir(null);
        return; // solto depois de passear, o escolhido continua levantado
      }
      if (aberto !== null && t.noAberto) abrir(null);
      else abrir(Math.round(sobre(x(e))));
    },
    pointercancel() { toque = null; if (aberto === null) { focar(null); mexer(); } }, // virou rolagem da página
    pointerleave(e) { if (e.pointerType === 'mouse' && !toque) { focar(null); mexer(); } },
    // teclado e leitor de tela: o clique sem ponteiro
    click(e) { if (e.detail === 0) { const i = els.indexOf(e.target.closest('.lq-c')); if (i >= 0) abrir(i === aberto ? null : i); } },
  };
  for (const [ev, fn] of Object.entries(ouvir)) palco.addEventListener(ev, fn);
  // o "voltar" do app não disputa o dedo com o leque
  palco.addEventListener('dragstart', (e) => e.preventDefault());

  const vigia = new ResizeObserver(() => { const antes_ = larg; if (medir() && larg !== antes_) { mirar(); c.forEach((m) => [m.x, m.y, m.e].forEach((k) => k.pular())); pintar(); } });
  if (medir()) {
    mirar();
    c.forEach((m, i) => {
      [m.x, m.y, m.e, m.p].forEach((k) => k.pular());
      if (!entrada || parado()) return;
      // entram juntos num monte e se abrem
      m.x.v = larg / 2; m.y.v = alt + H * 0.7 + i * 26; m.p.v = 0;
    });
    if (aberto !== null) { els[aberto].classList.add('lq-c--aberto'); els[aberto].setAttribute('aria-expanded', 'true'); }
    pintar();
    mexer();
  }
  vigia.observe(palco);
  return { abrir, fechar: () => abrir(null), parar: () => { saiu = true; vigia.disconnect(); cancelAnimationFrame(quadro); } };
}
