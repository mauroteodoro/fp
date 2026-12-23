// Tocar num campo de valor abre a calculadora; confirmar preenche o campo.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 568]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, altura, tela: 'extrato' });
    await pg.click('[data-novo]'); await pg.waitForSelector('.folha [data-moeda]'); await pg.waitForTimeout(500);
    await pg.click('.folha [data-moeda]'); await pg.waitForSelector('.calc');
    for (const k of ['2', '5', '00', '×', '3']) await pg.click(`.calc [data-calc="${k}"]`);
    t.conferir((await t.texto(pg, '.calc__valor')).includes('75,00'), 'conta errada');
    await pg.waitForTimeout(300);
    await t.print(pg, `calculadora-${tema}-${largura}`);
    await t.semVazar(pg, '.calc', `calculadora ${largura}`);
    const caixa = await pg.$eval('.calc', (e) => e.getBoundingClientRect().top);
    t.conferir(caixa >= 0, `calculadora cortada em cima (${largura}x${altura})`);
    await pg.click('.calc [data-calc=ok]');
    t.conferir(!(await pg.$('.calc')), 'não fechou');
    t.conferir((await pg.inputValue('.folha [data-moeda]')) === '75,00', 'não preencheu');
    await pg.click('.folha [data-moeda]'); await pg.keyboard.press('Escape');
    t.conferir(!(await pg.$('.calc')) && !!(await pg.$('.folha')), 'Esc deveria fechar só a calculadora');
    await ctx.close();
  }
  await t.terminar();
})();
