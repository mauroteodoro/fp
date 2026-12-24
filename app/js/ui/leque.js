// O leque de cartões (pedido do Mauro, 24/dez): todos em pé, lado a lado, um
// por cima do outro. O dedo passa e eles se mexem; o que está sob o dedo se
// levanta. Tocar num deles puxa o cartão para cima até sair inteiro do monte; só
// então ele vem para a frente, gira e deita. Para voltar, o caminho contrário.
// Nenhum cartão troca de lugar na pilha enquanto encosta em outro (é o que fazia
// um "atravessar" o outro). Um relógio só e apenas `transform`.

const RAZAO = 1.586;
const EIXOS = ['x', 'y', 'e', 'p'];
const parado = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const vaivem = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const pousa = (t) => 1 - (1 - t ** 1.5) ** 2.5;
// tempos do cartão no ar (ms)
const SAI = 290, ENTRA = 270, DEITA = 380, LEVANTA = 290;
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
  const c = els.map(() => ({ x: new Mola(0), y: new Mola(0), e: new Mola(1), p: new Mola(0) }));
  let voo = null, depois; // o cartão no ar e o toque que chegou enquanto isso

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

  // ---------- Os lugares ----------
  const posto = (i) => comeco() + h / 2 + i * passo;
  const preso = (x) => (sobra ? x : limitar(x, h / 2, larg - h / 2));
  const noLeque = (i) => ({ x: preso(posto(i)), y: pe, e: H / L, p: 0 });
  /** Com um deitado na frente, os outros recuam e mostram a ponta por cima dele. */
  const atras = (i) => ({ x: preso(posto(i)), y: (H * 0.93) / 2 + 6, e: (H / L) * 0.93, p: 0 });
  /** O monte abaixado, para o que sai (ou volta) ter por onde passar. */
  const baixo = (i) => ({ x: preso(posto(i)), y: pe + 34, e: (H / L) * 0.93, p: 0 });
  /** Acima do monte, sem encostar em nenhum. */
  const alto_ = (i) => ({ x: preso(posto(i)), y: pe + 34 - (H * 0.93) / 2 - (H * 0.86) / 2 - 6, e: (H / L) * 0.86, p: 0 });
  const deitado = () => ({ x: larg / 2, y: deitadoY, e: 1, p: 1 });

  /** Onde cada um deve estar agora, com o monte parado. */
  function mirar() {
    if (voo) return;
    els.forEach((el, i) => {
      const m = c[i];
      const onde = i === aberto ? deitado() : aberto !== null ? atras(i) : noLeque(i);
      if (aberto === null && foco !== null) {
        const sob = Math.exp(-((i - foco) ** 2) / 0.55);
        onde.x = preso(posto(i) + Math.tanh((i - foco) * 1.3) * Math.min(20, passo * 0.35));
        onde.y -= sob * 40;
        onde.e *= 1 + sob * 0.05;
      }
      for (const k of EIXOS) m[k].alvo = onde[k];
    });
  }

  function pintar() {
    els.forEach((el, i) => {
      const m = c[i];
      const p = limitar(m.p.v, 0, 1);
      const x = m.x.v - pan.v * (1 - p);
      const giro = (90 + inclina.v) * (1 - p);
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${m.y.v.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${giro.toFixed(3)}deg) scale(${m.e.v.toFixed(4)})`;
      el.style.zIndex = (voo ? m.frente : i === aberto) ? 200 : 100 - i;
    });
  }

  // ---------- Tirar do monte e devolver ----------

  /** Monta o caminho: `volta` sai da frente e entra no monte; `vai` sai do monte e deita. */
  function voar(volta, vai) {
    const base = volta === null ? 0 : LEVANTA; // só mexe no monte depois que o da frente já subiu
    const solto = base + (vai === null ? ENTRA : SAI);
    const fim = vai === null ? solto : solto + DEITA;
    const acaba = vai === null ? noLeque : atras;
    const rotas = els.map((_, i) => {
      if (i === volta) return [[0, base, alto_(i), vaivem, true], [base, base + ENTRA, baixo(i), vaivem, false], [vai === null ? base + ENTRA : solto, fim + 120, acaba(i), vaivem, false]];
      if (i === vai) return [...(base ? [[0, base, baixo(i), vaivem, false]] : []), [base, solto, alto_(i), vaivem, false], [solto, fim, deitado(), pousa, true]];
      return [[0, base || SAI, baixo(i), vaivem, false], [solto, fim + 120, acaba(i), vaivem, false]];
    });
    voo = { t: 0, fim: fim + 120, trechos: rotas.map(() => -1), rotas, de: [] };
    palco.classList.add('lq--voando'); // por cima também do cabeçalho
  }
  function andarVoo(ms) {
    voo.t += ms;
    c.forEach((m, i) => {
      const rota = voo.rotas[i];
      let k = voo.trechos[i];
      // fecha cada trecho no ponto exato antes de começar o outro
      while (k + 1 < rota.length && voo.t >= rota[k + 1][0]) {
        if (k >= 0) for (const eixo of EIXOS) m[eixo].v = rota[k][2][eixo];
        k += 1;
        voo.de[i] = Object.fromEntries(EIXOS.map((eixo) => [eixo, m[eixo].v]));
      }
      voo.trechos[i] = k;
      const [ini, ate, para, curva, frente] = rota[k];
      const f = curva(limitar((voo.t - ini) / (ate - ini), 0, 1));
      for (const eixo of EIXOS) { m[eixo].v = voo.de[i][eixo] + (para[eixo] - voo.de[i][eixo]) * f; m[eixo].vel = 0; }
      m.frente = frente;
    });
    if (voo.t < voo.fim) return;
    voo = null;
    palco.classList.remove('lq--voando');
    mirar();
    if (depois !== undefined) { const i = depois; depois = undefined; abrir(i); }
  }

  function andar(agora) {
    quadro = 0;
    if (saiu || !palco.isConnected) return;
    let dt = Math.min(0.05, antes ? (agora - antes) / 1000 : 1 / 60);
    antes = agora;
    if (voo) andarVoo(Math.min(34, dt * 1000));
    const todas = [pan, inclina, ...c.flatMap((m) => [m.x, m.y, m.e, m.p])];
    // passos curtos: a mola fica igual em telas de 60 e de 120 Hz
    for (; dt > 0; dt -= 1 / 240) for (const m of voo ? [pan, inclina] : todas) m.andar(Math.min(dt, 1 / 240));
    inclina.alvo *= 0.86;
    if (Math.abs(inclina.alvo) < 0.02) inclina.alvo = 0;
    pintar();
    if (!voo && todas.every((m) => m.quieta)) { todas.forEach((m) => m.pular()); pintar(); antes = 0; return; }
    quadro = requestAnimationFrame(andar);
  }
  function mexer() {
    if (parado() && voo) { voo = null; palco.classList.remove('lq--voando'); }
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
    if (voo) { depois = i; return; }
    if (i === aberto) return;
    const antes_ = aberto;
    focar(null);
    aberto = i;
    voar(antes_, i);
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

  const vigia = new ResizeObserver(() => { const antes_ = larg; if (medir() && larg !== antes_) { voo = null; palco.classList.remove('lq--voando'); mirar(); c.forEach((m) => [m.x, m.y, m.e].forEach((k) => k.pular())); pintar(); } });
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
