// Instalado no iPhone, a janela do app nasce menor que a tela e cresce no meio da
// abertura. Aqui ela cresce em vários momentos, quadro a quadro: a parte de baixo
// fica sempre na cor do fundo e o V nunca sai do lugar; e, depois, o menu de baixo
// aparece junto com a página, sem entrar atrasado.
// Uso: node tests/navegador/abertura-janela.cjs
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const http = require('http'), fs = require('fs'), path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.');
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const servidor = http.createServer((q, r) => {
  let a = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(a) && fs.statSync(a).isDirectory()) a = path.join(a, 'index.html');
  if (!fs.existsSync(a)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(a)] || 'application/octet-stream' });
  fs.createReadStream(a).pipe(r);
}).listen(0);

const FUNDO = { claro: [242, 239, 232], escuro: [18, 18, 18] };
const perto = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3);
/** PNG → { cor(x, y), alto(limite) } lido no próprio navegador. */
const LER = async (b64) => {
  const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const px = (x, y) => [...d.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3)];
  const f = px(2, Math.round(c.height * 0.25));
  let base = -1; // última linha com desenho na faixa do meio
  for (let y = Math.round(c.height * 0.3); y < c.height * 0.62; y++) for (let x = 40; x < 340; x += 2) { const p = px(x, y); if (Math.abs(p[0] - f[0]) > 120) { base = y; break; } }
  const baixo = [f]; for (let y = c.height - 110; y < c.height; y += 6) for (let x = 6; x < c.width; x += 24) baixo.push(px(x, y));
  return { base, baixo, alto: c.height };
};

(async () => {
  const b = await chromium.launch(); const erros = [];
  const leitor = await b.newPage();
  await Promise.all(['claro', 'escuro'].flatMap((tema) => [350, 800, 1100].map(async (cresce) => {
    const nome = `${tema}, janela cresce em ${cresce} ms`;
    const ctx = await b.newContext({ viewport: { width: 390, height: 797 }, screen: { width: 390, height: 844 } });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await ctx.addInitScript((t) => { Object.defineProperty(navigator, 'standalone', { value: true }); localStorage.setItem('norte:tema', t); sessionStorage.setItem('falso:logado', 'teste'); }, tema);
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
    await pg.goto(`http://localhost:${servidor.address().port}/app/`, { waitUntil: 'commit' });
    const t0 = Date.now(); let cresceu = false; const bases = [];
    while (Date.now() - t0 < 4500) {
      if (!cresceu && Date.now() - t0 >= cresce) { cresceu = true; await pg.setViewportSize({ width: 390, height: 844 }); }
      const antes = await pg.evaluate(() => ({ cobre: document.body?.classList.contains('abertura-cobre') || !document.querySelector('.abertura') && !!document.querySelector('.abertura-inicial') }));
      const foto = (await pg.screenshot({ type: 'png' })).toString('base64');
      const ainda = await pg.evaluate(() => document.body.classList.contains('abertura-cobre') || !document.querySelector('.abertura') && !!document.querySelector('.abertura-inicial'));
      if (!antes.cobre || !ainda) { if (cresceu && !antes.cobre) break; continue; }
      const q = await leitor.evaluate(LER, foto);
      // a cor do alto da tela: no escuro ela sai do preto e clareia até a do app
      const alto = q.baixo[0];
      if (tema === 'claro' ? !perto(alto, FUNDO.claro) : alto[0] > FUNDO.escuro[0]) erros.push(`${nome}: fundo ${alto} aos ${Date.now() - t0} ms`);
      if (!q.baixo.every((c) => perto(c, alto))) erros.push(`${nome}: cor diferente embaixo aos ${Date.now() - t0} ms: ${q.baixo.find((c) => !perto(c, alto))}`);
      if (q.base > 0) bases.push(q.base);
    }
    // a pedra de baixo assenta uma vez só, e a palavra inteira apoia na mesma linha
    const fica = bases.slice(-1)[0]; const i = bases.findIndex((y) => Math.abs(y - fica) <= 1);
    if (bases.length < 3 || bases.slice(i + 1).some((y) => Math.abs(y - fica) > 4)) erros.push(`${nome}: o V saiu do lugar ${bases}`);
    const barra = await pg.evaluate(() => { const e = document.querySelector('.barra-telas'), r = e.getBoundingClientRect(); return { fim: Math.round(r.bottom), alto: innerHeight, v: getComputedStyle(e).visibility, o: getComputedStyle(e).opacity }; });
    if (barra.fim !== barra.alto || barra.v !== 'visible' || barra.o !== '1') erros.push(`${nome}: menu de baixo fora do lugar ${JSON.stringify(barra)}`);
    if (process.env.VER) console.log(nome, bases.join(' '), JSON.stringify(barra));
    await ctx.close();
  })));
  await b.close(); servidor.close();
  console.log(erros.length ? [...new Set(erros)].join('\n') : 'ok'); process.exitCode = erros.length ? 1 : 0;
})();
