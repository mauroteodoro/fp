// A bolsa em Investimentos, com o servidor respondido pelo teste (papéis e valores inventados).
// Uso: node tests/navegador/bolsa.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');
const { taxasFalsas } = require('./taxas-falsas.cjs');
const { graficosFalsos } = require('./graficos-falsos.cjs');

const papeis = [
  { c: 'TEST4', n: 'Companhia Exemplo de Energia e Saneamento do Estado S.A.', t: 'acao', p: 1234.56, v: 1.23 }, { c: 'ABCD3', n: 'Abecê Alimentos', t: 'acao', p: 9.9, v: -2.5 },
  ...['EFGH3', 'IJKL4', 'MNOP3', 'QRST3'].map((c, i) => ({ c, n: `Empresa ${i + 1}`, t: 'acao', p: 10 + i, v: 0 })),
  { c: 'BOVA11', n: 'Ishares Ibovespa', t: 'etf', p: 150.25, v: -0.4 },
  { c: 'FUND11', n: 'Fundo Exemplo FII', t: 'fii', p: 98.7, v: null },
];

/** O que foi pedido à TradingView no gráfico dentro de `sel`. */
const pedido = async (pg, sel) => { await pg.waitForSelector(`${sel} .grafico__tela--vista:not(.grafico__tela--espera) iframe`); return pg.$eval(`${sel} .grafico__tela--vista iframe`, (f) => ({ tipo: f.dataset.tipo, ...JSON.parse(f.dataset.pedido) })); };

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, textos, semVazar, print, terminar } = t;
  await Promise.all([['claro', 390], ['escuro', 360], ['claro', 320]].map(async ([tema, largura]) => {
    const n = `bolsa-${tema}-${largura}`;
    let vezes = 0, cai = false, em = Date.parse('2026-12-21T09:50:00-03:00');
    const { ctx, pg } = await abrir({ tema, largura, ignorar: /502/, rotas: async (c) => {
      await taxasFalsas(c);
      await c.route('**/bolsa', (r) => { vezes += 1; return cai ? r.fulfill({ status: 502, json: { erro: 'bolsa' } }) : r.fulfill({ json: { em, ibovespa: { p: 123456.7, v: -0.42 }, papeis } }); });
    } });
    await pg.evaluate(() => { location.hash = '#/investimentos'; });
    await pg.click('.inv-partes label:has(input[value=bolsa])');
    await pg.waitForSelector('.bol-lista');
    conferir(/Atualizado hoje às 09:50/.test(await texto(pg, '.bolsa [role=status]')), `${n}: hora da atualização`);
    const ibov = await pedido(pg, '[data-ibovespa]');
    conferir(ibov.symbols[0][0] === 'BMFBOVESPA:IBOV|1M' && ibov.colorTheme === (tema === 'escuro' ? 'dark' : 'light') && ibov.hideDateRanges, `${n}: gráfico do Ibovespa`);
    conferir(await pg.locator('.bol-ibov--fundo').count() === 0, `${n}: com o Ibovespa, sem BOVA11`);
    conferir(await pg.locator('.bol-lista li').count() === 5, `${n}: cinco mais negociados`);
    await semVazar(pg, '.investimentos', n);
    await print(pg, `${n}-1-vazia`, true);
    await pg.click('label:has(input[value=fii])');
    conferir((await textos(pg, '.bol-nome b'))[0] === 'FUND11' && await pg.locator('.bolsa').count() === 1, `${n}: fundos imobiliários`);
    // Busca, abre e acompanha
    await pg.fill('[name=papel]', 'exemplo de energia');
    conferir(await pg.locator('.bol-lista li').count() === 1, `${n}: busca pelo nome`);
    await pg.click('[data-papel=TEST4]'); await pg.waitForSelector('[data-acompanhar]'); await pg.waitForTimeout(400);
    const g = await pedido(pg, '[data-grafico]');
    conferir(g.symbols[0][0] === 'BMFBOVESPA:TEST4|1M' && g.chartOnly && g.chartType === 'area', `${n}: gráfico do papel`);
    // os cinco períodos chegam por trás; tocar num deles só troca o que está à vista, na hora
    await pg.waitForFunction(() => document.querySelectorAll('[data-grafico] .grafico__tela:not(.grafico__tela--espera) iframe').length === 5);
    const demora = await pg.evaluate(() => { const t = performance.now(); document.querySelector('[data-grafico] input[value="12M"]').click(); const p = JSON.parse(document.querySelector('[data-grafico] .grafico__tela--vista iframe').dataset.pedido); return { ms: performance.now() - t, qual: p.symbols[0][0], quadros: document.querySelectorAll('[data-grafico] iframe').length }; });
    conferir(demora.ms < 50 && demora.qual === 'BMFBOVESPA:TEST4|12M' && demora.quadros === 5, `${n}: troca de período na hora (${JSON.stringify(demora)})`);
    await semVazar(pg, '.folha', `${n} papel`);
    await print(pg, `${n}-2-papel`);
    await pg.click('[data-acompanhar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    await pg.fill('[name=papel]', 'nada disso');
    conferir(/Nada encontrado/.test(await texto(pg, '.bolsa')), `${n}: busca vazia`);
    await pg.fill('[name=papel]', '');
    conferir(/TEST4.*1\.234,56.*\+1,23%/.test(await texto(pg, '[data-meus]')), `${n}: acompanhando`);
    conferir((await pg.evaluate(() => JSON.stringify(window.__gravacoes))).includes('"acompanha":["TEST4"]'), `${n}: gravou na conta`);
    // Atualizar: hora nova; a mesma hora diz que já é a mais recente; caindo, mantém e avisa
    em = Date.parse('2026-12-21T10:00:00-03:00');
    await pg.click('[data-atualizar]');
    await pg.waitForFunction(() => /às 10:00/.test(document.querySelector('.bolsa [role=status]').textContent));
    await pg.click('[data-atualizar]'); await pg.waitForFunction(() => /já está com as mais recentes/.test(document.querySelector('#avisos')?.textContent || ''));
    cai = true;
    await pg.click('[data-atualizar]');
    await pg.waitForFunction(() => /Sem resposta agora. Cotações de hoje às 10:00/.test(document.querySelector('.bolsa [role=status]').textContent));
    conferir(/1\.234,56/.test(await texto(pg, '[data-meus]')), `${n}: sem resposta, mantém os preços`);
    conferir(vezes === 4, `${n}: consultas (${vezes})`);
    await semVazar(pg, '.investimentos', `${n} fim`);
    await pg.waitForTimeout(3800);
    await print(pg, `${n}-3-acompanhando`, true);
    // Estados Unidos: lista em dólar, busca, detalhe e acompanhar, sem misturar com a B3
    await pg.click('label:has(input[value=eua])');
    const lista = await pedido(pg, '[data-conhecidas]');
    conferir(lista.tipo === 'market-overview' && ['AAPL', 'MSFT', 'AMZN', 'TSLA'].every((c) => lista.tabs[0].symbols.some((x) => x.s === `NASDAQ:${c}`)), `${n}: mais conhecidas`);
    conferir(/Preços em dólar/.test(await texto(pg, '[data-destaques]')) && !/TEST4/.test(await texto(pg, '[data-meus]')), `${n}: dólar e lista própria`);
    await pg.fill('[name=papel]', 'tesla');
    await pg.click('[data-papel="NASDAQ:TSLA"]'); await pg.waitForSelector('[data-acompanhar]');
    const us = await pedido(pg, '[data-grafico]');
    conferir(us.symbols[0][0] === 'NASDAQ:TSLA|1M' && !us.chartOnly && /em dólar/.test(await texto(pg, '.folha')), `${n}: detalhe em dólar`);
    await pg.waitForTimeout(400); await semVazar(pg, '.folha', `${n} EUA papel`);
    await print(pg, `${n}-4-eua-papel`);
    await pg.click('[data-acompanhar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    // a lista inteira vem com o app: empresas menores e ETFs também aparecem
    await pg.fill('[name=papel]', 'hilton worldwide'); await pg.waitForSelector('[data-papel="NASDAQ:HLT"]');
    await pg.fill('[name=papel]', 'VOO'); conferir((await textos(pg, '.bol-nome b'))[0] === 'VOO', `${n}: ETF`);
    await pg.fill('[name=papel]', '');
    conferir(/TSLATesla/.test(await texto(pg, '[data-meus]')), `${n}: acompanha nos Estados Unidos`);
    await semVazar(pg, '.investimentos', `${n} EUA`);
    // trocar o tema redesenha o gráfico com as cores novas
    const outro = tema === 'escuro' ? 'light' : 'dark';
    await pg.evaluate((x) => { document.documentElement.dataset.tema = x; }, tema === 'escuro' ? 'claro' : 'escuro');
    await pg.waitForFunction((x) => JSON.parse(document.querySelector('[data-conhecidas] .grafico__tela--vista iframe')?.dataset.pedido || '{}').colorTheme === x, outro);
    await pg.click('label:has(input[value=b3])'); await pg.waitForSelector('[data-ibovespa]');
    conferir(!/TSLA/.test(await texto(pg, '[data-meus]')) && /TEST4/.test(await texto(pg, '[data-meus]')), `${n}: a B3 não mostra a ação de fora`);
    // Trocar de parte leva à calculadora e volta
    await pg.click('.inv-partes label:has(input[value=renda])'); await pg.waitForSelector('.inv-form');
    conferir(await pg.locator('.bolsa').count() === 0, `${n}: volta à renda fixa`);
    await ctx.close();
  }));
  // Se a TradingView não responde, entra o fundo que o acompanha, dito como fundo
  { // sem o ok, nada é pedido à TradingView; com um toque, os gráficos chegam
    let pedidos = 0;
    const { ctx, pg } = await abrir({ tema: 'claro', largura: 390, graficos: false, ignorar: /404/ }); // sem os logos dos papéis
    await ctx.route('https://s3.tradingview.com/**', (r) => { pedidos += 1; return r.fallback(); });
    await pg.evaluate(() => { location.hash = '#/investimentos'; });
    await pg.click('.inv-partes label:has(input[value=bolsa])'); await pg.waitForSelector('.grafico__ok button'); await pg.waitForTimeout(500);
    conferir(pedidos === 0, `a TradingView foi chamada sem o ok (${pedidos})`);
    await pg.click('.grafico__ok button'); await pg.waitForSelector('.grafico__tela iframe');
    conferir(pedidos > 0 && !await pg.$('.grafico__ok'), 'o gráfico não veio depois do ok');
    await ctx.close();
  }
  const { ctx, pg } = await abrir({ tema: 'claro', largura: 320, ignorar: /ERR_FAILED/, rotas: async (c) => {
    await taxasFalsas(c);
    await graficosFalsos(c, () => 'erro');
    await c.route('**/bolsa', (r) => r.fulfill({ json: { em: Date.parse('2026-12-21T09:50:00-03:00'), ibovespa: null, papeis } }));
  } });
  await pg.evaluate(() => { location.hash = '#/investimentos'; });
  await pg.click('.inv-partes label:has(input[value=bolsa])'); await pg.waitForSelector('.bol-ibov--fundo');
  const fundo = await texto(pg, '.bol-ibov');
  conferir(/BOVA11, fundo.*150,25.*−0,40%.*não os pontos/.test(fundo), `BOVA11 no lugar do Ibovespa (${fundo})`);
  await semVazar(pg, '.investimentos', 'BOVA11');
  await print(pg, 'bolsa-bova11');
  conferir(!await pg.locator('.bol-ibovespa').isVisible(), 'sem gráfico, sem cartão vazio');
  await pg.click('.bol-ibov--fundo'); await pg.waitForSelector('[data-acompanhar]');
  await pg.waitForSelector('[data-grafico] .grafico__falha');
  conferir(/gráfico não carregou/.test(await texto(pg, '[data-grafico]')), 'aviso de gráfico fora do ar');
  await ctx.close();
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
