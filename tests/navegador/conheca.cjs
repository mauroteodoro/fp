// A página de divulgação (conheca/): abre sem erro, nada vaza da tela, todas as
// imagens carregam, a voz e o salário batem com os motores do app, e o que a
// pessoa toca responde.
// Uso: node tests/navegador/conheca.cjs <pasta-de-saida> (RAIZ=publicado confere a versão publicada)
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  await Promise.all([[390, 844], [320, 640], [768, 1024], [1440, 900]].map(async ([largura, altura]) => {
    const { pg, ctx } = await t.abrir({ largura, altura, entrar: false });
    const faltou = [];
    pg.on('response', (r) => { if (r.status() >= 400) faltou.push(r.url()); });
    await pg.clock.setSystemTime(new Date()); // a página usa o dia de hoje de verdade
    await pg.goto(pg.url().replace(/app\/.*/, 'conheca/'));
    const n = `conheca ${largura}`;
    const largo = await pg.evaluate(() => document.documentElement.scrollWidth);
    t.conferir(largo === largura, `${n}: a página tem ${largo}px de largura`);
    await pg.waitForTimeout(1500);
    await t.print(pg, `conheca-${largura}`);

    // desce a página inteira, para tudo carregar e chegar no lugar
    const alto = await pg.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto; y += altura * 0.7) { await pg.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y); await pg.waitForTimeout(180); }
    await pg.waitForTimeout(1200);
    const semImagem = await pg.$$eval('img', (l) => l.filter((i) => i.offsetParent && !i.naturalWidth).map((i) => i.src));
    t.conferir(!semImagem.length && !faltou.length, `${n}: não carregou ${[...semImagem, ...faltou]}`);
    t.conferir(!(await pg.$('.vem, .espera')), `${n}: ficou algo sem chegar no lugar`);
    for (const parte of ['.voz', '.folha', '.falas', '.seguranca', '.instalar']) await t.semVazar(pg, parte, `${n} ${parte}`);

    // a voz: os exemplos e uma frase da pessoa
    await pg.locator('.voz__exemplos button', { hasText: 'Geladeira' }).click();
    await pg.waitForFunction(() => /1\.200,00/.test(document.querySelector('[data-c=valor]').textContent));
    t.conferir(/Crédito em 10x/.test(await t.texto(pg, '.recibo')), `${n}: parcelas: ${await t.texto(pg, '.recibo')}`);
    await pg.fill('#frase', 'Recebi 180 reais de um bolo ontem');
    await pg.waitForFunction(() => /180,00/.test(document.querySelector('[data-c=valor]').textContent));
    t.conferir(/Entrada.*Bolo.*Ontem/.test(await t.texto(pg, '.recibo')), `${n}: entrada: ${await t.texto(pg, '.recibo')}`);
    await pg.fill('#frase', '<img src=x onerror=alert(1)> 10 reais'); await pg.waitForTimeout(500);
    t.conferir(!(await pg.$('.recibo img')), `${n}: o texto virou página`);

    // o salário: mesmo resultado do simulador do app para 2.900 (2.663,32)
    t.conferir(/2\.663,32.*236,68.*Isento/.test(await t.texto(pg, '.folha__conta')), `${n}: salário: ${await t.texto(pg, '.folha__conta')}`);
    await pg.fill('#bruto', '600000');
    await pg.locator('.folha__dep label', { hasText: '1' }).click();
    await pg.waitForFunction(() => /5\.025,53/.test(document.querySelector('[data-s=liquido]').textContent));
    t.conferir(await pg.inputValue('#bruto') === '6.000,00', `${n}: campo do salário`);
    await pg.fill('#bruto', '99999999'); await pg.waitForTimeout(500);
    await t.semVazar(pg, '.folha', `${n} salário alto`);

    await pg.click('.modo [data-tema=claro]');
    t.conferir(await pg.getAttribute('.claro-escuro', 'data-modo') === 'claro', `${n}: claro não voltou`);
    await pg.click('[data-legal=PRIVACIDADE]'); await pg.waitForSelector('.legal[open] h2');
    t.conferir(/Política de Privacidade/.test(await t.texto(pg, '.legal')), `${n}: privacidade`);
    await pg.click('.legal form button'); await pg.waitForSelector('.legal', { state: 'hidden' });
    t.conferir(/\/app\/$/.test(await pg.$eval('.heroi .botao', (a) => a.href)), `${n}: o botão não leva ao app`);
    await ctx.close();
  }));
  await t.terminar();
})();
