// Imagem em tela cheia: legenda em toda imagem aberta e zoom ali mesmo (pinça, dois
// toques, arrastar; no computador, clique, roda e teclas), sem estragar o gesto de
// trocar de imagem nem o de fechar. Firebase falso; data fixa: 21/12/2026.
// Uso: node tests/navegador/visor.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

const CUPOM = `<body style="margin:0;background:#8a7a66;display:grid;place-items:center;height:100vh"><div style="width:420px;background:#fbfaf5;padding:30px;font:17px monospace;box-shadow:0 8px 30px #0006"><h2 style="text-align:center;margin:0 0 14px">MERCADO EXEMPLO</h2>${['ARROZ 5KG  28,90', 'FEIJAO 1KG  8,49', 'CAFE 500G  18,90', 'LEITE 1L  5,79', 'BANANA KG  6,32', 'SABAO PO  15,90', 'OLEO 900ML  7,99', 'MACARRAO  4,59', 'TOMATE KG  9,98', 'QUEIJO  24,50'].map((l) => `<p style="display:flex;justify-content:space-between;margin:9px 0">${l.split('  ').map((x) => `<span>${x}</span>`).join('')}</p>`).join('')}<hr><p style="display:flex;justify-content:space-between"><b>TOTAL</b><b>131,36</b></p></div>`;

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print, terminar } = t;
  const estado = (pg) => pg.evaluate(() => {
    const c = document.querySelector('.visor');
    if (!c) return null;
    const i = Math.round(c.querySelector('.visor__trilho').scrollLeft / innerWidth), li = c.querySelectorAll('.visor__trilho > li')[i], img = li.querySelector('img'), r = img?.getBoundingClientRect(), m = li.querySelector('.visor__meio').getBoundingClientRect();
    return { i, s: img ? +(r.width / img.offsetWidth).toFixed(2) : 0, x: r?.x, y: r?.y, d: r?.right, b: r?.bottom, m: [m.x, m.y, m.right, m.bottom], perto: c.classList.contains('visor--perto'), legenda: li.querySelector('.visor__legenda').innerText.trim() };
  });
  const dentro = (e) => (e.d - e.x <= e.m[2] - e.m[0] + 1 || (e.x <= e.m[0] + 1 && e.d >= e.m[2] - 1)) && (e.b - e.y <= e.m[3] - e.m[1] + 1 || (e.y <= e.m[1] + 1 && e.b >= e.m[3] - 1));
  const espera = (pg, ms = 420) => pg.waitForTimeout(ms);

  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 360, 640]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'extrato' });
    const cupom = await ctx.newPage(); await cupom.setViewportSize({ width: 600, height: 800 }); await cupom.setContent(CUPOM);
    const foto = await cupom.screenshot(); await cupom.close();
    const cdp = await ctx.newCDPSession(pg);
    const dedo = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const arrastar = async (de, ate, passos = 6) => { await dedo('touchStart', de); for (let k = 1; k <= passos; k++) { await dedo('touchMove', de.map(([x, y], i) => [x + (ate[i][0] - x) * (k / passos), y + (ate[i][1] - y) * (k / passos)])); await pg.waitForTimeout(16); } await dedo('touchEnd', []); await espera(pg); };
    const toque = async (x, y) => { await dedo('touchStart', [[x, y]]); await dedo('touchEnd', []); };
    const cx = largura / 2, cy = altura / 2 - 20;

    await pg.click('[data-abrir]'); await pg.waitForSelector('.folha [data-adicionar-anexo]'); await espera(pg);
    await pg.tap('.folha [data-adicionar-anexo]');
    const [s] = await Promise.all([pg.waitForEvent('filechooser'), pg.tap('.opc [data-op=fotos]')]);
    await s.setFiles(['a.png', 'b.png'].map((name) => ({ name, mimeType: 'image/png', buffer: foto })));
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 2);
    await pg.click('.folha .comp__ver'); await pg.waitForFunction(() => document.querySelector('.visor img')?.naturalWidth > 300); await espera(pg);
    let e = await estado(pg);
    const titulo = await texto(pg, '.folha__titulo');
    conferir(e.legenda.startsWith(titulo) && /Comprovante · \d\d\/\d\d\/\d{4} · R\$/.test(e.legenda), `${n}: legenda do comprovante "${e.legenda}"`);
    conferir(e.b <= (await pg.$eval('.visor__legenda', (x) => x.getBoundingClientRect().top)), `${n}: a imagem cobre a legenda`);
    await semVazar(pg, '.visor__trilho > li:first-child .visor__legenda', `${n} legenda`);
    await print(pg, `${n}-1-aberta`);

    // pinça aproxima e o ponto entre os dedos fica no lugar
    await arrastar([[cx - 30, cy], [cx + 30, cy]], [[cx - 90, cy], [cx + 90, cy]]);
    e = await estado(pg);
    conferir(e.s > 2.5 && e.s < 3.5 && e.perto && e.i === 0, `${n}: pinça ${JSON.stringify(e)}`);
    conferir(!!e.legenda && dentro(e), `${n}: aproximada fora dos limites ${JSON.stringify(e)}`);
    await print(pg, `${n}-2-zoom`);
    // aproximada, um dedo arrasta a imagem: não troca nem fecha, e não passa da beirada
    const antes = e;
    await arrastar([[cx, cy]], [[cx + 60, cy + 40]]);
    e = await estado(pg);
    conferir(e && e.i === 0 && e.x > antes.x + 30, `${n}: arrastar não moveu ${JSON.stringify(e)}`);
    for (let k = 0; k < 4; k++) await arrastar([[40, cy]], [[largura - 20, cy + 100]]);
    e = await estado(pg);
    conferir(e && e.i === 0 && dentro(e), `${n}: passou da beirada ${JSON.stringify(e)}`);
    // tocar na área escura não fecha enquanto está aproximada
    await toque(20, altura - 12); await espera(pg); conferir(await estado(pg), `${n}: fechou sem querer com zoom`);
    // dois toques voltam, dois toques aproximam
    await toque(cx, cy); await pg.waitForTimeout(80); await toque(cx, cy); await espera(pg);
    e = await estado(pg); conferir(e?.s === 1 && !e.perto, `${n}: dois toques não voltaram ${JSON.stringify(e)}`);
    await toque(cx - 70, cy); await pg.waitForTimeout(80); await toque(cx - 70, cy); await espera(pg);
    await print(pg, `${n}-3-dois-toques`);
    e = await estado(pg); conferir(e?.s === 2.5, `${n}: dois toques não aproximaram ${JSON.stringify(e)}`);
    // pinça para dentro volta ao tamanho da tela, nunca menor
    await arrastar([[cx - 120, cy], [cx + 120, cy]], [[cx - 15, cy], [cx + 15, cy]]);
    e = await estado(pg); conferir(e?.s === 1 && !e.perto, `${n}: pinça para dentro ${JSON.stringify(e)}`);
    // sem zoom, o dedo troca de imagem e a legenda da outra também está lá
    await arrastar([[largura - 40, cy]], [[30, cy]], 8); await espera(pg, 700);
    e = await estado(pg); conferir(e?.i === 1 && e.s === 1 && !!e.legenda && await texto(pg, '.visor__conta') === '2 de 2', `${n}: não trocou ${JSON.stringify(e)}`);
    await arrastar([[40, cy]], [[largura - 30, cy]], 8); await espera(pg, 700);
    conferir((await estado(pg))?.i === 0, `${n}: não voltou à primeira`);
    // um toque só na imagem não fecha; na primeira, arrastar para a direita fecha
    await toque(cx, cy); await espera(pg); conferir(await estado(pg), `${n}: um toque na imagem fechou`);
    await arrastar([[40, cy]], [[largura - 30, cy]], 8); await pg.waitForSelector('.visor', { state: 'detached' });
    conferir(await pg.$('.folha'), `${n}: fechar a imagem fechou a janela de trás`);
    await ctx.close();
  }

  // --- foto do perfil, no celular e no computador
  for (const [tema, largura, altura] of [['escuro', 390, 844], ['claro', 1280, 800]]) {
    const n = `perfil-${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, altura, entrar: false });
    await pg.click('[data-prov=google]'); await pg.waitForSelector('.inicio');
    await pg.evaluate(() => { location.hash = '#/perfil'; }); await pg.click('[data-pessoa]'); await pg.waitForSelector('[data-form-folha=pessoa]'); await espera(pg);
    await pg.click('.per-foto__ver'); await pg.waitForFunction(() => document.querySelector('.visor img')?.naturalWidth); await espera(pg);
    let e = await estado(pg);
    conferir(/\S+\s+Foto do perfil/.test(e.legenda), `${n}: legenda "${e.legenda}"`);
    await print(pg, `${n}-1`);
    if (largura > 800) {
      const x = largura / 2, y = (e.y + e.b) / 2;
      await pg.mouse.click(x, y); await espera(pg); e = await estado(pg); conferir(e?.s === 2.5, `${n}: clique ${JSON.stringify(e)}`);
      await print(pg, `${n}-2-zoom`);
      await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 50, y + 60, { steps: 4 }); await pg.mouse.up(); await espera(pg);
      const d = await estado(pg); conferir(d?.s === 2.5 && d.y > e.y + 40, `${n}: arrastar com o mouse ${JSON.stringify(d)}`);
      await pg.mouse.click(x, y); await espera(pg); conferir((await estado(pg))?.s === 1, `${n}: clique de volta`);
      await pg.mouse.wheel(0, -200); await espera(pg); conferir((await estado(pg))?.s > 1.2, `${n}: roda`);
      await pg.keyboard.press('-'); await pg.keyboard.press('-'); await espera(pg); conferir((await estado(pg))?.s === 1, `${n}: tecla -`);
      await pg.keyboard.press('+'); await espera(pg); conferir((await estado(pg))?.s === 1.5, `${n}: tecla +`);
    }
    await pg.keyboard.press('Escape'); await pg.waitForSelector('.visor', { state: 'detached' });
    conferir(await pg.$('[data-form-folha=pessoa]'), `${n}: fechou a janela de trás`);
    await ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
