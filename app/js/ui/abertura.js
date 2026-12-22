// Abertura do norte (dez/2026, pedida pelo Mauro):
//   1. o "o" (o símbolo, com a agulha torta) já está no lugar; atrás, um mapa sóbrio;
//   2. uma linha fina nasce no pé da tela e se desenha até tocar o "o";
//   3. no toque, a agulha gira até o norte e, no mesmo instante, n, r, t, e
//      completam "norte" no meio da tela;
//   4. "norte" sobe inteiro ao cabeçalho, se recolhe ao "o" e a página aparece.
// Tudo é desenhado por nós num único canvas, com um relógio só. No iPhone do Mauro,
// o canvas da linha aparecia e as camadas com imagens SVG animadas (mapa e letras)
// não; por isso nada aqui depende de imagem, camada ou animação do navegador.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
// Logotipo "norte": n, r, t, e da Syne 700 (OFL) e, no lugar do "o", o símbolo do app
// (o disco com a agulha no meio). Unidades da fonte, y para baixo.
const LETRAS = {
  n: 'M0 150H130V647H0ZM361 139Q407 139 446 151Q485 163 514 188Q543 213 559 252Q575 290 575 343V647H445V366Q445 303 414 274Q384 244 315 244Q263 244 221 264Q179 284 153 314Q127 345 123 378L122 327Q127 292 145 259Q163 226 194 198Q224 171 266 155Q308 139 361 139Z',
  o: 'M1177 397L1176 372L1172 348L1166 325L1157 301L1148 279L1135 257L1120 237L1105 218L1087 202L1067 186L1047 173L1024 161L1000 153L977 146L952 141L927 139L962 354L1064 399L962 444L917 546L872 444L770 399L872 354L907 139L882 141L857 146L832 153L810 161L787 173L766 187L746 203L728 219L713 238L698 258L685 281L676 302L668 327L661 351L658 375L657 400L658 425L662 451L669 476L678 500L688 523L702 545L717 565L734 584L754 600L774 616L796 629L819 639L843 648L868 654L894 658L919 659L944 657L969 653L994 647L1018 638L1041 628L1063 614L1083 598L1102 582L1119 562L1134 542L1147 520L1157 497L1166 472L1172 448L1176 422Z',
  r: 'M1261 647L1391 647L1391 374L1398 362L1407 346L1419 331L1428 321L1437 311L1448 302L1459 294L1472 286L1485 278L1499 272L1522 264L1546 259L1564 258L1582 257L1582 139L1568 139L1554 141L1541 143L1522 148L1511 152L1494 161L1479 170L1465 181L1453 192L1442 205L1431 218L1422 231L1414 245L1403 267L1396 284L1391 300L1391 150L1261 150Z',
  t: 'M1746 150L1618 150L1618 251L1746 251L1746 647L1876 647L1876 251L2004 251L2004 150L1876 150L1876 14L1746 14Z',
  e: 'M2521 482L2516 493L2510 503L2502 513L2492 522L2481 530L2467 538L2445 547L2421 554L2403 557L2384 558L2364 559L2346 558L2328 557L2312 554L2289 549L2274 544L2261 538L2248 531L2237 524L2226 516L2216 507L2203 492L2196 481L2190 471L2185 459L2180 448L2177 435L2175 423L2649 423L2650 407L2649 377L2647 348L2645 335L2639 309L2636 297L2632 285L2623 264L2617 253L2605 234L2590 217L2583 209L2566 194L2556 187L2537 175L2515 165L2503 161L2479 153L2453 147L2425 142L2395 140L2379 139L2347 139L2332 140L2302 142L2273 147L2246 153L2233 156L2208 165L2195 170L2173 181L2162 187L2141 201L2123 216L2106 232L2091 250L2084 260L2072 280L2062 301L2054 324L2048 348L2045 373L2044 400L2045 427L2049 452L2054 476L2062 499L2072 520L2085 540L2100 559L2116 576L2134 591L2154 605L2176 618L2199 628L2211 633L2237 642L2264 649L2277 651L2292 654L2321 657L2336 658L2367 659L2408 658L2445 653L2480 646L2501 640L2521 632L2548 619L2571 603L2586 592L2599 580L2605 573L2620 552L2632 530L2641 507L2647 482ZM2369 238L2380 239L2402 241L2422 245L2441 251L2449 255L2457 258L2473 268L2486 278L2491 284L2501 296L2506 302L2513 316L2515 323L2519 339L2520 347L2182 347L2187 332L2194 318L2198 311L2208 298L2219 286L2226 280L2240 270L2248 264L2256 260L2273 252L2292 246L2302 243L2312 241L2334 239L2345 238Z',
};
const G = { larg: 2650, alt: 659, oX: 657, oLado: 520, oTopo: 139, centroO: [917, 399] };
const CAIXAS = { n: [0, 575], o: [657, 1177], r: [1261, 1582], t: [1618, 2004], e: [2044, 2650] };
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
const saida = curva(0.65, 0.05, 0.25, 1);
const chegada = curva(0.16, 1, 0.3, 1);
const mola = curva(0.34, 1.4, 0.5, 1);
/** Arranca devagar, segue e freia na chegada. */
const freio = (t) => (t < 0.5 ? 2 * t * t : 1 - ((2 - 2 * t) ** 2) / 2);

/** Quanto já andou um trecho que começa em `de` e dura `dur` (0 a 1). */
const trecho = (agora, de, dur) => Math.min(1, Math.max(0, (agora - de) / dur));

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
  g.globalAlpha = 0.08;
  g.lineWidth = 0.6;
  const passo = 44;
  g.beginPath();
  for (let x = cx % passo; x < vw; x += passo) { g.moveTo(x, 0); g.lineTo(x, vh); }
  for (let y = cy % passo; y < vh; y += passo) { g.moveTo(0, y); g.lineTo(vw, y); }
  g.stroke();
  g.globalAlpha = 0.16;
  g.lineWidth = 0.8;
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
  return { pontos: finos, ate, total: ate.at(-1) };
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
  const tela = document.createElement('canvas');
  camada.append(tela);
  document.body.append(camada);
  const estilo = getComputedStyle(camada);
  const cor = estilo.color || '#1F1D1A';
  const fundo = getComputedStyle(document.documentElement).getPropertyValue('--noite').trim() || '#F2EFE9';
  const vw = innerWidth, vh = innerHeight;
  const dpr = Math.min(3, devicePixelRatio || 1);
  tela.width = Math.round(vw * dpr);
  tela.height = Math.round(vh * dpr);
  tela.style.width = `${vw}px`;
  tela.style.height = `${vh}px`;
  const g = tela.getContext('2d');

  const largura = Math.min(vw * 0.72, 520);
  const k = largura / G.larg; // px por unidade da fonte, no centro
  const x0 = (vw - largura) / 2;
  const y0 = vh / 2 - (G.alt * k) / 2;
  const [ox, oy] = G.centroO;
  const cx = x0 + ox * k, cy = y0 + oy * k;
  const folha = mapa(vw, vh, cx, cy, largura * 0.62, cor, dpr);
  const rota = rotaAte(vw, vh, cx, y0 + G.alt * k + 3);
  const formas = Object.fromEntries(Object.entries(LETRAS).map(([n, d]) => [n, new Path2D(d)]));

  // tempos (ms)
  const ANDA = 1500, INICIO = 350;
  const TOQUE = INICIO + ANDA;           // a linha encosta no "o"
  const SOBE = TOQUE + 1500;             // "norte" fica legível no centro e sobe
  const RECOLHE = SOBE + 1000 + 500;     // lá em cima, um instante, e recolhe
  const MOSTRA = RECOLHE + 700;          // a saudação e os botões entram
  const FIM = RECOLHE + 1300;

  let destino = null; // medido na hora de subir, com a página já montada
  const medir = () => {
    const r = alvo ? alvo.getBoundingClientRect() : null;
    return r && r.width ? r : { left: 20, top: 16, height: 30 };
  };

  function linha(parte) {
    const ate = rota.total * parte;
    if (ate <= 0) return;
    g.beginPath();
    g.moveTo(...rota.pontos[0]);
    let i = 1;
    while (i < rota.pontos.length && rota.ate[i] <= ate) g.lineTo(...rota.pontos[i++]);
    let fim = rota.pontos.at(-1);
    if (i < rota.pontos.length) {
      const a = rota.pontos[i - 1], b = rota.pontos[i];
      const f = (ate - rota.ate[i - 1]) / (rota.ate[i] - rota.ate[i - 1] || 1);
      fim = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      g.lineTo(...fim);
    }
    g.lineWidth = 1.4;
    g.stroke();
    if (parte < 1) {
      g.globalAlpha *= 2;
      g.beginPath();
      g.arc(fim[0], fim[1], 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  function desenhar(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, vw, vh);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = g.strokeStyle = cor;

    // fundo, mapa e linha se desfazem quando a palavra sobe
    const some = suave(trecho(t, SOBE + 250, 700));
    g.globalAlpha = 1 - some;
    g.fillStyle = fundo;
    g.fillRect(0, 0, vw, vh);
    g.fillStyle = cor;
    g.globalAlpha = suave(trecho(t, 0, 900)) * (1 - suave(trecho(t, SOBE, 700)));
    g.drawImage(folha, 0, 0, vw, vh);
    g.globalAlpha = 0.5 * (1 - suave(trecho(t, SOBE - 100, 400)));
    if (g.globalAlpha > 0) linha(freio(trecho(t, INICIO, ANDA)));

    // a palavra: posição e escala entre o centro e o cabeçalho
    const sobe = saida(trecho(t, SOBE, 1000));
    if (sobe > 0 && !destino) destino = medir();
    const para = destino || { left: 0, top: 0, height: 0 };
    const sFim = para.height / G.oLado;
    const s = k + (sFim - k) * sobe;
    const px = x0 + (para.left - x0) * sobe;
    const py = y0 + (para.top - G.oTopo * sFim - y0) * sobe;
    const recolhe = suave(trecho(t, RECOLHE + 150, 950));
    const desliza = G.oX * recolhe;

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
      const sai = suave(trecho(t, RECOLHE + atraso, nome === 'n' ? 800 : 850 + (i - 1) * 60));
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
    let antes = 0, tempo = 0, mostrou = false;
    pular = ok;
    const andar = (agora) => {
      // se o aparelho engasgar, a cena espera: nunca salta um pedaço
      tempo += antes ? Math.min(34, agora - antes) : 0;
      antes = agora;
      desenhar(tempo);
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
    revelar.forEach((r) => { r.style.opacity = ''; r.style.transition = ''; });
    if (alvo) alvo.style.visibility = '';
    camada.remove();
  });
}
