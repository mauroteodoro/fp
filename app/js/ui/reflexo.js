// O reflexo dos cartões acompanha a inclinação do celular. Sem sensor (ou sem
// permissão) fica o brilho que passa sozinho. No iPhone o Safari só entrega o
// sensor depois de um toque em "Permitir"; a escolha fica guardada no aparelho.
const CHAVE = 'norte:reflexo';
let ligado = false, negado = false, chegou = false, base = null, x = 0, y = 0, quadro = 0;

const Sensor = () => globalThis.DeviceOrientationEvent;
const pedePermissao = () => typeof Sensor()?.requestPermission === 'function';
const limitar = (v) => Math.max(-1, Math.min(1, v));

function pintar() {
  quadro = 0;
  document.documentElement.classList.add('reflexo-vivo');
  for (const el of document.querySelectorAll('.cc')) {
    el.style.setProperty('--gx', x.toFixed(3));
    el.style.setProperty('--gy', y.toFixed(3));
  }
  for (const g of document.querySelectorAll('[data-verniz]')) g.setAttribute('gradientTransform', `translate(${(x * 600).toFixed(0)} ${(y * 450).toFixed(0)})`);
}

function aoInclinar(e) {
  if (e.gamma == null || e.beta == null) return;
  chegou = true;
  // o "parado" é o jeito que a pessoa está segurando; acompanha devagar
  base = base == null ? e.beta : base + (e.beta - base) * 0.01;
  x = limitar(e.gamma / 25);
  y = limitar((e.beta - base) / 20);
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
  try {
    if (await Sensor().requestPermission() === 'granted') { localStorage.setItem(CHAVE, '1'); ouvir(); } else negado = true;
  } catch { negado = true; }
}

export function ligarReflexo() {
  if (!Sensor() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // onde não precisa de permissão os eventos já chegam; no iPhone, só depois dela
  ouvir();
  if (!pedePermissao() || !localStorage.getItem(CHAVE)) return;
  // já permitiu antes: retoma no primeiro toque num cartão
  const retomar = (e) => {
    if (!e.target.closest?.('.cc, [data-cartao]')) return;
    document.removeEventListener('click', retomar, true);
    pedirReflexo();
  };
  document.addEventListener('click', retomar, true);
}
