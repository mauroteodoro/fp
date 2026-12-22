// Abertura do norte (dez/2026, pedida pelo Mauro):
//   1. aparece o "o", já no lugar que terá na palavra centralizada, e atrás um
//      mapa sóbrio (grade fina, curvas de nível);
//   2. uma linha fina nasce no pé da tela e vai se desenhando até o "o", com um
//      ponto na frente, como um carro andando. Nada nela se move depois de desenhado;
//   3. quando chega, a agulha gira no meio do "o" e, no mesmo instante, n, r, t, e
//      completam "norte" no centro da tela;
//   4. o mapa e a linha se desfazem e "norte" sobe inteiro ao cabeçalho; lá as
//      outras letras se recolhem e fica só o "o".
// Para ficar lisa no iPhone: letras e mapa são imagens prontas animadas só por
// transform e opacity; a linha é um canvas em que cada quadro acrescenta apenas o
// trecho novo (nada é redesenhado).
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
// Logotipo "norte": n, r, t, e da Syne 700 (OFL) e, no lugar do "o", o símbolo do app
// (o disco com a agulha no meio). Unidades da fonte, y para baixo. ANEL é o "o" sem a
// agulha, como ele aparece no começo da abertura.
const LETRAS = {
  n: 'M0 150H130V647H0ZM361 139Q407 139 446 151Q485 163 514 188Q543 213 559 252Q575 290 575 343V647H445V366Q445 303 414 274Q384 244 315 244Q263 244 221 264Q179 284 153 314Q127 345 123 378L122 327Q127 292 145 259Q163 226 194 198Q224 171 266 155Q308 139 361 139Z',
  o: 'M1177 397L1176 372L1172 348L1166 325L1157 301L1148 279L1135 257L1120 237L1105 218L1087 202L1067 186L1047 173L1024 161L1000 153L977 146L952 141L927 139L962 354L1064 399L962 444L917 546L872 444L770 399L872 354L907 139L882 141L857 146L832 153L810 161L787 173L766 187L746 203L728 219L713 238L698 258L685 281L676 302L668 327L661 351L658 375L657 400L658 425L662 451L669 476L678 500L688 523L702 545L717 565L734 584L754 600L774 616L796 629L819 639L843 648L868 654L894 658L919 659L944 657L969 653L994 647L1018 638L1041 628L1063 614L1083 598L1102 582L1119 562L1134 542L1147 520L1157 497L1166 472L1172 448L1176 422Z',
  r: 'M1261 647L1391 647L1391 374L1398 362L1407 346L1419 331L1428 321L1437 311L1448 302L1459 294L1472 286L1485 278L1499 272L1522 264L1546 259L1564 258L1582 257L1582 139L1568 139L1554 141L1541 143L1522 148L1511 152L1494 161L1479 170L1465 181L1453 192L1442 205L1431 218L1422 231L1414 245L1403 267L1396 284L1391 300L1391 150L1261 150Z',
  t: 'M1746 150L1618 150L1618 251L1746 251L1746 647L1876 647L1876 251L2004 251L2004 150L1876 150L1876 14L1746 14Z',
  e: 'M2521 482L2516 493L2510 503L2502 513L2492 522L2481 530L2467 538L2445 547L2421 554L2403 557L2384 558L2364 559L2346 558L2328 557L2312 554L2289 549L2274 544L2261 538L2248 531L2237 524L2226 516L2216 507L2203 492L2196 481L2190 471L2185 459L2180 448L2177 435L2175 423L2649 423L2650 407L2649 377L2647 348L2645 335L2639 309L2636 297L2632 285L2623 264L2617 253L2605 234L2590 217L2583 209L2566 194L2556 187L2537 175L2515 165L2503 161L2479 153L2453 147L2425 142L2395 140L2379 139L2347 139L2332 140L2302 142L2273 147L2246 153L2233 156L2208 165L2195 170L2173 181L2162 187L2141 201L2123 216L2106 232L2091 250L2084 260L2072 280L2062 301L2054 324L2048 348L2045 373L2044 400L2045 427L2049 452L2054 476L2062 499L2072 520L2085 540L2100 559L2116 576L2134 591L2154 605L2176 618L2199 628L2211 633L2237 642L2264 649L2277 651L2292 654L2321 657L2336 658L2367 659L2408 658L2445 653L2480 646L2501 640L2521 632L2548 619L2571 603L2586 592L2599 580L2605 573L2620 552L2632 530L2641 507L2647 482ZM2369 238L2380 239L2402 241L2422 245L2441 251L2449 255L2457 258L2473 268L2486 278L2491 284L2501 296L2506 302L2513 316L2515 323L2519 339L2520 347L2182 347L2187 332L2194 318L2198 311L2208 298L2219 286L2226 280L2240 270L2248 264L2256 260L2273 252L2292 246L2302 243L2312 241L2334 239L2345 238Z',
};
const ANEL = 'M1177 396L1175 370L1171 345L1165 320L1156 297L1145 274L1131 252L1116 232L1099 213L1079 196L1059 181L1037 168L1014 158L989 149L965 143L939 140L914 139L888 141L863 145L838 151L815 160L792 171L770 185L750 200L731 217L714 237L699 257L686 279L676 302L667 327L661 351L658 377L657 402L659 428L663 453L669 478L678 501L689 524L703 546L718 566L735 585L755 602L775 617L797 630L820 640L845 649L869 655L895 658L920 659L946 657L971 653L996 647L1019 638L1042 627L1064 613L1084 598L1103 581L1120 561L1135 541L1148 519L1158 496L1167 471L1173 447L1176 421ZM1029 400L1028 411L1026 422L1024 433L1020 443L1015 453L1009 462L1003 471L995 479L987 486L978 493L968 498L959 503L948 506L937 509L927 510L916 511L905 510L894 508L883 506L873 502L863 497L854 491L845 485L837 477L830 469L823 460L818 450L813 441L810 430L807 419L806 409L805 398L806 387L808 376L810 365L814 355L819 345L825 336L831 327L839 319L847 312L856 305L866 300L875 295L886 292L897 289L907 288L918 287L929 288L940 290L951 292L961 296L971 301L980 307L989 313L997 321L1004 329L1011 338L1016 348L1021 357L1024 368L1027 379L1028 389Z';
const G = { larg: 2650, alt: 659, oX: 657, oLado: 520, oTopo: 139, centroO: [917, 399] };
const CAIXAS = { n: [0, 575], o: [657, 1177], r: [1261, 1582], t: [1618, 2004], e: [2044, 2650] };
const CHAVE = 'norte:abertura-vista';

const suave = 'cubic-bezier(.45,0,.2,1)';
const saida = 'cubic-bezier(.65,.05,.25,1)';
const chegada = 'cubic-bezier(.16,1,.3,1)';

/** Deve tocar? (uma vez por sessão, e nunca com movimento reduzido) */
export function deveTocarAbertura() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !sessionStorage.getItem(CHAVE); } catch { return true; }
}

const f1 = (n) => n.toFixed(1);

/** Curva de nível: laço fechado e irregular em volta de (x, y). */
function nivel(x, y, r, fases) {
  let d = '';
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const m = 1 + 0.16 * Math.sin(2 * t + fases[0]) + 0.08 * Math.sin(3 * t + fases[1]) + 0.04 * Math.sin(5 * t + fases[2]);
    d += `${i ? 'L' : 'M'}${f1(x + r * m * Math.cos(t))} ${f1(y + r * m * 0.82 * Math.sin(t))}`;
  }
  return d + 'Z';
}

/** O mapa: grade fina, curvas de nível e o meridiano que passa pelo "o". */
function mapa(vw, vh, cx, cy, topoO, livre, cor) {
  const linhas = [];
  const passo = 44;
  for (let x = cx % passo; x < vw; x += passo) linhas.push(`<path d="M${f1(x)} 0V${vh}"/>`);
  for (let y = cy % passo; y < vh; y += passo) linhas.push(`<path d="M0 ${f1(y)}H${vw}"/>`);
  const curvas = [];
  const m = Math.min(vw, vh);
  for (const [hx, hy, n, fases] of [
    [vw * 0.12, vh * 0.82, 8, [0.3, 1.2, 2.1]],
    [vw * 0.9, vh * 0.16, 7, [1.9, 0.4, 0.8]],
    [vw * 0.82, vh * 0.95, 5, [2.6, 2.2, 0.1]],
  ]) {
    for (let j = 1; j <= n; j++) curvas.push(`<path d="${nivel(hx, hy, m * 0.06 * j, fases.map((f) => f + j * 0.12))}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">
<defs><radialGradient id="v" gradientUnits="userSpaceOnUse" cx="${f1(vw / 2)}" cy="${f1(cy)}" r="${f1(Math.hypot(vw, vh) * 0.6)}">
<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${Math.min(0.9, livre / (Math.hypot(vw, vh) * 0.6)).toFixed(3)}" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></radialGradient>
<mask id="m"><rect width="${vw}" height="${vh}" fill="url(#v)"/></mask></defs>
<g mask="url(#m)" fill="none" stroke="${cor}">
<g stroke-width=".6" stroke-opacity=".08">${linhas.join('')}</g>
<g stroke-width=".8" stroke-opacity=".16">${curvas.join('')}</g>
</g>
</svg>`;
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

/** Desenha a rota num canvas, um trecho novo por quadro; `ponta` anda na frente. */
function desenhista(tela, ponta, rota, cor, dpr) {
  const g = tela.getContext('2d');
  g.scale(dpr, dpr);
  Object.assign(g, { strokeStyle: cor, lineWidth: 1.4, lineCap: 'round', lineJoin: 'round' });
  let feito = 0, i = 1, fim = rota.pontos[0];
  return (parte) => {
    const alvo = rota.total * parte;
    if (alvo <= feito) return;
    g.beginPath();
    g.moveTo(fim[0], fim[1]);
    while (i < rota.pontos.length && rota.ate[i] <= alvo) g.lineTo(...rota.pontos[i++]);
    if (i < rota.pontos.length) {
      const a = rota.pontos[i - 1], b = rota.pontos[i];
      const f = (alvo - rota.ate[i - 1]) / (rota.ate[i] - rota.ate[i - 1] || 1);
      fim = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      g.lineTo(fim[0], fim[1]);
    } else fim = rota.pontos.at(-1);
    g.stroke();
    feito = alvo;
    ponta.style.transform = `translate3d(${fim[0]}px, ${fim[1]}px, 0)`;
  };
}

/** Arranca devagar, segue e freia na chegada. */
const freio = (t) => (t < 0.5 ? 2 * t * t : 1 - ((2 - 2 * t) ** 2) / 2);

function imagem(svg, classe, pai, estilo = {}) {
  const img = new Image();
  img.decoding = 'async';
  img.alt = '';
  img.className = classe;
  Object.assign(img.style, estilo);
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  pai.append(img);
  return img;
}

function div(classe, pai, estilo = {}) {
  const e = document.createElement('div');
  e.className = classe;
  Object.assign(e.style, estilo);
  pai.append(e);
  return e;
}

/**
 * Toca a abertura por cima da página. `alvo` é o símbolo do cabeçalho (onde o "o"
 * com a agulha pousa no fim); `revelar` são os elementos que aparecem depois.
 * Devolve uma Promise que resolve quando a abertura termina (ou é pulada).
 */
export function tocarAbertura(alvo, revelar = []) {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
  const camada = document.createElement('div');
  camada.className = 'abertura';
  camada.setAttribute('aria-hidden', 'true');
  document.body.append(camada);
  const cor = getComputedStyle(camada).color || '#0A0A0A';
  const vw = innerWidth, vh = innerHeight;
  const largura = Math.min(vw * 0.72, 520);
  const k = largura / G.larg;
  const altura = G.alt * k;
  const x0 = Math.round((vw - largura) / 2); // posições inteiras: nada treme por subpixel
  const y0 = Math.round(vh / 2 - altura / 2);
  const [ox] = G.centroO;
  const cx = x0 + ox * k, cy = y0 + G.centroO[1] * k;
  const px = (u) => `${u * k}px`;

  const veu = div('abertura__veu', camada);
  const fundo = imagem(mapa(vw, vh, cx, cy, y0 + G.oTopo * k - 4, largura * 0.62, cor), 'abertura__mapa', camada, { transformOrigin: `${cx}px ${cy}px` });
  // a linha nasce no pé da tela e termina no pé do "o", que já está no lugar final
  const trilho = div('abertura__trilho', camada);
  const dpr = Math.min(3, devicePixelRatio || 1);
  const tela = document.createElement('canvas');
  tela.className = 'abertura__rota';
  tela.width = Math.round(vw * dpr);
  tela.height = Math.round(vh * dpr);
  tela.style.width = `${vw}px`;
  tela.style.height = `${vh}px`;
  trilho.append(tela);
  const ponta = div('abertura__ponta', trilho);
  const desenhar = desenhista(tela, ponta, rotaAte(vw, vh, cx, y0 + G.alt * k + 3), cor, dpr);

  // a palavra: palavra (sobe ao cabeçalho) > deslize (recolhe à esquerda) > letras
  const palavra = div('abertura__palavra', camada, { width: `${largura}px`, height: `${altura}px`, transform: `translate(${x0}px, ${y0}px)` });
  const deslize = div('abertura__deslize', palavra);
  const letras = {};
  const caixas = CAIXAS;
  for (const nome of ['n', 'r', 't', 'e', 'o']) { // o "o" por último: as outras passam por baixo dele
    const [a0, a1] = caixas[nome];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(a1 - a0) * k}" height="${altura}" viewBox="${a0} 0 ${a1 - a0} ${G.alt}"><path fill="${cor}" fill-rule="evenodd" d="${LETRAS[nome]}"/></svg>`;
    letras[nome] = div('abertura__letra', deslize, { left: px(a0), width: px(a1 - a0), height: `${altura}px` });
    imagem(svg, '', letras[nome]);
  }
  // o "o" começa como anel; a agulha surge girando até o norte (o disco é redondo: só a agulha parece girar)
  const [o0, o1] = caixas.o;
  const anel = imagem(`<svg xmlns="http://www.w3.org/2000/svg" width="${(o1 - o0) * k}" height="${altura}" viewBox="${o0} 0 ${o1 - o0} ${G.alt}"><path fill="${cor}" fill-rule="evenodd" d="${ANEL}"/></svg>`, 'abertura__anel', letras.o);
  const simbolo = letras.o.querySelector('img');
  simbolo.classList.add('abertura__simbolo');
  simbolo.style.transformOrigin = `50% ${G.centroO[1] * k}px`;

  const anims = [];
  const a = (alvoEl, quadros, opcoes) => { const an = alvoEl.animate(quadros, { fill: 'both', ...opcoes }); anims.push(an); return an; };
  revelar.forEach((r) => { r.style.opacity = '0'; });
  if (alvo) alvo.style.visibility = 'hidden';

  const imagens = [...camada.querySelectorAll('img')];
  const prontas = Promise.race([
    Promise.all(imagens.map((i) => i.decode().catch(() => {}))),
    new Promise((ok) => setTimeout(ok, 1200)), // se algo demorar, toca assim mesmo
  ]);

  let pular = () => {};
  let quadro = 0;
  const fim = new Promise((ok) => {
    let relogio = 0;
    pular = () => { clearTimeout(relogio); ok(); };
    // o relógio só começa com as imagens prontas e dois quadros depois: nada engasga nem é pulado
    prontas.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      // 1. primeiro só o "o"; o mapa aparece atrás (só transparência)
      a(letras.o, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 80, easing: chegada });
      a(fundo, [{ opacity: 0 }, { opacity: 1 }], { duration: 1100, delay: 150, easing: suave });
      // 2. a linha se desenha do pé da tela até o "o", com o ponto na frente
      const PARTE = 400, ANDA = 1300, CHEGA = PARTE + ANDA;
      let inicio = 0;
      const andar = (agora) => {
        inicio ||= agora;
        const t = Math.min(1, Math.max(0, (agora - inicio - PARTE) / ANDA));
        desenhar(freio(t));
        if (t < 1) quadro = requestAnimationFrame(andar);
      };
      quadro = requestAnimationFrame(andar);
      a(ponta, [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .9 }, { opacity: 0 }], { duration: ANDA + 200, delay: PARTE, easing: 'linear' });
      // 3. chegou: a agulha gira no meio do "o" e n, r, t, e completam "norte"
      a(simbolo, [{ opacity: 0, transform: 'rotate(-200deg)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: CHEGA, easing: chegada });
      a(anel, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: CHEGA, easing: suave });
      ['n', 'r', 't', 'e'].forEach((n, i) => a(letras[n], [
        { opacity: 0, transform: `translateX(${n === 'n' ? 8 : -8}%)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 520, delay: CHEGA + i * 55, easing: chegada }));

      // 4. "norte" inteiro sobe ao cabeçalho e lá se recolhe ao símbolo
      const T = CHEGA + 1400; // pronto e centralizado por ~0,7 s antes de subir
      const para = alvo ? alvo.getBoundingClientRect() : { left: 20, top: 16, width: 24, height: 34 };
      const kFim = para.height / (G.oLado * k); // o "o" fica do tamanho do símbolo do cabeçalho
      a(palavra, [
        { transform: `translate(${x0}px, ${y0}px)` },
        { transform: `translate(${Math.round(para.left)}px, ${Math.round(para.top - G.oTopo * k * kFim)}px) scale(${kFim})` },
      ], { duration: 1000, delay: T, easing: saida, fill: 'forwards' });
      a(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: T, easing: suave, fill: 'forwards' });
      a(trilho, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: T - 100, easing: suave, fill: 'forwards' });
      a(veu, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: T + 300, easing: suave, fill: 'forwards' });
      const R = T + 1000 + 500; // lá em cima, "norte" fica legível por ~0,5 s e então se recolhe
      a(deslize, [{ transform: 'none' }, { transform: `translateX(${-G.oX * k}px)` }], { duration: 950, delay: R + 150, easing: suave, fill: 'forwards' });
      a(letras.n, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-30%)' }], { duration: 800, delay: R, easing: suave, fill: 'forwards' });
      ['r', 't', 'e'].forEach((n, i) => {
        const [a0, a1] = caixas[n];
        a(letras[n], [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: `translateX(${(ox - (a0 + a1) / 2) * k * 0.6}px)` },
        ], { duration: 850 + i * 60, delay: R + (2 - i) * 60, easing: suave, fill: 'forwards' });
      });
      revelar.forEach((r, i) => a(r, [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: R + 800 + i * 80, easing: suave }));
      relogio = setTimeout(ok, R + 1400);
    })));
  });
  camada.addEventListener('pointerdown', () => pular());
  return fim.then(() => {
    cancelAnimationFrame(quadro);
    anims.forEach((an) => an.cancel());
    revelar.forEach((r) => { r.style.opacity = ''; });
    if (alvo) alvo.style.visibility = '';
    camada.remove();
  });
}
