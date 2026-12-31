// Com o app bloqueado, a palavra "Vard" da abertura sobe, diminui e para no lugar do
// "Vard" da porta (PIN ou só o rosto): não some, não pula e não vira só o V.
// Uso: node tests/navegador/abertura-porta.cjs <saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const leitor = await (await t.abrir({ entrar: false })).pg.context().newPage();
  /** A caixa do que está desenhado na faixa da palavra: { x, y, w, h } em px da tela, ou null. */
  const palavra = (b64, claro, ate) => leitor.evaluate(async ([b, c, fim]) => {
    const im = new Image(); im.src = `data:image/png;base64,${b}`; await im.decode();
    const k = document.createElement('canvas'); k.width = im.width; k.height = im.height;
    const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, k.width, fim).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < fim; y++) for (let x = 0; x < k.width; x++) { const i = (y * k.width + x) * 4, v = d[i], laranja = d[i] > 200 && d[i + 1] > 70 && d[i + 1] < 150 && d[i + 2] < 70; if (laranja || (c ? v < 110 : v > 150)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }, [b64, claro, ate]);
  await Promise.all([['claro', 'pin'], ['escuro', 'pin'], ['escuro', 'rosto']].map(async ([tema, tipo]) => {
    const nome = `${tema}, ${tipo}`;
    const { pg, ctx } = await t.abrir({ tema, tela: 'ajustes' });
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasUserVerification: true, isUserVerified: true, hasResidentKey: true, automaticPresenceSimulation: true } });
    await pg.reload(); await pg.waitForSelector('.conf'); // o aparelho falso só vale a partir daqui
    if (tipo === 'pin') {
      await pg.click('label:has([data-pin])'); await pg.waitForSelector('.bloqueio');
      for (let v = 0; v < 2; v++) { for (const d of '2580') await pg.click(`.bloqueio [data-n="${d}"]`); await pg.waitForTimeout(500); }
    } else {
      await pg.waitForSelector('[data-biometria]', { state: 'attached' });
      await pg.click('label:has([data-biometria])'); await pg.waitForSelector('[data-biometria]:checked', { state: 'attached' });
      await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
    }
    await pg.waitForSelector('.bloqueio', { state: 'detached' });
    await pg.evaluate(() => { const por = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k !== 'norte:pin-aberto') por.call(this, k, v); }; sessionStorage.removeItem('norte:pin-aberto'); });
    await ctx.addInitScript(() => sessionStorage.removeItem('norte:abertura-vista'));
    const quadros = []; cdp.on('Page.screencastFrame', (e) => { quadros.push(e.data); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'png' });
    await pg.reload(); await pg.waitForSelector('.abertura', { state: 'attached' }); await pg.waitForSelector('.abertura', { state: 'detached' }); await pg.waitForTimeout(500);
    await cdp.send('Page.stopScreencast');
    const lugar = await pg.evaluate(() => { const r = document.querySelector('.bloqueio--porta .logotipo').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, base: Math.round(document.querySelector('.bloqueio [data-titulo]').getBoundingClientRect().top) }; });
    const caixas = []; for (const q of quadros) caixas.push(await palavra(q, tema === 'claro', lugar.base));
    const fim = caixas.at(-1), perto = (a, b, d = 2) => a && b && ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) <= d);
    t.conferir(perto(fim, lugar, 3), `${nome}: a palavra parou em ${JSON.stringify(fim)}, e o lugar é ${JSON.stringify(lugar)}`);
    // de quando ela entra na faixa em diante: sempre inteira, só subindo, e sem pulo no fim
    const inteira = caixas.findIndex((c, i) => i > 0 && c && c.w > 60 && c.h > 10 && Math.abs(c.w / c.h - 4.07) < 0.4);
    const daqui = caixas.slice(inteira);
    t.conferir(inteira > 0 && daqui.length > 6, `${nome}: não vi a palavra subir (${caixas.length} quadros)`);
    const some = daqui.findIndex((c) => !c || Math.abs(c.w / c.h - 4.07) > 0.5);
    t.conferir(some < 0, `${nome}: a palavra sumiu ou se desfez no quadro ${inteira + some}: ${JSON.stringify(daqui[some])}`);
    const pulo = daqui.findIndex((c, i) => i && c && daqui[i - 1] && c.y > daqui[i - 1].y + 2);
    t.conferir(pulo < 0, `${nome}: a palavra voltou para baixo no quadro ${inteira + pulo}`);
    if (process.env.VER) console.log(nome, lugar, daqui.filter((c, i) => i % 5 === 0).map((c) => c && `${c.x},${c.y} ${c.w}x${c.h}`).join(' | '), fim);
    await t.print(pg, `porta-${tema}-${tipo}`);
    await ctx.close();
  }));
  await t.terminar();
})();
