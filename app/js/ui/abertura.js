// Abertura do Norte (dez/2026, décima versão, pedida pelo Mauro):
//   1. aparece o "o" sozinho, no centro da tela, e atrás um mapa sóbrio
//      (grade fina, curvas de nível);
//   2. uma linha fina e curva sobe do pé da tela e encosta no "o";
//   3. no mesmo instante, a agulha surge no meio do "o" e N, r, t, e completam
//      "Norte"; a palavra se ajusta para ficar centralizada;
//   4. o mapa se desfaz e "Norte" sobe inteiro ao cabeçalho; lá as outras letras
//      se recolhem e fica só o símbolo (o "o" com a agulha no meio).
// Para ficar lisa no iPhone: cada parte é uma imagem pronta (SVG decodificado
// antes de começar) numa camada própria, e só transform e opacity são animados.
// O relógio só começa quando as imagens estão prontas para aparecer.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
// Logotipo "Norte": N, r, t, e da Syne 700 (OFL) e, no lugar do "o", o símbolo do app
// (o disco com a agulha no meio). Unidades da fonte, y para baixo. ANEL é o "o" sem a
// agulha, como ele aparece no começo da abertura.
const LETRAS = {
  n: 'M133 177L614 647L747 647L747 0L614 0L614 474L133 0L0 0L0 647L133 647Z',
  o: 'M1368 397L1367 372L1363 348L1357 325L1348 301L1339 279L1326 257L1311 237L1296 218L1278 202L1258 186L1238 173L1215 161L1191 153L1168 146L1143 141L1118 139L1153 354L1255 399L1153 444L1108 546L1063 444L961 399L1063 354L1098 139L1073 141L1048 146L1023 153L1001 161L978 173L957 187L937 203L919 219L904 238L889 258L876 281L867 302L859 327L852 351L849 375L848 400L849 425L853 451L860 476L869 500L879 523L893 545L908 565L925 584L945 600L965 616L987 629L1010 639L1034 648L1059 654L1085 658L1110 659L1135 657L1160 653L1185 647L1209 638L1232 628L1254 614L1274 598L1293 582L1310 562L1325 542L1338 520L1348 497L1357 472L1363 448L1367 422Z',
  r: 'M1452 647L1582 647L1582 374L1589 362L1598 346L1610 331L1619 321L1628 311L1639 302L1650 294L1663 286L1676 278L1690 272L1713 264L1737 259L1755 258L1773 257L1773 139L1759 139L1745 141L1732 143L1713 148L1702 152L1685 161L1670 170L1656 181L1644 192L1633 205L1622 218L1613 231L1605 245L1594 267L1587 284L1582 300L1582 150L1452 150Z',
  t: 'M1937 150L1809 150L1809 251L1937 251L1937 647L2067 647L2067 251L2195 251L2195 150L2067 150L2067 14L1937 14Z',
  e: 'M2712 482L2707 493L2701 503L2693 513L2683 522L2672 530L2658 538L2636 547L2612 554L2594 557L2575 558L2555 559L2537 558L2519 557L2503 554L2480 549L2465 544L2452 538L2439 531L2428 524L2417 516L2407 507L2394 492L2387 481L2381 471L2376 459L2371 448L2368 435L2366 423L2840 423L2841 407L2840 377L2838 348L2836 335L2830 309L2827 297L2823 285L2814 264L2808 253L2796 234L2781 217L2774 209L2757 194L2747 187L2728 175L2706 165L2694 161L2670 153L2644 147L2616 142L2586 140L2570 139L2538 139L2523 140L2493 142L2464 147L2437 153L2424 156L2399 165L2386 170L2364 181L2353 187L2332 201L2314 216L2297 232L2282 250L2275 260L2263 280L2253 301L2245 324L2239 348L2236 373L2235 400L2236 427L2240 452L2245 476L2253 499L2263 520L2276 540L2291 559L2307 576L2325 591L2345 605L2367 618L2390 628L2402 633L2428 642L2455 649L2468 651L2483 654L2512 657L2527 658L2558 659L2599 658L2636 653L2671 646L2692 640L2712 632L2739 619L2762 603L2777 592L2790 580L2796 573L2811 552L2823 530L2832 507L2838 482ZM2560 238L2571 239L2593 241L2613 245L2632 251L2640 255L2648 258L2664 268L2677 278L2682 284L2692 296L2697 302L2704 316L2706 323L2710 339L2711 347L2373 347L2378 332L2385 318L2389 311L2399 298L2410 286L2417 280L2431 270L2439 264L2447 260L2464 252L2483 246L2493 243L2503 241L2525 239L2536 238Z',
};
const ANEL = 'M1368 396L1366 370L1362 345L1356 320L1347 297L1336 274L1322 252L1307 232L1290 213L1270 196L1250 181L1228 168L1205 158L1180 149L1156 143L1130 140L1105 139L1079 141L1054 145L1029 151L1006 160L983 171L961 185L941 200L922 217L905 237L890 257L877 279L867 302L858 327L852 351L849 377L848 402L850 428L854 453L860 478L869 501L880 524L894 546L909 566L926 585L946 602L966 617L988 630L1011 640L1036 649L1060 655L1086 658L1111 659L1137 657L1162 653L1187 647L1210 638L1233 627L1255 613L1275 598L1294 581L1311 561L1326 541L1339 519L1349 496L1358 471L1364 447L1367 421ZM1220 400L1219 411L1217 422L1215 433L1211 443L1206 453L1200 462L1194 471L1186 479L1178 486L1169 493L1159 498L1150 503L1139 506L1128 509L1118 510L1107 511L1096 510L1085 508L1074 506L1064 502L1054 497L1045 491L1036 485L1028 477L1021 469L1014 460L1009 450L1004 441L1001 430L998 419L997 409L996 398L997 387L999 376L1001 365L1005 355L1010 345L1016 336L1022 327L1030 319L1038 312L1047 305L1057 300L1066 295L1077 292L1088 289L1098 288L1109 287L1120 288L1131 290L1142 292L1152 296L1162 301L1171 307L1180 313L1188 321L1195 329L1202 338L1207 348L1212 357L1215 368L1218 379L1219 389Z';
const G = { larg: 2841, alt: 659, oX: 848, oLado: 520, oTopo: 139, centroO: [1108, 399] };
const CAIXAS = {n: [0, 747], o: [848, 1368], r: [1452, 1773], t: [1809, 2195], e: [2235, 2841]};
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

/** O caminho: sai do pé da tela e sobe, em curvas suaves, até o pé do "o". */
/**
 * O caminho: sobe do pé da tela, em curvas suaves, até o pé do "o". A imagem é
 * mais alta que a tela (`extra` px abaixo dela): assim a linha pode subir
 * deslizando, sem esticar, e nunca aparece a ponta de baixo.
 */
function caminho(vw, vh, extra, fimX, fimY, cor) {
  // curvas que se emendam sem quina (o controle de cada lado é espelhado)
  const marco = [vw * 0.34, vh * 0.66];
  const c1 = [vw * 0.22, vh * 0.71];
  const c2 = [2 * marco[0] - c1[0], 2 * marco[1] - c1[1]];
  const pe = [vw * 0.06, vh + 4];
  const c0 = [vw * 0.3, vh * 0.9];
  const cAntes = [2 * pe[0] - c0[0], 2 * pe[1] - c0[1]];
  const d = `M${f1(-vw * 0.2)} ${f1(vh + extra)}C${f1(-vw * 0.26)} ${f1(vh + extra * 0.5)} ${f1(cAntes[0])} ${f1(cAntes[1])} ${f1(pe[0])} ${f1(pe[1])}`
    + `C${f1(c0[0])} ${f1(c0[1])} ${f1(c1[0])} ${f1(c1[1])} ${f1(marco[0])} ${f1(marco[1])}`
    + `C${f1(c2[0])} ${f1(c2[1])} ${f1(fimX)} ${f1(fimY + vh * 0.07)} ${f1(fimX)} ${f1(fimY)}`;
  const h = vh + extra;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${h}" viewBox="0 0 ${vw} ${h}"><path d="${d}" fill="none" stroke="${cor}" stroke-width="1.3" stroke-opacity=".45" stroke-linecap="round"/><circle cx="${f1(marco[0])}" cy="${f1(marco[1])}" r="3" fill="${cor}" fill-opacity=".55"/></svg>`;
}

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
  const [ox, oy] = G.centroO;
  const cx = x0 + ox * k, cy = y0 + oy * k;
  const px = (u) => `${u * k}px`;

  const veu = div('abertura__veu', camada);
  const fundo = imagem(mapa(vw, vh, cx, cy, y0 + G.oTopo * k - 4, largura * 0.62, cor), 'abertura__mapa', camada, { transformOrigin: `${cx}px ${cy}px` });
  // o caminho sobe deslizando, numa camada só, até encostar no "o"; nada se estica
  // (no Safari, um efeito de escala é redesenhado ao terminar e a linha fina "pula")
  const fimRota = Math.round(y0 + G.alt * k + 3);
  const subida = Math.round(vh - fimRota + 24);
  // no começo o "o" fica no centro da tela; quando a palavra se completa, tudo desliza
  // junto (palavra e linha) até a palavra inteira ficar centralizada
  const centrar = Math.round(vw / 2 - cx);
  const trilho = div('abertura__trilho', camada);
  const rota = imagem(caminho(vw, vh, subida, Math.round(cx) + centrar, fimRota, cor), 'abertura__rota', trilho);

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
  const fim = new Promise((ok) => {
    let relogio = 0;
    pular = () => { clearTimeout(relogio); ok(); };
    // o relógio só começa com as imagens prontas e dois quadros depois: nada engasga nem é pulado
    prontas.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      // 1. primeiro só o "o", no centro da tela; o mapa aparece atrás (só transparência)
      a(letras.o, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 80, easing: chegada });
      a(fundo, [{ opacity: 0 }, { opacity: 1 }], { duration: 1100, delay: 150, easing: suave });
      // 2. a linha fina sobe do pé da tela e encosta no "o" (só desliza: nada se estica)
      const CHEGA = 400 + 950;
      a(rota, [{ opacity: 0, transform: `translate3d(0, ${subida}px, 0)` }, { opacity: 1, offset: .2 }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], { duration: 950, delay: 400, easing: 'cubic-bezier(.33,.0,.2,1)' });
      // 3. no mesmo instante: a agulha surge no meio do "o" e N, r, t, e completam "Norte"
      a(simbolo, [{ opacity: 0, transform: 'rotate(-120deg)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: CHEGA, easing: chegada });
      a(anel, [{ opacity: 1 }, { opacity: 0 }], { duration: 250, delay: CHEGA + 150, easing: suave });
      ['n', 'r', 't', 'e'].forEach((n, i) => a(letras[n], [
        { opacity: 0, transform: `translateX(${n === 'n' ? 8 : -8}%)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 560, delay: CHEGA + 30 + i * 60, easing: chegada }));
      //    e a palavra (com a linha junto) desliza até ficar centralizada
      a(deslize, [{ transform: `translateX(${centrar}px)` }, { transform: 'translateX(0px)' }], { duration: 700, delay: CHEGA + 30, easing: suave });
      a(trilho, [{ transform: 'translateX(0px)' }, { transform: `translateX(${-centrar}px)` }], { duration: 700, delay: CHEGA + 30, easing: suave });

      // 4. "Norte" inteiro sobe ao cabeçalho e lá se recolhe ao símbolo
      const T = CHEGA + 1500; // "Norte" fica pronto e centralizado por ~0,7 s antes de subir
      const para = alvo ? alvo.getBoundingClientRect() : { left: 20, top: 16, width: 24, height: 34 };
      const kFim = para.height / (G.oLado * k); // o "o" fica do tamanho do símbolo do cabeçalho
      a(palavra, [
        { transform: `translate(${x0}px, ${y0}px)` },
        { transform: `translate(${Math.round(para.left)}px, ${Math.round(para.top - G.oTopo * k * kFim)}px) scale(${kFim})` },
      ], { duration: 1000, delay: T, easing: saida, fill: 'forwards' });
      a(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: T, easing: suave, fill: 'forwards' });
      a(trilho, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: T, easing: suave, fill: 'forwards' });
      a(veu, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: T + 300, easing: suave, fill: 'forwards' });
      const R = T + 1000 + 500; // lá em cima, "Norte" fica legível por ~0,5 s e então se recolhe ao símbolo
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
    anims.forEach((an) => an.cancel());
    revelar.forEach((r) => { r.style.opacity = ''; });
    if (alvo) alvo.style.visibility = '';
    camada.remove();
  });
}
