// Troca de tema: enquanto o círculo abre, cabeçalho e barra de telas ficam opacos
// (no Safari a foto da transição sai sem o desfoque e o conteúdo aparecia por trás).
// Uso: node tests/navegador/troca-tema.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

const barras = (pg) => pg.evaluate(() => {
  const alfa = (cor) => { const m = cor.match(/rgba\(.*,\s*([\d.]+)\)/); return m ? Number(m[1]) : 1; };
  const topo = getComputedStyle(document.querySelector('.cabecalho'), '::before');
  const pe = getComputedStyle(document.querySelector('.barra-telas'));
  return { topo: alfa(topo.backgroundColor), pe: alfa(pe.backgroundColor), desfoque: topo.backdropFilter, trocando: document.documentElement.classList.contains('trocando-tema'), tema: document.documentElement.dataset.tema };
});

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, print, terminar } = t;
  await Promise.all(['claro', 'escuro'].map(async (tema) => {
    const { ctx, pg } = await abrir({ tema });
    await pg.evaluate(() => { location.hash = '#/calendario'; });
    await pg.waitForSelector('.cal-grade');
    await pg.evaluate(() => scrollTo(0, 260));
    await pg.waitForSelector('body.rolou'); await pg.waitForTimeout(400);
    const antes = await barras(pg);
    // Segura a animação no meio do caminho para olhar com calma
    await pg.evaluate(() => {
      const original = Element.prototype.animate;
      Element.prototype.animate = function (q, o) {
        const a = original.call(this, q, o);
        if (o?.pseudoElement) { a.pause(); a.currentTime = 90; window.trocaPresa = a; }
        return a;
      };
      document.querySelector('.botao-tema').click();
    });
    await pg.waitForFunction(() => window.trocaPresa);
    const durante = await barras(pg);
    conferir(durante.tema !== tema, `${tema}: o tema trocou`);
    conferir(durante.topo === 1 && durante.pe === 1, `${tema}: barras opacas durante a troca (${JSON.stringify(durante)})`);
    await print(pg, `${tema}-durante`);
    // Segundo toque no meio da troca: a primeira termina e a segunda segue opaca
    await pg.evaluate(() => { window.trocaPresa.cancel(); window.trocaPresa = null; document.querySelector('.botao-tema').click(); });
    await pg.waitForFunction(() => window.trocaPresa);
    const segunda = await barras(pg);
    conferir(segunda.trocando && segunda.topo === 1 && segunda.pe === 1, `${tema}: toque duplo mantém as barras opacas`);
    await pg.evaluate(() => window.trocaPresa.finish());
    await pg.waitForFunction(() => !document.documentElement.classList.contains('trocando-tema'));
    await pg.waitForTimeout(400);
    const depois = await barras(pg);
    conferir(JSON.stringify(depois) === JSON.stringify(antes), `${tema}: o vidro volta ao normal (${JSON.stringify(depois)})`);
    await ctx.close();
  }));
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
