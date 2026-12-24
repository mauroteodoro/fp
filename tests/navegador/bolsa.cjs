// A bolsa em Investimentos, com o servidor respondido pelo teste (papéis e valores inventados).
// Uso: node tests/navegador/bolsa.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');
const { taxasFalsas } = require('./taxas-falsas.cjs');

const papeis = [
  { c: 'TEST4', n: 'Companhia Exemplo de Energia e Saneamento do Estado S.A.', t: 'acao', p: 1234.56, v: 1.23 }, { c: 'ABCD3', n: 'Abecê Alimentos', t: 'acao', p: 9.9, v: -2.5 },
  ...['EFGH3', 'IJKL4', 'MNOP3', 'QRST3'].map((c, i) => ({ c, n: `Empresa ${i + 1}`, t: 'acao', p: 10 + i, v: 0 })),
  { c: 'BOVA11', n: 'Ishares Ibovespa', t: 'etf', p: 150.25, v: -0.4 },
  { c: 'FUND11', n: 'Fundo Exemplo FII', t: 'fii', p: 98.7, v: null },
];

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
    conferir(/123\.457.*−0,42%/.test(await texto(pg, '.bol-ibov')), `${n}: Ibovespa (${await texto(pg, '.bol-ibov')})`);
    conferir(await pg.locator('.bol-lista li').count() === 5, `${n}: cinco mais negociados`);
    await semVazar(pg, '.investimentos', n);
    await print(pg, `${n}-1-vazia`, true);
    await pg.click('label:has(input[value=fii])');
    conferir((await textos(pg, '.bol-lista b'))[0] === 'FUND11' && await pg.locator('.bolsa').count() === 1, `${n}: fundos imobiliários`);
    // Busca, abre e acompanha
    await pg.fill('[name=papel]', 'exemplo de energia');
    conferir(await pg.locator('.bol-lista li').count() === 1, `${n}: busca pelo nome`);
    await pg.click('[data-papel=TEST4]'); await pg.waitForSelector('[data-acompanhar]'); await pg.waitForTimeout(400);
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
    // Trocar de parte leva à calculadora e volta
    await pg.click('.inv-partes label:has(input[value=renda])'); await pg.waitForSelector('.inv-form');
    conferir(await pg.locator('.bolsa').count() === 0, `${n}: volta à renda fixa`);
    await ctx.close();
  }));
  // Sem os pontos do Ibovespa, entra o fundo que o acompanha, dito como fundo
  const { ctx, pg } = await abrir({ tema: 'claro', largura: 320, rotas: async (c) => {
    await taxasFalsas(c);
    await c.route('**/bolsa', (r) => r.fulfill({ json: { em: Date.parse('2026-12-21T09:50:00-03:00'), ibovespa: null, papeis } }));
  } });
  await pg.evaluate(() => { location.hash = '#/investimentos'; });
  await pg.click('.inv-partes label:has(input[value=bolsa])'); await pg.waitForSelector('.bol-ibov--fundo');
  const fundo = await texto(pg, '.bol-ibov');
  conferir(/BOVA11, fundo.*150,25.*−0,40%.*não os pontos/.test(fundo), `BOVA11 no lugar do Ibovespa (${fundo})`);
  await semVazar(pg, '.investimentos', 'BOVA11');
  await print(pg, 'bolsa-bova11');
  await pg.click('.bol-ibov--fundo'); await pg.waitForSelector('[data-acompanhar]');
  await ctx.close();
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
