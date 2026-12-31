// Conquistas: abre por "Mais", soma dos pontos, medalhas que viram, e saiu do Backup.
// No Perfil, só o acesso usado para entrar.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  await Promise.all([['claro', 390], ['escuro', 320]].map(async ([tema, largura]) => {
    const nome = `${tema} ${largura}`;
    const { pg, ctx } = await t.abrir({ tema, largura });
    await pg.click('[data-mais]'); await pg.click('[data-ir=conquistas]'); await pg.waitForSelector('.cq'); await pg.waitForTimeout(500);
    await t.semVazar(pg, '.cq', `conquistas ${nome}`); await t.print(pg, `conquistas-${tema}`); await t.print(pg, `conquistas-inteira-${tema}`, true);
    const numero = (x) => Number(x.replace(/\D/g, ''));
    const soma = (await t.textos(pg, '.cq-origem strong')).reduce((s, x) => s + numero(x), 0);
    t.conferir(soma === numero(await t.texto(pg, '.cq-nivel p')), `${nome}: a soma não bate`);
    const m = pg.locator('.cq-medalhas .med').first();
    await m.scrollIntoViewIfNeeded(); await m.click(); await pg.waitForTimeout(1100);
    t.conferir(await m.getAttribute('aria-pressed') === 'true', `${nome}: não virou`);
    // de costas, quem recebe o toque é o verso
    t.conferir(await m.evaluate((e) => { const r = e.getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('.med__face--verso'); }), `${nome}: o verso não aparece`);
    await t.print(pg, `medalhas-${tema}`);
    // na troca de tema o Safari achata o 3D: só a face virada para a pessoa pode aparecer
    const faces = () => pg.evaluate(() => { const r = document.documentElement; r.classList.add('trocando-tema'); const v = [...document.querySelectorAll('.med')].map((e) => { const ve = (l) => getComputedStyle(e.querySelector(`.med__face--${l}`)).visibility === 'visible'; return e.getAttribute('aria-pressed') === 'true' ? ve('verso') && !ve('frente') : ve('frente') && !ve('verso'); }); r.classList.remove('trocando-tema'); return v.length > 1 && v.every(Boolean); });
    t.conferir(await faces(), `${nome}: na troca de tema aparece a face errada`);
    await pg.addStyleTag({ content: '.trocando-tema .med__giro { transform-style: flat !important; }' });
    await pg.evaluate(() => document.documentElement.classList.add('trocando-tema'));
    await t.print(pg, `medalhas-trocando-${tema}`);
    await pg.evaluate(() => { document.documentElement.classList.remove('trocando-tema'); scrollTo(0, 0); });
    await pg.evaluate(() => document.documentElement.classList.add('trocando-tema'));
    await t.print(pg, `nivel-trocando-${tema}`);
    await pg.evaluate(() => document.documentElement.classList.remove('trocando-tema'));
    await m.click(); t.conferir(await m.getAttribute('aria-pressed') === 'false', `${nome}: não desvirou`);
    await pg.locator('.cq-desafios [data-novo-global]').first().click(); await pg.waitForSelector('.folha [name=descricao]'); await t.fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/backup'; }); await pg.waitForSelector('[data-criar]');
    t.conferir(await pg.locator('.bkp .med, .bkp-nivel').count() === 0, `${nome}: ainda está no Backup`);
    // entrou com e-mail: só ele aparece como conectado, e o Google pode ser ligado
    await pg.evaluate(() => { location.hash = '#/perfil'; }); await pg.waitForSelector('.perfil .per-ok');
    t.conferir((await t.textos(pg, '.per-linha:has(.per-ok)')).join() === 'E-mail e senhaConectado', `${nome}: acessos ${await t.textos(pg, '.per-linha:has(.per-ok)')}`);
    await pg.click('[data-conectar=google]'); await pg.waitForFunction(() => /Google/.test(document.querySelector('.per-linha:has(.per-ok)')?.textContent));
    t.conferir(await pg.locator('.per-linha:has(.per-ok)').count() === 1, `${nome}: dois acessos`);
    await pg.locator('.per-linha:has(.per-ok)').scrollIntoViewIfNeeded(); await t.print(pg, `perfil-${tema}`);
    await ctx.close();
  }));
  await t.terminar();
})();
