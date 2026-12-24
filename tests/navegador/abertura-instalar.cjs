// Pôr o ícone na tela do iPhone: a tela de lançamento é do tamanho e do modo do aparelho,
// e o ícone novo já abre no mesmo modo, para nada piscar. Quem já usava não muda de tema.
// Uso: node tests/navegador/abertura-instalar.cjs
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.');

(async () => {
  const html = fs.readFileSync(path.join(raiz, 'app/index.html'), 'utf8').replace(/<script type="module".*?<\/script>/, '');
  const b = await chromium.launch(); const erros = [];
  const casos = [
    ['Safari no escuro', 'dark', {}, false, 'claro', 'escuro'],
    ['Safari no claro', 'light', {}, false, 'claro', 'claro'],
    ['ícone novo no escuro', 'dark', {}, true, 'escuro', 'escuro'],
    ['ícone novo no claro', 'light', {}, true, 'claro', 'claro'],
    ['ícone de antes, sem tema escolhido', 'dark', { 'norte:nome': 'Mauro' }, true, 'claro', 'escuro'],
    ['tema escolhido', 'light', { 'norte:tema': 'escuro' }, true, 'escuro', 'claro'],
  ];
  await Promise.all(casos.map(async ([nome, modo, guardado, instalado, tema, imagem]) => {
    const ctx = await b.newContext({ ...devices['iPhone 14'], defaultBrowserType: undefined, viewport: { width: 390, height: 664 }, screen: { width: 390, height: 844 }, colorScheme: modo });
    await ctx.route('**/*', (r) => (r.request().resourceType() === 'document' ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()));
    await ctx.addInitScript(([g, i]) => { for (const [k, v] of Object.entries(g)) localStorage.setItem(k, v); if (i) Object.defineProperty(navigator, 'standalone', { value: true }); }, [guardado, instalado]);
    const pg = await ctx.newPage(); await pg.goto('http://localhost:9/app/', { waitUntil: 'commit' }); await pg.waitForSelector('.abertura-inicial', { state: 'attached' });
    const v = await pg.evaluate(() => ({ tema: document.documentElement.dataset.tema, imagem: document.querySelector('link[rel=apple-touch-startup-image]')?.getAttribute('href') }));
    if (v.tema !== tema) erros.push(`${nome}: abriu no ${v.tema}`);
    if (v.imagem !== `marca/inicio/${imagem}-1170x2532.png`) erros.push(`${nome}: imagem ${v.imagem}`);
    else if (!fs.existsSync(path.join(raiz, 'app', v.imagem))) erros.push(`${nome}: a imagem não existe`);
    await ctx.close();
  }));
  await b.close();
  if (erros.length) { console.error('PROBLEMAS:\n- ' + erros.join('\n- ')); process.exit(1); }
  console.log('ok');
})();
