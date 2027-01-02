// Confere o alto de todas as folhas do Norte (X, etiqueta, logo do banco) sem corte e
// sem nada passando da largura da folha, nos temas claro/escuro e em 320/360/390 px.
// Firebase falso. Uso: node tests/navegador/folhas.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.'); // RAIZ=publicado confere o que vai para a Cloudflare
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
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');

// Cada folha: como abrir (a partir da tela indicada) e um nome para o print.
const SO = process.env.SO;
// TEMA e LARGURA rodam só uma combinação (dá para rodar várias ao mesmo tempo)
const { TEMA, LARGURA } = process.env;
/** As linhas do recibo ficam fechadas (ui/dobra.js). */
const abrirDobras = async (pg) => { await pg.$$eval('.dobra', (els) => els.forEach((e) => { e.open = true; })); await pg.waitForTimeout(300); };
const FOLHAS = [
  ['metas', 'meta', async (pg) => pg.click('[data-meta]')],
  ['metas', 'editar-meta', async (pg) => { await pg.click('[data-meta]'); await pg.waitForSelector('[data-editar-meta]'); await pg.click('[data-editar-meta]'); }],
  ['metas', 'nova-meta', async (pg) => pg.click('[data-nova-meta]')],
  ['metas', 'reserva', async (pg) => pg.click('[data-reserva]')],
  ['inicio', 'tem-hoje', async (pg) => pg.click('[data-partes]')],
  ['inicio', 'banco-itau', async (pg) => pg.click('[data-banco="itau"]')],
  ['inicio', 'conta-mp', async (pg) => pg.click('.conta-peca:has-text("Mercado Pago")')],
  ['inicio', 'conta-revolut', async (pg) => pg.click('.conta-peca:has-text("Revolut")')],
  ['inicio', 'conta-inter', async (pg) => pg.click('.conta-peca:has-text("Inter")')],
  ['contas', 'nova-conta', async (pg) => pg.click('[data-nova-conta]')],
  ['analise/mes', 'saldo-salario', async (pg) => pg.click('[data-saldo="salario"]')],
  ['inicio', 'recebimento', async (pg) => pg.click('.ini-pergunta')],
  ['inicio', 'pode-gastar', async (pg) => pg.click('[data-gastar]')],
  ['inicio', 'meses', async (pg) => { await pg.click('[data-meses]'); await pg.click('.folha [data-todos-meses]'); }],
  ['inicio', 'mes', async (pg) => { await pg.click('[data-meses]'); await pg.click('.folha [data-mes-proj="1"]'); }],
  ['inicio', 'mais', async (pg) => pg.click('[data-mais]')],
  ['analise/mes', 'mover', async (pg) => { await pg.click('[data-saldo="decimo"]'); await pg.click('.folha [data-mover]'); }],
  ['analise/mes', 'guardado', async (pg) => { await pg.click('[data-saldo="decimo"]'); await pg.click('.folha [data-guardar]'); }],
  ['extrato', 'detalhe', async (pg) => pg.locator('.ext-linha').first().click()],
  ['extrato', 'novo', async (pg) => pg.click('.barra-telas__novo')],
  ...['horas', 'bonus', 'ferias', 'descontos', 'salario'].map((id) => ['salario', `salario-${id}`, async (pg) => { await abrirDobras(pg); await pg.click(`[data-editar="${id}"]`); }]),
  ['salario', 'conta-inss', async (pg) => { await abrirDobras(pg); await pg.click('[data-linha="inss"]'); }],
  ['salario', 'conta-irrf', async (pg) => { await abrirDobras(pg); await pg.click('[data-linha="irrf"]'); }],
  ['salario', 'conta-cai', async (pg) => pg.click('[data-cai="salario"]')],
  ...['regime', 'salario', 'contrato', 'pagamento', 'vale', 'adicionais', 'dependentes'].map((id) => ['perfil', `perfil-${id}`, async (pg) => pg.click(`[data-folha="${id}"]`)]),
  ['perfil', 'perfil-noturno', async (pg) => { await pg.click('[data-folha="adicionais"]'); await pg.click('.folha .interruptor:has([name=noturno])'); }],
  ['perfil', 'perfil-desconto', async (pg) => pg.click('[data-desconto=""]')],
  ['perfil', 'perfil-fretado', async (pg) => pg.click('.per-linha:has-text("Fretado")')],
  ['perfil', 'perfil-pessoa', async (pg) => pg.click('[data-pessoa]')],
  ['perfil', 'perfil-guia', async (pg) => pg.click('[data-guia]')],
];

(async () => {
  const navegador = await chromium.launch();
  const erros = [];
  const url = `http://localhost:${servidor.address().port}/app/`;
  for (const tema of ['claro', 'escuro']) {
    for (const largura of [320, 360, 390]) {
      if ((TEMA && tema !== TEMA) || (LARGURA && largura !== Number(LARGURA))) continue;
      const tag = `${tema}-${largura}`;
      const ctx = await navegador.newContext({ viewport: { width: largura, height: 780 }, deviceScaleFactor: 2, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
      await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
      await require('./taxas-falsas.cjs').taxasFalsas(ctx);
      await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); localStorage.setItem('norte:entrada', '1'); sessionStorage.setItem('norte:abertura-vista', '1'); sessionStorage.setItem('norte:foco-guia', '1'); }, tema);
      const pg = await ctx.newPage(); pg.setDefaultTimeout(6000);
      await pg.clock.install({ time: new Date(2026, 11, 21, 10, 0) });
      await pg.clock.resume();
      pg.on('pageerror', (e) => erros.push(`${tag}: ${e.message}`));
      await pg.goto(url); await pg.evaluate(() => document.fonts.ready);
      await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com');
      await pg.fill('input[name=senha]', 'certa');
      await pg.click('.login [type=submit]');
      await pg.waitForSelector('.inicio'); await pg.waitForTimeout(300);
      for (const [tela, nome, abrir] of FOLHAS) {
        if (SO && nome !== SO) continue;
        await pg.evaluate((t) => { location.hash = `#/${t}`; }, tela);
        await pg.waitForSelector({ inicio: '.inicio', extrato: '.extrato:not(.salario, .perfil, .metas)' }[tela] || `.${tela.split('/')[0]}`); await pg.waitForTimeout(200);
        try { await abrir(pg); await pg.waitForSelector('.folha'); } catch (e) { erros.push(`${tag} ${nome}: não abriu (${e.message.split('\n')[0]})`); continue; }
        await pg.waitForTimeout(500);
        const r = await pg.evaluate(() => {
          const f = document.querySelector('.folha');
          const fr = f.getBoundingClientRect();
          const probs = [];
          if (f.scrollWidth > f.clientWidth) probs.push(`rola para os lados (${f.scrollWidth} > ${f.clientWidth})`);
          const x = f.querySelector('[data-fechar]');
          if (x) {
            const xr = x.getBoundingClientRect();
            const cx = xr.left + xr.width / 2, cy = xr.top + xr.height / 2;
            if (!x.contains(document.elementFromPoint(cx, cy))) probs.push('X coberto');
            if (xr.top < fr.top + 8 || xr.right > fr.right - 8) probs.push(`X sem respiro (${Math.round(xr.top - fr.top)}, ${Math.round(fr.right - xr.right)})`);
            for (const [px, py] of [[xr.left + 2, cy], [xr.right - 2, cy], [cx, xr.top + 2], [cx, xr.bottom - 2]]) if (!x.contains(document.elementFromPoint(px, py))) probs.push('borda do X coberta');
          }
          const topo = f.querySelector('.folha__topo');
          if (topo) for (const el of topo.querySelectorAll('*')) {
            const er = el.getBoundingClientRect();
            if (er.width && (er.top < fr.top + 4 || er.left < fr.left || er.right > fr.right)) probs.push(`topo cortado: ${el.className?.baseVal ?? el.className}`);
          }
          for (const el of f.querySelectorAll('.folha__corpo *')) {
            const er = el.getBoundingClientRect();
            if (er.width && er.right > fr.right + 0.5 && !el.closest('.mais-fila') && getComputedStyle(el).position !== 'absolute') { probs.push(`passa da largura: ${el.tagName}.${el.className?.baseVal ?? el.className} "${(el.textContent||'').trim().slice(0,30)}" pai ${el.parentElement.className} ${Math.round(er.right - fr.right)}px`); break; }
          }
          return [...new Set(probs)];
        });
        if (r.length) erros.push(`${tag} ${nome}: ${r.join('; ')}`);
        const caixa = await pg.locator('.folha').boundingBox();
        await pg.screenshot({ path: `${saida}/${tag}-${nome}.png`, clip: { x: 0, y: Math.max(0, caixa.y - 10), width: largura, height: Math.min(process.env.INTEIRA ? 780 : 260, 780 - Math.max(0, caixa.y - 10)) } });
        await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
      }
      await ctx.close();
    }
  }
  await navegador.close();
  servidor.close();
  if (erros.length) { console.error('FALHOU:\n' + erros.join('\n')); process.exit(1); }
  console.log('ok: folhas sem corte (claro/escuro, 320/360/390)');
})();
