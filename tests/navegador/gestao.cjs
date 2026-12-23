// Categorias (criar, sugerir no lançamento) e Backup (checkpoint e downloads).
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'categorias' });
    await pg.click('[data-nova]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
    await pg.fill('.folha [name=nome]', 'Jardinagem');
    await pg.fill('.folha [name=novaSub]', 'Mudas'); await pg.press('.folha [name=novaSub]', 'Enter');
    await t.semVazar(pg, '.folha', `categoria ${largura}`);
    await t.print(pg, `categoria-nova-${tema}`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
    t.conferir((await t.textos(pg, '.cat-item b')).includes('Jardinagem'), 'categoria não criada');
    await t.semVazar(pg, '.categorias', `categorias ${largura}`);
    await t.print(pg, `categorias-${tema}`);
    await pg.evaluate(() => { location.hash = '#/extrato'; });
    await pg.click('[data-novo]'); await pg.waitForSelector('.folha [name=descricao]'); await pg.waitForTimeout(500);
    await pg.fill('.folha [name=descricao]', 'gasolina');
    t.conferir((await pg.inputValue('.folha [name=categoria]')) === 'Transporte', 'não sugeriu Transporte');
    await pg.fill('.folha [name=descricao]', 'mudas de alface');
    t.conferir((await pg.inputValue('.folha [name=categoria]')) === 'Jardinagem', 'não sugeriu a categoria nova');
    await t.fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/backup'; });
    await pg.waitForSelector('[data-criar]');
    await pg.click('[data-criar]'); await pg.waitForSelector('.bkp-ponto'); await pg.waitForTimeout(400);
    await t.semVazar(pg, '.bkp', `backup ${largura}`);
    await t.print(pg, `backup-${tema}`, true);
    const [d] = await Promise.all([pg.waitForEvent('download').catch(() => null), pg.click('[data-planilha]')]);
    if (largura >= 800) t.conferir(d, 'não baixou');
    await pg.click('.bkp-ponto'); await pg.waitForSelector('.folha [data-voltar]');
    await pg.click('.folha [data-voltar]');
    t.conferir(/de novo/.test(await t.texto(pg, '.folha [data-voltar]')), 'voltou sem confirmar');
    await t.fecharFolha(pg);
    await ctx.close();
  }
  await t.terminar();
})();
