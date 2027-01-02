// Imagem em tela cheia: a única janela que o app usa para abrir foto, nota ou
// comprovante. Sempre com legenda embaixo e com zoom ali mesmo: pinça ou dois toques
// no celular; no computador, clique, roda do mouse ou as teclas + e -.
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { passou } from './lado.js';

const MAXIMO = 4, DOIS_TOQUES = 2.5;
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * O zoom da imagem à vista. `peca()` devolve { img, area }, ou nada se a folha não tem imagem;
 * `aoMudar(perto)` avisa quando a imagem aproxima ou volta ao tamanho da tela.
 */
function ligarZoom(caixa, peca, aoMudar) {
  let z = { s: 1, x: 0, y: 0 }, da = null, perto = false;
  const medidas = () => {
    const p = peca(), r = p.area.getBoundingClientRect(), { img } = p;
    return { img, r, cx: r.left + r.width / 2, cy: r.top + r.height / 2, l: img.offsetWidth, a: img.offsetHeight, max: limitar((img.naturalWidth / (img.offsetWidth || 1)) * 1.5, MAXIMO, 8) };
  };
  const por = (novo, anima = false, img = peca()?.img) => {
    if (!img) return;
    z = novo; da = img;
    img.style.transition = anima && !calmo() ? 'transform .28s var(--suave)' : 'none';
    img.style.transform = z.s === 1 && !z.x && !z.y ? '' : `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
    if (perto !== z.s > 1.01) { perto = z.s > 1.01; aoMudar(perto); }
  };
  /** Dentro dos limites: a beirada da imagem nunca passa do meio vazio. */
  const caber = ({ s, x, y }, m) => {
    const e = limitar(s, 1, m.max), k = e / s;
    const mx = Math.max(0, (m.l * e - m.r.width) / 2), my = Math.max(0, (m.a * e - m.r.height) / 2);
    return { s: e, x: limitar(x * k, -mx, mx), y: limitar(y * k, -my, my) };
  };
  /** Aproxima até `s` mantendo no lugar o ponto da tela (px, py). */
  const noPonto = (de, s, px, py, m) => { const qx = px - m.cx, qy = py - m.cy, k = s / de.s; return { s, x: qx - (qx - de.x) * k, y: qy - (qy - de.y) * k }; };
  const voltar = (anima) => { if (da && (z.s !== 1 || z.x || z.y)) por({ s: 1, x: 0, y: 0 }, anima, da); };
  const alternar = (px, py) => { if (!peca()) return; if (z.s > 1.01) { voltar(true); return; } const m = medidas(); por(caber(noPonto(z, DOIS_TOQUES, px, py, m), m), true); };
  const passo = (k) => { if (!peca()) return; const m = medidas(); por(caber(noPonto(z, limitar(z.s * k, 1, m.max), m.cx, m.cy, m), m), true); };

  // --- dedos
  let g = null, toque = null;
  const meio = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1 });
  const comecar = (e) => {
    const t = e.touches, p = peca();
    g = null;
    if (!p) return;
    if (t.length === 2) { g = { dois: meio(t), de: z, m: medidas() }; toque = null; } else if (t.length === 1 && !e.target.closest('button, a')) g = { x: t[0].clientX, y: t[0].clientY, t: e.timeStamp, de: z, m: medidas(), naImagem: e.target === p.img, vx: 0, vy: 0, ux: t[0].clientX, uy: t[0].clientY, ut: e.timeStamp };
  };
  caixa.addEventListener('touchstart', comecar, { passive: true });
  caixa.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches;
    if (g.dois) {
      if (t.length < 2) return;
      if (e.cancelable) e.preventDefault();
      const a = meio(t), s = limitar(g.de.s * (a.d / g.dois.d), 0.8, g.m.max * 1.2);
      const n = noPonto(g.de, s, g.dois.x, g.dois.y, g.m);
      por({ s, x: n.x + a.x - g.dois.x, y: n.y + a.y - g.dois.y });
      return;
    }
    const { clientX: x, clientY: y } = t[0];
    if (Math.hypot(x - g.x, y - g.y) > 8) g.andou = true;
    if (!perto) return;
    if (e.cancelable) e.preventDefault();
    const dt = Math.max(1, e.timeStamp - g.ut);
    g.vx = (x - g.ux) / dt; g.vy = (y - g.uy) / dt; g.ux = x; g.uy = y; g.ut = e.timeStamp;
    const n = { s: z.s, x: g.de.x + x - g.x, y: g.de.y + y - g.y }, c = caber(n, g.m);
    por({ s: z.s, x: c.x + (n.x - c.x) * 0.3, y: c.y + (n.y - c.y) * 0.3 }); // passou da beirada: cede um pouco
  }, { passive: false });
  const fim = (e) => {
    const f = g; g = null;
    if (!f) return;
    if (f.dois || (perto && f.andou)) {
      // solto em movimento, ainda corre um pouco; um dedo que ficou na tela segue arrastando
      const corre = !f.dois && e.timeStamp - f.ut < 60 ? 130 : 0;
      por(caber({ s: z.s, x: z.x + (f.vx || 0) * corre, y: z.y + (f.vy || 0) * corre }, f.m), true);
      toque = null;
      if (e.touches.length === 1) comecar(e);
      return;
    }
    if (e.type !== 'touchend' || f.andou || !f.naImagem || e.timeStamp - f.t > 300) { toque = null; return; }
    if (toque && e.timeStamp - toque.t < 320 && Math.hypot(toque.x - f.x, toque.y - f.y) < 36) { toque = null; if (e.cancelable) e.preventDefault(); alternar(f.x, f.y); } else toque = { x: f.x, y: f.y, t: e.timeStamp };
  };
  caixa.addEventListener('touchend', fim, { passive: false });
  caixa.addEventListener('touchcancel', fim);

  // --- mouse
  let m = null;
  caixa.addEventListener('pointerdown', (e) => {
    const p = peca();
    if (e.pointerType !== 'mouse' || e.button || !p || e.target !== p.img) return;
    e.preventDefault();
    m = { x: e.clientX, y: e.clientY, de: z, med: medidas(), andou: false };
    p.img.setPointerCapture(e.pointerId);
  });
  caixa.addEventListener('pointermove', (e) => {
    if (!m || e.pointerType !== 'mouse') return;
    const dx = e.clientX - m.x, dy = e.clientY - m.y;
    if (Math.hypot(dx, dy) > 4) m.andou = true;
    if (m.andou && perto) por(caber({ s: z.s, x: m.de.x + dx, y: m.de.y + dy }, m.med));
  });
  caixa.addEventListener('pointerup', (e) => { const f = m; m = null; if (f && !f.andou) alternar(e.clientX, e.clientY); });
  caixa.addEventListener('pointercancel', () => { m = null; });
  caixa.addEventListener('wheel', (e) => {
    if (!peca() || (!perto && !e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY))) return; // de lado: troca de imagem
    e.preventDefault();
    const med = medidas(), k = Math.exp(-limitar(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? 0.012 : 0.003));
    por(caber(noPonto(z, limitar(z.s * k, 1, med.max), e.clientX, e.clientY, med), med));
  }, { passive: false });
  const mudouTela = () => { if (caixa.isConnected) voltar(false); else removeEventListener('resize', mudouTela); };
  addEventListener('resize', mudouTela);
  return { perto: () => perto, voltar, passo };
}

/**
 * Abre uma ou mais folhas, uma ao lado da outra. Passar o dedo troca; na primeira, arrastar
 * para a direita fecha. Cada folha: { nome, detalhe, pdf, abrir, erro }. `abrir()` devolve
 * (ou promete) { src, arquivo, reserva, original }: `reserva` é a imagem para quando `src` não vem
 * e `original: false` tira o atalho de abrir fora do app. `erro()` é o texto de quando falha.
 */
export function abrirVisor(lista, { inicio = 0, rotulo = 'Imagem', classe = '', aoFechar } = {}) {
  const antes = document.activeElement;
  const caixa = document.createElement('div');
  caixa.className = `visor ${classe}`.trim();
  for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', rotulo]]) caixa.setAttribute(k, v);
  montar(caixa, html`
    <button type="button" class="botao-ic visor__fechar" aria-label="Fechar">${icone('fechar', 20)}</button>
    <span class="visor__conta" aria-live="polite"></span>
    <ul class="visor__trilho">${lista.map(({ nome, detalhe }, i) => html`<li data-folha-doc="${i}"><div class="visor__meio"></div>
      <p class="visor__legenda"><b>${nome}</b>${detalhe ? html`<small>${detalhe}</small>` : ''}<span data-abrir-doc></span></p></li>`)}</ul>`);
  const trilho = caixa.querySelector('.visor__trilho'), folhas = [...trilho.children];
  let atual = -1;
  const zoom = ligarZoom(caixa, () => {
    const area = folhas[atual]?.querySelector('.visor__meio'), img = area?.querySelector('img');
    return img?.naturalWidth ? { img, area } : null;
  }, (perto) => caixa.classList.toggle('visor--perto', perto));

  const mostrar = (i, { src, arquivo, reserva, original = true }) => {
    const li = folhas[i], { pdf, nome } = lista[i];
    montar(li.querySelector('.visor__meio'), pdf ? html`<div class="visor__pdf">${icone('documento', 64)}</div>` : html`<img alt="${nome}" draggable="false" referrerpolicy="no-referrer">`);
    const img = li.querySelector('img');
    if (img) { if (reserva) img.onerror = () => { img.onerror = null; img.src = reserva; }; img.src = src; }
    if (!original) return;
    // no app instalado no iPhone um arquivo não abre em outra aba: vai pela folha de compartilhar
    const compartilha = arquivo && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] });
    const lugar = li.querySelector('[data-abrir-doc]');
    montar(lugar, html`<a class="visor__abrir" href="${src}" target="_blank" rel="noopener">${compartilha ? 'Abrir ou salvar' : pdf ? 'Abrir PDF' : 'Abrir original'}</a>`);
    if (compartilha) lugar.firstElementChild.addEventListener('click', (e) => { e.preventDefault(); navigator.share({ files: [arquivo] }).catch(() => { /* desistiu */ }); });
  };
  const abrir = (i) => {
    const li = folhas[i];
    if (!li || li.dataset.pronta) return;
    li.dataset.pronta = '1';
    const pronta = lista[i].abrir();
    if (!pronta.then) { mostrar(i, pronta); return; }
    const meio = li.querySelector('.visor__meio');
    montar(meio, html`<span class="giro" role="status" aria-label="Abrindo"></span>`);
    pronta.then((r) => { if (caixa.isConnected) mostrar(i, r); }).catch((erro) => {
      console.warn('Vard: imagem não abriu', erro);
      delete li.dataset.pronta;
      montar(meio, html`<p class="visor__erro">${lista[i].erro?.() || 'Não deu para abrir. Confira a conexão e tente de novo.'}</p>`);
    });
  };
  const marcar = () => {
    const i = limitar(Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth)), 0, folhas.length - 1);
    if (i === atual) return;
    zoom.voltar(false);
    atual = i;
    caixa.querySelector('.visor__conta').textContent = lista.length > 1 ? `${i + 1} de ${lista.length}` : '';
    for (const j of [i, i + 1, i - 1]) abrir(j);
  };
  const fechar = () => {
    if (caixa.classList.contains('saindo')) return;
    caixa.classList.add('saindo');
    document.removeEventListener('keydown', tecla, true);
    setTimeout(() => { caixa.remove(); aoFechar?.(); }, 200);
    if (antes?.isConnected) antes.focus({ preventScroll: true });
  };
  const ir = (d) => { zoom.voltar(false); trilho.scrollTo({ left: (atual + d) * trilho.clientWidth, behavior: calmo() ? 'auto' : 'smooth' }); };
  const tecla = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); ir(e.key === 'ArrowRight' ? 1 : -1); } else if (['+', '=', '-'].includes(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); zoom.passo(e.key === '-' ? 1 / 1.5 : 1.5); } else if (e.key === 'Tab') {
      // o foco não sai para a tela de trás
      e.preventDefault();
      const focos = [caixa.querySelector('.visor__fechar'), ...folhas[atual].querySelectorAll('a')];
      focos[(focos.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + focos.length) % focos.length].focus({ preventScroll: true });
    }
  };
  trilho.addEventListener('scroll', marcar, { passive: true });
  // tocar fora da imagem fecha; com ela aproximada, só o X, para não fechar sem querer
  caixa.addEventListener('click', (e) => { if (e.target.closest('.visor__fechar') || (!zoom.perto() && !e.target.closest('a, img, .visor__legenda'))) fechar(); });

  // na primeira não há para onde voltar: o mesmo gesto fecha
  let g = null;
  trilho.addEventListener('touchstart', (e) => {
    if (g?.anda) { trilho.style.transition = ''; trilho.style.transform = ''; } // entrou o segundo dedo: virou zoom
    const t = e.touches[0];
    g = e.touches.length === 1 && !zoom.perto() && trilho.scrollLeft < 2 ? { x: t.clientX, y: t.clientY, t: e.timeStamp, dx: 0, anda: false } : null;
  }, { passive: true });
  trilho.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.anda) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (dx <= Math.abs(dy) * 1.2) { g = null; return; } g.anda = true; }
    if (e.cancelable) e.preventDefault();
    g.dx = Math.max(0, dx);
    trilho.style.transition = 'none'; trilho.style.transform = `translateX(${g.dx}px)`;
  }, { passive: false });
  const fim = (e) => {
    const f = g; g = null;
    if (!f?.anda) return;
    const vai = e.type === 'touchend' && passou(f.dx, e.timeStamp - f.t);
    trilho.style.transition = 'transform .2s var(--suave)';
    trilho.style.transform = vai ? 'translateX(110%)' : '';
    if (vai) setTimeout(fechar, 140);
  };
  trilho.addEventListener('touchend', fim); trilho.addEventListener('touchcancel', fim);
  document.addEventListener('keydown', tecla, true);
  document.body.append(caixa);
  trilho.scrollLeft = inicio * trilho.clientWidth;
  marcar();
  caixa.querySelector('.visor__fechar').focus({ preventScroll: true });
}
