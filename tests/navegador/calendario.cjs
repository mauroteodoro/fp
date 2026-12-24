// Calendário e calculadora de investimentos com o Firebase falso. O Banco Central
// é respondido pelo próprio teste (valores inventados só para o teste).
// Uso: node tests/navegador/calendario.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

const FALSAS = { 432: '10.00', 4389: '9.90', 13522: '4.00', 195: '0.6000' };
const bcb = (ok) => (ctx) => ctx.route('https://api.bcb.gov.br/**', (r) => {
  if (!ok) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
  const n = r.request().url().match(/sgs\.(\d+)/)[1];
  return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([{ data: '21/12/2026', valor: FALSAS[n] }]) });
});

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, fecharFolha, print, terminar } = t;
  await Promise.all([['claro', 390], ['escuro', 360], ['claro', 320]].map(async ([tema, largura]) => {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, rotas: bcb(true) });
    await pg.click('[data-mais]'); await pg.waitForSelector('.mais'); await pg.waitForTimeout(300);
    await print(pg, `${n}-0-mais`);
    await pg.click('[data-ir="calendario"]'); await pg.waitForSelector('.cal-grade'); await pg.waitForTimeout(500);
    conferir(await pg.locator('.cal-dia').count() === 31, `${n}: 31 dias`);
    conferir(await pg.locator('.cal-bolha').count() > 0, `${n}: há bolhas nos dias`);
    await semVazar(pg, '.calendario', `${n} mês`);
    const fora = await pg.$$eval('.cal-bolha', (els) => els.filter((e) => { const b = e.getBoundingClientRect(), c = e.parentElement.getBoundingClientRect(); return b.width > c.width || Math.abs(b.width - b.height) > 0.5 || Math.abs((b.left + b.width / 2) - (c.left + c.width / 2)) > 0.6; }).length);
    conferir(!fora, `${n}: bolha torta ou maior que o dia (${fora})`);
    // Escondendo os valores, nenhum tamanho ou cor entrega quanto foi
    await pg.evaluate(() => document.documentElement.classList.add('ocultar-valores'));
    const jeitos = await pg.$$eval('.cal-bolha:not(.cal-bolha--prog)', (els) => new Set(els.map((e) => `${Math.round(e.getBoundingClientRect().width)} ${getComputedStyle(e).backgroundColor}`)).size);
    conferir(jeitos === 1, `${n}: valores escondidos, bolhas iguais (${jeitos})`);
    await pg.evaluate(() => document.documentElement.classList.remove('ocultar-valores'));
    await print(pg, `${n}-1-mes`, true);
    const dia = await pg.$eval('.cal-dia:has(.cal-bolha)', (e) => e.dataset.dia);
    await pg.click(`[data-dia="${dia}"]`);
    conferir(await pg.locator('.cal-doDia .ext-linha').count() > 0, `${n}: lista do dia`);
    await pg.click('.cal-doDia .ext-linha >> nth=0'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
    await fecharFolha(pg);
    await pg.click('[data-lancar]'); await pg.waitForSelector('.folha input[name=vencimento]'); await pg.waitForTimeout(300);
    const venc = await pg.inputValue('.folha input[name=vencimento]');
    conferir(venc === `2026-12-${String(dia).padStart(2, '0')}`, `${n}: lança no dia escolhido (${venc})`);
    await fecharFolha(pg);
    await pg.click('.calendario [data-mes="1"]'); await pg.waitForTimeout(300);
    conferir(/Janeiro 2027/.test(await texto(pg, '.cal-titulo')), `${n}: mês seguinte`);
    // Nenhum nome de mês encosta nas setas
    for (let i = 0; i < 12; i++) {
      const [sobra, nome] = await pg.$eval('.cal-titulo', (e) => [e.clientWidth - e.scrollWidth, e.textContent]);
      conferir(sobra >= 0, `${n}: título cortado (${nome})`);
      await pg.click('.calendario [data-mes="1"]');
    }
    await pg.click('.calendario [data-mes="hoje"]');
    await pg.click('.cal-vista label:has(input[value=ano])'); await pg.waitForSelector('.cal-ano');
    await semVazar(pg, '.calendario', `${n} ano`);
    await print(pg, `${n}-2-ano`, true);
    await pg.click('[data-ver-mes="0"]'); await pg.waitForSelector('.cal-grade');
    conferir(/Janeiro 2026/.test(await texto(pg, '.cal-titulo')), `${n}: do ano para o mês`);

    await pg.evaluate(() => { location.hash = '#/investimentos'; }); await pg.waitForSelector('.inv-lista');
    const quadro = await texto(pg, '.inv-taxas');
    conferir(/10,00%/.test(quadro) && /9,90%/.test(quadro) && /0,6000%/.test(quadro), `${n}: taxas do BC (${quadro})`);
    conferir(await pg.locator('.inv-lista li').count() === 4, `${n}: quatro comparações`);
    await pg.click('[data-prazo="60"]');
    conferir(await pg.inputValue('[name=meses]') === '60', `${n}: prazo pelo atalho`);
    await pg.click('.inv-ajustes summary');
    await pg.fill('[name=ipcaMais]', '7');
    conferir(await pg.locator('.inv-lista li').count() === 5, `${n}: IPCA+ entrou`);
    await semVazar(pg, '.investimentos', `${n} investimentos`);
    await print(pg, `${n}-3-investimentos`, true);
    await ctx.close();
  }));
  // Banco Central fora do ar: avisa e deixa digitar
  const { ctx, pg } = await abrir({ tela: 'investimentos', rotas: bcb(false), entrar: true });
  await pg.evaluate(() => { location.hash = '#/investimentos'; });
  await pg.waitForFunction(() => /Sem resposta/.test(document.querySelector('.inv-taxas__topo')?.textContent || ''));
  await pg.click('.inv-ajustes summary');
  await pg.fill('[name=taxa-selic]', '10');
  conferir(await pg.locator('.inv-lista li').count() === 1, 'sem rede: compara com a taxa digitada');
  await print(pg, 'sem-rede', true);
  await ctx.close();
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
