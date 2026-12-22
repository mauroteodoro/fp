// Conferência das barras e das folhas do Norte no celular (toque de verdade, via CDP):
// cabeçalho e barra de baixo em vidro fumê, barra que some ao rolar (sobra uma alça), zoom travado,
// folha que fecha arrastando para baixo (sem alça) e tela de trás que não rola com a folha aberta.
// Firebase falso (nada toca nos dados reais). Temas claro e escuro, 320/360/390 px.
// Sem isMobile: com ele o Chromium sem tela desenha o backdrop-filter fora do lugar nos prints.
// Uso: node tests/navegador/barras.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');

(async () => {
  const navegador = await chromium.launch();
  const erros = [];
  const conferir = (ok, msg) => { if (!ok) erros.push(msg); };
  const url = `http://localhost:${servidor.address().port}/app/`;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  for (const tema of ['claro', 'escuro']) {
    for (const largura of [320, 360, 390]) {
      const tag = `${tema}-${largura}`;
      const ctx = await navegador.newContext({ viewport: { width: largura, height: 780 }, deviceScaleFactor: 2, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
      await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
      await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); sessionStorage.setItem('norte:abertura-vista', '1'); }, tema);
      const pg = await ctx.newPage();
      await pg.clock.install({ time: new Date(2026, 11, 21, 10, 0) });
      await pg.clock.resume();
      pg.on('pageerror', (e) => erros.push(`${tag}: ${e.message}`));
      pg.on('console', (m) => { if (m.type() === 'error') erros.push(`${tag}: ${m.text()}`); });
      const cdp = await ctx.newCDPSession(pg);
      const toque = async (pontos, passos = 12, ms = 160) => {
        const [x0, y0, x1, y1] = pontos;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
        for (let i = 1; i <= passos; i++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / passos, y: y0 + (y1 - y0) * i / passos }] });
          await espera(ms / passos);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };

      await pg.goto(url); await pg.evaluate(() => document.fonts.ready);
      await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com');
      await pg.fill('input[name=senha]', 'certa');
      await pg.click('.login [type=submit]');
      await pg.waitForSelector('.inicio'); await pg.waitForTimeout(400);
      const vp = await pg.evaluate(() => document.querySelector('meta[name=viewport]').content);
      conferir(/maximum-scale=1/.test(vp) && /user-scalable=no/.test(vp), `${tag}: viewport sem trava de zoom`);
      conferir(await pg.evaluate(() => getComputedStyle(document.documentElement).touchAction === 'manipulation'), `${tag}: sem touch-action manipulation`);

      const barra = () => pg.evaluate(() => {
        const b = document.querySelector('.barra-telas').getBoundingClientRect();
        const i = document.querySelector('.barra-telas__item .ic').getBoundingClientRect();
        const a = document.querySelector('.barra-telas__alca'); return { altura: Math.round(b.height), escondida: b.top >= innerHeight - 1, alca: getComputedStyle(a).opacity === '1' && getComputedStyle(a).pointerEvents !== 'none', folgaIcone: Math.round(b.bottom - i.bottom), recolhida: document.body.classList.contains('barra-recolhida'), rolou: document.body.classList.contains('rolou'),
          vidro: getComputedStyle(document.querySelector('.cabecalho'), '::before').opacity, filtro: getComputedStyle(document.querySelector('.barra-telas')).backdropFilter };
      });
      let b = await barra();
      conferir(b.altura <= 54 && !b.escondida && !b.recolhida && !b.rolou, `${tag}: barra aberta errada ${JSON.stringify(b)}`);
      conferir(/blur/.test(b.filtro), `${tag}: barra sem vidro`);
      await pg.screenshot({ path: `${saida}/celular-${tag}-inicio.png` });

      // Rola para baixo com o dedo: barra encolhe, cabeçalho ganha o vidro.
      await toque([largura / 2, 600, largura / 2, 250], 14, 300); await pg.waitForTimeout(700);
      b = await barra();
      conferir(b.recolhida && b.rolou && b.vidro === '1', `${tag}: ao rolar para baixo ${JSON.stringify(b)}`);
      conferir(b.escondida && b.alca, `${tag}: barra não sumiu ou ficou sem alça ${JSON.stringify(b)}`);
      await pg.screenshot({ path: `${saida}/celular-${tag}-inicio-rolado.png` });
      // Rola um pouco para cima: barra volta.
      await toque([largura / 2, 300, largura / 2, 380], 8, 200); await pg.waitForTimeout(600);
      b = await barra();
      conferir(!b.recolhida && !b.escondida && !b.alca, `${tag}: barra não voltou ao rolar para cima ${JSON.stringify(b)}`);
      // Some de novo (do topo, para não chegar no fim da tela) e volta ao tocar na alça.
      await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(300);
      await toque([largura / 2, 600, largura / 2, 250], 14, 300); await pg.waitForTimeout(1500);
      await pg.tap('.barra-telas__alca'); await pg.waitForTimeout(600);
      b = await barra();
      conferir(!b.recolhida && !b.escondida && !(await pg.$('.folha')), `${tag}: tocar na alça não trouxe a barra (ou abriu o que estava atrás) ${JSON.stringify(b)}`);

      // Extrato e folha de detalhe.
      await pg.tap('.barra-telas a[href="#/extrato"]'); await pg.waitForSelector('.extrato'); await pg.waitForTimeout(300);
      await pg.evaluate(() => scrollTo(0, 120)); await pg.waitForTimeout(400);
      await pg.screenshot({ path: `${saida}/celular-${tag}-extrato-rolado.png` });
      const antes = await pg.evaluate(() => scrollY);
      await pg.locator('.ext-linha').first().tap(); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
      // Arrastar fora da folha e dentro dela não mexe na tela de trás.
      await toque([largura / 2, 60, largura / 2, 300]); await pg.waitForTimeout(300);
      const caixa = await pg.locator('.folha').boundingBox();
      await toque([largura / 2, caixa.y + caixa.height - 40, largura / 2, caixa.y + caixa.height - 240]); await pg.waitForTimeout(300);
      await toque([largura / 2, caixa.y + caixa.height - 240, largura / 2, caixa.y + caixa.height - 40]); await pg.waitForTimeout(300);
      conferir(await pg.evaluate(() => scrollY) === antes, `${tag}: a tela de trás rolou com a folha aberta`);
      conferir(await pg.$('.folha'), `${tag}: folha fechou sem arrastar a alça`);
      // Sem alça visível: arrasta-se pelo alto da folha.
      conferir(!(await pg.$('.folha__alca')), `${tag}: a alça voltou`);
      // Arraste para o lado não move nada dentro da folha.
      const fx = await pg.evaluate(() => { const f = document.querySelector('.folha'); return [f.scrollWidth - f.clientWidth, getComputedStyle(f).overflowX, getComputedStyle(f).touchAction]; });
      conferir(fx[0] <= 0 || fx[1] === 'hidden', `${tag}: folha rola para os lados ${fx}`);
      conferir(fx[2] === 'pan-y', `${tag}: folha sem touch-action pan-y ${fx}`);
      // Arraste curto: volta para o lugar.
      const ax = caixa.x + caixa.width / 2, ay = caixa.y + 8;
      await toque([ax, ay, ax, ay + 40], 10, 400); await pg.waitForTimeout(450);
      conferir(await pg.$('.folha') && await pg.evaluate(() => document.querySelector('.folha').style.transform === ''), `${tag}: arraste curto não voltou a folha`);
      // Meio do arraste (print) e soltar longe: fecha.
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ax, y: ay }] });
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ax, y: ay + i * 22 }] }); await espera(20); }
      await pg.screenshot({ path: `${saida}/celular-${tag}-folha-arrastando.png` });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await pg.waitForTimeout(500);
      conferir(!(await pg.$('.folha-fundo')), `${tag}: arrastar a folha para baixo não fechou`);
      conferir(await pg.evaluate(() => !document.documentElement.classList.contains('com-folha')), `${tag}: trava de rolagem ficou presa`);
      conferir(await pg.evaluate(() => scrollY) === antes, `${tag}: posição da tela mudou depois de fechar`);

      // Campos do formulário com 16px ou mais (o iPhone não aproxima ao digitar).
      await pg.tap('[data-novo]'); await pg.waitForSelector('.form-lanc'); await pg.waitForTimeout(400);
      const pequenos = await pg.$$eval('.form-lanc input:not([type=radio]):not([type=checkbox]), .form-lanc select, .form-lanc textarea', (els) => els.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.name || e.type));
      conferir(!pequenos.length, `${tag}: campos com letra menor que 16px: ${pequenos}`);
      await ctx.close();
    }
  }
  await navegador.close();
  servidor.close();
  if (erros.length) { console.error('FALHOU:\n' + erros.join('\n')); process.exit(1); }
  console.log('ok: barras, zoom e folhas conferidos (claro/escuro, 320/360/390)');
})();
