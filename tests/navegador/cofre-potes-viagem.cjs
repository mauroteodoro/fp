// Arquivo 04, leva 3: qual cartão, documentos, potes, modo viagem, PJ, Mais e a lupa.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, texto, semVazar, print, fecharFolha } = t;
  const dados = t.falso.replace("{ id: 8, descricao: 'Cinema'", "{ id: 91, descricao: 'Geladeira', valor: '2400.00', natureza: 'Despesa', categoria: 'Casa', contaId: 'conta_1', dataLancamento: '10/12/2026', vencimento: '10/12/2026', pago: true, anexo: 'https://exemplo.invalid/g.jpg', anexos: [{ url: 'https://exemplo.invalid/g.jpg', nome: 'garantia geladeira.jpg', tipo: 'imagem' }, { url: 'https://exemplo.invalid/n.pdf', nome: 'nota fiscal.pdf', tipo: 'pdf' }] },\n    { id: 8, descricao: 'Cinema'");
  const cartao = (id, contaId, final, limite) => ({ id, tipo: 'credito', contaId, estilo: '', final, apelido: '', nome: '', bandeira: 'visa', cor: 'grafite', fechamento: 15, vencimento: 22, limite });
  const comCartoes = dados.replace('reservaPessoal: { valor: 400 },', `reservaPessoal: { valor: 400 }, cartoes: ${JSON.stringify([cartao('k1', 'conta_2', '1234', 3000), cartao('k2', 'conta_1', '5678', 200)])},`);
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 390, 844], ['claro', 320, 568], ['escuro', 1280, 800]]) {
    const n = `${tema}-${largura}`;
    const { pg } = await t.abrir({ tema, largura, altura, tela: 'inicio', dados: comCartoes });
    const ir = async (hash, sel) => { await pg.evaluate((h) => { location.hash = h; }, hash); await pg.waitForSelector(sel); await pg.waitForTimeout(500); };
    if (largura < 1024) {
      await pg.click('.barra-telas [data-mais]'); await pg.waitForSelector('.mais-fila'); await pg.waitForTimeout(600);
      await semVazar(pg, '.mais__item', `${n} mais`);
      await print(pg, `${n}-1-mais`);
      await fecharFolha(pg);
    }

    await ir('#/documentos', '.documentos');
    conferir(/Geladeira/.test(await texto(pg, '.documentos')), `${n}: documentos sem os anexos`);
    await pg.click('[data-tipo-doc="garantia"]');
    conferir(await pg.locator('.docs li').count() === 1, `${n}: filtro de garantia`);
    await semVazar(pg, '.documentos', `${n} documentos`);
    await print(pg, `${n}-2-documentos`, true);

    await ir('#/potes', '.potes');
    await pg.locator('[data-potes-editar]').evaluate((b) => b.scrollIntoView({ block: 'center' }));
    await pg.click('[data-potes-editar]'); await pg.waitForSelector('.folha form');
    await pg.fill('.folha [name="lazer"]', '50'); await pg.click('.folha [type=submit]'); await pg.waitForTimeout(300);
    conferir(await pg.locator('.folha form').count() === 1, `${n}: aceitou potes que não somam 100`);
    await pg.fill('.folha [name="lazer"]', '10'); await pg.click('.folha [type=submit]'); await pg.waitForTimeout(900);
    conferir(/Entrada de/.test(await texto(pg, '.potes')), `${n}: potes não ativaram`);
    await pg.waitForTimeout(1200);
    await semVazar(pg, '.potes', `${n} potes`);
    await print(pg, `${n}-3-potes`, true);

    await ir('#/viagem', '.viagem');
    await pg.click('[data-nova-viagem]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
    await pg.fill('.folha [name="nome"]', 'Santiago');
    await pg.fill('.folha [name="inicio"]', '2026-12-20'); await pg.fill('.folha [name="fim"]', '2026-12-27');
    await pg.fill('.folha [name="orcamento"]', '300000');
    await pg.selectOption('.folha [name="moeda"]', 'USD'); await pg.fill('.folha [name="cotacao"]', '5,40');
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(900);
    await pg.click('[data-gasto-viagem]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
    await pg.fill('.folha [name="valor"]', '20'); await pg.fill('.folha [name="descricao"]', 'Almoço');
    conferir(/108,00/.test(await texto(pg, '.folha')), `${n}: conversão da moeda`);
    await pg.selectOption('.folha [name=tipo]', { index: 1 }); await pg.selectOption('.folha [name=conta]', { index: 1 }); await pg.click('.folha [type=submit]'); await pg.waitForTimeout(900);
    conferir(/Almoço/.test(await texto(pg, '.viagem')) && /por dia/.test(await texto(pg, '.viagem')), `${n}: gasto da viagem não apareceu`);
    await semVazar(pg, '.viagem', `${n} viagem`);
    await print(pg, `${n}-4-viagem`, true);
    await pg.click('[data-juntar]'); await pg.waitForSelector('[data-juntar-id]'); await pg.waitForTimeout(400);
    await pg.locator('[data-juntar-id]').first().click(); await pg.waitForTimeout(500);
    await fecharFolha(pg);

    await ir('#/cartoes', '.cartoes');
    if (await pg.locator('[data-qual]').count()) {
      await pg.click('[data-qual]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
      await pg.fill('.folha [data-moeda]', '30000'); await pg.waitForTimeout(400);
      await semVazar(pg, '.folha', `${n} qual cartão`);
      await print(pg, `${n}-5-qualcartao`);
      await fecharFolha(pg);
    } else conferir(false, `${n}: sem o botão Qual cartão`);

    await ir('#/inicio', '.inicio');
    await pg.locator('[data-buscar]').locator('visible=true').first().click();
    await pg.waitForSelector('.folha input'); await pg.fill('.folha input', 'viag'); await pg.waitForTimeout(400);
    conferir(/^Viagem/.test((await texto(pg, '.busca__telas li:first-child')).trim()), `${n}: a lupa não pôs Viagem e rateio em cima`);
    await print(pg, `${n}-6-lupa`);
    await pg.close();
  }
  // PJ de ganho variado
  const pj = t.falso.replace('reservaPessoal: { valor: 400 },', "reservaPessoal: { valor: 400 }, perfil: { regime: 'PJ' }, perfilNorte: { regimeEscolhido: true, guia: true, recebePJ: 'variado' },");
  for (const largura of [390, 320]) {
    const { pg } = await t.abrir({ tema: 'escuro', largura, tela: 'salario', dados: pj });
    await pg.waitForSelector('[data-separar-pj]'); await pg.click('[data-separar-pj]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
    await pg.fill('.folha [name="imposto"]', '6'); await pg.fill('.folha [name="prolabore"]', '28');
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(900);
    conferir(/Fica na empresa/.test(await texto(pg, '.separar')), `pj ${largura}: não separou`);
    await semVazar(pg, '.separar', `pj ${largura}`);
    await print(pg, `pj-${largura}`, true);
    await pg.close();
  }
  await t.terminar();
})();
