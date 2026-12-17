// Prints do manual de identidade visual (app/marca/identidade.html) e do app
// com o padrão "linhas de rumo" no login e no cartão de saldo.
// Uso: node tests/navegador/prints-identidade.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);

(async () => {
  const base = `http://localhost:${servidor.address().port}`;
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const erros = [];
  const contexto = async (w, h, tema, extra = {}) => {
    const ctx = await navegador.newContext({ viewport: { width: w, height: h }, ...extra });
    await ctx.addInitScript((t) => localStorage.setItem('norte:tema', t), tema);
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message));
    return p;
  };

  for (const tema of ['claro', 'escuro']) {
    const p = await contexto(1440, 900, tema, { deviceScaleFactor: 1 });
    await p.goto(`${base}/app/marca/identidade.html`); await p.waitForTimeout(1200);
    await p.screenshot({ path: `${saida}/manual-${tema}-inteiro.png`, fullPage: true });
    if (tema === 'claro') for (const s of [1, 3, 4, 5, 6, 7, 8]) {
      await p.locator(`#s${s}`).screenshot({ path: `${saida}/manual-secao-${s}.png` });
    }
    await p.context().close();
  }
  const cel = await contexto(390, 844, 'claro', { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await cel.goto(`${base}/app/marca/identidade.html`); await cel.waitForTimeout(1200);
  await cel.screenshot({ path: `${saida}/celular-manual.png` });
  await cel.goto(`${base}/app/`); await cel.waitForTimeout(900);
  await cel.screenshot({ path: `${saida}/celular-login.png` });
  await cel.fill('input[name=email]', 'mauro@exemplo.com'); await cel.fill('input[name=senha]', 'certa');
  await cel.click('button[type=submit]'); await cel.waitForTimeout(1800);
  await cel.screenshot({ path: `${saida}/celular-inicio-claro.png` });
  await cel.evaluate(() => { document.documentElement.dataset.tema = 'escuro'; });
  await cel.waitForTimeout(300);
  await cel.screenshot({ path: `${saida}/celular-inicio-escuro.png` });
  console.log(JSON.stringify({ erros }));
  await navegador.close(); servidor.close();
  process.exit(erros.length ? 1 : 0);
})();
