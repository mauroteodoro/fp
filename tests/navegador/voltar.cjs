// Os dois jeitos de ver os gastos na Carteira (cada um abre a sua tela) e a seta de
// voltar: nas telas abertas de dentro de outra e nas janelas com mais de um passo.
// Firebase falso; data fixa: 21/12/2026.
// Uso: node tests/navegador/voltar.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, fecharFolha, print, terminar, falso } = t;
  // um gasto que ainda vai vencer: é a diferença entre os dois cartões
  const marca = "{ id: 12, descricao: 'Uber'";
  const extra = (id, d, v, venc) => `{ id: ${id}, descricao: '${d}', valor: '${v}', natureza: 'Despesa', categoria: 'Lazer', contaId: 'conta_2', pago: false, vencimento: '${venc}' },`;
  conferir(falso.includes(marca), 'os dados falsos mudaram');
  const dados = falso.replace(marca, `${extra(90, 'Presente', '30.00', '28/12/2026')}${extra(91, 'Show', '2500.00', '12/11/2026')}${marca}`);
  const seta = (pg) => pg.locator('.voltar-tela [data-voltar-tela]').count();
  const setaFolha = (pg) => pg.locator('.folha [data-folha-voltar]').count();
  const titulo = (pg) => texto(pg, '.extrato__titulo');
  const espera = (pg) => pg.waitForTimeout(350);
  const voltarFolha = async (pg) => { await pg.click('.folha .folha__topo [data-folha-voltar]'); await espera(pg); };

  async function cartoesDeGastos(tema, largura) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, dados });
    conferir(/R\$ 30,00 ainda a vencer/.test(await texto(pg, '.ini-gastos')), `${n}: falta explicar os R$ 30`);
    const cor = (sel) => pg.$$eval(sel, (els) => els.slice(0, 3).map((e) => getComputedStyle(e).backgroundColor));
    const nomes = (sel) => pg.$$eval(sel, (els) => els.slice(0, 3).map((e) => e.textContent.trim()));
    const barra = await cor('.ini-fatias i'), legenda = await nomes('.ini-legenda > span > span:not(.valor)');
    conferir(await pg.isVisible('.ini-gastos') && !(await pg.isVisible('.ini-linha-mes')), `${n}: um cartão de gastos por vez`);
    const linha = await texto(pg, '.ini-linha-mes');
    conferir(/a (mais|menos) que em novembro/.test(linha) && /novembro até o dia 21/.test(linha), `${n}: comparação (${linha})`);
    conferir(await pg.locator('.ini-grafico__antes').count() === 1, `${n}: linha tracejada`);
    await semVazar(pg, '.inicio', `${n} carteira`);
    await pg.$eval('.ini-gastos', (e) => e.scrollIntoView({ block: 'center' })); await espera(pg);
    await print(pg, `${n}-1-cartoes`);
    conferir(await seta(pg) === 0, `${n}: a Carteira não tem seta`);

    await pg.click('[data-visao=ritmo]'); await espera(pg);
    conferir(!(await pg.isVisible('.ini-gastos')) && await pg.isVisible('.ini-linha-mes'), `${n}: trocou para o ritmo`);
    await print(pg, `${n}-1-ritmo`);
    await pg.click('.ini-linha-mes'); await pg.waitForSelector('.ritmo'); await espera(pg);
    conferir(await titulo(pg) === 'Dia a dia' && await seta(pg) === 1, `${n}: dia a dia com seta`);
    conferir(/fecha em/.test(await texto(pg, '.ritmo__nota')), `${n}: total com o que vai vencer`);
    await semVazar(pg, '.ritmo', `${n} dia a dia`);
    await print(pg, `${n}-2-dia-a-dia`, true);
    await pg.click('.ritmo [data-abrir]'); await pg.waitForSelector('.folha'); await espera(pg);
    conferir(await setaFolha(pg) === 0, `${n}: primeira janela sem seta`);
    await pg.click('.folha [data-editar]'); await pg.waitForSelector('.folha input[name=vencimento]'); await espera(pg);
    await print(pg, `${n}-3-editar`);
    await voltarFolha(pg);
    conferir(await pg.locator('.folha [data-editar]').count() === 1 && await setaFolha(pg) === 0, `${n}: da edição volta ao detalhe`);
    await pg.click('.folha [data-apagar]'); await voltarFolha(pg);
    conferir(await pg.locator('.folha [data-editar]').count() === 1, `${n}: de apagar volta ao detalhe`);
    await fecharFolha(pg);
    await pg.click('[data-voltar-tela]'); await pg.waitForSelector('.ini-linha-mes'); await espera(pg); // volta como estava
    await pg.click('[data-visao=onde]'); await espera(pg);
    await pg.click('.ini-gastos'); await pg.waitForSelector('.analise'); await espera(pg);
    conferir(await titulo(pg) === 'Análise' && await seta(pg) === 1, `${n}: categorias com seta`);
    conferir(barra.length === 3 && String(barra) === String(await cor('.ana-cat__barra i')), `${n}: a barra da Carteira tem as cores da Análise (${barra})`);
    conferir(String(legenda) === String(await nomes('.ana-cat__linha b')), `${n}: a legenda segue a Análise (${legenda})`);
    await print(pg, `${n}-4-categorias`);
    conferir(/R\$ 30,00 ainda a vencer/.test(await texto(pg, '.ana-por-vir')), `${n}: a Análise explica os R$ 30`);
    await pg.click('.ana-por-vir'); await pg.waitForSelector('.ritmo'); await espera(pg);
    conferir(/Ainda vão vencer.*Presente/.test(await texto(pg, '.ritmo')), `${n}: mostra qual gasto vai vencer`);
    await pg.click('[data-voltar-tela]'); await pg.waitForSelector('.analise'); await espera(pg);
    await pg.click('[data-voltar-tela]'); await pg.waitForSelector('.ini-gastos');
    await pg.click('.barra-telas [data-mais]'); await pg.click('.mais [data-ir=analise]'); await pg.waitForSelector('.analise'); await espera(pg);
    conferir(await seta(pg) === 1, `${n}: a Análise abre por Mais, com seta`);
    await pg.click('.barra-telas a[href="#/salario"]'); await espera(pg);
    conferir(await seta(pg) === 0, `${n}: pela barra, sem seta`);
    await ctx.close();
  }

  async function janelas(tema, largura) {
    const n = `janelas ${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, dados });
    // banco → conta → atualizar saldo → conta → banco
    await pg.click('[data-banco=itau]'); await pg.waitForSelector('.folha'); await espera(pg);
    await pg.click('.folha [data-conta=conta_1]'); await espera(pg);
    conferir(await setaFolha(pg) === 1, `${n}: conta com seta`);
    await print(pg, `${tema}-${largura}-5-conta`);
    await pg.click('.folha [data-atualizar]'); await espera(pg);
    await voltarFolha(pg);
    conferir(await pg.locator('.folha [data-atualizar]').count() === 1, `${n}: volta à conta`);
    // conta → cartão novo (outra janela) → conta → banco
    if (await pg.locator('.folha [data-novo-cartao]').count()) {
      await pg.click('.folha [data-novo-cartao]'); await pg.waitForSelector('[data-form-folha=cartao]'); await espera(pg);
      await print(pg, `${tema}-${largura}-6-cartao`);
      await voltarFolha(pg);
      conferir(await pg.locator('.folha [data-atualizar]').count() === 1 && await pg.locator('.folha-fundo').count() === 1, `${n}: do cartão volta à conta`);
    } else conferir(false, `${n}: sem botão de cartão na conta`);
    await voltarFolha(pg);
    conferir(await pg.locator('.folha [data-conta=conta_1]').count() === 1 && await setaFolha(pg) === 0, `${n}: volta ao banco`);
    // o X fecha tudo e a tela volta a rolar
    await pg.click('.folha [data-conta=conta_1]'); await pg.click('.folha [data-novo-cartao]'); await pg.waitForSelector('[data-form-folha=cartao]'); await espera(pg);
    await pg.click('.folha [data-fechar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    conferir(!(await pg.evaluate(() => document.documentElement.classList.contains('com-folha'))), `${n}: X fecha tudo`);
    await pg.click('[data-banco=itau]'); await pg.waitForSelector('.folha'); await espera(pg);
    conferir(await setaFolha(pg) === 0, `${n}: reabre do começo`);
    await fecharFolha(pg);
    // próximos meses → mês → próximos meses; do mês ao extrato, com seta
    await pg.click('[data-meses]'); await pg.click('.folha [data-todos-meses]'); await espera(pg);
    conferir(await setaFolha(pg) === 0, `${n}: ver todos não é um passo`);
    await pg.click('.folha [data-mes-proj] >> nth=1'); await espera(pg);
    await voltarFolha(pg);
    await pg.click('.folha [data-mes-proj] >> nth=1'); await espera(pg);
    await pg.click('.folha [data-ver-extrato]'); await pg.waitForSelector('.extrato-raiz'); await espera(pg);
    conferir(await seta(pg) === 1, `${n}: extrato aberto pela Carteira com seta`);
    await print(pg, `${tema}-${largura}-7-extrato`);
    await pg.click('[data-voltar-tela]'); await pg.waitForSelector('.ini-gastos');
    // metas: detalhe → editar → detalhe
    await pg.evaluate(() => { location.hash = '#/metas'; }); await pg.waitForSelector('[data-meta]');
    await pg.click('[data-meta]'); await pg.click('.folha [data-editar-meta]'); await espera(pg);
    await voltarFolha(pg);
    conferir(await pg.locator('.folha [data-editar-meta]').count() === 1, `${n}: meta volta ao detalhe`);
    await fecharFolha(pg);
    // salário: linha → outro valor → linha
    await pg.click('.barra-telas a[href="#/salario"]'); await pg.waitForSelector('[data-cai]'); await espera(pg);
    conferir(await seta(pg) === 0, `${n}: salário pela barra, sem seta`);
    await pg.click('[data-cai=salario]'); await pg.click('.folha [data-trocar]'); await pg.waitForSelector('[data-form-folha=trocar]'); await espera(pg);
    await voltarFolha(pg);
    conferir(await pg.locator('.folha [data-trocar]').count() === 1, `${n}: salário volta à conta`);
    await fecharFolha(pg);
    // mais → assistente → mais
    await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); await pg.waitForSelector('.as'); await espera(pg);
    await print(pg, `${tema}-${largura}-8-assistente`);
    await voltarFolha(pg);
    conferir(await pg.locator('.folha .mais').count() === 1, `${n}: do assistente volta a Mais`);
    await fecharFolha(pg);
    // passo a passo do Perfil: a seta volta um passo
    await pg.evaluate(() => { location.hash = '#/perfil/guia'; }); await pg.waitForSelector('[data-form-folha=regime]'); await espera(pg);
    conferir(await setaFolha(pg) === 0, `${n}: primeiro passo sem seta`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('[data-form-folha=salario]'); await espera(pg);
    await print(pg, `${tema}-${largura}-9-guia`);
    await voltarFolha(pg);
    conferir(await pg.locator('[data-form-folha=regime]').count() === 1 && await setaFolha(pg) === 0, `${n}: volta um passo`);
    await ctx.close();
  }

  await Promise.all([cartoesDeGastos('escuro', 390), cartoesDeGastos('claro', 320), janelas('claro', 390), janelas('escuro', 320)]);
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
