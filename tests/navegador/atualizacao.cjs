// Atualização automática (app/sw.js + js/ui/atualizacao.js), com um servidor que
// imita o GitHub Pages: guarda por 10 min e muda a marca a cada publicação.
// Uso: node tests/navegador/atualizacao.cjs
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.'); // RAIZ=publicado confere o que vai para a Cloudflare
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');

(async () => {
  let versao = 1, marcaMuda = true, lento = 0, foraDoAr = false, pedidos = 0;
  const servidor = http.createServer(async (req, res) => {
    pedidos += 1;
    if (foraDoAr) { req.socket.destroy(); return; }
    let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
    if (fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
    if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); res.end(); return; }
    const etag = `"p${marcaMuda ? versao : 1}-${fs.statSync(arq).size}"`;
    if (lento) await new Promise((r) => setTimeout(r, lento));
    const cab = { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: etag, 'Last-Modified': new Date(Date.UTC(2026, 11, 24, 4, versao)).toUTCString() };
    if (process.env.RAIZ) { delete cab.ETag; cab['X-Publicado'] = cab['Last-Modified']; delete cab['Last-Modified']; cab['X-Versao'] = `v${marcaMuda ? versao : 1}`; } // como a Cloudflare responde
    if (marcaMuda && req.headers['if-none-match'] === etag) { res.writeHead(304, cab); res.end(); return; }
    let corpo = fs.readFileSync(arq);
    if (arq.endsWith(process.env.RAIZ ? 'js/main.js' : 'dados/bancos.js')) corpo = Buffer.concat([corpo, Buffer.from(`\nglobalThis.__publicacao = ${versao};\n`)]);
    if (arq.endsWith('arquivos.json')) corpo = Buffer.from(JSON.stringify({ ...JSON.parse(corpo), versao: `v${versao}` })); // a lista é sempre a da versão no ar
    res.writeHead(200, cab); res.end(corpo);
  }).listen(0);
  const url = `http://localhost:${servidor.address().port}/app/`;
  const navegador = await chromium.launch();
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: falso }));
  await require('./taxas-falsas.cjs').taxasFalsas(ctx);
  await ctx.addInitScript(() => { if (location.protocol === 'about:') return; localStorage.setItem('norte:sw', '1'); sessionStorage.setItem('norte:abertura-vista', '1'); sessionStorage.setItem('norte:foco-guia', '1'); sessionStorage.setItem('falso:logado', 'teste'); });
  const erros = [];
  const conferir = (ok, msg) => { console.log(ok ? 'ok ' : 'NÃO', msg); if (!ok) erros.push(msg); };
  const pg = await ctx.newPage(); pg.setDefaultTimeout(10000);
  pg.on('pageerror', (e) => erros.push(e.message));
  const noAr = () => pg.evaluate(() => globalThis.__publicacao);
  const abrir = async () => { await pg.goto('about:blank'); await pg.goto(url); await pg.waitForSelector('.inicio'); };
  // "voltar para o app": o mesmo aviso que o iPhone dá
  const voltarAoApp = () => pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  // a pessoa largou o app aberto por mais de um minuto
  const largar = () => pg.evaluate(() => { const d = Date.now; Date.now = () => d() + 61000; });
  const esquecerRecarga = () => pg.evaluate(() => sessionStorage.removeItem('norte:atualizou'));

  await abrir();
  await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForTimeout(500);
  await abrir(); await pg.waitForTimeout(800);
  pedidos = 0;
  await abrir();
  conferir(await noAr() === 1 && pedidos <= 4, `sem versão nova, abre com o que está no aparelho (${pedidos} pedidos)`);

  // as escolhas da pessoa atravessam todas as versões daqui até o fim
  const ESCOLHAS = { 'norte:tom': 'sincerao', 'norte:ia': '0', 'norte:tema': 'escuro', 'norte:ocultar': '1', 'norte:pin': '{"biometria":"AAAA"}' };
  await pg.evaluate((e) => { for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v); sessionStorage.setItem('norte:pin-aberto', String(Date.now() + 3e5)); }, ESCOLHAS);
  const tirarBloqueio = () => pg.evaluate(() => localStorage.removeItem('norte:pin'));

  versao = 2;
  await abrir();
  conferir(await pg.evaluate((e) => Object.entries(e).every(([k, v]) => localStorage.getItem(k) === v), ESCOLHAS), 'a versão nova não mexe em Face ID, tom, IA, tema nem valores escondidos');
  await tirarBloqueio(); await abrir();
  conferir(await noAr() === 2, 'saiu versão nova: a próxima abertura já é ela');

  versao = 3;
  await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForSelector('.extrato');
  await pg.click('.barra-telas__novo'); await pg.waitForSelector('.folha');
  await pg.fill('.folha [name=descricao]', 'Feira');
  await voltarAoApp(); await pg.waitForTimeout(1500);
  conferir(await noAr() === 2 && await pg.inputValue('.folha [name=descricao]') === 'Feira', 'com lançamento sendo digitado, não recarrega');
  await pg.keyboard.press('Escape'); await pg.waitForSelector('.folha', { state: 'detached' });
  await pg.mouse.move(0, 0);
  await voltarAoApp(); await pg.waitForTimeout(6500);
  conferir(await noAr() === 2, 'ao voltar para o app, não recarrega na cara da pessoa');
  await largar();
  await pg.waitForFunction(() => globalThis.__publicacao === 3).catch(() => {});
  await pg.waitForSelector('.aviso').catch(() => {});
  conferir(await noAr() === 3 && await pg.evaluate(() => location.hash) === '#/extrato', 'com o app parado, atualiza na mesma tela');
  conferir((await pg.textContent('#avisos').catch(() => '')).includes('Varde atualizado'), 'avisa que atualizou');

  versao = 4;
  await voltarAoApp(); await pg.waitForTimeout(1200);
  conferir(await noAr() === 3, 'não recarrega duas vezes em menos de um minuto');
  await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('[data-procurar]'); await pg.waitForTimeout(300);
  conferir((await pg.textContent('[data-versao]')) === 'Versão de 24 dez, 01:03', 'mostra a versão em Configurações');
  if (process.argv[2]) { fs.mkdirSync(process.argv[2], { recursive: true }); await pg.screenshot({ path: `${process.argv[2]}/configuracoes.png` }); }
  await pg.click('[data-procurar]');
  await pg.waitForFunction(() => globalThis.__publicacao === 4).catch(() => {});
  conferir(await noAr() === 4, 'Procurar atualização troca na hora');

  // a marca do index.html não mudou, mas um arquivo sim: a varredura percebe (na Cloudflare
  // não acontece: a X-Versao é a soma de todos os arquivos)
  await pg.waitForSelector('.conf'); await esquecerRecarga();
  marcaMuda = !!process.env.RAIZ; versao = 5;
  await abrir(); await esquecerRecarga();
  const envelhecer = () => pg.evaluate(async () => {
    const c = await caches.open('vard-meta'); const [k] = await c.keys(); const m = await (await c.match(k)).json();
    await c.put(k, new Response(JSON.stringify({ ...m, varrida: 0 })));
  });
  versao = 6; await envelhecer(); await voltarAoApp(); await pg.waitForTimeout(500); await largar();
  await pg.waitForFunction(() => globalThis.__publicacao === 6).catch(() => {});
  conferir(await noAr() === 6, 'percebe arquivo novo mesmo com a marca igual');

  await pg.waitForTimeout(800);
  lento = 5000; const t = Date.now();
  await abrir();
  conferir(Date.now() - t < 4500, `rede lenta não segura a abertura (${Date.now() - t} ms)`);
  // com a rede lenta, o primeiro quadro (fundo e V) já está na tela
  await pg.goto('about:blank'); await pg.goto(url, { waitUntil: 'commit' }); await pg.waitForTimeout(900);
  const quadro = await pg.evaluate(() => ({ pintou: performance.getEntriesByName('first-paint')[0]?.startTime, pedras: document.querySelectorAll('.abertura-inicial svg').length, app: !!document.querySelector('.inicio') }));
  conferir(quadro.pintou < 700 && quadro.pedras === 3 && !quadro.app, `o primeiro quadro não espera a rede (${JSON.stringify(quadro)})`);
  await pg.waitForSelector('.inicio');
  lento = 0; foraDoAr = true;
  await abrir();
  conferir(await noAr() === 6, 'sem rede, o app abre com a última versão');
  foraDoAr = false;
  await pg.waitForTimeout(500);
  conferir(await pg.evaluate(() => localStorage.getItem('norte:tom')) === 'sincerao', 'no fim de todas as versões, o tom continua o escolhido');
  const nomes = await pg.evaluate(() => caches.keys());
  conferir(nomes.filter((n) => n.startsWith('vard-v-')).length === 1, 'versões antigas saem do aparelho');

  await navegador.close(); servidor.close();
  if (erros.length) { console.error('PROBLEMAS:\n- ' + erros.join('\n- ')); process.exit(1); }
  console.log('ok');
})();
