// Abrir o app sem piscar, no que só acontece às vezes:
//  1. com movimento do banco esperando, o aviso entra sem refazer a Carteira;
//  2. voltar ao app não apaga nem refaz a tela;
//  3. se o aparelho atrasa o começo de uma animação, a tela pronta não aparece antes da hora;
//  4. com a cena encerrada e ninguém mexendo, as barras não mudam de tom.
// Uso: node tests/navegador/abertura-volta.cjs
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  for (const tema of ['escuro', 'claro']) {
    let caixa = [];
    const por = (n, texto) => caixa.push({ name: `x/caixa/teste/k/item${n}`, fields: { texto: { stringValue: texto } }, createTime: new Date(Date.UTC(2026, 11, 21, 12, n)).toISOString() });
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    const rotas = async (ctx) => {
      await ctx.route('https://firestore.googleapis.com/**', (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : r.fulfill({ headers: cors, json: caixa.length ? { documents: caixa } : {} })));
      await ctx.route('https://avisos.vard-app.workers.dev/**', (r) => r.fulfill({ headers: cors, json: { ok: true } }));
    };
    const { pg, ctx } = await t.abrir({ tema, tela: 'ajustes', rotas });
    // liga as notificações do banco pelo caminho da própria tela
    await pg.click('a[href="#/notificacoes"]'); await pg.click('[data-ligar]'); await pg.waitForSelector('.guia');
    await pg.keyboard.press('Escape');
    por(1, 'Itaú | Compra aprovada | Compra no débito de R$ 45,90 em POSTO SHELL');
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio-raiz');
    await pg.waitForTimeout(600);

    // de um quadro para o outro: a mesma Carteira, no lugar, sem sumir
    const vigiar = () => pg.evaluate(() => {
      const raiz = document.querySelector('.inicio-raiz');
      window.__v = { trocou: 0, sumiu: 0, pulo: 0 };
      let y = raiz.getBoundingClientRect().top;
      const ver = () => {
        const r = document.querySelector('.inicio-raiz');
        if (r !== raiz) window.__v.trocou++;
        if (!r || Number(getComputedStyle(r).opacity) < 0.99) window.__v.sumiu++;
        const novo = r ? r.getBoundingClientRect().top : 0;
        window.__v.pulo = Math.max(window.__v.pulo, Math.abs(novo - y)); y = novo;
        window.__id = requestAnimationFrame(ver);
      };
      window.__id = requestAnimationFrame(ver);
    });
    const visto = () => pg.evaluate(() => { cancelAnimationFrame(window.__id); return window.__v; });
    const voltar = () => pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

    await pg.clock.fastForward(21000);
    await vigiar(); await voltar(); await pg.waitForSelector('.cheg-aviso'); await pg.waitForTimeout(600);
    let v = await visto();
    t.conferir(!v.trocou && !v.sumiu, `${tema}: o aviso do banco refez a Carteira ${JSON.stringify(v)}`);
    t.conferir(v.pulo < 60, `${tema}: a Carteira pulou ${v.pulo} px de um quadro para o outro`);

    // chega mais um, com a tela rolada: só o número muda e nada sai do lugar
    por(2, 'Inter | Pix recebido | Você recebeu um Pix de R$ 80,00 de JOAO SOUZA');
    await pg.evaluate(() => scrollTo(0, 200)); await pg.waitForTimeout(200); await pg.clock.fastForward(21000);
    await vigiar(); await voltar(); await pg.waitForFunction(() => /2 movimentos/.test(document.querySelector('.cheg-aviso').textContent)); await pg.waitForTimeout(300);
    v = await visto();
    t.conferir(!v.trocou && !v.sumiu && v.pulo < 1, `${tema}: o segundo aviso mexeu na tela ${JSON.stringify(v)}`);
    // o aviso entrando com a tela já rolada também não a empurra
    await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForSelector('.extrato');
    const guardada = caixa; caixa = []; await pg.clock.fastForward(21000); await voltar(); await pg.waitForTimeout(300);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio-raiz');
    t.conferir(await pg.locator('.cheg-aviso').count() === 0, `${tema}: o aviso devia ter saído`);
    caixa = guardada; await pg.evaluate(() => scrollTo(0, 200)); await pg.waitForTimeout(200); await pg.clock.fastForward(21000);
    await vigiar(); await voltar(); await pg.waitForSelector('.cheg-aviso'); await pg.waitForTimeout(300);
    v = await visto();
    t.conferir(!v.trocou && v.pulo < 1, `${tema}: rolada, a tela pulou com o aviso ${JSON.stringify(v)}`);

    // a cena inteira, com as animações do sistema atrasadas: o estilo por baixo tem de esconder
    await ctx.addInitScript(() => {
      sessionStorage.removeItem('norte:abertura-vista');
      window.__cedo = 0;
      const animar = Element.prototype.animate;
      Element.prototype.animate = function (q, o) {
        const a = animar.call(this, q, o);
        if (Array.isArray(q) && q[0]?.opacity === 0 && this.closest('#norte') && getComputedStyle(this).opacity === '0' && this.style.opacity !== '0') window.__cedo++;
        return a;
      };
    });
    await pg.reload(); await pg.waitForSelector('.abertura', { state: 'attached' });
    await pg.waitForSelector('.abertura', { state: 'detached', timeout: 12000 });
    t.conferir(await pg.evaluate(() => window.__cedo) === 0, `${tema}: a tela depende só da animação para começar escondida`);
    const barra = () => pg.evaluate(() => { const c = getComputedStyle(document.querySelector('.barra-telas')); return `${c.backgroundColor} ${c.backdropFilter}`; });
    const antes = await barra(); await pg.waitForTimeout(1200);
    t.conferir(await barra() === antes, `${tema}: a barra mudou sozinha depois da cena`);
    t.conferir(await pg.evaluate(() => [...document.querySelectorAll('#norte *')].every((e) => e.style.opacity !== '0')), `${tema}: sobrou algo escondido`);
    await pg.mouse.wheel(0, 300); await pg.waitForTimeout(500);
    t.conferir(/blur/.test(await barra()), `${tema}: o vidro da barra não voltou ao mexer`);
    await ctx.close();
  }
  await t.terminar();
})();
