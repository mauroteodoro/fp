// Prints da logo nova (estilo do vídeo "Monofirm"): login, topo no claro e no escuro,
// celular e computador. Uso: node tests/navegador/prints-logo.cjs <pasta-de-saida>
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

(async () => {
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const erros = [];
  const url = `http://localhost:${servidor.address().port}/app/`;
  for (const tema of ['claro', 'escuro']) {
    for (const [nome, vp] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1440, height: 900 }]]) {
      const ctx = await navegador.newContext({ viewport: vp, deviceScaleFactor: 2 });
      await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); localStorage.setItem('norte:entrada', '1'); }, tema);
      await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
      await require('./taxas-falsas.cjs').taxasFalsas(ctx);
      const pg = await ctx.newPage();
      pg.on('pageerror', (e) => erros.push(e.message));
      await pg.goto(url); await pg.waitForTimeout(1200);
      await pg.screenshot({ path: `${saida}/${nome}-${tema}-login.png` });
      await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com'); await pg.fill('input[name=senha]', 'certa');
      await pg.click('button[type=submit]'); await pg.waitForTimeout(1800);
      await pg.screenshot({ path: `${saida}/${nome}-${tema}-inicio.png` });
      await ctx.close();
    }
  }
  await navegador.close(); servidor.close();
  if (erros.length) { console.error(erros); process.exit(1); }
  console.log('ok');
})();
