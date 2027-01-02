// A publicação, servida com a Content-Security-Policy de verdade: abre as telas e
// nada do app pode ser barrado. O login do Google e a TradingView são falsos aqui.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { preparar } = require('./comum.cjs');

const RAIZ = path.resolve(__dirname, '../..');
const TELAS = ['inicio', 'extrato', 'calendario', 'analise', 'salario', 'cartoes', 'contas', 'metas', 'investimentos', 'assistente', 'ajustes', 'perfil', 'comunidade', 'conquistas', 'backup'];

(async () => {
  execFileSync('node', ['tools/publicar.mjs'], { cwd: RAIZ });
  const csp = fs.readFileSync(path.join(RAIZ, 'publicado/_headers'), 'utf8').match(/Content-Security-Policy: (.*)/)[1];
  const t = await preparar(process.argv[2], { servir: path.join(RAIZ, 'publicado'), cabecalhos: { 'Content-Security-Policy': csp } });
  const barrados = new Set();
  const rotas = async (ctx) => {
    await ctx.exposeBinding('__barrado', (_, d) => barrados.add(d));
    await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.__barrado(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile || ''}:${e.lineNumber}`)));
  };
  const { ctx, pg } = await t.abrir({ rotas, ignorar: /exemplo\.invalid|Estimating resolution|diacritics/ }); // o que a prova do fim tenta buscar
  for (const tela of TELAS) { await pg.evaluate((h) => { location.hash = `#/${h}`; }, tela); await pg.waitForTimeout(700); }
  // o dinheiro dos potes (conta num worker) também
  await pg.emulateMedia({ reducedMotion: 'reduce' }); await pg.evaluate(() => { location.hash = '#/potes'; });
  t.conferir(await pg.waitForFunction(() => { const c = document.querySelector('.pote canvas'); if (!c) return false; const d = c.getContext('2d').getImageData(420, 180, 1, 1).data; return d[3] && d[0] < 110; }, null, { timeout: 30000, polling: 300 }).then(() => true, () => false), 'o pote não encheu na versão publicada');
  await pg.emulateMedia({ reducedMotion: null });
  // o leitor de nota (WebAssembly num worker) funciona com a política ligada
  const papel = await ctx.newPage(); await papel.setContent('<pre style="font:28px monospace">MERCADO EXEMPLO\n1 PAO FRANCES 1 UN X 10,00 10,00\nTOTAL R$ 10,00</pre>'); const buffer = await papel.screenshot({ type: 'jpeg' }); await papel.close();
  await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForTimeout(700); await pg.locator('[data-novo-global]:visible').first().click(); await pg.waitForTimeout(500);
  const [escolher] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-nota=camera]')]); await escolher.setFiles({ name: 'n.jpg', mimeType: 'image/jpeg', buffer });
  const lida = await pg.waitForSelector('.nota-conf, [data-nao-mandar], [data-digitar]', { timeout: 60000 }).then(() => pg.textContent('.folha'), () => 'não terminou');
  if (await pg.locator('[data-nao-mandar]').count()) await pg.click('[data-nao-mandar]');
  t.conferir(await pg.locator('.nota-conf [name=total]').count() === 1 && await pg.inputValue('.nota-conf [name=total]') === '10,00', `o leitor de nota não funcionou com a política: ${lida.slice(0, 200)}`);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // as outras páginas publicadas
  for (const pagina of ['conheca/', 'app/conta/']) { await pg.goto(new URL(`/${pagina}`, pg.url()).href); await pg.waitForTimeout(900); }
  t.conferir(!barrados.size, `a política barrou:\n${[...barrados].join('\n')}`);
  // e a prova de que ela barra mesmo: script e conexão de fora não passam
  barrados.clear();
  await pg.evaluate(async () => { const s = document.createElement('script'); s.src = 'https://exemplo.invalid/x.js'; document.body.append(s); await fetch('https://exemplo.invalid/y').catch(() => {}); });
  await pg.waitForTimeout(500);
  t.conferir([...barrados].some((b) => b.startsWith('script-src')) && [...barrados].some((b) => b.startsWith('connect-src')), `a política não barrou o que é de fora: ${[...barrados]}`);
  barrados.clear();
  await ctx.close();
  const fora = await t.abrir({ rotas, entrar: false });
  await fora.pg.waitForTimeout(800);
  await fora.ctx.close();
  t.conferir(!barrados.size, `a política barrou:\n${[...barrados].join('\n')}`);
  fs.rmSync(path.join(RAIZ, 'publicado'), { recursive: true, force: true });
  await t.terminar();
})();
