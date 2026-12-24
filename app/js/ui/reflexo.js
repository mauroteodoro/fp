// A luz dos cartões. Onde o aparelho entrega o sensor sem perguntar nada, ela
// segue o movimento do celular; no iPhone, segue o dedo e a rolagem. O app
// nunca mostra o pedido de permissão do sistema.
let chegou = false, base = null, x = 0, y = 0, quadro = 0;

const limitar = (v) => Math.max(-1, Math.min(1, v));

function pintar() {
  quadro = 0;
  document.documentElement.classList.add('reflexo-vivo');
  for (const el of document.querySelectorAll('.cc:not(.lq .cc)')) {
    el.style.setProperty('--gx', x.toFixed(3));
    el.style.setProperty('--gy', y.toFixed(3));
  }
  for (const g of document.querySelectorAll('[data-verniz]')) g.setAttribute('gradientTransform', `translate(${(x * 350).toFixed(0)} ${(y * 260).toFixed(0)})`);
}

function aoInclinar(e) {
  if (e.gamma == null || e.beta == null) return;
  chegou = true;
  // o "parado" é o jeito que a pessoa está segurando; acompanha bem devagar
  base = base == null ? e.beta : base + (e.beta - base) * 0.004;
  // suaviza o tremor da mão: a luz desliza até a posição em vez de pular
  x += (limitar(e.gamma / 30) - x) * 0.25;
  y += (limitar((e.beta - base) / 25) - y) * 0.25;
  pedirQuadro();
}

const DESLIZA = '.cc-carrossel, .cc-fila, .lq';
const emFoco = () => document.querySelector('.cc:not(.lq .cc)');
const pedirQuadro = () => { if (!quadro && emFoco()) quadro = requestAnimationFrame(pintar); };

// Sem o sensor (no iPhone ele exige um aviso de permissão a cada abertura, e o
// Mauro quer silêncio), a luz segue o dedo sobre o cartão e a rolagem.
function peloToque(e) {
  if (chegou) return;
  const cartao = e.target.closest?.('.cc');
  // onde se desliza de um cartão para outro, o dedo não inclina (dava um tranco)
  if (!cartao || cartao.closest(DESLIZA)) return;
  const r = cartao.getBoundingClientRect();
  x = limitar(((e.clientX - r.left) / r.width) * 2 - 1);
  y = limitar(((e.clientY - r.top) / r.height) * 2 - 1);
  pedirQuadro();
}
function pelaRolagem(e) {
  if (chegou || e.target.matches?.(DESLIZA)) return;
  const cartao = emFoco();
  if (!cartao) return;
  const r = cartao.getBoundingClientRect();
  y = limitar(((r.top + r.height / 2) / innerHeight - 0.5) * 2);
  x = limitar(-y * 0.6);
  pedirQuadro();
}

export function ligarReflexo() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // nunca pede permissão: onde os eventos chegam sozinhos, segue o movimento
  addEventListener('deviceorientation', aoInclinar);
  addEventListener('pointermove', peloToque, { passive: true });
  addEventListener('pointerdown', peloToque, { passive: true });
  addEventListener('scroll', pelaRolagem, { passive: true, capture: true });
}
