// Calendário e calculadora de investimentos com o Firebase falso. O Banco Central
// é respondido por taxas-falsas.cjs.
// Uso: node tests/navegador/calendario.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');
const { taxasFalsas } = require('./taxas-falsas.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, fecharFolha, print, terminar } = t;
  await Promise.all([['claro', 390], ['escuro', 360], ['claro', 320]].map(async ([tema, largura]) => {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura });
    await pg.click('[data-mais]'); await pg.waitForSelector('.mais'); await pg.waitForTimeout(300);
    await print(pg, `${n}-0-mais`);
    await pg.click('[data-ir="calendario"]'); await pg.waitForSelector('.cal-fita'); await pg.waitForTimeout(500);
    conferir(await pg.locator('.cal-dia').count() === 31, `${n}: 31 dias`);
    conferir(await pg.locator('.cal-dia__marcas i').count() > 0, `${n}: há marcas nos dias`);
    const semana = () => pg.evaluate(() => { const f = document.querySelector('.cal-fita').getBoundingClientRect(); return [...document.querySelectorAll('.cal-dia')].filter((e) => { const r = e.getBoundingClientRect(); return r.left >= f.left - 1 && r.right <= f.right + 1; }).map((e) => Number(e.dataset.dia)); });
    conferir(String(await semana()) === '20,21,22,23,24,25,26', `${n}: a fita abre na semana de hoje (${await semana()})`);
    // Escondendo os valores, a cor da marca não entrega se entrou ou saiu
    await pg.evaluate(() => document.documentElement.classList.add('ocultar-valores'));
    const jeitos = await pg.$$eval('.cal-dia__marcas i', (els) => new Set(els.map((e) => getComputedStyle(e).backgroundColor)).size);
    conferir(jeitos === 1, `${n}: valores escondidos, marcas iguais (${jeitos})`);
    await pg.evaluate(() => document.documentElement.classList.remove('ocultar-valores'));
    await semVazar(pg, '.cal-agenda', `${n} mês`);
    await print(pg, `${n}-1-mes`, true);
    const dia = await pg.$eval('.cal-dia:has(.cal-dia__marcas i)', (e) => e.dataset.dia);
    await pg.$eval('.cal-fita__dias', (e) => e.scrollTo({ left: 0, behavior: 'instant' }));
    await pg.click(`[data-dia="${dia}"]`); await pg.waitForTimeout(900);
    const [altoDia, pe] = await pg.evaluate((d) => [document.querySelector(`[data-secao="${d}"]`).getBoundingClientRect().top, document.querySelector('.cal-fita').getBoundingClientRect().bottom], dia);
    conferir(altoDia >= pe - 1 && altoDia < pe + 40, `${n}: o dia tocado para logo abaixo da fita (${altoDia} / ${pe})`);
    await print(pg, `${n}-1-dia`);
    // Rolando, a fita acompanha o dia
    await pg.mouse.move(150, 500); await pg.mouse.wheel(0, 500); await pg.waitForTimeout(900);
    conferir(await pg.$eval('.cal-dia[aria-pressed="true"]', (e) => e.dataset.dia) !== dia, `${n}: a fita acompanha a rolagem`);
    await pg.click('[data-passado]'); await pg.waitForTimeout(200);
    await pg.$eval('.cal-fita__dias', (e) => e.scrollTo({ left: 0, behavior: 'instant' }));
    await pg.click(`[data-dia="${dia}"]`); await pg.waitForTimeout(900);
    conferir(await pg.locator(`[data-secao="${dia}"] .cal-linha`).count() > 0, `${n}: lista do dia`);
    await pg.click(`[data-secao="${dia}"] .cal-linha >> nth=0`); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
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
    await pg.click('[data-ver-mes="0"]'); await pg.waitForSelector('.cal-fita');
    conferir(/Janeiro 2026/.test(await texto(pg, '.cal-titulo')), `${n}: do ano para o mês`);

    await pg.evaluate(() => { location.hash = '#/investimentos'; }); await pg.waitForSelector('.inv-vazio');
    await print(pg, `${n}-3-investimentos-vazio`, true);
    await pg.fill('[name=inicial]', '100000'); await pg.waitForSelector('.inv-lista');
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
    // A simulação passa por outra tela e pela recarga (o app se atualizando)…
    const simulacao = (p) => p.$$eval('[name=inicial],[name=meses],[name=ipcaMais]', (els) => els.map((e) => e.value).join('|'));
    const feita = await simulacao(pg);
    await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForSelector('.investimentos', { state: 'detached' });
    await pg.evaluate(() => { location.hash = '#/investimentos'; }); await pg.waitForSelector('.inv-lista');
    conferir(feita === '1.000,00|60|7' && await simulacao(pg) === feita, `${n}: a simulação ficou ao trocar de tela (${feita} / ${await simulacao(pg)})`);
    const entrarDeNovo = async (p) => {
      await p.waitForSelector('.login, .barra-telas');
      if (await p.locator('.login').count()) {
        await p.click('[data-email]'); await p.fill('input[name=email]', 'mauro@exemplo.com'); await p.fill('input[name=senha]', 'certa');
        await p.click('.login [type=submit]');
      }
      await p.waitForSelector('.barra-telas');
      await p.evaluate(() => { location.hash = '#/investimentos'; }); await p.waitForSelector('.investimentos');
    };
    await pg.reload(); await entrarDeNovo(pg);
    conferir(await simulacao(pg) === feita, `${n}: a simulação ficou na recarga (${await simulacao(pg)})`);
    // …mas some quando o app é fechado e aberto de novo, mesmo a guardada pela versão antiga
    const endereco = pg.url();
    await pg.evaluate(() => localStorage.setItem('norte:investir', '{"inicial":5000,"meses":24}'));
    const outra = await ctx.newPage(); await pg.close();
    await outra.goto(endereco); await entrarDeNovo(outra);
    conferir(await simulacao(outra) === '|12|' && await outra.locator('.inv-vazio').count() === 1, `${n}: fechou e abriu, zerou (${await simulacao(outra)})`);
    await ctx.close();
  }));
  // Banco Central fora do ar na primeira vez: avisa, deixa digitar e tenta de novo sozinho
  let modo = 'erro'; let consultas = 0;
  const { ctx, pg } = await abrir({ rotas: (c) => taxasFalsas(c, () => { consultas += 1; return modo; }) });
  await pg.evaluate(() => { location.hash = '#/investimentos'; });
  const situacao = (re) => pg.waitForFunction((r) => new RegExp(r).test(document.querySelector('.inv-taxas__topo')?.textContent || ''), re.source, { timeout: 15000 });
  await situacao(/sem resposta\. O app vai tentar de novo sozinho\.$/);
  conferir(consultas === 20, `cinco tentativas por taxa (${consultas})`);
  conferir(await pg.locator('[data-atualizar]').count() === 0, 'sem botão Atualizar');
  await pg.fill('[name=inicial]', '100000');
  await pg.click('.inv-ajustes summary');
  await pg.fill('[name=taxa-selic]', '10');
  conferir(await pg.locator('.inv-lista li').count() === 1, 'sem rede: compara com a taxa digitada');
  await print(pg, 'sem-rede', true);
  await pg.fill('[name=taxa-selic]', '');
  // meio minuto depois ele volta, mas sem o IPCA: diz o que faltou e não diz "Atualizado"
  modo = ['13522'];
  await pg.clock.fastForward(31000);
  await situacao(/sem resposta para IPCA\./);
  conferir(/10,00%/.test(await texto(pg, '.inv-taxas')), 'as taxas que responderam aparecem');
  modo = 'ok';
  await pg.clock.fastForward(61000);
  await situacao(/Consultando/);
  const comecou = Date.now();
  await situacao(/^Banco Central\. Atualizado hoje às \d\d:\d\d$/);
  conferir(Date.now() - comecou > 1200, `o aviso dá tempo de ler (${Date.now() - comecou} ms)`);
  await print(pg, 'atualizado', true);
  // voltar logo não consulta; no dia seguinte, sim
  const voltar = () => pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  consultas = 0;
  await voltar(); await pg.waitForTimeout(300);
  conferir(consultas === 0, `voltar em seguida não consulta (${consultas})`);
  modo = 'erro';
  await pg.clock.setSystemTime(new Date(2026, 11, 22, 8, 0));
  await voltar();
  await situacao(/sem resposta\. .*Última atualização: 21\/12\/2026 às \d\d:\d\d\.$/);
  conferir(consultas === 20, `no dia seguinte consulta (${consultas})`);
  await print(pg, 'falhou-no-dia-seguinte', true);
  await ctx.close();
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
