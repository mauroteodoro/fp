// Recarregado sem a cena (versão nova, ou o iPhone recarregou a página): a tela fica
// lisa até estar montada e aparece uma vez só, sem cabeçalho solto, "Carregando" nem
// troca de letra no meio. Com a cena ou sem ela, nenhuma letra vem de fora do app.
// Uso: node tests/navegador/abertura-direta.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.');
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const servidor = http.createServer((q, r) => {
  let a = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (fs.existsSync(a) && fs.statSync(a).isDirectory()) a = path.join(a, 'index.html');
  if (!fs.existsSync(a)) { r.writeHead(404); return r.end(); }
  // a letra chega por último, como numa rede ruim
  setTimeout(() => { r.writeHead(200, { 'Content-Type': TIPOS[path.extname(a)] || 'application/octet-stream' }); fs.createReadStream(a).pipe(r); }, a.endsWith('.woff2') ? 350 : 0);
}).listen(0);

(async () => {
  const b = await chromium.launch(); const erros = [];
  for (const [tema, direto] of [['claro', true], ['escuro', true], ['escuro', false]]) {
    const nome = `${tema}, ${direto ? 'sem' : 'com'} a cena`;
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    await ctx.route('https://fonts.g*/**', (r) => { erros.push(`${nome}: letra buscada fora do app`); r.abort(); });
    await ctx.addInitScript(([t, d]) => {
      localStorage.setItem('norte:tema', t); sessionStorage.setItem('falso:logado', 'teste');
      if (d) sessionStorage.setItem('norte:abertura-vista', '1');
      // quadro a quadro: o que a pessoa vê, e se a página ainda está sendo montada
      window.__q = [];
      const ver = () => {
        const capa = document.querySelector('.abertura-inicial');
        const v = capa && getComputedStyle(capa).visibility !== 'hidden' && getComputedStyle(capa).display !== 'none' ? Number(getComputedStyle(capa).opacity) : 0;
        if (document.body) window.__q.push({ t: Math.round(performance.now()), capa: v, pronta: !!document.querySelector('.barra-telas') && !document.querySelector('.norte-carregando'), letra: document.fonts.check('400 16px "Hanken Grotesk"') });
        requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    }, [tema, direto]);
    const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
    await pg.goto(`http://localhost:${servidor.address().port}/app/`);
    await pg.waitForFunction(() => window.__q.length && window.__q.at(-1).capa === 0 && window.__q.at(-1).pronta && !document.querySelector('.abertura-inicial'), null, { timeout: 9000 });
    await pg.waitForTimeout(900);
    const q = await pg.evaluate(() => window.__q);
    const cedo = q.find((x) => x.capa < 1 && (!x.pronta || !x.letra));
    if (cedo) erros.push(`${nome}: a página apareceu sem estar pronta ${JSON.stringify(cedo)}`);
    const vezes = q.filter((x, i) => i && x.capa > q[i - 1].capa + 0.01).length;
    if (vezes) erros.push(`${nome}: o fundo voltou por cima da página ${vezes} vezes`);
    if (process.env.VER) console.log(nome, JSON.stringify({ pronta: q.find((x) => x.pronta)?.t, aparece: q.find((x) => x.capa < 1)?.t, limpa: q.find((x) => !x.capa)?.t }));
    await ctx.close();
  }
  await b.close(); servidor.close();
  console.log(erros.length ? [...new Set(erros)].join('\n') : 'ok'); process.exitCode = erros.length ? 1 : 0;
})();
