// O leque da tela Cartões (02/01/2027): o dedo passa e o cartão debaixo se levanta; tocar tira o
// cartão do monte, traz para a frente e abre; ao fechar ele volta. E "Qual cartão usar?" fecha
// com um toque fora, sem mudar a regra dos formulários que guardam algo.
// Uso: node tests/navegador/leque.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, print } = t;
  const k = (id, banco, extra = {}) => ({ id, tipo: 'credito', contaId: 'conta_1', banco, final: '4321', bandeira: 'visa', fechamento: 15, vencimento: 22, limite: 2000, ...extra });
  const cartoes = [k('int', 'inter', { bandeira: 'master' }), k('nub', 'nubank', { estilo: 'ultravioleta' }), k('mp', 'mp'), k('ita'), k('pag', 'pagbank')];
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', `$& cartoes: ${JSON.stringify(cartoes)},`);
  const { ctx, pg } = await t.abrir({ tema: process.env.TEMA || 'claro', tela: 'cartoes', dados });
  await pg.waitForSelector('.cc-leque'); await pg.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(pg);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const topos = () => pg.$$eval('.cc-leque__um .cc', (l) => l.map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top); }));
  const caixa = await pg.$eval('.cc-leque', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, l: r.width }; });
  const y = caixa.y + 110, parado = await topos();

  // o dedo passa por todos, da esquerda para a direita
  await toque('touchStart', caixa.x + 30, y);
  const levantados = [];
  for (let i = 0; i <= 10; i++) { await toque('touchMove', caixa.x + 30 + i * (caixa.l - 70) / 10, y); await pg.waitForTimeout(170); const a = await topos(); const d = a.map((v, j) => parado[j] - v); levantados.push(d.indexOf(Math.max(...d))); if (i === 5) await print(pg, 'dedo'); }
  await toque('touchEnd'); await pg.waitForTimeout(900);
  conferir(new Set(levantados).size === 5 && levantados.every((v, i) => !i || v >= levantados[i - 1]), `o dedo não levantou um de cada vez: ${levantados}`);
  conferir((await topos()).every((v, i) => Math.abs(v - parado[i]) <= 1), `não voltou ao lugar: ${await topos()} era ${parado}`);
  conferir(!await pg.$('.folha'), 'passear com o dedo abriu um cartão');

  // tocar: sai do monte antes de vir para a frente, e então abre
  await pg.evaluate(() => {
    window.__q = [];
    const els = [...document.querySelectorAll('.cc-leque__um')];
    const ver = () => { window.__q.push(els.map((e) => ({ z: Number(e.style.zIndex), b: e.querySelector('.cc').getBoundingClientRect().bottom, t: e.querySelector('.cc').getBoundingClientRect().top }))); if (!document.querySelector('.folha')) requestAnimationFrame(ver); };
    requestAnimationFrame(ver);
  });
  await toque('touchStart', caixa.x + caixa.l / 2 - 10, y - 10); await toque('touchEnd');
  await pg.waitForTimeout(300); await print(pg, 'saindo');
  await pg.waitForSelector('.folha'); await pg.waitForTimeout(400); await print(pg, 'aberto');
  const troca = await pg.evaluate(() => { const i = window.__q.findIndex((q) => q.some((c) => c.z > 5)); if (i < 0) return null; const q = window.__q[i], k = q.findIndex((c) => c.z > 5); return { k, pe: q[k].b, monte: Math.min(...q.filter((_, j) => j !== k).map((c) => c.t)) }; });
  conferir(troca && troca.pe <= troca.monte + 14, `veio para a frente ainda dentro do monte: ${JSON.stringify(troca)}`);
  await pg.click('.folha [data-fechar]'); await pg.waitForTimeout(1300);
  conferir((await topos()).every((v, i) => Math.abs(v - parado[i]) <= 1), `depois de fechar não voltou: ${await topos()} era ${parado}`);

  // "Qual cartão usar?" fecha tocando fora, mesmo com valor escrito; o cadastro de cartão, não
  await pg.click('[data-qual]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
  await pg.fill('.folha [name=valor]', '50,00');
  await pg.mouse.click(195, 40); await pg.waitForTimeout(400);
  conferir(!await pg.$('.folha'), '"Qual cartão usar?" não fechou ao tocar fora');
  await pg.click('.cartoes [data-novo-cartao]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
  await pg.$eval('.folha-fundo', (e) => e.click()); await pg.waitForTimeout(400);
  conferir(!!await pg.$('.folha'), 'o cadastro fechou com um toque fora');
  await ctx.close();
  await t.terminar();
})();
