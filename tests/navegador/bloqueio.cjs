// O PIN: criar em Configurações, pedir ao abrir e nunca ao trocar de app e voltar,
// errar demais, esquecer, trocar, desligar, e abrir com a biometria (autenticador falso),
// com e sem PIN.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  await Promise.all([['claro', 390, 844], ['escuro', 320, 568]].map(async ([tema, largura, altura]) => {
    const nome = `${tema} ${largura}`;
    const { pg, ctx } = await t.abrir({ tema, largura, altura, tela: 'ajustes' });
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasUserVerification: true, isUserVerified: true, hasResidentKey: true, automaticPresenceSimulation: true } });
    const rosto = (certo) => cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: certo });
    const porta = '.bloqueio--porta';
    const digitar = async (n, raiz = '.bloqueio') => { for (const d of n) await pg.click(`${raiz} [data-n="${d}"]`); };
    const titulo = (x) => pg.waitForFunction((y) => document.querySelector('.bloqueio [data-titulo]')?.textContent === y, x);
    const diz = (x) => pg.waitForFunction((y) => document.querySelector('.bloqueio [data-texto]')?.textContent.includes(y), x);
    const livre = () => pg.waitForSelector('.bloqueio', { state: 'detached' });
    const recarregar = async () => { await pg.reload(); await pg.waitForSelector('.barra-telas', { state: 'attached' }); };
    /** Fechado de vez: a sessão do aparelho não lembra que estava aberto. */
    const fecharApp = () => pg.evaluate(() => { sessionStorage.removeItem('norte:pin-aberto'); const por = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k !== 'norte:pin-aberto') por.call(this, k, v); }; });
    const reabrir = async () => { await fecharApp(); await recarregar(); };
    /** O app vai para trás e volta depois de `ms`. */
    const sairE = async (ms, { solto = false } = {}) => {
      await pg.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      t.conferir(solto || await pg.locator('.bloqueio-capa').count() === 1 || await pg.locator(porta).count(), `${nome}: valores à vista na troca de apps`);
      await pg.clock.fastForward(ms);
      await pg.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      t.conferir(await pg.locator('.bloqueio-capa').count() === 0, `${nome}: a capa ficou`);
    };

    // criar: a segunda vez precisa ser igual
    await pg.click('label:has([data-pin])'); await titulo('Crie um PIN'); await pg.waitForTimeout(200);
    await t.semVazar(pg, '.bloqueio', `criar ${nome}`); await t.print(pg, `criar-${tema}`);
    await digitar('1234'); await titulo('Repita o PIN'); await digitar('1235'); await titulo('Crie um PIN'); await diz('Não ficou igual');
    await pg.waitForTimeout(400); await digitar('2580'); await titulo('Repita o PIN'); await digitar('2580'); await livre();
    t.conferir(await pg.locator('[data-pin]:checked').count() === 1, `${nome}: PIN não ligou`);
    const guardado = await pg.evaluate(() => localStorage.getItem('norte:pin'));
    t.conferir(!guardado.includes('2580'), `${nome}: guardou o PIN aberto`);
    await pg.locator('[data-seguranca]').scrollIntoViewIfNeeded(); await t.semVazar(pg, '.conf', `ajustes ${nome}`); await t.print(pg, `ajustes-${tema}`);

    // foi a outro app e voltou, mesmo horas depois: não pede. Fechou e abriu: pede, e nada embaixo responde
    for (const ms of [20000, 61000, 6 * 3600e3]) { await sairE(ms); t.conferir(await pg.locator(porta).count() === 0, `${nome}: pediu ao voltar depois de ${ms / 1000} s`); }
    await reabrir(); await pg.waitForSelector(porta); await pg.waitForTimeout(200); await t.print(pg, `porta-${tema}`);
    t.conferir(await pg.evaluate(() => document.getElementById('app').inert), `${nome}: o app embaixo responde`);
    await digitar('1111'); await diz('PIN errado'); await pg.waitForTimeout(450);
    await digitar('2580'); await livre();
    t.conferir(!await pg.evaluate(() => document.getElementById('app').inert), `${nome}: o app ficou parado`);

    // recarregar logo depois (o app se atualizou) não pede; abrir de novo, sim
    await recarregar(); t.conferir(await pg.locator(porta).count() === 0, `${nome}: pediu depois de atualizar`);
    // no navegador, a aba reaberta horas depois pede; no app instalado, o aparelho descarregou a página e ele seguia aberto
    const velho = () => pg.evaluate(() => { const por = Storage.prototype.setItem; sessionStorage.setItem('norte:pin-aberto', String(Date.now() - 6 * 3600e3)); Storage.prototype.setItem = function (k, v) { if (k !== 'norte:pin-aberto') por.call(this, k, v); }; });
    await velho(); await recarregar(); await pg.waitForSelector(porta); await digitar('2580'); await livre();
    await ctx.addInitScript(() => { if (localStorage.getItem('teste:instalado')) Object.defineProperty(navigator, 'standalone', { value: true }); });
    await pg.evaluate(() => localStorage.setItem('teste:instalado', '1')); await velho(); await recarregar(); await pg.waitForTimeout(300);
    t.conferir(await pg.locator(porta).count() === 0, `${nome}: pediu no app que seguia aberto`);
    await reabrir(); await pg.waitForSelector(porta); await digitar('2580'); await livre();
    await pg.evaluate(() => localStorage.removeItem('teste:instalado')); await recarregar();
    await fecharApp();
    await recarregar(); await pg.waitForSelector(porta);

    // com a cena de abertura: ela toca por cima e, quando sai, quem está na tela é a porta
    await digitar('2580'); await livre(); await fecharApp();
    await ctx.addInitScript(() => { if (localStorage.getItem('teste:cena')) sessionStorage.removeItem('norte:abertura-vista'); });
    await pg.evaluate(() => localStorage.setItem('teste:cena', '1'));
    await pg.reload(); await pg.waitForSelector('.abertura', { state: 'attached' });
    for (let i = 0; i < 6; i++) { await t.print(pg, `cena-${tema}-${i}`); await pg.waitForTimeout(350); }
    await pg.waitForSelector('.abertura', { state: 'detached' });
    t.conferir(await pg.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('.bloqueio--porta')), `${nome}: a cena acabou sem a porta`);
    await pg.evaluate(() => localStorage.removeItem('teste:cena'));

    // cinco erros: espera, com o teclado parado; recarregar não zera
    for (let i = 0; i < 5; i++) { await digitar('0000'); await pg.waitForTimeout(500); }
    await diz('Muitas tentativas'); await t.print(pg, `espera-${tema}`);
    t.conferir(await pg.locator('.bloqueio [data-n]:disabled').count() === 10, `${nome}: teclado solto na espera`);
    await fecharApp(); await recarregar(); await pg.waitForSelector(porta); await diz('Muitas tentativas');
    await pg.clock.fastForward(31000); await pg.waitForSelector('.bloqueio [data-n]:enabled'); await digitar('2580'); await livre();

    // biometria: liga, abre sozinha, e se falhar o PIN continua valendo
    await pg.waitForSelector('[data-biometria]', { state: 'attached' });
    await pg.click('label:has([data-biometria])'); await pg.waitForSelector('[data-biometria]:checked', { state: 'attached' });
    await reabrir(); await livre();
    t.conferir(!await pg.evaluate(() => document.getElementById('app').inert), `${nome}: parado depois do rosto`);
    await rosto(false); await reabrir(); await pg.waitForSelector(porta); await pg.waitForTimeout(500);
    t.conferir(await pg.locator(porta).count() === 1, `${nome}: abriu com o rosto errado`);
    await t.print(pg, `rosto-${tema}`); await digitar('2580'); await livre();

    // trocar e desligar pedem o atual
    await pg.click('[data-trocar-pin]'); await titulo('Digite o PIN atual'); await digitar('2580');
    await titulo('Crie um PIN'); await digitar('4321', '.bloqueio:last-of-type'); await titulo('Repita o PIN'); await digitar('4321', '.bloqueio:last-of-type'); await livre();
    await pg.click('label:has([data-pin])'); await titulo('Digite o PIN atual'); await pg.click('.bloqueio [data-lado]'); await livre();
    t.conferir(await pg.locator('[data-pin]:checked').count() === 1, `${nome}: desligou sem o PIN`);
    await pg.click('label:has([data-pin])'); await titulo('Digite o PIN atual'); await digitar('4321'); await livre();
    t.conferir(await pg.locator('[data-pin]:checked').count() === 0, `${nome}: não desligou`);

    // só o rosto abre: tela sem teclas; se ele falhar, o PIN que existe serve
    await reabrir(); await pg.waitForSelector(porta); await pg.waitForTimeout(400);
    t.conferir(await pg.locator('.bloqueio [data-n]').count() === 0, `${nome}: só rosto, mas mostrou teclas`);
    await pg.click('.bloqueio [data-lado]'); await titulo('Digite seu PIN'); await digitar('4321'); await livre();
    await reabrir(); await pg.waitForSelector(porta); await rosto(true); await pg.click('.bloqueio [data-rosto]'); await livre();
    await pg.click('label:has([data-biometria])'); await pg.waitForSelector('[data-biometria]:not(:checked)', { state: 'attached' });
    await reabrir(); t.conferir(await pg.locator(porta).count() === 0, `${nome}: trancou com tudo desligado`);

    // o rosto sem PIN nenhum: liga direto, abre, não desliga com o rosto errado, e quem não consegue sai da conta
    await pg.evaluate(() => localStorage.removeItem('norte:pin')); await recarregar();
    await pg.waitForSelector('[data-trocar-pin]:has-text("Criar um PIN")');
    await pg.click('label:has([data-biometria])'); await pg.waitForSelector('[data-biometria]:checked', { state: 'attached' });
    await pg.locator('[data-seguranca]').scrollIntoViewIfNeeded(); await t.print(pg, `so-rosto-ajustes-${tema}`);
    await reabrir(); await livre();
    await rosto(false); await fecharApp(); await recarregar(); await pg.waitForSelector(porta); await pg.waitForTimeout(500);
    await t.semVazar(pg, '.bloqueio', `só rosto ${nome}`); await t.print(pg, `so-rosto-${tema}`);
    await pg.click('.bloqueio [data-lado]'); await diz('sair da conta'); t.conferir(await pg.locator('.barra-telas').count() === 1, `${nome}: saiu sem avisar`);
    await rosto(true); await pg.click('.bloqueio [data-rosto]'); await livre();
    await rosto(false); await pg.click('label:has([data-biometria])'); await pg.waitForTimeout(500);
    t.conferir(await pg.locator('[data-biometria]:checked').count() === 1, `${nome}: desligou com o rosto errado`);
    await rosto(true); await pg.click('label:has([data-biometria])'); await pg.waitForSelector('[data-biometria]:not(:checked)', { state: 'attached' });

    // criar o PIN sem usar para abrir
    await pg.click('[data-trocar-pin]'); await titulo('Crie um PIN'); await digitar('4321'); await titulo('Repita o PIN'); await digitar('4321'); await livre();
    await pg.waitForSelector('[data-trocar-pin]:has-text("Trocar o PIN")'); await reabrir();
    t.conferir(await pg.locator(porta).count() === 0, `${nome}: o PIN só de confirmar trancou`);
    await pg.evaluate(() => localStorage.removeItem('norte:pin')); await recarregar();

    // esqueci: sai da conta, volta ao login e o PIN some
    await pg.click('label:has([data-pin])'); await titulo('Crie um PIN'); await digitar('7777'); await titulo('Repita o PIN'); await digitar('7777'); await livre();
    await reabrir(); await pg.waitForSelector(porta);
    await pg.click('.bloqueio [data-lado]'); await diz('sair da conta'); await t.semVazar(pg, '.bloqueio', `esqueci ${nome}`); await t.print(pg, `esqueci-${tema}`);
    await pg.click('.bloqueio [data-lado]'); await pg.waitForSelector('.login'); await livre();
    t.conferir(!await pg.evaluate(() => localStorage.getItem('norte:pin')), `${nome}: o PIN antigo ficou`);
    await ctx.close();
  }));
  await t.terminar();
})();
