// Abertura do Norte: grava vídeo e quadros (celular e computador, claro e escuro) e confere
// que a camada some e o logotipo do cabeçalho fica visível no fim.
// Uso: node tests/navegador/abertura.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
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
      const dirVideo = path.join(saida, `video-${nome}-${tema}`);
      const ctx = await navegador.newContext({ viewport: vp, deviceScaleFactor: 1, recordVideo: { dir: dirVideo, size: vp } });
      await ctx.addInitScript((t) => localStorage.setItem('norte:tema', t), tema);
      const pg = await ctx.newPage();
      pg.on('pageerror', (e) => erros.push(e.message));
      await pg.goto(url);
      for (const ms of [700, 1400, 2100, 3000]) {
        await pg.waitForTimeout(ms === 700 ? 700 : 700);
        if (nome === 'celular') await pg.screenshot({ path: `${saida}/abertura-${nome}-${tema}-${ms}ms.png` });
      }
      await pg.waitForTimeout(1600);
      if (await pg.$('.abertura')) erros.push(`a abertura não terminou (${nome}, ${tema})`);
      const visivel = await pg.$eval('.cabecalho .logotipo', (e) => getComputedStyle(e).visibility);
      if (visivel !== 'visible') erros.push('logotipo do cabeçalho escondido no fim');
      await pg.screenshot({ path: `${saida}/abertura-${nome}-${tema}-fim.png` });
      // recarregar na mesma sessão não repete a abertura
      await pg.reload(); await pg.waitForTimeout(300);
      if (await pg.$('.abertura')) erros.push('a abertura repetiu na mesma sessão');
      await ctx.close();
    }
  }
  await navegador.close(); servidor.close();
  if (erros.length) { console.error(erros); process.exit(1); }
  console.log('ok');
})();
