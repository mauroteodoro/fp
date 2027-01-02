// O que os testes de tela dividem: servidor local, Firebase falso, data fixa
// (21/12/2026) e a conferência de que nada passa da largura da tela.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.'); // RAIZ=publicado confere o que vai para a Cloudflare
const TIPOS = { '.html': 'text/html', '.wasm': 'application/wasm', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };

/** `barras`: com a barra de rolagem à vista, como no Chrome do computador. */
async function preparar(pasta, { barras = false, servir, cabecalhos = {} } = {}) {
  const base = servir || raiz;
  const saida = path.resolve(pasta || 'prints');
  fs.mkdirSync(saida, { recursive: true });
  const servidor = http.createServer((req, res) => {
    let arq = path.join(base, decodeURIComponent(req.url.split('?')[0]));
    if (arq.startsWith(base) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
    if (!arq.startsWith(base) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', ...cabecalhos });
    fs.createReadStream(arq).pipe(res);
  }).listen(0);
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch(barras ? { ignoreDefaultArgs: ['--hide-scrollbars'] } : {});
  const erros = [];
  const conferir = (ok, msg) => { if (!ok) erros.push(msg); };

  /** Abre o app. `agente` é o navegador de quem abre. `popup` escolhe o que a janela do Google faz; `entrar: false` para no login. */
  async function abrir({ tema = 'claro', largura = 390, altura = 844, tela = 'inicio', entrar = true, popup, dados = falso, rotas, ignorar, agente, marcarAceite = true, graficos = true, quando = new Date(2026, 11, 21, 10, 0), casa, quem = 'teste' } = {}) {
    const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2, hasTouch: largura < 800, ...(agente && { userAgent: agente }), locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: dados }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    await require('./graficos-falsos.cjs').graficosFalsos(ctx);
    await ctx.route('**/cota', (r) => r.fulfill({ json: { resta: 82, geral: 90 } })); // o medidor da IA (servidor/cota.js)
    await ctx.route('**/pessoas', (r) => r.fulfill({ json: { total: 12, novas: 3, lugar: 4, desde: Date.UTC(2026, 10, 3), dono: false } })); // quem usa (servidor/pessoas.js)
    await ctx.route('**/recados', (r) => r.fulfill({ json: { ok: true, recados: [] } })); // problemas e sugestões (servidor/recados.js)
    await ctx.route(/\/ensino(\/apagar)?$/, (r) => r.fulfill({ json: { ok: true, perguntas: [] } })); // perguntas para ensinar o app (servidor/ensino.js)
    await ctx.route(/\/uso(\/totais)?(\?|$)/, (r) => r.fulfill({ json: { ok: true, totais: {}, teste: {} } })); // contagem de uso (servidor/uso.js)
    // a casa compartilhada de verdade (servidor/casa.js); `casa` e `quem` põem duas pessoas na mesma
    const deposito = casa || (await import('../casa-falsa.mjs')).ligarCasa();
    await ctx.route(/\/casa(\?|$)/, async (r) => { const { status, ...json } = await deposito.pedir(quem, r.request().postDataJSON(), { mes: new URL(r.request().url()).searchParams.get('mes') || '', agora: undefined }); return r.fulfill({ status, json }); });
    if (rotas) await rotas(ctx);
    // a caixa do aceite no cadastro já vem marcada nos testes (termos-pesquisa.cjs confere sem ela)
    if (marcarAceite) await ctx.addInitScript(() => new MutationObserver(() => { const c = document.querySelector('.login input[name=aceito]:not([data-visto])'); if (c) { c.dataset.visto = '1'; c.checked = true; } }).observe(document, { childList: true, subtree: true }));
    if (graficos) await ctx.addInitScript(() => localStorage.setItem('norte:graficos', '1')); // o ok para a TradingView (bolsa.cjs confere sem ele)
    await ctx.addInitScript(([t, p]) => {
      localStorage.setItem('norte:tema', t);
      sessionStorage.setItem('norte:abertura-vista', '1');
      sessionStorage.setItem('norte:foco-guia', '1'); // o destaque da primeira visita é conferido em fluxos
      if (p) sessionStorage.setItem('falso:popup', p);
    }, [tema, popup]);
    const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
    await pg.clock.install({ time: quando });
    await pg.clock.resume();
    pg.on('pageerror', (e) => erros.push(`${tela} ${largura}: ${e.stack}`));
    pg.on('console', (m) => { if (m.type() === 'error' && !ignorar?.test(m.text())) erros.push(m.text()); });
    await pg.goto(`http://localhost:${servidor.address().port}/app/#/${tela}`);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForSelector('.login');
    if (entrar) {
      await pg.click('[data-email]');
      await pg.fill('input[name=email]', 'mauro@exemplo.com');
      await pg.fill('input[name=senha]', 'certa');
      await pg.click('.login [type=submit]');
      await pg.waitForSelector('.barra-telas');
      await pg.mouse.move(0, 0);
    }
    await pg.waitForTimeout(400);
    return { ctx, pg };
  }

  const texto = (pg, sel) => pg.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
  const textos = (pg, sel) => pg.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));

  /** Nada de `sel` passa da tela nem corta texto por dentro. */
  async function semVazar(pg, sel, onde) {
    const fora = await pg.evaluate((s) => {
      const larg = document.documentElement.clientWidth;
      const lista = document.documentElement.scrollWidth > larg ? [`página com ${document.documentElement.scrollWidth}`] : [];
      document.querySelectorAll(`${s} *`).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (el.closest('.sr, .so-leitor, .cc__brilho, .med__luz, .cc-fila, .olho-fila, .cc-leque, .contas-fila, .mais-fila, .potes__trilho, .cc-carrossel, .as-sugestoes, .as-voz__barras')) return;
        if (r.width && (r.right > larg + 0.5 || r.left < -0.5)) lista.push(`${el.tagName}.${el.getAttribute('class') || ''}`);
      });
      return lista.slice(0, 5);
    }, sel);
    conferir(!fora.length, `vazou em ${onde}: ${fora.join(', ')}`);
  }
  /** No assistente, responde o que o cartão ainda pergunta (nada vem marcado) e confirma. */
  const confirmarCartao = async (pg, { forma = 'pix', conta = 'Itaú' } = {}) => {
    const falta = (campo) => pg.locator(`.as-pede--falta [data-por=${campo}]`);
    if (await falta('forma').count()) await pg.locator(`.as-pede--falta [data-por=forma][data-valor=${forma}]`).last().click();
    if (await falta('conta').count()) await falta('conta').filter({ hasText: conta }).last().click();
    await pg.locator('[data-confirmar]').last().click(); await pg.waitForTimeout(700);
  };
  /** No formulário novo, idem. */
  const comoPagou = async (pg, { forma = 'Pix', conta } = {}) => {
    if (await pg.locator('.folha [name=contaId]').inputValue() === '') await pg.selectOption('.folha [name=contaId]', conta || await pg.$eval('.folha [name=contaId]', (s) => [...s.options].find((o) => o.value && !o.disabled).value));
    if (await pg.locator('.folha [data-forma]').count() && !await pg.locator('.folha [name=forma]:checked').count()) await pg.locator('.folha [data-forma] .segmento__op', { hasText: forma }).click();
  };
  const fecharFolha = async (pg) => { await pg.keyboard.press('Escape'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(150); };
  /** Abre as partes fechadas da tela (ui/dobra.js); elas continuam abertas nos redesenhos. */
  const abrirDobras = async (pg) => { await pg.$$eval('.dobra:not([open])', (els) => els.forEach((e) => { e.open = true; })); await pg.waitForTimeout(350); };
  const print = (pg, nome, inteiro) => pg.screenshot({ path: `${saida}/${nome}.png`, fullPage: !!inteiro });

  async function terminar() {
    await navegador.close();
    servidor.close();
    if (erros.length) { console.error('PROBLEMAS:\n- ' + erros.join('\n- ')); process.exit(1); }
    console.log('ok');
  }
  /** Conta recém-criada: passa pela apresentação, que só fecha no último passo (ela é conferida em entrada.cjs). */
  async function passarApresentacao(pg) {
    await pg.waitForSelector('.ent--viva');
    const sair = '.entrada:not(.entrada--sai) [data-ent-seguir]';
    while (await pg.$(sair)) await pg.$eval(sair, (b) => b.click());
    await pg.waitForSelector('.entrada', { state: 'detached' });
  }

  return { abrir, conferir, texto, textos, semVazar, fecharFolha, abrirDobras, print, confirmarCartao, comoPagou, terminar, falso, passarApresentacao };
}
module.exports = { preparar };
