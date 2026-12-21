// Abertura do Norte (dez/2026, oitava versão, pedida pelo Mauro):
//   1. aparece o "o" no centro e, atrás, um mapa sóbrio (grade fina, curvas de nível);
//   2. uma linha fina sobe do pé da tela e encosta no "o" (o rumo das finanças);
//   3. quando ela encosta, a seta nasce do "o" e, no mesmo instante, as outras
//      letras aparecem: "norte" fica pronto no meio da tela;
//   4. o mapa se desfaz e "norte" sobe inteiro ao cabeçalho; lá fica um instante
//      e some aos poucos para a esquerda, deixando só o símbolo (o "o" com a seta).
// Para ficar lisa no iPhone: cada parte é uma imagem pronta (SVG decodificado
// antes de começar) numa camada própria, e só transform e opacity são animados.
// O relógio só começa quando as imagens estão prontas para aparecer.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
const LETRAS = {
  n: 'M474 733L474 422L472 398L468 374L463 359L457 344L450 330L442 316L432 304L422 292L410 281L398 271L384 262L370 255L348 246L332 241L315 239L298 237L271 238L244 241L228 245L204 253L188 260L167 273L153 285L153 247L0 247L0 733L153 733L153 456L154 444L156 432L159 422L166 408L175 397L185 387L197 380L211 375L222 372L238 371L250 372L266 375L280 381L289 387L301 399L308 407L313 417L318 432L320 444L321 456L321 733Z',
  o: 'M811 744L835 742L859 738L881 733L892 729L914 721L934 710L962 692L988 671L1003 655L1023 628L1035 609L1044 589L1052 568L1058 547L1062 524L1064 501L1063 465L1060 443L1058 432L1052 410L1044 389L1035 369L1023 350L1010 332L995 316L971 294L944 275L924 264L903 255L881 247L859 242L835 238L811 236L773 237L749 240L726 244L704 251L682 259L672 264L652 275L634 288L608 309L593 325L573 351L561 370L552 389L544 410L538 432L534 454L532 477L533 513L536 535L538 547L544 568L552 589L561 609L573 628L586 646L608 671L625 685L653 705L673 716L694 725L715 733L738 738L761 742L786 744ZM793 605L773 602L758 599L750 595L741 590L729 582L716 570L707 558L702 550L698 540L693 526L689 506L688 495L688 479L692 458L694 448L700 434L710 418L716 410L726 400L737 392L745 387L763 380L782 376L793 375L809 375L829 379L838 381L851 387L867 397L874 403L884 414L892 425L896 434L903 452L907 473L908 483L908 500L906 516L903 526L897 545L890 558L884 566L871 580L860 588L852 593L834 600L814 604Z',
  r: 'M1285 733L1285 458L1288 437L1293 419L1301 404L1308 396L1315 388L1329 380L1339 376L1350 373L1362 372L1374 372L1383 373L1394 375L1402 378L1411 383L1420 388L1427 395L1518 280L1508 270L1496 261L1484 253L1472 248L1453 242L1427 238L1397 237L1372 240L1349 245L1339 249L1319 258L1301 270L1285 284L1285 247L1132 247L1132 733Z',
  t: 'M1790 733L1790 377L1900 377L1900 247L1790 247L1790 46L1637 46L1637 247L1527 247L1527 377L1637 377L1637 733Z',
  e: 'M2078 541L2426 540L2431 514L2433 492L2433 467L2431 444L2428 423L2419 391L2411 372L2402 353L2390 335L2378 319L2364 304L2349 290L2333 278L2315 267L2286 253L2256 244L2234 239L2212 237L2188 236L2164 237L2129 242L2096 251L2075 259L2055 269L2027 287L2010 301L1995 316L1980 332L1967 350L1956 369L1951 379L1942 400L1939 410L1933 432L1931 443L1927 478L1927 502L1929 526L1931 537L1936 559L1939 570L1947 591L1956 611L1962 621L1974 640L1988 657L1996 665L2012 680L2020 687L2039 700L2058 712L2079 721L2090 726L2113 733L2148 740L2186 744L2209 744L2229 743L2248 740L2267 737L2285 732L2302 726L2319 719L2336 711L2351 702L2372 686L2386 673L2398 660L2314 576L2299 591L2286 601L2272 609L2253 617L2238 622L2216 625L2192 626L2173 624L2156 620L2140 615L2126 607L2113 597L2102 585L2092 572L2084 557ZM2078 436L2086 416L2094 402L2103 389L2110 382L2118 375L2126 370L2136 364L2150 359L2166 355L2189 353L2210 355L2225 358L2238 363L2254 373L2267 385L2278 401L2286 419L2290 435Z',
};
const AGULHA = 'M798 0L882 196L798 142L714 196Z';
const G = { larg: 2433, alt: 744, oX: 532, oLado: 532, oTopo: 236, centroO: [798, 490] };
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
  const caixas = { n: [0, 474], o: [532, 1064], r: [1132, 1518], t: [1527, 1900], e: [1927, 2433] };
  for (const nome of ['n', 'r', 't', 'e', 'o']) { // o "o" por último: as outras passam por baixo dele
    const [a0, a1] = caixas[nome];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(a1 - a0) * k}" height="${altura}" viewBox="${a0} 0 ${a1 - a0} ${G.alt}"><path fill="${cor}" fill-rule="evenodd" d="${LETRAS[nome]}"/></svg>`;
    letras[nome] = div('abertura__letra', deslize, { left: px(a0), width: px(a1 - a0), height: `${altura}px` });
    imagem(svg, '', letras[nome]);
  }
  // a agulha mora numa janela que termina no topo do "o": sobe de dentro dele
  const [ax0, ay0, ax1] = [700, -60, 896];
  const janela = div('abertura__janela', letras.o, { left: px(ax0 - 532), top: px(ay0), width: px(ax1 - ax0), height: px(G.oTopo - ay0) });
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
      // 3. quando ela encosta, a seta nasce do "o" e a palavra se escreve, com calma
      a(agulha, [
        { transform: 'translateY(100%)' },
        { transform: 'translateY(-6%)', offset: .7 },
        { transform: 'none' },
      ], { duration: 650, delay: CHEGA - 60, easing: 'cubic-bezier(.3,.7,.3,1)' });
      ['n', 'r', 't', 'e'].forEach((n, i) => a(letras[n], [
        { opacity: 0, transform: `translateX(${n === 'n' ? 8 : -8}%)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 600, delay: CHEGA + i * 70, easing: chegada })); // junto com a seta, ainda no meio

      // 5. "norte" inteiro sobe ao cabeçalho, fica um instante e se recolhe ao "o" com a seta
      const T = 2750; // "norte" fica pronto no centro de ~2,2 s a 2,75 s
      const para = alvo ? alvo.getBoundingClientRect() : { left: 20, top: 16, width: 24, height: 34 };
      const kFim = para.height / altura;
      a(palavra, [
        { transform: `translate(${x0}px, ${y0}px)` },
        { transform: `translate(${Math.round(para.left)}px, ${Math.round(para.top)}px) scale(${kFim})` },
      ], { duration: 1000, delay: T, easing: saida, fill: 'forwards' });
      a(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: T, easing: suave, fill: 'forwards' });
      a(rota, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: T, easing: suave, fill: 'forwards' });
      a(veu, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: T + 300, easing: suave, fill: 'forwards' });
      const R = T + 1000 + 550; // lá em cima, "norte" fica legível por ~0,55 s e então se recolhe ao "o"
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
