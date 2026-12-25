// Prints das animações do visual monocromático: o tema abrindo em círculo a
// partir do botão de sol/lua e a pílula do menu deslizando entre as abas.
// Uso: node tests/navegador/prints-tema.cjs <pasta-de-saida>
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
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const erros = [];
  const ctx = await navegador.newContext({ viewport: { width: Number(process.env.LARGURA || 1440), height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('norte:entrada', '1'));
  await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
  await require('./taxas-falsas.cjs').taxasFalsas(ctx);
  const pc = await ctx.newPage();
  pc.on('pageerror', (e) => erros.push(e.message));
  await pc.goto(`http://localhost:${servidor.address().port}/app/`);
  await pc.waitForTimeout(900);
  await pc.fill('input[name=email]', 'mauro@exemplo.com'); await pc.fill('input[name=senha]', 'certa');
  await pc.click('button[type=submit]'); await pc.waitForTimeout(1500);

  // Tema: quadros no meio do círculo
  await pc.click('[data-tema-alternar]');
  await pc.waitForTimeout(260); await pc.screenshot({ path: `${saida}/tema-circulo-1.png` });
  await pc.waitForTimeout(180); await pc.screenshot({ path: `${saida}/tema-circulo-2.png` });
  await pc.waitForTimeout(800);
  const escuro = await pc.evaluate(() => document.documentElement.dataset.tema);

  // Menu: pílula a caminho da Carteira
  await pc.click('.menu [data-rota=carteira]');
  await pc.waitForTimeout(120); await pc.screenshot({ path: `${saida}/menu-deslizando.png`, clip: { x: 300, y: 0, width: 840, height: 90 } });
  await pc.waitForTimeout(200); await pc.screenshot({ path: `${saida}/entrada-tela.png` });
  await pc.click('[data-tema-alternar]'); await pc.waitForTimeout(1000);

  console.log(JSON.stringify({ escuro, erros }));
  await navegador.close(); servidor.close();
  process.exit(erros.length ? 1 : 0);
})();
