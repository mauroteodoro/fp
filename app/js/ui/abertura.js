// Abertura do Norte: o logotipo se constrói no meio da tela e depois vai para o cabeçalho.
// Etapas (inspiradas no vídeo de construção de marca que o Mauro mandou):
//   1. guias da grade (linha de base, altura do x, ascendente) se desenham;
//   2. as letras "n o r t e" são traçadas a pena, uma a uma;
//   3. as letras se preenchem e a estrela polar se acende no miolo do "o";
//   4. o logotipo encolhe até o cabeçalho e o resto da interface aparece.
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
const NS = 'http://www.w3.org/2000/svg';
const LETRAS = {
  n: 'M474 687L474 376L472 352L468 328L457 298L442 270L422 246L398 225L370 209L348 200L315 193L298 191L271 192L244 195L228 199L204 207L188 214L167 227L153 239L153 201L0 201L0 687L153 687L153 410L156 386L159 376L166 362L175 351L185 341L197 334L211 329L222 326L238 325L250 326L266 329L280 335L289 341L301 353L308 361L313 371L318 386L321 410L321 687Z',
  o: 'M1064 444L1063 418L1059 392L1053 367L1044 342L1033 319L1019 296L1004 275L986 256L967 238L946 223L923 209L900 198L875 189L850 183L824 179L798 178L772 179L746 183L721 189L696 198L673 209L650 223L629 238L610 256L592 275L577 296L563 319L552 342L543 367L537 392L533 418L532 444L533 470L537 496L543 521L552 546L563 569L577 592L592 613L610 632L629 650L650 665L673 679L696 690L721 699L746 705L772 709L798 710L824 709L850 705L875 699L900 690L923 679L946 665L967 650L986 632L1004 613L1019 592L1033 569L1044 546L1053 521L1059 496L1063 470Z',
  r: 'M1285 412L1288 391L1293 373L1301 358L1308 350L1315 342L1329 334L1339 330L1356 327L1374 326L1389 328L1404 333L1416 339L1427 349L1518 234L1500 218L1480 205L1458 197L1427 192L1410 191L1384 192L1349 199L1319 212L1301 224L1285 238L1285 201L1132 201L1132 687L1285 687Z',
  t: 'M1637 331L1637 687L1790 687L1790 331L1900 331L1900 201L1790 201L1790 0L1637 0L1637 201L1527 201L1527 331Z',
  e: 'M2078 495L2426 494L2431 468L2433 446L2433 421L2431 398L2428 377L2419 345L2411 326L2402 307L2390 289L2378 273L2364 258L2349 244L2333 232L2315 221L2286 207L2256 198L2234 193L2212 191L2188 190L2164 191L2129 196L2096 205L2075 213L2055 223L2036 235L2018 248L1995 270L1980 286L1967 304L1951 333L1939 364L1931 397L1927 432L1927 456L1929 480L1936 513L1947 545L1962 575L1974 594L1988 611L2012 634L2039 654L2058 666L2079 675L2113 687L2148 694L2186 698L2229 697L2267 691L2302 680L2336 665L2351 656L2372 640L2398 614L2314 530L2299 545L2286 555L2272 563L2253 571L2238 576L2216 579L2192 580L2173 578L2156 574L2140 569L2126 561L2113 551L2102 539L2092 526L2084 511ZM2078 390L2086 370L2094 356L2103 343L2118 329L2136 318L2150 313L2166 309L2189 307L2210 309L2225 312L2238 317L2254 327L2267 339L2278 355L2286 373L2290 389Z',
};
const ESTRELA = 'M798 114L844 398L948 444L844 490L798 594L752 490L648 444L752 398Z';
const CENTRO_O = [798.0, 444.0];
const G = { base: 687, xh: 201, asc: -39, larg: 2433, alt: 710 };
const CHAVE = 'norte:abertura-vista';

const ease = 'cubic-bezier(.65,0,.35,1)';
const mola = 'cubic-bezier(.34,1.5,.5,1)';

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
 * Toca a abertura por cima da página. `alvo` é o logotipo do cabeçalho (para onde
 * o logotipo grande voa no fim); `revelar` são os elementos que aparecem depois.
 * Devolve uma Promise que resolve quando a abertura termina (ou é pulada).
 */
export function tocarAbertura(alvo, revelar = []) {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
  const camada = document.createElement('div');
  camada.className = 'abertura';
  camada.setAttribute('aria-hidden', 'true');
  const m = 60;
  const svg = el('svg', { viewBox: `${-m} ${-m - 40} ${G.larg + 2 * m} ${G.alt + 2 * m + 40}`, class: 'abertura__marca' }, camada);
  const defs = el('defs', {}, svg);
  const mascara = el('mask', { id: 'abertura-estrela', maskUnits: 'userSpaceOnUse', x: -m, y: -m - 400, width: G.larg + 2 * m, height: G.alt + 800 }, defs);
  el('rect', { x: -m, y: -m - 400, width: G.larg + 2 * m, height: G.alt + 800, fill: '#fff' }, mascara);
  const estrela = el('path', { d: ESTRELA, fill: '#000', class: 'abertura__estrela' }, mascara);

  const guias = el('g', { class: 'abertura__guias' }, svg);
  for (const y of [G.base, G.xh, G.asc]) el('line', { x1: -m, y1: y, x2: G.larg + m, y2: y }, guias);
  const letras = Object.entries(LETRAS).map(([k, d]) => {
    const grupo = el('g', k === 'o' ? { mask: 'url(#abertura-estrela)' } : {}, svg);
    const cheio = el('path', { d, class: 'abertura__cheio', 'fill-rule': 'evenodd' }, grupo);
    const traco = el('path', { d, class: 'abertura__traco' }, grupo);
    return { k, cheio, traco };
  });
  // linhas verticais nas bordas de cada letra (como as colunas do vídeo)
  document.body.append(camada);
  letras.forEach(({ traco }) => {
    const b = traco.getBBox();
    for (const x of [b.x, b.x + b.width]) el('line', { x1: x, y1: -m - 40, x2: x, y2: G.alt + m }, guias);
  });

  const anims = [];
  const a = (alvoEl, quadros, opcoes) => { const an = alvoEl.animate(quadros, opcoes); anims.push(an); return an; };
  // 1. guias
  [...guias.children].forEach((l, i) => {
    const L = l.getTotalLength(); l.style.strokeDasharray = L;
    a(l, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 700, delay: i * 35, easing: ease, fill: 'both' });
  });
  // 2. letras traçadas
  letras.forEach(({ traco }, i) => {
    const L = traco.getTotalLength(); traco.style.strokeDasharray = L;
    a(traco, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 750, delay: 350 + i * 140, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' });
  });
  // 3. preenchimento + estrela
  letras.forEach(({ cheio, traco }, i) => {
    a(cheio, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 1250 + i * 80, easing: ease, fill: 'both' });
    a(traco, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 1500 + i * 80, fill: 'forwards' });
  });
  const [cx, cy] = CENTRO_O;
  a(estrela, [
    { transform: `translate(${cx}px, ${cy}px) rotate(-90deg) scale(0) translate(${-cx}px, ${-cy}px)` },
    { transform: `translate(${cx}px, ${cy}px) rotate(8deg) scale(1.12) translate(${-cx}px, ${-cy}px)`, offset: .7 },
    { transform: 'none' },
  ], { duration: 800, delay: 1650, easing: mola, fill: 'both' });
  a(guias, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 2200, easing: ease, fill: 'forwards' });
  a(svg, [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 600, delay: 1700, easing: mola });

  // 4. voo até o cabeçalho
  const T4 = 2650;
  let pular = () => {};
  revelar.forEach((r) => { r.style.opacity = '0'; });
  if (alvo) alvo.style.visibility = 'hidden';
  const voo = new Promise((ok) => {
    const t = setTimeout(() => {
      const de = svg.getBoundingClientRect();
      const para = alvo ? alvo.getBoundingClientRect() : de;
      // o logotipo grande tem margem no viewBox: medir a área útil
      const util = { x: de.left + de.width * (m / (G.larg + 2 * m)), y: de.top + de.height * ((m + 40) / (G.alt + 2 * m + 40)), w: de.width * (G.larg / (G.larg + 2 * m)) };
      const s = para.width / util.w;
      const tx = para.left - (util.x - de.left) * s - de.left;
      const ty = para.top - (util.y - de.top) * s - de.top;
      svg.style.transformOrigin = '0 0';
      a(svg, [{ transform: 'none' }, { transform: `translate(${tx}px, ${ty}px) scale(${s})` }], { duration: 850, easing: ease, fill: 'forwards' });
      a(camada, [{ backgroundColor: getComputedStyle(camada).backgroundColor }, { backgroundColor: 'transparent' }], { duration: 600, delay: 250, easing: ease, fill: 'forwards' });
      revelar.forEach((r, i) => a(r, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 550 + i * 80, easing: ease, fill: 'forwards' }));
      setTimeout(ok, 1150);
    }, T4);
    pular = () => { clearTimeout(t); ok(); };
  });
  const aoTocar = () => pular();
  camada.addEventListener('pointerdown', aoTocar);
  return voo.then(() => {
    anims.forEach((an) => an.cancel());
    revelar.forEach((r) => { r.style.opacity = ''; });
    if (alvo) alvo.style.visibility = '';
    camada.remove();
  });
}
