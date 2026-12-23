// Abertura do Vard (dez/2026, pedida pelo Mauro), contando a história do nome:
//   1. neblina fechada: não dá para ver o caminho;
//   2. um ponto de luz (o viajante) segue, e a cada trecho um marco de pedras
//      aparece antes de o anterior ficar para trás;
//   3. no fim do caminho as pedras do V se empilham e a neblina se abre;
//   4. "a", "r", "d" completam "Vard", que sobe ao cabeçalho e se recolhe ao V.
// Tudo é desenhado em canvas, com um relógio só. A neblina são duas folhas
// pintadas uma única vez, que só deslizam e perdem opacidade (leve no iPhone);
// a cada quadro se redesenham apenas o caminho, os marcos e a palavra. Nada
// depende de imagem ou animação do navegador.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
import { PEDRAS, LETRAS, CAIXAS, SIMBOLO, LOGOTIPO } from './marca.js';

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
/** Queda com um leve assentar no fim, como pedra pousando. */
const assenta = curva(0.5, 0, 0.45, 1.25);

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

/** Sorteio repetível, para a neblina sair igual em qualquer aparelho. */
function sorteio(semente) {
  let n = semente;
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}

/**
 * Uma folha de neblina: manchas largas e macias, pintada uma vez em baixa
 * resolução (o borrado não perde nada com isso) e mais larga que a tela, para
 * poder deslizar.
 */
function neblina(vw, vh, semente, escura) {
  const folha = document.createElement('canvas');
  const larg = vw * 2.4, res = 0.35;
  folha.width = Math.round(larg * res);
  folha.height = Math.round(vh * res);
  folha.style.width = `${larg}px`;
  folha.style.height = `${vh}px`;
  folha.style.left = `${-vw * 0.7}px`;
  const g = folha.getContext('2d');
  g.scale(res, res);
  const r = sorteio(semente);
  const cor = escura ? '150,148,142' : '128,126,118';
  for (let i = 0; i < 34; i++) {
    const x = r() * larg, y = (i / 34 + r() * 0.12) * vh, raio = vw * (0.28 + r() * 0.36);
    g.save();
    g.translate(x, y);
    g.scale(1, 0.42 + r() * 0.2);
    const m = g.createRadialGradient(0, 0, 0, 0, 0, raio);
    m.addColorStop(0, `rgba(${cor},${escura ? 0.1 : 0.13})`);
    m.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = m;
    g.fillRect(-raio, -raio, raio * 2, raio * 2);
    g.restore();
  }
  return folha;
}

/** Um marco pequeno: três pedras empilhadas, com a base em (x, y) e largura l. */
function marco(g, x, y, l, quanto) {
  const pedras = [[1, 0.3, 0], [0.74, 0.25, 0.05], [0.46, 0.22, -0.03]];
  let base = y;
  pedras.forEach(([larg, alt, torto], i) => {
    const q = Math.min(1, Math.max(0, quanto * 3 - i * 0.7));
    if (q <= 0) return;
    const w = l * larg, h = l * alt;
    g.globalAlpha = q;
    g.beginPath();
    g.ellipse(x + l * torto, base - h / 2 - (1 - q) * h * 1.5, w / 2, h / 2, torto, 0, Math.PI * 2);
    g.fill();
    base -= h + l * 0.035;
  });
  g.globalAlpha = 1;
}

/** Ponto do caminho (curvas suaves passando pelos marcos) e o desenho até ele. */
function caminho(paradas) {
  const pontos = [];
  for (let i = 1; i < paradas.length; i++) {
    const [ax, ay] = paradas[i - 1], [bx, by] = paradas[i];
    const meioY = (ay + by) / 2;
    for (let j = i === 1 ? 0 : 1; j <= 40; j++) {
      const t = j / 40, u = 1 - t;
      pontos.push([
        u * u * u * ax + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * bx,
        u * u * u * ay + 3 * u * u * t * meioY + 3 * u * t * t * meioY + t * t * t * by,
      ]);
    }
  }
  return pontos;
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
  const atras = document.createElement('canvas');
  const tela = document.createElement('canvas');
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

  const largura = Math.min(vw * 0.7, 500);
  const k = largura / LOGOTIPO.largura; // px por unidade do desenho, no centro
  const x0 = (vw - largura) / 2;
  const y0 = vh * 0.42 - (SIMBOLO.altura / 2) * k;
  // antes das letras, o V fica sozinho no meio da tela
  const noMeio = vw / 2 - (SIMBOLO.largura / 2) * k - x0;
  const formas = Object.fromEntries(Object.entries({ ...PEDRAS, ...LETRAS }).map(([n, d]) => [n, new Path2D(d)]));
  const escura = document.documentElement.dataset.tema === 'escuro';
  const nevoas = [neblina(vw, vh, 7, escura), neblina(vw, vh, 1931, escura)];
  camada.append(atras, ...nevoas, tela);
  const gf = atras.getContext('2d');
  gf.fillStyle = fundo;
  gf.fillRect(0, 0, atras.width, atras.height);

  // os marcos do caminho, do mais perto (embaixo, maior) ao mais longe
  const perto = Math.min(1.25, vw / 390);
  const marcos = [[vw * 0.24, vh * 0.86, 58 * perto], [vw * 0.74, vh * 0.72, 44 * perto], [vw * 0.33, vh * 0.61, 33 * perto]];
  const pe = y0 + SIMBOLO.altura * k + 6;
  const trilha = caminho([[vw * 0.5, vh + 20], ...marcos.map(([x, y]) => [x, y + 10]), [vw / 2, pe]]);

  // tempos (ms)
  const INICIO = 200, ANDA = 1900;
  const TOQUE = INICIO + ANDA;           // o viajante chega: o V se levanta
  const LE = TOQUE + 560;                // o marco está de pé; chegam as letras
  const SOBE = LE + 750;                 // "Vard" fica legível no centro e sobe
  const RECOLHE = SOBE + 800 + 100;      // lá em cima, um instante, e recolhe
  const MOSTRA = RECOLHE + 350;          // a saudação e os botões entram
  const FIM = RECOLHE + 900;

  let destino = null; // medido na hora de subir, com a página já montada
  const medir = () => {
    const r = alvo ? alvo.getBoundingClientRect() : null;
    return r && r.width ? r : { left: 20, top: 16, height: 30 };
  };

  function desenhar(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, vw, vh);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = g.strokeStyle = cor;

    // a neblina deriva o tempo todo; na chegada, as duas folhas se afastam
    const abreNevoa = suave(trecho(t, TOQUE - 100, 1100));
    nevoas.forEach((n, i) => {
      const lado = i ? 1 : -1;
      n.style.transform = `translate3d(${lado * (t * 0.014 - vw * 0.04 + abreNevoa * vw * 0.45)}px, 0, 0)`;
      n.style.opacity = String((1 - abreNevoa) * suave(trecho(t, -150, 300)));
    });
    // fundo se desfaz quando a palavra sobe
    atras.style.opacity = String(1 - suave(trecho(t, SOBE + 100, 700)));

    // o caminho: o rastro pontilhado, o viajante e os marcos que surgem da neblina
    const some = 1 - suave(trecho(t, SOBE - 250, 500));
    if (some > 0) {
      const andou = suave(trecho(t, INICIO, ANDA));
      const ate = Math.round(andou * (trilha.length - 1));
      g.globalAlpha = 0.45 * some;
      g.setLineDash([1, 9]);
      g.lineWidth = 2.4;
      g.beginPath();
      trilha.slice(0, ate + 1).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.stroke();
      g.setLineDash([]);
      marcos.forEach(([x, y, l], i) => {
        // cada marco aparece antes de o viajante chegar nele
        const surge = trecho(t, INICIO + i * (ANDA / 4.6), 620);
        g.save();
        g.translate(x, y);
        g.scale(some, some);
        marco(g, 0, 0, l, surge);
        g.restore();
      });
      const [vx, vy] = trilha[ate];
      const brilho = some * (1 - trecho(t, TOQUE - 120, 200)) * trecho(t, INICIO, 200);
      if (brilho > 0) {
        g.globalAlpha = 0.16 * brilho;
        g.beginPath(); g.arc(vx, vy, 13, 0, Math.PI * 2); g.fill();
        g.globalAlpha = brilho;
        g.beginPath(); g.arc(vx, vy, 4.5, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }

    // a palavra: posição e escala entre o centro e o cabeçalho
    const sobe = suave(trecho(t, SOBE, 850));
    if (sobe > 0 && !destino) destino = medir();
    const para = destino || { left: 0, top: 0, height: 0 };
    const sFim = para.height / SIMBOLO.altura;
    const s = k + (sFim - k) * sobe;
    const abre = suave(trecho(t, LE, 520)); // o V dá lugar às letras
    const px = x0 + noMeio * (1 - abre) + (para.left - x0) * sobe;
    const py = y0 + (para.top - y0) * sobe;

    const peca = (nome, alfa, dx, dy = 0) => {
      if (alfa <= 0) return;
      g.setTransform(dpr * s, 0, 0, dpr * s, dpr * (px + s * dx), dpr * (py + s * dy));
      g.globalAlpha = Math.min(1, alfa);
      g.fillStyle = cor;
      g.fill(formas[nome]);
    };

    // as pedras caem uma sobre a outra: base, meio e topo
    ['base', 'meio', 'topo'].forEach((nome, i) => {
      const de = TOQUE - 80 + i * 150;
      const cai = assenta(trecho(t, de, 420));
      peca(nome, suave(trecho(t, de, 220)), 0, -(1 - cai) * (260 + i * 60));
    });

    ['a', 'r', 'd'].forEach((nome, i) => {
      const [a0] = CAIXAS[nome];
      const entra = chegada(trecho(t, LE + 80 + i * 70, 420));
      const sai = suave(trecho(t, RECOLHE + 60 + (2 - i) * 50, 560 + i * 40));
      // entram pela direita; saem escorregando para dentro do V
      peca(nome, entra * (1 - sai), (1 - entra) * 120 - sai * (a0 - SIMBOLO.largura / 2) * 0.6);
    });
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
