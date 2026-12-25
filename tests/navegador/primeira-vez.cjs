// Entrar com o Enter, os cartões da configuração inicial no lugar certo da tela e o
// PIN de outra conta, que não pode valer para a de agora.
// Firebase falso. Uso: node tests/navegador/primeira-vez.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);

  // ---------- Enter no login ----------
  for (const como of ['no campo', 'depois do olho', 'sem cursor']) {
    const { ctx, pg } = await t.abrir({ largura: 1536, altura: 893, entrar: false });
    await pg.click('[data-email]');
    await pg.fill('input[name=email]', 'mauro@exemplo.com'); await pg.fill('input[name=senha]', 'certa');
    if (como === 'depois do olho') await pg.click('[data-ver]');
    if (como === 'sem cursor') await pg.evaluate(() => document.activeElement.blur());
    await pg.keyboard.press('Enter');
    await pg.waitForSelector('.barra-telas').catch(() => t.conferir(false, `Enter ${como}: não entrou`));
    await ctx.close();
  }

  // ---------- Os cartões: no meio no computador, embaixo no celular ----------
  for (const [tema, largura, altura] of [['claro', 1536, 893], ['escuro', 1366, 650], ['claro', 390, 844], ['escuro', 320, 568]]) {
    const n = `${tema}-${largura}`, pc = largura > 1000;
    const { ctx, pg } = await t.abrir({ tema, largura, altura, entrar: false, popup: 'nova' });
    await pg.click('[data-prov=google]'); await t.passarApresentacao(pg);
    const conferirLugar = async (id) => {
      await pg.waitForSelector(`[data-form-folha=${id}]`); await pg.waitForTimeout(450);
      const r = await pg.$eval('.folha', (e) => { const x = e.getBoundingClientRect(); return { x: x.left + x.width / 2 - document.documentElement.clientWidth / 2, y: x.top + x.height / 2 - innerHeight / 2, base: innerHeight - x.bottom, topo: x.top }; });
      t.conferir(Math.abs(r.x) < 9 && r.topo >= 0 && (pc ? Math.abs(r.y) < 2 : Math.abs(r.base) < 2), `${n} ${id}: fora do lugar ${JSON.stringify(r)}`);
      await t.semVazar(pg, '.folha', `${n} ${id}`); await t.print(pg, `${n}-${id}`);
    };
    await conferirLugar('regime');
    const fundo = await pg.$eval('.folha-fundo', (e) => getComputedStyle(e).backgroundColor);
    t.conferir(fundo === 'rgba(0, 0, 0, 0.8)', `${n}: o fundo não escureceu (${fundo})`);
    await pg.click('.folha .per-regime:has([value=CLT])'); await pg.click('.folha [type=submit]');
    await conferirLugar('salario');
    if (pc) t.conferir(await pg.evaluate(() => document.activeElement.name) === 'salario', `${n}: o cursor não estava no salário`);
    else await pg.click('.folha [name=salario]');
    const letra = await pg.$eval('.folha [name=salario]', (e) => parseFloat(getComputedStyle(e).fontSize));
    t.conferir(letra >= 22, `${n}: cursor pequeno (${letra}px)`);
    await t.print(pg, `${n}-salario-cursor`);
    await pg.keyboard.type('350000'); await pg.keyboard.press('Enter');
    await conferirLugar('contrato');
    for (const id of ['pagamento', 'vale', 'adicionais', 'dependentes', 'tom', 'pin']) { await pg.click('.folha [type=submit]'); await conferirLugar(id); }
    await ctx.close();
  }

  // ---------- O PIN que ficou de outra conta ----------
  {
    const { ctx, pg } = await t.abrir({ largura: 1536, altura: 893, entrar: false, rotas: (c) => c.addInitScript(() => {
      localStorage.setItem('norte:preferencias-de', 'conta-antiga');
      localStorage.setItem('norte:pin', JSON.stringify({ soConfirma: true, sal: 'AAAA', resumo: 'x' }));
    }) });
    await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com'); await pg.fill('input[name=senha]', 'certa'); await pg.keyboard.press('Enter');
    await pg.waitForSelector('.barra-telas');
    t.conferir(await pg.evaluate(() => !localStorage.getItem('norte:pin')), 'o PIN da conta antiga ficou valendo');
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
