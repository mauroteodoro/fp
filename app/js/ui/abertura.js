// Abertura do Norte (dez/2026, terceira versão, pedida pelo Mauro):
//   1. ao fundo, anéis finos e ondulados nascem em volta do "o", como a gravação
//      de segurança de uma cédula (guilhochê): alude a dinheiro sem enfeitar;
//   2. a palavra "norte" é traçada a pena e se preenche;
//   3. a agulha do norte nasce de dentro do "o" e sobe para o lugar dela,
//      acima da letra (o app dá a direção);
//   4. o fundo se desfaz e o "norte" sobe ao cabeçalho num só movimento; lá, a
//      palavra se recolhe para a esquerda: o "n" sai, "r", "t" e "e" deslizam
//      para baixo do "o" e fica só o símbolo (o "o" com a agulha).
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
const NS = 'http://www.w3.org/2000/svg';
// Glifos da Outfit 700 nas posições do logotipo (unidades da fonte, y para baixo).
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

function el(nome, attrs = {}, pai) {
  const e = document.createElementNS(NS, nome);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (pai) pai.append(e);
  return e;
}

/** Deve tocar? (uma vez por sessão, e nunca com movimento reduzido) */
export function deveTocarAbertura() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !sessionStorage.getItem(CHAVE); } catch { return true; }
}

/**
 * Anel ondulado de raio r: o raio oscila `onda` px, `voltas` vezes por volta.
 * Começa no alto (no norte) e gira no sentido horário.
 */
function anel(cx, cy, r, onda, voltas, fase) {
  const pontos = Math.max(120, voltas * 10);
  let d = '';
  for (let i = 0; i <= pontos; i++) {
    const t = (i / pontos) * Math.PI * 2;
    const raio = r + onda * Math.sin(voltas * t + fase);
    const x = cx + raio * Math.sin(t), y = cy - raio * Math.cos(t);
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + 'Z';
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

  // O SVG ocupa a tela inteira e usa pixels da tela como unidade.
  const vw = innerWidth, vh = innerHeight;
  const svg = el('svg', { viewBox: `0 0 ${vw} ${vh}`, width: vw, height: vh, class: 'abertura__tela' }, camada);
  const largura = Math.min(vw * 0.72, 520);
  const k = largura / G.larg;
  const x0 = (vw - largura) / 2;
  const y0 = vh / 2 - (G.alt * k) / 2;
  const [ox, oy] = G.centroO;
  const cx = x0 + ox * k, cy = y0 + oy * k;

  // --- 1. o fundo: anéis de guilhochê em volta do "o" ---
  // um véu claro no miolo deixa a palavra respirar; os anéis ganham força para fora
  const defs = el('defs', {}, svg);
  const raioVeu = Math.hypot(vw, vh) * 0.75;
  const degrade = el('radialGradient', { id: 'abertura-veu', gradientUnits: 'userSpaceOnUse', cx: x0 + largura / 2, cy, r: raioVeu }, defs);
  [[0, 0], [Math.min(.9, (largura * 0.55) / raioVeu), 1], [1, .5]].forEach(([o, op]) => el('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': op }, degrade));
  const veu = el('mask', { id: 'abertura-mascara', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: vw, height: vh }, defs);
  el('rect', { x: 0, y: 0, width: vw, height: vh, fill: 'url(#abertura-veu)' }, veu);
  const fundo = el('g', { class: 'abertura__fundo', mask: 'url(#abertura-mascara)' }, el('g', {}, svg));
  fundo.style.transformOrigin = `${cx}px ${cy}px`;
  const raioO = (G.oLado / 2) * k;
  const longe = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
  const passo = Math.max(16, raioO * 0.5);
  const aneis = [];
  for (let r = raioO * 1.7, i = 0; r < longe + passo; r += passo, i++) {
    const voltas = 2 * Math.round((Math.PI * r) / 56); // uma onda a cada ~56 px
    const opac = Math.max(0.06, 0.26 - i * 0.016);
    for (const fase of [0, Math.PI]) { // dois fios em oposição formam o trançado
      const p = el('path', { d: anel(cx, cy, r, Math.min(4, passo * 0.16), voltas, fase) }, fundo);
      p.style.strokeOpacity = opac;
      aneis.push({ p, i });
    }
  }

  // --- 2. a palavra ---
  // palavra (sobe ao cabeçalho) > deslize (recolhe para a esquerda) > letras
  const palavra = el('g', { class: 'abertura__palavra' }, svg);
  palavra.style.transformOrigin = '0 0';
  palavra.style.transform = `translate(${x0}px, ${y0}px) scale(${k})`;
  const deslize = el('g', {}, palavra);
  const corte = el('clipPath', { id: 'abertura-acima-do-o', clipPathUnits: 'userSpaceOnUse' }, defs);
  el('rect', { x: 0, y: -400, width: G.larg, height: 400 + G.oTopo }, corte);
  const letras = {};
  for (const nome of ['n', 'r', 't', 'e', 'o']) { // o "o" por último: as outras passam por baixo dele
    const grupo = el('g', {}, deslize);
    const cheio = el('path', { d: LETRAS[nome], class: 'abertura__cheio', 'fill-rule': 'evenodd' }, grupo);
    const traco = el('path', { d: LETRAS[nome], class: 'abertura__traco' }, grupo);
    letras[nome] = { grupo, cheio, traco };
  }
  const corteAgulha = el('g', { 'clip-path': 'url(#abertura-acima-do-o)' }, letras.o.grupo);
  const agulha = el('path', { d: AGULHA, class: 'abertura__agulha' }, corteAgulha);
  const ordem = ['n', 'o', 'r', 't', 'e'].map((n) => letras[n]);

  const anims = [];
  const a = (alvoEl, quadros, opcoes) => { const an = alvoEl.animate(quadros, { fill: 'both', ...opcoes }); anims.push(an); return an; };
  const tracar = (no, opcoes) => {
    const L = no.getTotalLength();
    no.style.strokeDasharray = `${L} ${L}`;
    a(no, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], opcoes);
  };
  // 1. os anéis se desenham do norte, de dentro para fora
  aneis.forEach(({ p, i }) => tracar(p, { duration: 1200, delay: Math.min(i * 45, 1000), easing: suave }));
  a(fundo, [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(0deg)' }], { duration: 2600, easing: 'cubic-bezier(.2,.6,.3,1)' });
  // 2. letras traçadas e preenchidas
  ordem.forEach(({ traco }, i) => tracar(traco, { duration: 720, delay: 300 + i * 110, easing: suave }));
  ordem.forEach(({ cheio, traco }, i) => {
    a(cheio, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 1050 + i * 70, easing: suave });
    a(traco, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: 1250 + i * 70 });
  });
  // 3. a agulha nasce de dentro do "o" e sobe para o norte
  a(agulha, [
    { transform: `translateY(${G.oTopo}px)` },
    { transform: 'translateY(-14px)', offset: .72 },
    { transform: 'none' },
  ], { duration: 760, delay: 1550, easing: 'cubic-bezier(.3,.7,.3,1)' });

  // 4. o fundo se desfaz, o "norte" sobe ao cabeçalho e se recolhe no símbolo
  const T3 = 2550;
  let pular = () => {};
  revelar.forEach((r) => { r.style.opacity = '0'; });
  if (alvo) alvo.style.visibility = 'hidden';
  const fim = new Promise((ok) => {
    const t = setTimeout(() => {
      const para = alvo ? alvo.getBoundingClientRect() : { left: 20, top: 16, width: 24, height: 34 };
      const kFim = para.height / G.alt;
      // sobe com o "n" onde o símbolo vai ficar; o deslize leva o "o" até lá
      a(palavra, [
        { transform: palavra.style.transform },
        { transform: `translate(${para.left}px, ${para.top}px) scale(${kFim})` },
      ], { duration: 1050, easing: saida });
      a(deslize, [{ transform: 'none' }, { transform: `translateX(${-G.oX}px)` }], { duration: 800, delay: 620, easing: suave });
      a(letras.n.grupo, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-160px)' }], { duration: 520, delay: 600, easing: suave });
      ['r', 't', 'e'].forEach((n, i) => {
        const b = letras[n].grupo.getBBox();
        const dx = (ox - (b.x + b.width / 2)) * 0.7;
        a(letras[n].grupo, [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: `translateX(${dx}px)` },
        ], { duration: 520 + i * 50, delay: 600, easing: suave });
      });
      a(fundo, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.08)' }], { duration: 720, easing: suave });
      a(camada, [{ backgroundColor: getComputedStyle(camada).backgroundColor }, { backgroundColor: 'transparent' }], { duration: 650, delay: 300, easing: suave });
      revelar.forEach((r, i) => a(r, [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 1150 + i * 90, easing: suave }));
      setTimeout(ok, 1800);
    }, T3);
    pular = () => { clearTimeout(t); ok(); };
  });
  camada.addEventListener('pointerdown', () => pular());
  return fim.then(() => {
    anims.forEach((an) => an.cancel());
    revelar.forEach((r) => { r.style.opacity = ''; });
    if (alvo) alvo.style.visibility = '';
    camada.remove();
  });
}
