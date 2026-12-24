// O fundo da tela nunca muda de tom enquanto o app abre: nem um tom, que no escuro já
// se vê como uma piscada da tela inteira. Filma a página quadro a quadro, com a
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
      const de = cores.findIndex((c) => c.every((x) => x === fundo));
      const fora = cores.slice(de).findIndex((c) => c.some((x) => x !== fundo));
      t.conferir(de >= 0 && cores.length - de > 8, `${tema} ${nome}: poucos quadros (${cores.length})`);
      t.conferir(fora < 0, `${tema} ${nome}: o fundo mudou no quadro ${de + fora} de ${cores.length}: ${cores[de + fora]}`);
    }
    await ctx.close();
  }));
  await t.terminar();
})();
