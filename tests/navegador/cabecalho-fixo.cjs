// O cabeçalho (foto, saudação, lupa e olho) fica no mesmo lugar em todas as telas: durante a troca, depois dela,
// com a página rolada, com uma janela aberta e sem internet.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  const medir = () => { window.__medir = () => ['.conta-botao', '[data-saudacao]', '[data-buscar]', '[data-olho-topo]'].map((s) => { const b = document.querySelector(`.cabecalho ${s}`).getBoundingClientRect(); return `${Math.round(b.x * 2) / 2},${Math.round(b.y * 2) / 2}`; }).join(' '); };
  await Promise.all([[390, 844], [360, 640], [430, 932], [1280, 800]].map(async ([largura, altura]) => {
    const { ctx, pg } = await t.abrir({ tema: 'escuro', largura, altura, tela: 'inicio' });
    await pg.evaluate(medir);
    const telas = await pg.evaluate(async () => (await (await fetch('js/main.js')).text()).match(/const TELAS = \{(.*?)\};/)[1].match(/(\w+):/g).map((x) => x.slice(0, -1)));
    conferir(telas.length > 20, `${largura}: não achei a lista de telas`);
    const certo = await pg.evaluate(() => window.__medir());
    for (const tela of [...telas, 'inicio']) {
      const fora = await pg.evaluate(async ([h, c]) => {
        const s = new Set(); location.hash = `#/${h}`;
        for (const fim = performance.now() + 600; performance.now() < fim;) { await new Promise(requestAnimationFrame); const m = window.__medir(); if (m !== c) s.add(m); }
        scrollTo(0, 300); await new Promise((ok) => { setTimeout(ok, 80); }); const m = window.__medir(); if (m !== c) s.add(`rolada: ${m}`); scrollTo(0, 0);
        return [...s];
      }, [tela, certo]);
      conferir(!fora.length, `${largura} ${tela}: o cabeçalho saiu de ${certo} para ${fora.slice(0, 3).join(' / ')}`);
    }
    // janela aberta com a página rolada (pela lupa, que está no próprio cabeçalho), e fechada
    await pg.evaluate(() => scrollTo(0, 300)); await pg.click('[data-buscar]:visible'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(350);
    conferir(await pg.evaluate(() => window.__medir()) === certo, `${largura}: a janela aberta deslocou o cabeçalho`);
    await t.fecharFolha(pg); await pg.waitForTimeout(350);
    conferir(await pg.evaluate(() => window.__medir()) === certo, `${largura}: fechar a janela deslocou o cabeçalho`);
    await ctx.setOffline(true); await pg.evaluate(() => dispatchEvent(new Event('offline')));
    await pg.waitForSelector('[data-rede]:not([hidden])', { timeout: 15000 }).catch(() => conferir(false, `${largura}: o aviso sem internet não apareceu`));
    conferir(await pg.evaluate(() => window.__medir()) === certo, `${largura}: o aviso sem internet deslocou o cabeçalho`);
    await t.print(pg, `${largura}-sem-internet`);
    await pg.close();
  }));
  await t.terminar();
})();
