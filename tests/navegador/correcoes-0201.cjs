// Correções de 02/01/2027: um item por vez no Mais, Níveis acompanha ao abrir, atalho do
// navegador no iPhone e a volta pelo dedo sem texto por baixo do topo.
// Uso: node tests/navegador/correcoes-0201.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, print } = t;
  const { ctx, pg } = await t.abrir({ agente: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1' });
  await pg.evaluate(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const ir = async (h) => { await pg.evaluate((x) => { location.hash = `#/${x}`; }, h); await pg.waitForTimeout(700); };

  // Mais: do começo ao fim da fila, sempre um só, e chega até o último
  await pg.click('[data-mais]'); await pg.waitForSelector('.mais-fila'); await pg.waitForTimeout(400);
  const vistos = await pg.$eval('.mais-fila', async (f) => {
    f.style.scrollSnapType = 'none';
    const quadro = () => new Promise((ok) => { requestAnimationFrame(() => requestAnimationFrame(ok)); });
    const saida = [];
    for (let i = 0; i <= 30; i++) { f.scrollLeft = (f.scrollWidth - f.clientWidth) * i / 30; await quadro(); saida.push([...f.children].flatMap((li, n) => (li.classList.contains('na-vez') ? [n] : []))); }
    return saida;
  });
  conferir(vistos.every((v) => v.length === 1), `Mais: mais de um em destaque (${JSON.stringify(vistos)})`);
  conferir(new Set(vistos.flat()).size === 8, 'Mais: o destaque não passa por todos');
  conferir(await pg.$eval('.na-vez .mais-capa', (e) => getComputedStyle(e).outlineStyle) === 'none', 'Mais: voltou o contorno');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);

  // Conquistas: abrir Níveis leva a tela junto
  await ir('conquistas');
  const antes = await pg.evaluate(() => scrollY);
  await pg.click('[data-dobra=cq-niveis] > summary'); await pg.waitForTimeout(900);
  const r = await pg.$eval('[data-dobra=cq-niveis]', (e) => { const b = e.getBoundingClientRect(); return { topo: b.top, pe: b.bottom, barra: document.querySelector('.barra-telas').getBoundingClientRect().top, cab: document.querySelector('.cabecalho').getBoundingClientRect().bottom, y: scrollY }; });
  conferir(r.topo >= r.cab && (r.pe <= r.barra || r.topo < r.cab + 30), `Níveis ficou fora da tela ${JSON.stringify({ antes, ...r })}`);
  await print(pg, 'niveis');

  // Sobre: o endereço do Safari
  await ir('sobre');
  conferir(/^x-safari-http:\/\/localhost:\d+\/app\/$/.test(await pg.getAttribute('[data-no-navegador]', 'href')), 'o atalho do navegador está errado');
  await pg.$eval('.sobre__ajuda', (e) => e.scrollIntoView()); await print(pg, 'sobre');

  // volta pelo dedo: no instante em que a tela troca, o topo já está com o vidro
  await ir('inicio'); await pg.evaluate(() => scrollTo(0, 120)); await pg.waitForTimeout(300);
  await ir('cartoes');
  await pg.evaluate(() => { addEventListener('hashchange', () => { window.__topo = { rolou: document.body.classList.contains('rolou'), opaco: getComputedStyle(document.querySelector('.cabecalho'), '::before').opacity, previa: document.querySelectorAll('.previa').length }; }); });
  const cdp = await ctx.newCDPSession(pg);
  const toque = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 420 }] });
  await toque('touchStart', 5); for (let i = 1; i <= 8; i++) { await toque('touchMove', 5 + i * 38); await pg.waitForTimeout(12); } await toque('touchEnd');
  await pg.waitForTimeout(1200);
  const topo = await pg.evaluate(() => ({ ...window.__topo, sobrou: document.querySelectorAll('.previa').length, y: scrollY, h: location.hash }));
  conferir(topo.h === '#/inicio' && topo.y === 120 && topo.rolou && topo.opaco === '1' && topo.previa === 1 && topo.sobrou === 0, `volta pelo dedo: ${JSON.stringify(topo)}`);
  await ctx.close();
  await t.terminar();
})();
