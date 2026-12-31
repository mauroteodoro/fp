// Entrar com o Enter, o tamanho do cursor, os cartões da configuração inicial no lugar certo da tela e o
// PIN de outra conta, que não pode valer para a de agora.
// Firebase falso. Uso: node tests/navegador/primeira-vez.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

/** Altura do cursor piscando, medida na tela: a diferença entre as fotos com e sem ele. */
async function alturaDoCursor(pg, sel) {
  const fotos = [];
  for (let i = 0; i < 8; i++) { fotos.push((await pg.locator(sel).screenshot({ caret: 'initial' })).toString('base64')); await pg.waitForTimeout(170); }
  return pg.evaluate(async (lista) => {
    const telas = await Promise.all(lista.map(async (b) => {
      const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode();
      const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); c.drawImage(i, 0, 0);
      return c.getImageData(0, 0, i.width, i.height);
    }));
    let maior = 0;
    for (const t of telas) {
      let alto = Infinity, baixo = -1;
      for (let p = 0; p < t.data.length; p += 4) if (Math.abs(t.data[p] - telas[0].data[p]) > 60) { const y = Math.floor(p / 4 / t.width); alto = Math.min(alto, y); baixo = Math.max(baixo, y); }
      if (baixo >= 0) maior = Math.max(maior, (baixo - alto + 1) / devicePixelRatio);
    }
    return maior;
  }, fotos);
}

(async () => {
  const t = await preparar(process.argv[2], { barras: true });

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
    // a largura de dentro, quadro a quadro: a barra de rolagem não pode aparecer e sumir na troca de passo
    await pg.evaluate(() => {
      window.__larguras = [];
      const ver = () => { const f = document.querySelector('.folha'); if (f) window.__larguras.push([f.querySelector('form')?.dataset.formFolha, f.clientWidth]); requestAnimationFrame(ver); };
      ver();
    });
    const fundo = await pg.$eval('.folha-fundo', (e) => getComputedStyle(e).backgroundColor);
    t.conferir(fundo === 'rgba(0, 0, 0, 0.8)', `${n}: o fundo não escureceu (${fundo})`);
    await pg.click('.folha .per-regime:has([value=CLT])'); await pg.click('.folha [type=submit]');
    await conferirLugar('salario');
    if (pc) t.conferir(await pg.evaluate(() => document.activeElement.name) === 'salario', `${n}: o cursor não estava no salário`);
    else await pg.click('.folha [name=salario]');
    const letra = await pg.$eval('.folha [name=salario]', (e) => parseFloat(getComputedStyle(e).fontSize));
    t.conferir(letra >= 22, `${n}: cursor pequeno (${letra}px)`);
    await pg.screenshot({ path: `${process.argv[2] || 'prints'}/${n}-salario-cursor.png`, caret: 'initial' });
    const contorno = await pg.$eval('.folha [name=salario]', async (e) => { await new Promise((r) => { setTimeout(r, 300); }); const c = getComputedStyle(e), f = getComputedStyle(e.closest('.campo__caixa')); return { campo: `${c.boxShadow} ${c.borderTopWidth} ${c.outlineStyle}`, caixa: f.boxShadow }; });
    t.conferir(contorno.campo === 'none 0px none' && contorno.caixa !== 'none', `${n}: contorno no lugar errado ${JSON.stringify(contorno)}`);
    const cursor = await alturaDoCursor(pg, '.campo__caixa');
    t.conferir(cursor >= 24, `${n}: o cursor do campo vazio tem ${cursor}px`);
    await pg.keyboard.type('350000'); await pg.keyboard.press('Enter');
    await conferirLugar('contrato');
    for (const id of ['pagamento', 'vale', 'adicionais', 'dependentes', 'tom', 'pin']) { if (id === 'adicionais') await pg.click('.folha .per-regime:has([name=temVale][value=Sim])'); await pg.click('.folha [type=submit]'); await conferirLugar(id); }
    const pulos = await pg.evaluate(() => { const p = {}; for (const [id, l] of window.__larguras) (p[id] ||= new Set()).add(l); return Object.entries(p).filter(([, v]) => v.size > 1).map(([id, v]) => `${id}: ${[...v]}`); });
    t.conferir(!pulos.length, `${n}: a largura pulou em ${pulos.join('; ')}`);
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
