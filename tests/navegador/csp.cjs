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
  const { ctx, pg } = await t.abrir({ rotas, ignorar: /exemplo\.invalid/ }); // o que a prova do fim tenta buscar
  for (const tela of TELAS) { await pg.evaluate((h) => { location.hash = `#/${h}`; }, tela); await pg.waitForTimeout(700); }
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
