// O fundo da tela não pisca enquanto o app abre. No claro, nunca muda. No escuro, nasce
// preto (a tela em que o iPhone lança o app) e clareia até a cor do app sem dar um salto
// nem voltar um tom. Filma a página quadro a quadro, com a
// cena de abertura e sem ela.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const leitor = await (await t.abrir({ entrar: false })).pg.context().newPage();
  const ler = (b64) => leitor.evaluate(async (b) => {
    const im = new Image(); im.src = `data:image/png;base64,${b}`; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    // a beirada esquerda, do alto até a barra de baixo, onde só há fundo
    return [0.02, 0.2, 0.4, 0.6, 0.8].map((y) => g.getImageData(3, Math.round(c.height * y), 1, 1).data.slice(0, 3).join());
  }, b64);
  await Promise.all([['escuro', '18,18,18'], ['claro', '242,239,232']].map(async ([tema, fundo]) => {
    const { pg, ctx } = await t.abrir({ tema });
    await ctx.addInitScript(() => { if (localStorage.getItem('teste:cena')) sessionStorage.removeItem('norte:abertura-vista'); });
    const cdp = await ctx.newCDPSession(pg);
    for (const [nome, cena] of [['com a cena', '1'], ['sem a cena', '']]) {
      await pg.evaluate((c) => localStorage.setItem('teste:cena', c), cena);
      await pg.goto(`${new URL(pg.url()).origin}/app/marca/vard.svg`); // fora do app, no mesmo endereço
      const quadros = []; const guardar = (e) => { quadros.push(e.data); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); };
      cdp.on('Page.screencastFrame', guardar);
      await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 195, maxHeight: 422 });
      await pg.goBack({ waitUntil: 'commit' });
      await pg.waitForSelector('.barra-telas', { state: 'attached' }); await pg.waitForTimeout(4200);
      await cdp.send('Page.stopScreencast'); cdp.off('Page.screencastFrame', guardar);
      const cores = []; for (const q of quadros) cores.push(await ler(q));
      // antes da primeira pintura da página, a janela ainda é do navegador
      const nasce = tema === 'escuro' ? '0,0,0' : fundo;
      const de = cores.findIndex((c) => c.every((x) => x === nasce));
      t.conferir(de >= 0 && cores.length - de > 8, `${tema} ${nome}: poucos quadros, ou o fundo não nasceu ${nasce} (${cores.length})`);
      const tons = cores.slice(de);
      const fora = tons.findIndex((c, i) => {
        const tom = +c[0].split(',')[0], antes = i ? +tons[i - 1][0].split(',')[0] : tom;
        return c.some((x) => x !== c[0]) || (tema === 'claro' ? c[0] !== fundo : tom < antes || tom - antes > 3);
      });
      t.conferir(fora < 0, `${tema} ${nome}: o fundo piscou no quadro ${de + fora} de ${cores.length}: ${tons[fora - 1]} -> ${tons[fora]}`);
      t.conferir(tons.at(-1)?.[0] === fundo, `${tema} ${nome}: o fundo terminou em ${tons.at(-1)?.[0]}`);
      if (process.env.VER) console.log(tema, nome, tons.map((c) => c[0].split(',')[0]).join(' '));
    }
    await ctx.close();
  }));
  await t.terminar();
})();
