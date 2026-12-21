// Abertura do Norte (dez/2026, nona versão, pedida pelo Mauro):
//   1. aparece o "o" no centro e, atrás, um mapa sóbrio (grade fina, curvas de nível);
//   2. uma linha fina sobe do pé da tela e encosta no "o" (o rumo das finanças);
//   3. no instante em que ela encosta, a seta nasce do "o"; logo depois as
//      outras letras completam "Norte", ainda no meio da tela;
//   4. o mapa se desfaz e "norte" sobe inteiro ao cabeçalho; lá fica um instante
//      e some aos poucos para a esquerda, deixando só o símbolo (o "o" com a seta).
// Para ficar lisa no iPhone: cada parte é uma imagem pronta (SVG decodificado
// antes de começar) numa camada própria, e só transform e opacity são animados.
// O relógio só começa quando as imagens estão prontas para aparecer.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
// Logotipo "Norte" na Syne 700 (OFL), desenhado em caminhos: N (chave n), o, r, t, e
// e a agulha (unidades da fonte, y para baixo; a ponta da agulha fica em y = 0).
const LETRAS = {
  n: 'M133 306L614 776L747 776L747 129L614 129L614 603L133 129L0 129L0 776L133 776Z',
  o: 'M1181 788L1211 786L1225 785L1253 780L1280 775L1293 771L1318 763L1330 758L1352 747L1363 741L1383 728L1392 721L1410 706L1426 689L1440 670L1446 661L1458 640L1466 618L1470 606L1476 582L1479 556L1480 543L1480 515L1479 502L1476 476L1470 451L1462 428L1452 407L1440 386L1433 377L1418 359L1401 343L1392 335L1373 321L1352 309L1330 298L1305 289L1280 281L1267 278L1253 276L1225 271L1196 269L1181 268L1149 268L1119 270L1091 273L1077 276L1050 281L1024 289L1012 293L988 303L966 315L945 328L927 343L910 359L895 377L882 396L870 417L862 440L855 463L850 489L848 515L848 543L849 556L852 582L858 606L862 618L870 640L882 661L895 680L910 698L927 714L945 728L966 741L988 753L1012 763L1037 771L1063 778L1091 783L1119 786L1149 788ZM1156 688L1131 686L1115 683L1099 680L1077 672L1056 663L1044 655L1027 642L1017 632L1004 616L997 603L991 590L986 576L982 554L980 537L981 512L983 496L986 481L991 467L997 453L1009 435L1018 424L1033 409L1045 401L1057 393L1071 386L1085 380L1108 373L1123 370L1140 368L1165 367L1182 368L1207 370L1230 375L1245 380L1259 386L1272 393L1284 401L1296 409L1306 419L1320 436L1328 448L1334 461L1340 474L1344 489L1346 504L1348 521L1347 546L1345 561L1342 576L1337 590L1331 603L1324 616L1316 627L1306 637L1296 647L1284 655L1272 663L1258 670L1244 675L1230 680L1214 683L1190 687L1174 688Z',
  r: 'M1564 776L1694 776L1694 503L1701 490L1710 475L1722 460L1731 450L1740 440L1751 431L1762 423L1775 415L1788 408L1802 401L1825 393L1849 388L1867 387L1885 386L1885 268L1871 268L1857 270L1844 272L1825 277L1814 281L1797 290L1782 299L1768 310L1756 321L1745 334L1734 347L1725 360L1717 374L1706 396L1699 413L1694 430L1694 279L1564 279Z',
  t: 'M2049 279L1921 279L1921 380L2049 380L2049 776L2179 776L2179 380L2307 380L2307 279L2179 279L2179 143L2049 143Z',
  e: 'M2824 611L2819 622L2813 632L2805 642L2795 651L2784 659L2770 666L2748 676L2724 683L2706 686L2687 687L2667 688L2649 688L2631 686L2615 684L2592 678L2577 673L2564 667L2551 660L2540 653L2529 645L2519 636L2506 621L2499 610L2493 600L2488 588L2483 577L2480 564L2478 552L2952 552L2953 536L2952 506L2950 477L2948 464L2942 438L2939 426L2935 414L2926 392L2920 382L2908 363L2893 346L2886 338L2869 323L2859 316L2840 304L2818 294L2806 290L2782 282L2756 276L2728 271L2698 269L2682 268L2650 268L2635 269L2605 271L2576 276L2549 282L2536 285L2511 294L2498 299L2476 310L2465 316L2444 330L2426 345L2409 361L2394 379L2387 388L2375 409L2365 430L2357 453L2351 477L2348 502L2347 529L2348 556L2352 581L2357 605L2365 628L2375 649L2388 669L2403 688L2419 705L2437 720L2457 734L2479 747L2502 758L2514 762L2540 771L2567 778L2580 780L2595 783L2624 786L2639 787L2670 788L2711 787L2748 782L2783 775L2804 769L2824 761L2851 748L2874 732L2889 721L2902 709L2908 702L2923 681L2935 659L2944 636L2950 611ZM2672 367L2683 368L2705 370L2725 374L2744 380L2752 384L2760 387L2776 396L2789 407L2794 413L2804 425L2809 431L2816 445L2818 452L2822 468L2823 476L2485 476L2490 461L2497 447L2501 440L2511 427L2522 415L2529 409L2543 398L2551 393L2559 389L2576 381L2595 375L2605 372L2615 370L2637 368L2648 367Z',
};
const AGULHA = 'M1164 0L1262 229L1164 165L1066 229Z';
const G = { larg: 2953, alt: 788, oX: 848, oLado: 632, oTopo: 268, centroO: [1164, 528] };
const CAIXAS = {n: [0, 747], o: [848, 1480], r: [1564, 1885], t: [1921, 2307], e: [2347, 2953]};
// janela por onde a agulha sobe: da ponta (com folga) até o topo do "o"
const JANELA = [1046, -40, 1282];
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
<path d="M${f1(cx)} 0V${f1(topoO)}" stroke="${cor}" stroke-width=".8" stroke-opacity=".22" stroke-dasharray="2 5"/>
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
  const rota = imagem(caminho(vw, vh, subida, Math.round(cx), fimRota, cor), 'abertura__rota', camada);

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
  // a agulha mora numa janela que termina no topo do "o": sobe de dentro dele
  const [ax0, ay0, ax1] = JANELA;
  const janela = div('abertura__janela', letras.o, { left: px(ax0 - G.oX), top: px(ay0), width: px(ax1 - ax0), height: px(G.oTopo - ay0) });
  const agulha = imagem(`<svg xmlns="http://www.w3.org/2000/svg" width="${(ax1 - ax0) * k}" height="${(G.oTopo - ay0) * k}" viewBox="${ax0} ${ay0} ${ax1 - ax0} ${G.oTopo - ay0}"><path fill="${cor}" d="${AGULHA}"/></svg>`, 'abertura__agulha', janela);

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
      // 1. primeiro só o "o"; o mapa aparece atrás (só transparência: nada é redesenhado)
      a(letras.o, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 80, easing: chegada });
      a(fundo, [{ opacity: 0 }, { opacity: 1 }], { duration: 1100, delay: 150, easing: suave });
      // 2. a linha fina sobe do pé da tela e encosta no "o" (chega sem rabicho lento)
      const CHEGA = 400 + 950;
      a(rota, [{ opacity: 0, transform: `translate3d(0, ${subida}px, 0)` }, { opacity: 1, offset: .2 }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], { duration: 950, delay: 400, easing: 'cubic-bezier(.33,.0,.2,1)' });
      // 3. no instante em que ela encosta, a seta nasce do "o"; logo depois as outras
      //    letras completam "Norte", ainda no meio da tela
      a(agulha, [
        { transform: 'translateY(100%)' },
        { transform: 'translateY(-6%)', offset: .7 },
        { transform: 'none' },
      ], { duration: 520, delay: CHEGA - 20, easing: 'cubic-bezier(.3,.7,.3,1)' });
      ['n', 'r', 't', 'e'].forEach((n, i) => a(letras[n], [
        { opacity: 0, transform: `translateX(${n === 'n' ? 8 : -8}%)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 560, delay: CHEGA + 450 + i * 90, easing: chegada })); // depois da seta

      // 5. "norte" inteiro sobe ao cabeçalho, fica um instante e se recolhe ao "o" com a seta
      const T = CHEGA + 1900; // "Norte" fica pronto no centro por ~0,6 s antes de subir
      const para = alvo ? alvo.getBoundingClientRect() : { left: 20, top: 16, width: 24, height: 34 };
      const kFim = para.height / altura;
      a(palavra, [
        { transform: `translate(${x0}px, ${y0}px)` },
        { transform: `translate(${Math.round(para.left)}px, ${Math.round(para.top)}px) scale(${kFim})` },
      ], { duration: 1000, delay: T, easing: saida, fill: 'forwards' });
      a(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: T, easing: suave, fill: 'forwards' });
      a(rota, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: T, easing: suave, fill: 'forwards' });
      a(veu, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: T + 300, easing: suave, fill: 'forwards' });
      const R = T + 1000 + 500; // lá em cima, "norte" fica legível por ~0,55 s e então se recolhe ao "o"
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
