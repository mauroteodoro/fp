// Prints do Norte recomeçado (só o cabeçalho): claro e escuro, celular e computador,
// o interruptor de perto e um quadro no meio da troca em círculo.
// Uso: node tests/navegador/prints-cabecalho.cjs <pasta-de-saida>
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
  const navegador = await chromium.launch();
  const erros = [];
  const url = `http://localhost:${servidor.address().port}/app/`;
  for (const tema of ['claro', 'escuro']) {
    for (const [nome, vp] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1536, height: 864 }]]) {
      const ctx = await navegador.newContext({ viewport: vp, deviceScaleFactor: 2 });
      await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); sessionStorage.setItem('norte:abertura-vista', '1'); }, tema);
      const pg = await ctx.newPage();
      pg.on('pageerror', (e) => erros.push(e.message));
      pg.on('requestfailed', (r) => { if (r.url().includes('localhost')) erros.push('falhou ' + r.url()); });
      await pg.goto(url); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(400);
      await pg.screenshot({ path: `${saida}/${nome}-${tema}.png` });
      if (nome === 'celular') {
        await pg.locator('.cabecalho').screenshot({ path: `${saida}/cabecalho-${tema}.png` });
        // Meio da troca: o astro já deslizou e o círculo está se abrindo.
        await pg.click('.interruptor'); await pg.waitForTimeout(320 + 260);
        await pg.screenshot({ path: `${saida}/troca-a-partir-do-${tema}.png` });
        await pg.waitForTimeout(900);
        const t = await pg.evaluate(() => document.documentElement.dataset.tema);
        if (t === tema) erros.push(`o tema não trocou a partir do ${tema}`);
        const salvo = await pg.evaluate(() => localStorage.getItem('norte:tema'));
        if (salvo === tema) erros.push('preferência não foi salva');
      }
      await ctx.close();
    }
  }
  await navegador.close(); servidor.close();
  if (erros.length) { console.error(erros); process.exit(1); }
  console.log('ok');
})();
