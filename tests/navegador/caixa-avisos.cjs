// Arquivo 04, leva 2: aviso de contas, posso gastar, fôlego em meses, dia a dia
// à frente, assinaturas e o alerta de compra que aperta um mês.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, texto, semVazar, print, fecharFolha } = t;
  const dados = t.falso.replace("{ id: 8, descricao: 'Cinema'", "{ id: 90, descricao: 'Netflix', valor: '55.90', natureza: 'Despesa', categoria: 'Lazer', contaId: 'conta_1', isRecorrente: true, vencimentoOriginal: '22/09/2026', pagamentos: {}, reajuste: { de: '44.90', em: '11/2026' } },\n    { id: 8, descricao: 'Cinema'");
  for (const [tema, largura] of [['claro', 390], ['escuro', 390], ['claro', 320], ['claro', 1280]]) {
    const n = `${tema}-${largura}`;
    const { pg } = await t.abrir({ tema, largura, tela: 'inicio', dados });
    await pg.waitForSelector('.ini-olho');
    await print(pg, `${n}-1-carteira`, true);
    await semVazar(pg, '.inicio', `${n} carteira`);
    await pg.click('[data-partes]'); await pg.click('.folha [data-folego]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
    conferir(/Um mês custa/.test(await texto(pg, '.folha')), `${n}: fôlego sem explicação`);
    await print(pg, `${n}-2-folego`);
    await fecharFolha(pg);
    // a conta atrasada aparece no "Fique de olho"; marcada como paga, sai
    const antes = await pg.locator('.olho-fila .olho__etq--atraso').count();
    conferir(antes > 0, `${n}: conta atrasada fora do "Fique de olho"`);
    await pg.locator('.olho-fila .olho:has(.olho__etq--atraso)').first().click(); await pg.waitForSelector('.folha [data-pagar]'); await pg.waitForTimeout(450);
    await print(pg, `${n}-3-vencendo`);
    await pg.click('.folha [data-pagar]'); await pg.waitForTimeout(500);
    conferir(await pg.locator('.olho-fila .olho__etq--atraso').count() === antes - 1, `${n}: pagar não tirou o aviso`);
    await fecharFolha(pg);

    await pg.evaluate(() => { location.hash = '#/analise/frente'; }); await pg.waitForSelector('[data-meses]'); await pg.waitForTimeout(500);
    conferir(await pg.locator('.frente__mes[open]').count() === 1 && await pg.locator('.frente__mes[open] .frente__aperto').count() === 1, `${n}: o mês não abriu com o dia mais apertado`);
    // o aviso, a barra do mês e a linha marcada dizem o mesmo valor
    const [barra, marcado, aviso] = [await texto(pg, '.frente__mes[open] .frente__quanto'), await texto(pg, '.frente__mes[open] .frente__aperto .frente__v'), await texto(pg, '.frente__alerta, .frente__ok')];
    conferir(barra === marcado && aviso.includes(barra.replace(/^(Faltam|Sobram) /, '')), `${n}: números diferentes: ${barra} / ${marcado} / ${aviso}`);
    await print(pg, `${n}-4-frente`, true);
    await semVazar(pg, '.analise', `${n} à frente`);
    await pg.locator('.frente__mes:not([open]) summary').first().click(); await pg.waitForTimeout(300);
    conferir(await pg.locator('.frente__mes[open]').count() === 1, `${n}: dois meses abertos`);
    if (largura < 1000) {
      const some = () => pg.evaluate(() => getComputedStyle(document.querySelector('.voltar-tela__b')).opacity);
      await pg.evaluate(() => scrollTo(0, 0)); await pg.mouse.move(150, 400);
      await pg.mouse.wheel(0, 250); await pg.waitForTimeout(400); conferir(await some() === '0', `${n}: o voltar cobre a lista ao descer`);
      await pg.mouse.wheel(0, -60); await pg.waitForTimeout(400); conferir(await some() === '1', `${n}: o voltar não voltou`);
    }

    await pg.evaluate(() => { location.hash = '#/assinaturas'; }); await pg.waitForSelector('.assinaturas'); await pg.waitForTimeout(500);
    conferir(/Netflix/.test(await texto(pg, '.assinaturas')) && /Subiu/.test(await texto(pg, '.assinaturas')), `${n}: assinatura não apareceu`);
    await print(pg, `${n}-5-assinaturas`, true);
    await semVazar(pg, '.assinaturas', `${n} assinaturas`);

    await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForTimeout(500);
    await pg.locator('.barra-telas__novo, [data-novo-global]').locator('visible=true').first().click();
    await pg.waitForSelector('form[data-form="lancamento"]'); await pg.waitForTimeout(400);
    await pg.fill('[name="descricao"]', 'Geladeira');
    await pg.fill('[name="valor"]', '9000000');
    await pg.selectOption('[name="categoria"]', 'Casa'); await t.comoPagou(pg);
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(700);
    conferir(/passa a faltar/.test(await texto(pg, '.folha')), `${n}: não avisou que o mês quebra`);
    await print(pg, `${n}-6-aperta`);
    await pg.close();
  }
  await t.terminar();
})();
