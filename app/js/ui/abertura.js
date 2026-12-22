// Abertura do norte (dez/2026, pedida pelo Mauro):
//   1. o "o" (o símbolo, com a agulha torta) já está no lugar; atrás, um mapa sóbrio;
//   2. uma linha fina nasce no pé da tela e se desenha até tocar o "o";
//   3. no toque, a agulha gira até o norte e, no mesmo instante, n, r, t, e
//      completam "norte" no meio da tela;
//   4. "norte" sobe inteiro ao cabeçalho, se recolhe ao "o" e a página aparece.
// Tudo é desenhado por nós em canvas, com um relógio só: o fundo (cor e mapa)
// é pintado uma vez numa folha própria, que só muda de opacidade; a cada quadro
// se redesenham apenas a linha e a palavra (no iPhone, repintar a tela inteira
// a cada quadro engasgava). No iPhone do Mauro,
// o canvas da linha aparecia e as camadas com imagens SVG animadas (mapa e letras)
// não; por isso nada aqui depende de imagem, camada ou animação do navegador.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
import { LETRAS, CAIXAS, O, LOGOTIPO } from './marca.js';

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
const chegada = curva(0.16, 1, 0.3, 1);
const mola = curva(0.34, 1.4, 0.5, 1);
/** Arranca devagar, segue e freia na chegada, sem mudança brusca de ritmo. */
const freio = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Quanto já andou um trecho que começa em `de` e dura `dur` (0 a 1). */
const trecho = (agora, de, dur) => Math.min(1, Math.max(0, (agora - de) / dur));

const meio = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** O começo de uma curva de Bézier até a fração `t` (de Casteljau). */
function cortar([p0, p1, p2, p3], t) {
  const a = meio(p0, p1, t), b = meio(p1, p2, t), c = meio(p2, p3, t);
  const d = meio(a, b, t), e = meio(b, c, t);
  return [p0, a, d, meio(d, e, t)];
}

// a linha só parte quando a página de trás já foi montada: montar no meio do
// desenho fazia a linha engasgar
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

/** Curva de nível: laço fechado e irregular em volta de (x, y). */
function nivel(g, x, y, r, fases) {
  g.beginPath();
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const m = 1 + 0.16 * Math.sin(2 * t + fases[0]) + 0.08 * Math.sin(3 * t + fases[1]) + 0.04 * Math.sin(5 * t + fases[2]);
    g[i ? 'lineTo' : 'moveTo'](x + r * m * Math.cos(t), y + r * m * 0.82 * Math.sin(t));
  }
  g.closePath();
  g.stroke();
}

/** O mapa (grade fina e curvas de nível), desenhado uma vez numa folha à parte. */
function mapa(vw, vh, cx, cy, livre, cor, dpr) {
  const folha = document.createElement('canvas');
  folha.width = Math.round(vw * dpr);
  folha.height = Math.round(vh * dpr);
  const g = folha.getContext('2d');
  g.scale(dpr, dpr);
  g.strokeStyle = cor;
  g.globalAlpha = 0.07;
  g.lineWidth = 1;
  const passo = 44;
  g.beginPath();
  // no meio do pixel, para a linha de 1 px não se espalhar em dois
  const alinhar = (v) => (Math.round(v * dpr) + 0.5) / dpr;
  for (let x = cx % passo; x < vw; x += passo) { g.moveTo(alinhar(x), 0); g.lineTo(alinhar(x), vh); }
  for (let y = cy % passo; y < vh; y += passo) { g.moveTo(0, alinhar(y)); g.lineTo(vw, alinhar(y)); }
  g.stroke();
  g.globalAlpha = 0.13;
  g.lineWidth = 1;
  const m = Math.min(vw, vh);
  for (const [hx, hy, n, fases] of [
    [vw * 0.12, vh * 0.82, 8, [0.3, 1.2, 2.1]],
    [vw * 0.9, vh * 0.16, 7, [1.9, 0.4, 0.8]],
    [vw * 0.82, vh * 0.95, 5, [2.6, 2.2, 0.1]],
  ]) {
    for (let j = 1; j <= n; j++) nivel(g, hx, hy, m * 0.06 * j, fases.map((f) => f + j * 0.12));
  }
  // limpa o miolo, onde fica a palavra
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-out';
  const veu = g.createRadialGradient(vw / 2, cy, 0, vw / 2, cy, livre);
  veu.addColorStop(0, 'rgba(0,0,0,1)');
  veu.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = veu;
  g.fillRect(0, 0, vw, vh);
  return folha;
}

const bezier = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return p0 * u * u * u + 3 * p1 * u * u * t + 3 * p2 * u * t * t + p3 * t * t * t;
};

/**
 * O caminho do pé da tela até o pé do "o": pontos igualmente espaçados, para o
 * carro andar em ritmo constante nas curvas e retas.
 */
function rotaAte(vw, vh, fimX, fimY) {
  const meio = [vw * 0.36, fimY + (vh - fimY) * 0.45];
  const c1 = [vw * 0.2, meio[1] + (vh - meio[1]) * 0.25];
  const trechos = [
    [[vw * 0.2, vh + 2], [vw * 0.48, vh - (vh - meio[1]) * 0.35], c1, meio],
    [meio, [2 * meio[0] - c1[0], 2 * meio[1] - c1[1]], [fimX, fimY + (vh - fimY) * 0.2], [fimX, fimY]],
  ];
  const finos = [];
  for (const [a, b, c, d] of trechos) {
    for (let i = finos.length ? 1 : 0; i <= 200; i++) finos.push([bezier(a[0], b[0], c[0], d[0], i / 200), bezier(a[1], b[1], c[1], d[1], i / 200)]);
  }
  const ate = [0];
  for (let i = 1; i < finos.length; i++) ate.push(ate[i - 1] + Math.hypot(finos[i][0] - finos[i - 1][0], finos[i][1] - finos[i - 1][1]));
  return { trechos, pontos: finos, ate, total: ate.at(-1) };
}

/**
 * Toca a abertura por cima da página. `alvo` é o símbolo do cabeçalho (onde o "o"
 * pousa no fim); `revelar` são os elementos que aparecem depois.
 * Devolve uma Promise que resolve quando a abertura termina (ou é pulada).
 */
export function tocarAbertura(alvo, revelar = []) {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
  const camada = document.createElement('div');
  camada.className = 'abertura';
  camada.setAttribute('aria-hidden', 'true');
  const atras = document.createElement('canvas');
  const tela = document.createElement('canvas');
  camada.append(atras, tela);
  document.body.append(camada);
  document.body.classList.add('com-abertura');
  const estilo = getComputedStyle(camada);
  const cor = estilo.color || '#1F1D1A';
  const fundo = getComputedStyle(document.documentElement).getPropertyValue('--noite').trim() || '#F2EFE9';
  // o tamanho da própria camada: é nela que a palavra fica centralizada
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
  atras.width = tela.width;
  atras.height = tela.height;
  atras.style.width = tela.style.width;
  atras.style.height = tela.style.height;

  const largura = Math.min(vw * 0.72, 520);
  const k = largura / LOGOTIPO.largura; // px por unidade da fonte, no centro
  const x0 = (vw - largura) / 2;
  const y0 = vh / 2 - O.centro[1] * k; // o meio do "o" no meio da tela
  const [ox, oy] = O.centro;
  const cx = x0 + ox * k, cy = y0 + oy * k;
  const folha = mapa(vw, vh, cx, cy, largura * 0.62, cor, dpr);
  const rota = rotaAte(vw, vh, cx, y0 + LOGOTIPO.altura * k + 3);
  const formas = Object.fromEntries(Object.entries(LETRAS).map(([n, d]) => [n, new Path2D(d)]));
  // o fundo, pintado uma vez só
  const gf = atras.getContext('2d');
  gf.fillStyle = fundo;
  gf.fillRect(0, 0, atras.width, atras.height);
  gf.drawImage(folha, 0, 0);

  // tempos (ms)
  const ANDA = 1200, INICIO = 150;
  const TOQUE = INICIO + ANDA;           // a linha encosta no "o"
  const SOBE = TOQUE + 650;              // "norte" fica legível no centro e sobe
  const RECOLHE = SOBE + 800 + 100;      // lá em cima, um instante, e recolhe
  const MOSTRA = RECOLHE + 350;          // a saudação e os botões entram
  const FIM = RECOLHE + 900;

  let destino = null; // medido na hora de subir, com a página já montada
  const medir = () => {
    const r = alvo ? alvo.getBoundingClientRect() : null;
    return r && r.width ? r : { left: 20, top: 16, height: 30 };
  };

  // a parte já andada: curvas de verdade, cortadas no ponto certo, num traço só
  // (sem emendas entre pedacinhos, que no iPhone podiam aparecer como pontos)
  function linha(parte) {
    const ate = rota.total * parte;
    if (ate <= 0) return;
    let i = 1;
    while (i < rota.pontos.length - 1 && rota.ate[i] < ate) i++;
    const f = Math.min(1, Math.max(0, (ate - rota.ate[i - 1]) / (rota.ate[i] - rota.ate[i - 1] || 1)));
    const onde = i - 1 + f; // em passos de 1/200 de trecho
    g.beginPath();
    g.moveTo(...rota.trechos[0][0]);
    let fim = rota.trechos[0][0];
    rota.trechos.forEach((t, n) => {
      const quanto = Math.min(1, onde / 200 - n);
      if (quanto <= 0) return;
      const [p0, p1, p2, p3] = cortar(t, quanto);
      g.bezierCurveTo(...p1, ...p2, ...p3);
      fim = p3;
    });
    g.lineWidth = 1.6;
    g.stroke();
    // só a bolinha da frente, guiando; some ao encostar no "o"
    const raio = 3.5 * Math.min(1, (1 - parte) / 0.04);
    if (raio > 0) {
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(fim[0], fim[1], raio, 0, Math.PI * 2);
      g.fill();
    }
  }

  function desenhar(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, vw, vh);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = g.strokeStyle = cor;

    // fundo, mapa e linha se desfazem quando a palavra sobe
    atras.style.opacity = String(1 - suave(trecho(t, SOBE + 100, 700)));
    g.globalAlpha = 0.55 * (1 - suave(trecho(t, SOBE - 100, 400)));
    if (g.globalAlpha > 0) linha(freio(trecho(t, INICIO, ANDA)));

    // a palavra: posição e escala entre o centro e o cabeçalho
    const sobe = suave(trecho(t, SOBE, 850));
    if (sobe > 0 && !destino) destino = medir();
    const para = destino || { left: 0, top: 0, height: 0 };
    const sFim = para.height / O.lado;
    const s = k + (sFim - k) * sobe;
    const px = x0 + (para.left - x0) * sobe;
    const py = y0 + (para.top - O.topo * sFim - y0) * sobe;
    const recolhe = suave(trecho(t, RECOLHE + 60, 750));
    const desliza = O.x * recolhe;

    const peca = (nome, alfa, dx) => {
      if (alfa <= 0) return;
      g.setTransform(dpr * s, 0, 0, dpr * s, dpr * (px + s * (dx - desliza)), dpr * py);
      g.globalAlpha = alfa;
      g.fillStyle = cor;
      g.fill(formas[nome], 'evenodd');
    };

    const entra = chegada(trecho(t, TOQUE, 380));
    ['n', 'r', 't', 'e'].forEach((nome, i) => {
      const [a0, a1] = CAIXAS[nome];
      const largo = a1 - a0;
      const atraso = nome === 'n' ? 0 : (2 - (i - 1)) * 60;
      const sai = suave(trecho(t, RECOLHE + atraso * 0.6, nome === 'n' ? 620 : 660 + (i - 1) * 40));
      const dx = (1 - entra) * (nome === 'n' ? 0.12 : -0.12) * largo
        + sai * (nome === 'n' ? -0.3 * largo : (ox - (a0 + a1) / 2) * 0.6);
      peca(nome, entra * (1 - sai), dx);
    });

    // o "o": já está lá com a agulha torta; no toque ela gira até o norte
    const gira = mola(trecho(t, TOQUE, 800));
    const angulo = (-140 * Math.PI) / 180 * (1 - gira);
    const sx = px + s * (ox - desliza), sy = py + s * oy;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(sx, sy);
    g.rotate(angulo);
    g.scale(s, s);
    g.translate(-ox, -oy);
    g.globalAlpha = suave(trecho(t, 0, 300));
    g.fillStyle = cor;
    g.fill(formas.o, 'evenodd');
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
