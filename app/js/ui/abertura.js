// Abertura do Vard (dez/2026, pedida pelo Mauro: minimalista, sem enfeite):
//   1. o V espera, num tom claro, no meio da tela. O primeiro quadro é HTML puro
//      (app/index.html), para aparecer na hora, antes de os módulos carregarem;
//   2. a linha do caminho sobe do pé da tela até ele;
//   3. quando encosta, o V inteiro escurece de uma vez (só dois tons, pedido do Mauro);
//   4. o V sobe ao cabeçalho e a página aparece.
// Um canvas, um relógio só; nada depende de imagem ou animação do navegador.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
import { PEDRAS, SIMBOLO } from './marca.js';

const CHAVE = 'norte:abertura-vista';

/** Curva de Bézier de tempo, como o cubic-bezier do CSS. */
function curva(x1, y1, x2, y2) {
  const eixo = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (eixo(x1, x2, m) < x) lo = m; else hi = m;
    }
    return eixo(y1, y2, (lo + hi) / 2);
  };
}

const suave = curva(0.45, 0, 0.2, 1);

/** Quanto já andou um trecho que começa em `de` e dura `dur` (0 a 1). */
const trecho = (agora, de, dur) => Math.min(1, Math.max(0, (agora - de) / dur));

// o caminho só começa quando a página de trás já foi montada: montar no meio
// da cena fazia o desenho engasgar
let liberar = () => {};
const pagina = new Promise((ok) => { liberar = ok; });
/** A página (ou o login) terminou de montar. */
export function paginaPronta() {
  requestAnimationFrame(() => requestAnimationFrame(liberar));
}

/** Deve tocar? (uma vez por sessão, e nunca com movimento reduzido) */
export function deveTocarAbertura() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !sessionStorage.getItem(CHAVE); } catch { return true; }
}

/** Pontos de uma curva de Bézier, para a linha avançar por eles. */
function curvaDoCaminho(a, b, c, d, n = 120) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [0, 1].map((e) => u * u * u * a[e] + 3 * u * u * t * b[e] + 3 * u * t * t * c[e] + t * t * t * d[e]);
  });
}

/**
 * Toca a abertura por cima da página. `alvo` é o símbolo do cabeçalho (onde o V
 * pousa no fim); `revelar` são os elementos que aparecem depois.
 * Devolve uma Promise que resolve quando a abertura termina (ou é pulada).
 */
export function tocarAbertura(alvo, revelar = []) {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
  const camada = document.createElement('div');
  camada.className = 'abertura';
  camada.setAttribute('aria-hidden', 'true');
  const tela = document.createElement('canvas');
  camada.append(tela);
  document.body.append(camada);
  document.body.classList.add('com-abertura');
  const cor = getComputedStyle(camada).color || '#1F1D1A';
  const fundo = getComputedStyle(document.documentElement).getPropertyValue('--noite').trim() || '#F2EFE9';
  // o tamanho da própria camada: é nela que o V fica centralizado
  const caixa = camada.getBoundingClientRect();
  const vw = caixa.width || innerWidth;
  // instalado no iPhone, a janela ainda pode vir menor que a tela: cobre a tela toda
  const inteira = navigator.standalone && innerHeight > innerWidth ? screen.height : 0;
  const vh = Math.max(caixa.height || innerHeight, inteira);
  camada.style.minHeight = `${vh}px`;
  const dpr = Math.min(3, devicePixelRatio || 1);
  tela.width = Math.round(vw * dpr);
  tela.height = Math.round(vh * dpr);
  tela.style.width = `${vw}px`;
  tela.style.height = `${vh}px`;
  const g = tela.getContext('2d');
  const claro = getComputedStyle(document.documentElement).getPropertyValue('--v-claro').trim() || '#C6C3BC';

  const alto = 96; // altura do V no meio da tela
  const k = alto / SIMBOLO.altura;
  const x0 = (vw - SIMBOLO.largura * k) / 2;
  const y0 = vh * 0.45 - alto / 2;
  const formas = Object.fromEntries(Object.entries(PEDRAS).map(([n, d]) => [n, new Path2D(d)]));
  // a linha do caminho: uma curva só, do pé da tela até a base do V
  const trilha = curvaDoCaminho([vw * 0.5, vh + 4], [vw * 0.2, vh * 0.8], [vw * 0.78, vh * 0.68], [vw / 2, y0 + alto + 10]);

  // tempos (ms)
  const INICIO = 150, ANDA = 1100;
  const TOQUE = INICIO + ANDA;           // a linha chega: o V acende
  const SOBE = TOQUE + 750;              // um instante aceso, e sobe
  const MOSTRA = SOBE + 450;             // o nome e os botões entram
  const FIM = SOBE + 800;

  let destino = null; // medido na hora de subir, com a página já montada
  const medir = () => {
    const r = alvo ? alvo.getBoundingClientRect() : null;
    return r && r.width ? r : { left: 20, top: 16, height: 30 };
  };

  function desenhar(t) {
    const sobe = suave(trecho(t, SOBE, 700));
    if (sobe > 0 && !destino) destino = medir();

    // o fundo se desfaz enquanto o V sobe
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, vw, vh);
    g.globalAlpha = 1 - suave(trecho(t, SOBE + 100, 650));
    g.fillStyle = fundo;
    g.fillRect(0, 0, vw, vh);

    // a linha: avança até o V e, na saída, se recolhe atrás dele
    const ate = Math.round(suave(trecho(t, INICIO, ANDA)) * (trilha.length - 1));
    const de = Math.round(suave(trecho(t, SOBE - 300, 550)) * (trilha.length - 1));
    if (ate > de) {
      g.globalAlpha = 1;
      g.strokeStyle = cor;
      g.lineWidth = 2;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      trilha.slice(de, ate + 1).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.stroke();
    }

    // o V: claro enquanto espera; escuro no instante em que a linha encosta
    const para = destino || { left: x0, top: y0, height: alto };
    const s = k + (para.height / SIMBOLO.altura - k) * sobe;
    const px = x0 + (para.left - x0) * sobe;
    const py = y0 + (para.top - y0) * sobe;
    g.globalAlpha = 1;
    g.fillStyle = t >= TOQUE ? cor : claro;
    g.setTransform(dpr * s, 0, 0, dpr * s, dpr * px, dpr * py);
    Object.values(formas).forEach((forma) => g.fill(forma));
    g.globalAlpha = 1;
  }

  revelar.forEach((r) => { r.style.opacity = '0'; r.style.transition = 'none'; });
  if (alvo) alvo.style.visibility = 'hidden';

  let quadro = 0;
  let pular = () => {};
  const fim = new Promise((ok) => {
    let antes = 0, tempo = 0, mostrou = false, pronta = false;
    // sem rede, não fica esperando para sempre
    Promise.race([pagina, new Promise((r) => setTimeout(r, 1500))]).then(() => { pronta = true; });
    pular = ok;
    const andar = (agora) => {
      // se o aparelho engasgar, a cena espera: nunca salta um pedaço
      tempo += antes ? Math.min(34, agora - antes) : 0;
      antes = agora;
      if (!pronta) tempo = Math.min(tempo, INICIO);
      desenhar(tempo);
      // o menu de baixo só entra com o fundo já transparente (antes ele piscava)
      if (tempo >= MOSTRA) document.body.classList.remove('com-abertura');
      if (!mostrou && tempo >= MOSTRA) {
        mostrou = true;
        revelar.forEach((r, i) => {
          r.style.transition = `opacity .5s ease ${i * 90}ms`;
          r.style.opacity = '1';
        });
      }
      if (tempo < FIM) quadro = requestAnimationFrame(andar); else ok();
    };
    desenhar(0); // o primeiro quadro já cobre a página
    document.querySelector('.abertura-inicial')?.remove(); // o canvas assume sem piscar
    quadro = requestAnimationFrame(andar);
  });
  camada.addEventListener('pointerdown', () => pular());
  return fim.then(() => {
    cancelAnimationFrame(quadro);
    document.body.classList.remove('com-abertura');
    revelar.forEach((r) => { r.style.opacity = ''; r.style.transition = ''; });
    if (alvo) alvo.style.visibility = '';
    camada.remove();
  });
}
