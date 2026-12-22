// O reflexo dos cartões acompanha o movimento do celular, para qualquer lado. O
// brilho que passa sozinho (.reflexo-auto) fica só onde não dá para ler o sensor:
// aparelho sem ele ou permissão negada. No iPhone o Safari só entrega o sensor
// depois de "Permitir", pedido no primeiro toque que leva a um cartão.
const CHAVE = 'norte:reflexo';
const GATILHOS = '.cc, [data-cartao], [data-novo-cartao], [data-ir="cartoes"], [data-banco], [data-conta], [data-reflexo]';
let ligado = false, negado = false, pedindo = false, chegou = false, base = null, x = 0, y = 0, quadro = 0;

const Sensor = () => globalThis.DeviceOrientationEvent;
const pedePermissao = () => typeof Sensor()?.requestPermission === 'function';
const limitar = (v) => Math.max(-1, Math.min(1, v));
const sozinho = (sim) => document.documentElement.classList.toggle('reflexo-auto', sim);

function pintar() {
  quadro = 0;
  document.documentElement.classList.add('reflexo-vivo');
  for (const el of document.querySelectorAll('.cc')) {
    el.style.setProperty('--gx', x.toFixed(3));
    el.style.setProperty('--gy', y.toFixed(3));
  }
  for (const g of document.querySelectorAll('[data-verniz]')) g.setAttribute('gradientTransform', `translate(${(x * 350).toFixed(0)} ${(y * 260).toFixed(0)})`);
}

function aoInclinar(e) {
  if (e.gamma == null || e.beta == null) return;
  if (!chegou) { chegou = true; sozinho(false); }
  // o "parado" é o jeito que a pessoa está segurando; acompanha bem devagar
  base = base == null ? e.beta : base + (e.beta - base) * 0.004;
  // suaviza o tremor da mão: a luz desliza até a posição em vez de pular
  x += (limitar(e.gamma / 30) - x) * 0.25;
  y += (limitar((e.beta - base) / 25) - y) * 0.25;
  if (!quadro && document.querySelector('.cc')) quadro = requestAnimationFrame(pintar);
}

function ouvir() {
  if (ligado) return;
  ligado = true;
  addEventListener('deviceorientation', aoInclinar);
}

/** Mostrar o botão de ligar? Só onde o aparelho exige permissão e ela ainda não veio. */
export const precisaPedirReflexo = () => pedePermissao() && !chegou && !negado;

/** Só funciona chamado dentro de um toque. */
export async function pedirReflexo() {
  if (pedindo || chegou) return;
  pedindo = true;
  try {
    if (await Sensor().requestPermission() === 'granted') { localStorage.setItem(CHAVE, '1'); ouvir(); } else { negado = true; sozinho(true); }
  } catch { /* fora de um toque: tenta de novo no próximo */ }
  pedindo = false;
}

export function ligarReflexo() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!Sensor()) { sozinho(true); return; }
  // onde não precisa de permissão os eventos já chegam; no iPhone, só depois dela
  ouvir();
  if (!pedePermissao()) {
    setTimeout(() => { if (!chegou) sozinho(true); }, 1500); // computador sem sensor
    return;
  }
  const noToque = (e) => {
    if (chegou || negado) { document.removeEventListener('click', noToque, true); return; }
    if (e.target.closest?.(GATILHOS)) pedirReflexo();
  };
  document.addEventListener('click', noToque, true);
}
