// Todos os bancos: o logo carrega, cada aparência de cartão carrega e tem a cor de
// base (senão pisca preto), e dá para criar a conta e salvar um cartão.
// Uso: node tests/navegador/bancos.cjs <pasta-de-saida> (CASO=claro-390|escuro-390|claro-320; BANCOS=btg,neon só esses)
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, semVazar, print, terminar } = t;
  const so = (process.env.BANCOS || '').split(',').filter(Boolean);
  await Promise.all([['claro', 390], ['escuro', 390], ['claro', 320]].filter((c) => !process.env.CASO || process.env.CASO === c.join('-')).map(async ([tema, largura]) => {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, tela: 'cartoes' });
    await pg.waitForSelector('.cartoes');
    await pg.click('.cartoes [data-novo-cartao]'); await pg.waitForSelector('.folha .cc-bancos'); await pg.waitForTimeout(700);
    await print(pg, `${n}-lista`);
    // a lupinha: acha sem acento, pelo número e pela loja; o Enter não salva; nada achado avisa
    const vistos = () => pg.$$eval('.folha [data-banco]:not([hidden])', (l) => l.map((x) => x.dataset.banco));
    const busca = '.folha [data-busca-banco]';
    const antes = (await vistos()).length;
    for (const [dito, id] of [['banpara', 'banpara'], ['756', 'sicoob'], ['renner', 'realize'], ['mercado pago', 'mp'], ['INFINITE PAY', 'infinitepay']]) {
      await pg.fill(busca, dito); await pg.waitForTimeout(80);
      conferir((await vistos())[0] === id, `${n}: buscar "${dito}" devia achar ${id}, achou ${await vistos()}`);
    }
    await print(pg, `${n}-busca`);
    await pg.fill(busca, 'xyzw'); await pg.press(busca, 'Enter'); await pg.waitForTimeout(80);
    conferir(!(await vistos()).length && await pg.isVisible('.folha [data-sem-banco]') && await pg.isVisible('.folha'), `${n}: busca sem resultado avisa e não salva`);
    await pg.fill(busca, '');
    conferir((await vistos()).length === antes, `${n}: limpar a busca volta à lista`);
    await pg.click('.folha [data-todos-bancos]');
    conferir((await vistos()).length === await pg.locator('.folha [data-banco]').count(), `${n}: "Ver todos" mostra todos`);
    // ao rolar, o campo sobe junto: parado, ficava por cima dos logos
    const topo = () => pg.$eval(busca, (e) => e.getBoundingClientRect().top);
    const parado = await topo();
    await pg.locator('.folha [data-banco]').last().scrollIntoViewIfNeeded(); await pg.waitForTimeout(150);
    conferir(await topo() < parado - 200, `${n}: o campo de busca rola com a lista`);
    await print(pg, `${n}-todos`, true);
    // [valor da opção, banco]: quem já tem conta nos dados de teste vem com o id da conta
    const opcoes = (await pg.$$eval('.cc-bancos label', (l) => l.map((x) => [x.querySelector('input').value, x.querySelector('img')?.src.match(/([a-z0-9]+)\.png/)?.[1]]))).filter(([, b]) => b && (!so.length || so.includes(b)));
    const ids = opcoes.map(([v]) => v);
    for (const [id, nome] of opcoes) {
      await pg.click(`.cc-bancos label:has([value="${id}"])`); await pg.waitForTimeout(250);
      const ruins = await pg.$$eval('.folha .cc-bancos input:checked + * img, .cc-carrossel img', async (l) => { await Promise.all(l.map((i) => i.decode().catch(() => {}))); return l.filter((i) => !i.naturalWidth).map((i) => i.src); });
      conferir(!ruins.length, `${n} ${nome}: imagem não carregou ${ruins}`);
      const semCor = await pg.$$eval('.cc-carrossel .cc--arte .cc__face', (l) => l.filter((e) => !e.style.background || /undefined/.test(e.getAttribute('style'))).length);
      conferir(!semCor, `${n} ${nome}: aparência sem cor de base`);
      await semVazar(pg, '.folha', `${n} ${nome}`);
      if (so.length) {
        conferir(await pg.inputValue('.folha [name=estilo]') === '', `${n} ${nome}: abre no primeiro cartão`);
        const quantos = await pg.locator('.cc-slide').count();
        for (let i = 0; i < quantos; i++) {
          if (i) { await pg.click('.folha [data-passo="1"]'); await pg.waitForTimeout(700); }
          await (await pg.$('.cc-escolha')).screenshot({ path: `${process.argv[2] || 'prints'}/${n}-${nome}-${i}.png` });
        }
      }
    }
    const criar = so.filter((nome) => ids.includes(`novo:${nome}`)); // os que ainda não têm conta nos dados de teste
    for (const nome of criar) { // cria a conta por aqui e salva o cartão
      if (!await pg.$('.folha .cc-bancos')) { await pg.click('.cartoes [data-novo-cartao]'); await pg.waitForSelector('.folha .cc-bancos'); await pg.waitForTimeout(500); }
      if (await pg.isVisible('.folha [data-todos-bancos]')) await pg.click('.folha [data-todos-bancos]'); // os da busca começam escondidos
      await pg.click(`.cc-bancos label:has([value="novo:${nome}"])`); await pg.waitForTimeout(300);
      await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha [name=banco]:checked', { state: 'attached' });
      conferir(await pg.$eval('.folha [name=banco]:checked', (e) => e.value) === nome, `${n} ${nome}: a conta nova já vem no banco`);
      await pg.waitForTimeout(500); await pg.click('.folha [type=submit]');
      await pg.waitForSelector('.folha .cc-bancos'); await pg.waitForTimeout(900); // criada a conta, o cadastro do cartão abre sozinho
      conferir((await pg.getAttribute('.folha .cc-bancos label:has(:checked) img', 'src')).endsWith(`/${nome}.png`), `${n} ${nome}: o cartão já vem na conta nova`);
      await pg.fill('.folha [name=final]', '1234');
      await pg.selectOption('.folha [name=fechamento]', '15'); await pg.selectOption('.folha [name=vencimento]', '22');
      await pg.fill('.folha [name=limite]', '300000');
      await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cartoes'); await pg.waitForTimeout(1200);
    }
    if (criar.length) {
      conferir(await pg.locator('.cartoes .cc').count() === criar.length, `${n}: cartões salvos`);
      await print(pg, `${n}-cartoes`);
      await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio'); await pg.waitForTimeout(700);
      await semVazar(pg, '.inicio', `${n} início`);
      await print(pg, `${n}-inicio`, true);
    }
    await ctx.close();
  }));
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
