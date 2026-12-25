// O primeiro quadro da abertura não espera nada: com os estilos e o código atrasados,
// a tela já está no fundo certo e o V já se empilha. Enquanto a página não pinta, o
// iPhone no escuro mostra um clarão, e quanto mais cedo ela pintar, melhor.
// Uso: node tests/navegador/abertura-primeira.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const ATRASO = 2500;
const servidor = http.createServer((q, r) => {
  let a = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(a) && fs.statSync(a).isDirectory()) a = path.join(a, 'index.html');
  if (!fs.existsSync(a)) { r.writeHead(404); return r.end(); }
  setTimeout(() => { r.writeHead(200, { 'Content-Type': TIPOS[path.extname(a)] || 'application/octet-stream' }); fs.createReadStream(a).pipe(r); }, a.endsWith('.html') ? 0 : ATRASO);
}).listen(0);

(async () => {
  const b = await chromium.launch(); const erros = [];
  await Promise.all([['claro', 'light', '#F2EFE8'], ['escuro', 'dark', '#000000']].map(async ([tema, esquema, cor]) => {
    for (const instalado of [true, false]) {
      const nome = `${tema}, ${instalado ? 'instalado' : 'no navegador'}`;
      // o modo do aparelho é o contrário do tema do app: o do app é que vale
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: esquema === 'dark' ? 'light' : 'dark' });
      await ctx.route('https://www.gstatic.com/**', (r) => r.abort());
      await ctx.addInitScript(([t, i]) => { localStorage.setItem('norte:tema', t); if (i) Object.defineProperty(navigator, 'standalone', { value: true }); }, [tema, instalado]);
      const pg = await ctx.newPage();
      await pg.goto(`http://localhost:${servidor.address().port}/app/`, { waitUntil: 'commit' });
      await pg.waitForTimeout(ATRASO * 0.6);
      // no meio da tela, à esquerda, o V já montado
      const desenho = await pg.evaluate(() => [...document.querySelectorAll('.abertura-inicial svg')].map((x) => getComputedStyle(x).opacity + x.getBoundingClientRect().width).join());
      if (desenho !== ['1296.390625', '1296.390625', '1296.390625'].join()) erros.push(`${nome}: o V não está na tela (${desenho})`);
      const v = await pg.evaluate(() => ({
        pintou: performance.getEntriesByName('first-paint')[0]?.startTime,
        metas: Object.fromEntries([...document.querySelectorAll('meta[name=theme-color], meta[name=color-scheme]')].map((m) => [m.name, m.content])),
        usado: getComputedStyle(document.documentElement).colorScheme,
      }));
      if (!(v.pintou < 1000)) erros.push(`${nome}: a primeira pintura esperou os estilos (${v.pintou})`);
      if (v.metas['color-scheme'] !== esquema || v.usado !== esquema) erros.push(`${nome}: modo ${v.metas['color-scheme']}/${v.usado}`);
      if (v.metas['theme-color'] !== (instalado ? undefined : cor)) erros.push(`${nome}: theme-color ${v.metas['theme-color']}`);
      await ctx.close();
    }
  }));
  await b.close(); servidor.close();
  console.log(erros.length ? erros.join('\n') : 'ok'); process.exit(erros.length ? 1 : 0);
})();
