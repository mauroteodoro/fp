// Os cartões como são de verdade (01/jan/2027): orientação e proporção de cada um, os quatro
// do dono, limite estourado, cartão sem conta no banco e cartões neutros sem caixa branca.
// Uso: node tests/navegador/cartoes-reais.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, texto, semVazar, print, fecharFolha } = t;
  const k = (id, banco, extra = {}) => ({ id, tipo: 'credito', contaId: 'conta_1', banco, final: '4321', bandeira: 'visa', fechamento: 15, vencimento: 22, limite: 2000, ...extra });
  const cartoes = [
    k('rev', 'revolut', { tipo: 'debito', final: '1020' }), k('mp', 'mp', { final: '3040' }), k('ita', undefined, { final: '5060' }), k('pag', 'pagbank', { final: '7080' }),
    k('pagd', 'pagbank', { tipo: 'debito', final: '7081' }), k('nub', 'nubank', { estilo: 'ultravioleta', bandeira: 'master', final: '1111' }),
    k('pic', 'picpay', { bandeira: 'visa', final: '2222' }), k('n99', '99pay', { bandeira: 'master', final: '9999' }), k('inf', 'infinitepay', { final: '8888' }),
    k('cb', 'casasbahia', { final: '7777' }), k('wis', 'wise', { tipo: 'debito', final: '6666' }), k('saf', 'safra', { estilo: 'infinite', final: '3333' }),
  ];
  const compra = (id, cartao, valor, mes, extra = '') => `{ id: ${id}, descricao: 'Compra ${id}', valor: '${valor}', natureza: 'Despesa', categoria: 'Lazer', contaId: 'conta_1', forma: 'credito', cartaoId: '${cartao}', pago: false, dataLancamento: '20/12/2026', vencimento: '22/${mes}' ${extra} },`;
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', `$& cartoes: ${JSON.stringify(cartoes)},`)
    .replace("{ id: 8, descricao: 'Cinema'", `${compra(501, 'mp', '1800.00', '01/2027')}${compra(502, 'mp', '450.00', '02/2027', ', totalParcelas: 2, parcelaAtual: 2')}${compra(503, 'ita', '600.00', '01/2027')}${compra(504, 'ita', '200.00', '02/2027')}\n    { id: 8, descricao: 'Cinema'`);
  const EM_PE = { rev: 1, mp: 1, ita: 1, pag: 1, pagd: 1, nub: 1, pic: 1, n99: 1, inf: 1, cb: 1, wis: 1, saf: 1 };
  for (const [tema, largura] of [['claro', 390], ['escuro', 360], ['claro', 1280], ['escuro', 1280], ['claro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await t.abrir({ tema, largura, tela: 'cartoes', dados });
    await pg.waitForSelector('.cc-mesa'); await pg.waitForTimeout(700);
    for (const [id, pe] of Object.entries(EM_PE)) {
      const q = await pg.$eval(`.cc-mesa [data-cartao="${id}"] .cc`, (e) => { const r = e.getBoundingClientRect(); const i = e.querySelector('.cc-arte'); return { l: r.width, a: r.height, arte: i ? i.naturalWidth / i.naturalHeight : 0 }; });
      const razao = pe ? q.a / q.l : q.l / q.a;
      conferir(Math.abs(razao - 1.586) < 0.01, `${n}: ${id} fora da proporção (${razao})`);
      if (q.arte) conferir(Math.min(Math.abs(q.arte - q.l / q.a), Math.abs(1 / q.arte - q.l / q.a)) < 0.012 /* a arte deitada vai girada */, `${n}: a arte de ${id} foi esticada (${q.arte} em ${q.l / q.a})`);
    }
    const vaza = await pg.$$eval('.cc-item', (l) => l.flatMap((i) => { const r = i.getBoundingClientRect(), p = parseFloat(getComputedStyle(i).paddingRight); return [...i.querySelectorAll('dd, dt, p, h2, .cc-legenda')].filter((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right > r.right - p + 1; }).map((e) => e.textContent); }));
    conferir(!vaza.length, `${n}: texto fora do cartão da lista (${vaza})`);
    conferir((await pg.getAttribute('.cc-mesa [data-cartao="pag"] .cc-arte', 'src')).endsWith('pagbank-credito.svg') && (await pg.getAttribute('.cc-mesa [data-cartao="pagd"] .cc-arte', 'src')).endsWith('pagbank-conta.svg'), `${n}: PagBank misturou crédito e conta`);
    conferir(!/cr[ée]dito|d[ée]bito|\d{4}/i.test((await pg.$$eval('.cc__face', (e) => e.map((x) => x.textContent))).join(' ')), `${n}: tipo ou número desenhado na frente do cartão`);
    conferir(/250,00 acima do limite/.test((await texto(pg, '.cc-mesa [data-cartao="mp"]')).replace(/\s+/g, ' ')), `${n}: limite estourado sem aviso (${await texto(pg, '.cc-mesa [data-cartao="mp"]')})`);
    conferir(!/acima do limite/.test(await texto(pg, '.cc-mesa [data-cartao="ita"]')), `${n}: avisou limite de quem está dentro`);
    // a quebra fecha: as partes somam o usado
    for (const id of ['mp', 'ita']) {
      await pg.$eval(`.cc-mesa [data-cartao="${id}"]`, (e) => e.click()); await pg.waitForSelector('.folha .cc-usado', { state: 'attached' }); // a conta fica na janela do cartão
      const v = (await pg.$$eval('.folha .cc-usado dd', (e) => e.map((x) => Number(x.textContent.replace(/[^\d,]/g, '').replace(',', '.')))));
      conferir(Math.abs(v.slice(0, -1).reduce((a, b) => a + b, 0) - v.at(-1)) < 0.01 && v.at(-1) > 0, `${n}: usado de ${id} não fecha (${v})`);
      await fecharFolha(pg);
    }
    await semVazar(pg, '.cartoes', `${n} tela`); await print(pg, `${n}-1-tela`, true);
    for (const id of ['rev', 'mp', 'ita', 'pag', 'pagd']) {
      if (largura !== 390 && id !== 'mp') continue;
      await pg.$eval(`.cc-mesa [data-cartao="${id}"]`, (e) => e.click()); await pg.waitForSelector('.folha .cc'); await pg.waitForTimeout(600);
      await semVazar(pg, '.folha', `${n} ${id}`); await print(pg, `${n}-2-${id}`);
      await fecharFolha(pg);
    }
    if (largura === 390 || tema === 'claro') {
      await pg.click('.cartoes [data-novo-cartao]'); await pg.waitForSelector('.folha [data-busca-banco]');
      const ids = await pg.$$eval('.folha [data-banco]', (e) => e.map((x) => x.dataset.banco));
      conferir(!ids.includes('shopee'), `${n}: Shopee oferecida como cartão`);
      await pg.fill('.folha [data-busca-banco]', 'wise'); await pg.waitForTimeout(150); await pg.click('.folha [data-banco=wise]'); await pg.waitForTimeout(500);
      conferir(!await pg.isVisible('.folha [name=tipo][value=credito]') && await pg.inputValue('.folha [name=bandeira]') === 'visa' && !await pg.isVisible('.folha [name=limite]'), `${n}: Wise como crédito`);
      await print(pg, `${n}-3-busca`);
      await fecharFolha(pg);
    }
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
