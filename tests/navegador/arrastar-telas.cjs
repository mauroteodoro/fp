// Arrastar de uma tela para outra (02/01/2027): na beirada só existe o "voltar" (o mês do
// Calendário e a aba do Simulador não mudam por trás), a seta não some de repente, o menu
// acende ao soltar, as filas de lado ficam onde estavam e o vazio de uma tela curta também vale.
// Uso: node tests/navegador/arrastar-telas.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  const { ctx, pg } = await t.abrir();
  await pg.evaluate(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const cdp = await ctx.newCDPSession(pg);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const ir = async (h) => { await pg.evaluate((x) => { location.hash = `#/${x}`; }, h); await pg.waitForTimeout(900); };
  const arrastar = async (de, ate, y = 560, meio) => {
    await toque('touchStart', de, y);
    let visto;
    for (let i = 1; i <= 8; i++) { await toque('touchMove', de + (ate - de) * i / 8, y); await pg.waitForTimeout(14); if (i === 4 && meio) visto = await pg.evaluate(meio); }
    await toque('touchEnd');
    await pg.waitForTimeout(60);
    const aba = await pg.$eval('.barra-telas [aria-current]', (e) => e.textContent.trim());
    await pg.waitForTimeout(1000);
    return { visto, aba, h: await pg.evaluate(() => location.hash) };
  };

  for (const [rota, marca] of [['calendario', '.cal-topo, .cal-controles'], ['salario', '.sal-abas [aria-selected=true], .sal-abas [aria-current], .sal-abas .ativa']]) {
    await ir('inicio'); await ir(rota);
    const ler = () => pg.evaluate((m) => [...document.querySelectorAll(`#norte ${m.split(', ').join(', #norte ')}`)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join('|'), marca);
    const antes = await ler();
    conferir(!!antes, `${rota}: nada para comparar`);
    const r = await arrastar(5, 330, 560, () => { const a = document.querySelector('.extrato[data-pagina]'), b = document.querySelector('.voltar-tela.parada .voltar-tela__b')?.getBoundingClientRect(); return { apagou: [...a.children].some((e) => e.style.opacity), seta: b && Math.round(b.left) }; });
    conferir(r.h === '#/inicio', `${rota}: não voltou (${r.h})`);
    conferir(r.aba === 'Carteira', `${rota}: o menu não acendeu ao soltar (${r.aba})`);
    conferir(!r.visto.apagou, `${rota}: o gesto de trocar a página correu junto`);
    if (rota === 'calendario') conferir(r.visto.seta === 16, `a seta saiu do lugar (${r.visto.seta})`);
    await ir(rota);
    conferir(await ler() === antes, `${rota}: mudou por trás: ${antes} > ${await ler()}`);
  }

  // avançar de volta ao Calendário: a faixa de dias já vem no dia certo
  await ir('inicio'); await ir('calendario');
  const faixa = () => Math.round(document.querySelector('.previa .cal-fita__dias')?.scrollLeft ?? -1);
  const certo = await pg.$eval('.cal-fita__dias', (e) => Math.round(e.scrollLeft));
  await arrastar(5, 330);
  const r = await arrastar(385, 60, 560, faixa);
  conferir(r.h === '#/calendario' && certo > 0 && r.visto === certo, `faixa de dias: ${r.visto}, devia ser ${certo} (${r.h})`);

  // tela curta: arrastar pelo vazio embaixo dela
  await ir('inicio'); await ir('cartoes');
  conferir((await arrastar(40, 360, 700)).h === '#/inicio', 'arrastar pelo vazio não voltou');

  // um toque na beirada continua sendo um toque
  await ir('extrato');
  await pg.evaluate(() => { const b = document.createElement('button'); b.id = 'beira'; b.style.cssText = 'position:fixed;left:0;top:400px;width:24px;height:40px;z-index:9'; b.onclick = () => { window.__toques = (window.__toques || 0) + 1; }; document.querySelector('.extrato').append(b); });
  await toque('touchStart', 8, 420); await toque('touchEnd'); await pg.waitForTimeout(500);
  conferir(await pg.evaluate(() => window.__toques) === 1, `toque na beirada: ${await pg.evaluate(() => window.__toques)}`);
  await ctx.close();
  await t.terminar();
})();
