// Abertura do Norte (dez/2026, segunda versão, pedida pelo Mauro):
//   1. linhas de rumo grandes cobrem a tela inteira, como um mapa ganhando forma:
//      paralelos (linha de base, altura do x, ascendente e outras em ritmo),
//      meridianos nas bordas de cada letra, anéis em volta do "o" e a linha do
//      norte, que sobe do miolo do "o" até o alto da tela;
//   2. a palavra "norte" é traçada a pena, se preenche e a estrela polar acende
//      (como na primeira versão);
//   3. o mapa se apaga e o "norte" sobe para o topo;
//   4. a palavra se recolhe no "o": n, r, t, e encolhem para dentro dele e fica
//      só o símbolo do app, que pousa no lugar dele no cabeçalho.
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
const O = { x: 532, y: 178, lado: 532 }; // caixa do "o" = caixa do símbolo (viewBox 532 x 532)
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
 * Toca a abertura por cima da página. `alvo` é o símbolo do cabeçalho (onde o "o"
 * pousa no fim); `revelar` são os elementos que aparecem depois.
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
  const largura = Math.min(vw * 0.78, 560);
  const k = largura / G.larg;
  const x0 = (vw - largura) / 2;
  const y0 = vh / 2 - (G.alt * k) / 2;
  const X = (u) => x0 + u * k;
  const Y = (u) => y0 + u * k;

  const defs = el('defs', {}, svg);
  const mascara = el('mask', { id: 'abertura-estrela', maskUnits: 'userSpaceOnUse', x: -400, y: -800, width: G.larg + 800, height: G.alt + 1600 }, defs);
  el('rect', { x: -400, y: -800, width: G.larg + 800, height: G.alt + 1600, fill: '#fff' }, mascara);
  const estrela = el('path', { d: ESTRELA, fill: '#000' }, mascara);

  // --- 1. o mapa ---
  const mapa = el('g', { class: 'abertura__mapa' }, svg);
  const linhas = []; // { no, peso } peso = distância ao centro (para o atraso)
  const cx = X(CENTRO_O[0]), cy = Y(CENTRO_O[1]);
  const linha = (x1, y1, x2, y2, classe, opac) => {
    const no = el('line', { x1, y1, x2, y2, class: classe || '' }, mapa);
    if (opac !== undefined) no.style.strokeOpacity = opac;
    const meio = Math.hypot((x1 + x2) / 2 - vw / 2, (y1 + y2) / 2 - vh / 2);
    linhas.push({ no, peso: meio });
  };
  // paralelos: as três guias da letra e mais linhas no mesmo ritmo até as bordas
  const passo = (G.base - G.xh) * k / 2;
  const guias = [G.asc, G.xh, G.base].map(Y);
  guias.forEach((y) => linha(0, y, vw, y, 'guia'));
  for (let n = 1; ; n++) {
    const cima = Y(G.asc) - n * passo, baixo = Y(G.base) + n * passo;
    if (cima < 0 && baixo > vh) break;
    const op = Math.max(0.05, 0.2 - n * 0.025);
    if (cima >= 0) linha(0, cima, vw, cima, '', op);
    if (baixo <= vh) linha(0, baixo, vw, baixo, '', op);
  }
  // anéis em volta do "o", como as distâncias num mapa
  const r0 = (O.lado / 2) * k;
  const aneis = [];
  for (const [f, op] of [[1.6, .2], [2.6, .15], [4, .11], [6, .08], [8.5, .06]]) {
    const r = r0 * f;
    if (r > Math.hypot(vw, vh)) break;
    const c = el('circle', { cx, cy, r, class: 'anel' }, mapa);
    c.style.strokeOpacity = op;
    aneis.push(c);
  }
  // linha do norte: do miolo do "o" até o alto da tela, mais forte
  const norte = el('line', { x1: cx, y1: cy, x2: cx, y2: 0, class: 'norte' }, mapa);
  const ponta = el('path', { d: `M${cx} 10l5 12h-10z`, class: 'ponta' }, mapa);

  // --- 2. a palavra ---
  const palavra = el('g', { class: 'abertura__palavra' }, svg);
  palavra.style.transform = `translate(${x0}px, ${y0}px) scale(${k})`;
  palavra.style.transformOrigin = '0 0';
  const letras = Object.entries(LETRAS).map(([nome, d]) => {
    const grupo = el('g', nome === 'o' ? { mask: 'url(#abertura-estrela)' } : { class: 'abertura__letra' }, palavra);
    const cheio = el('path', { d, class: 'abertura__cheio', 'fill-rule': 'evenodd' }, grupo);
    const traco = el('path', { d, class: 'abertura__traco' }, grupo);
    return { nome, grupo, cheio, traco };
  });
  // meridianos: as bordas de cada letra, prolongadas do alto ao pé da tela
  letras.forEach(({ traco }) => {
    const b = traco.getBBox();
    for (const x of [b.x, b.x + b.width]) linha(X(x), 0, X(x), vh, 'guia');
  });
  for (let n = 1; ; n++) { // e mais meridianos fora da palavra, no ritmo dos paralelos
    const esq = X(0) - n * passo * 2, dir = X(G.larg) + n * passo * 2;
    if (esq < 0 && dir > vw) break;
    const op = Math.max(0.05, 0.16 - n * 0.03);
    if (esq >= 0) linha(esq, 0, esq, vh, '', op);
    if (dir <= vw) linha(dir, 0, dir, vh, '', op);
  }

  const anims = [];
  const a = (alvoEl, quadros, opcoes) => { const an = alvoEl.animate(quadros, opcoes); anims.push(an); return an; };
  const tracar = (no, opcoes) => {
    const L = no.getTotalLength ? no.getTotalLength() : 0;
    no.style.strokeDasharray = L;
    a(no, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { fill: 'both', ...opcoes });
  };
  // 1. o mapa se desenha do centro para fora
  const longe = Math.max(...linhas.map((l) => l.peso), 1);
  linhas.forEach(({ no, peso }) => tracar(no, { duration: 900, delay: (peso / longe) * 450, easing: ease }));
  aneis.forEach((c, i) => tracar(c, { duration: 1100, delay: 150 + i * 110, easing: ease }));
  tracar(norte, { duration: 900, delay: 900, easing: 'cubic-bezier(.3,0,.2,1)' });
  a(ponta, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 1650, easing: mola, fill: 'both' });
  // 2. letras traçadas, preenchidas e a estrela acende
  letras.forEach(({ traco }, i) => tracar(traco, { duration: 750, delay: 500 + i * 140, easing: 'cubic-bezier(.45,0,.2,1)' }));
  letras.forEach(({ cheio, traco }, i) => {
    a(cheio, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 1400 + i * 80, easing: ease, fill: 'both' });
    a(traco, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 1650 + i * 80, fill: 'forwards' });
  });
  const [ox, oy] = CENTRO_O;
  a(estrela, [
    { transform: `translate(${ox}px, ${oy}px) rotate(-90deg) scale(0) translate(${-ox}px, ${-oy}px)` },
    { transform: `translate(${ox}px, ${oy}px) rotate(8deg) scale(1.12) translate(${-ox}px, ${-oy}px)`, offset: .7 },
    { transform: 'none' },
  ], { duration: 800, delay: 1800, easing: mola, fill: 'both' });

  // 3 e 4. o "norte" sobe, a palavra se recolhe no "o" e o símbolo pousa no cabeçalho
  const T3 = 2900;
  let pular = () => {};
  revelar.forEach((r) => { r.style.opacity = '0'; });
  if (alvo) alvo.style.visibility = 'hidden';
  const fim = new Promise((ok) => {
    const t = setTimeout(() => {
      // topo: a palavra centrada, com a altura do símbolo do cabeçalho
      const para = alvo ? alvo.getBoundingClientRect() : { left: 20, top: 20, width: 28, height: 28 };
      const kTopo = (para.height * 1.25) / G.alt;
      const topo = `translate(${(vw - G.larg * kTopo) / 2}px, ${para.top + para.height / 2 - (G.alt * kTopo) / 2}px) scale(${kTopo})`;
      const kFim = para.width / O.lado;
      const final = `translate(${para.left - O.x * kFim}px, ${para.top - O.y * kFim}px) scale(${kFim})`;
      const inicio = palavra.style.transform;
      a(palavra, [
        { transform: inicio },
        { transform: topo, offset: .4, easing: 'linear' },
        { transform: topo, offset: .52 },
        { transform: final },
      ], { duration: 1900, easing: ease, fill: 'forwards' });
      a(mapa, [{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: ease, fill: 'forwards' });
      a(camada, [{ backgroundColor: getComputedStyle(camada).backgroundColor }, { backgroundColor: 'transparent' }], { duration: 700, delay: 350, easing: ease, fill: 'forwards' });
      // n, r, t, e encolhem para dentro do "o"
      letras.filter((l) => l.nome !== 'o').forEach(({ grupo }) => {
        const b = grupo.getBBox();
        const dx = ox - (b.x + b.width / 2), dy = oy - (b.y + b.height / 2);
        grupo.style.transformBox = 'fill-box';
        grupo.style.transformOrigin = 'center';
        a(grupo, [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${dx * .6}px, ${dy * .6}px) scale(.55)`, opacity: 1, offset: .6 },
          { transform: `translate(${dx}px, ${dy}px) scale(.15)`, opacity: 0 },
        ], { duration: 820, delay: 980, easing: 'cubic-bezier(.55,0,.35,1)', fill: 'forwards' });
      });
      revelar.forEach((r, i) => a(r, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 1650 + i * 80, easing: ease, fill: 'forwards' }));
      setTimeout(ok, 2200);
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
