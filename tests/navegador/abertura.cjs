// Abertura do Varde: grava vídeo e quadros (celular e computador, claro e escuro) e confere
// que a camada some e o símbolo e os botões do cabeçalho ficam visíveis no fim.
// Uso: node tests/navegador/abertura.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.'); // RAIZ=publicado confere o que vai para a Cloudflare
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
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
      await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
      await require('./taxas-falsas.cjs').taxasFalsas(ctx);
      await ctx.addInitScript((t) => localStorage.setItem('norte:tema', t), tema);
      const pg = await ctx.newPage();
      pg.on('pageerror', (e) => erros.push(e.message));
      await pg.goto(url);
      // quadros: V apagado, linha chegando, V acendendo e subindo ao cabeçalho
      let ant = 0;
      for (const ms of [300, 800, 1400, 1800, 2200, 2600, 3200]) {
        await pg.waitForTimeout(ms - ant); ant = ms;
        await pg.screenshot({ path: `${saida}/abertura-${nome}-${tema}-${ms}ms.png` });
      }
      await pg.waitForTimeout(1500);
      if (await pg.$('.abertura')) erros.push(`a abertura não terminou (${nome}, ${tema})`);
      const visivel = await pg.$eval('.cabecalho .logo', (e) => getComputedStyle(e).visibility);
      if (visivel !== 'visible') erros.push('símbolo do cabeçalho escondido no fim');
      const opac = await pg.$eval('.cabecalho__acoes', (e) => getComputedStyle(e).opacity);
      if (opac !== '1') erros.push('botões do cabeçalho não apareceram no fim');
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
