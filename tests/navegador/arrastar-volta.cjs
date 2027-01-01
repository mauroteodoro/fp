// Arrastar para a direita volta em todo lugar: telas, janelas (de um passo ou mais),
// menus de escolha e calculadora. Uso: node tests/navegador/arrastar-volta.cjs <pasta>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  const { ctx, pg } = await t.abrir({});
  await pg.evaluate(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const cdp = await ctx.newCDPSession(pg);
  const arrastar = async (x0, x1, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y }] }); await pg.waitForTimeout(12); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pg.waitForTimeout(700);
  };
  const ha = (sel) => pg.locator(sel).count();
  const tela = () => pg.evaluate(() => location.hash);
  const meio = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return Math.min(innerHeight - 30, r.top + Math.min(r.height / 2, 120)); });

  // janela de um passo: fecha
  await pg.click('[data-banco=itau]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(350);
  await arrastar(80, 330, await meio('.folha')); conferir(await ha('.folha') === 0, 'a janela de um passo fecha');
  await pg.click('[data-banco=itau]'); await pg.waitForTimeout(350);
  // dois passos: volta um, depois fecha
  await pg.click('.folha [data-conta=conta_1]'); await pg.waitForTimeout(300);
  conferir(await ha('.folha [data-folha-voltar]') === 1, 'devia haver um passo a mais');
  await arrastar(80, 330, await meio('.folha'));
  conferir(await ha('.folha [data-conta=conta_1]') === 1, 'do segundo passo volta ao primeiro');
  conferir(await pg.$eval('.folha__corpo', (e) => !e.style.transform), 'o conteúdo ficou fora do lugar');
  await arrastar(80, 330, await meio('.folha'));
  conferir(await ha('.folha') === 0, 'no primeiro passo fecha a janela');
  conferir(!(await pg.evaluate(() => document.documentElement.classList.contains('com-folha'))), 'a tela de trás ficou travada');
  conferir(await tela() === '#/inicio', `a tela não muda (${await tela()})`);

  // telas: Extrato volta para a Carteira, e em cima de um campo também
  await pg.click('.barra-telas a[href="#/extrato"]'); await pg.waitForSelector('.ext-linha'); await pg.waitForTimeout(400);
  // formulário com algo escrito: avisa na primeira, sai na segunda
  await pg.click('.barra-telas__novo'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
  if (await ha('.folha input[name=descricao]')) {
    await pg.evaluate(() => { const c = document.querySelector('.folha input[name=descricao]'); c.value = 'Pão'; c.dispatchEvent(new Event('input', { bubbles: true })); });
    const y = await meio('.folha__topo');
    await arrastar(60, 330, y); conferir(await ha('.folha') === 1, 'o que foi escrito se perdeu no primeiro arraste');
    await arrastar(60, 330, y); conferir(await ha('.folha') === 0, 'o segundo arraste devia sair');
  } else conferir(false, 'sem o campo de descrição');
  // menu de escolha e calculadora por cima da janela: só eles fecham
  await pg.click('.barra-telas__novo'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
  await pg.click('.folha input[name=valor]'); await pg.waitForTimeout(400);
  if (await ha('.calc')) { await arrastar(60, 330, await pg.$eval('.calc__topo', (e) => e.getBoundingClientRect().top + 20)); conferir(await ha('.calc') === 0 && await ha('.folha') === 1, 'a calculadora fecha e a janela fica'); } else conferir(false, 'a calculadora não abriu');
  await arrastar(60, 330, await meio('.folha__topo')); await arrastar(60, 330, 300);
  conferir(await ha('.folha') === 0, 'a janela vazia fecha');
  if (await tela() === '#/extrato') await arrastar(5, 330, 420);
  conferir(await tela() === '#/inicio', `Extrato volta à Carteira (${await tela()})`);
  // da beirada, volta mesmo em cima de uma fila que rola de lado
  await pg.evaluate(() => { location.hash = '#/calendario'; }); await pg.waitForTimeout(700);
  await arrastar(5, 330, 260); conferir(await tela() === '#/inicio', `Calendário volta (${await tela()})`);
  await ctx.close();

  // aberto direto numa tela de dentro
  const b = await t.abrir({ tela: 'metas' }); const pb = b.pg;
  await pb.evaluate(() => { Object.defineProperty(navigator, 'standalone', { value: true }); });
  await pb.waitForTimeout(600);
  const c2 = await b.ctx.newCDPSession(pb);
  await c2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 10, y: 500 }] });
  for (let i = 1; i <= 8; i++) await c2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 10 + 40 * i, y: 500 }] });
  await c2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pb.waitForTimeout(900);
  conferir(await pb.evaluate(() => location.hash) === '#/inicio', 'aberto direto em Metas, voltar leva à Carteira');
  await t.terminar();
})();
