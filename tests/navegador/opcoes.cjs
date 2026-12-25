// Botões que abrem opções: no toque, listas, datas e meses abrem o menu do app em
// todo toque, mudam o valor do campo e avisam a tela; com mouse, nada muda.
// Firebase falso; data fixa: 21/12/2026.
// Uso: node tests/navegador/opcoes.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, semVazar, fecharFolha, print, terminar } = t;
  const espera = (pg, ms = 350) => pg.waitForTimeout(ms);

  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, tela: 'extrato' });
    const menu = () => pg.locator('.opc').count();
    const v = (nome) => pg.$eval(`.folha [name=${nome}]`, (c) => c.value);
    const tocar = async (sel) => { await pg.locator(sel).first().scrollIntoViewIfNeeded(); await pg.locator(sel).first().tap(); };

    await pg.tap('.barra-telas__novo'); await pg.waitForSelector('.folha form'); await espera(pg);
    // todas as listas e datas do formulário, dez vezes cada, logo depois de digitar
    await pg.tap('.folha [name=descricao]'); await pg.fill('.folha [name=descricao]', 'Teste');
    const campos = await pg.$$eval('.folha select, .folha input[type=date]', (els) => els.filter((e) => e.offsetParent).map((e) => e.name));
    conferir(campos.length >= 5, `${n}: campos ${campos}`);
    for (const c of campos) for (let i = 0; i < 10; i++) {
      await tocar(`.folha [name=${c}]`);
      if (await menu() !== 1) { conferir(false, `${n}: ${c} não abriu no toque ${i + 1}`); break; }
      if (!i) { await semVazar(pg, '.opc', `${n} ${c}`); await print(pg, `${n}-${c}`); }
      await pg.tap('.opc [data-op-fechar]');
    }
    // trocando direto de um campo para outro, sem espera
    await tocar('.folha [name=categoria]'); await pg.tap('.opc__linha:has-text("Transporte")');
    conferir(await v('categoria') === 'Transporte' && await menu() === 0, `${n}: categoria`);
    await tocar('.folha [name=subcategoria]');
    conferir(await pg.locator('.opc__linha').count() > 1, `${n}: subcategorias da categoria nova`);
    await pg.locator('.opc__linha').nth(1).tap();
    conferir(!!(await v('subcategoria')), `${n}: subcategoria`);
    // o rótulo também abre
    await tocar('.folha .campo:has([name=contaId]) > span');
    const outra = pg.locator('.opc__linha[aria-checked=false]').first();
    const conta = (await outra.textContent()).trim(); await outra.tap();
    conferir(await pg.$eval('.folha [name=contaId]', (c) => c.selectedOptions[0].textContent.trim()) === conta, `${n}: conta`);
    // rolar a partir do campo não abre
    await pg.$eval('.folha [name=categoria]', (el) => {
      const r = el.getBoundingClientRect();
      for (const [tipo, y] of [['touchstart', 0], ['touchend', 40]]) { const q = new Touch({ identifier: 1, target: el, clientX: r.x + 9, clientY: r.y + 9 + y }); el.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: y ? [] : [q], changedTouches: [q] })); }
    });
    conferir(await menu() === 0, `${n}: rolar abriu o menu`);
    // data: dia, mês seguinte e pelo ano
    await tocar('.folha [name=vencimento]');
    await pg.tap('.opc [data-op=depois]'); await pg.tap('.opc [data-op="2027-01-15"]');
    conferir(await v('vencimento') === '2027-01-15', `${n}: vencimento ${await v('vencimento')}`);
    await tocar('.folha [name=dataLancamento]');
    await pg.tap('.opc__nome'); await pg.tap('.opc__nome'); await print(pg, `${n}-anos`);
    await pg.tap('.opc [data-op="2025"]'); await print(pg, `${n}-meses`);
    await pg.tap('.opc [data-op="2025-03"]'); await pg.tap('.opc [data-op="2025-03-31"]');
    conferir(await v('dataLancamento') === '2025-03-31', `${n}: data pelo ano`);
    await tocar('.folha [name=dataLancamento]'); await pg.tap('.opc [data-hoje]');
    conferir(await v('dataLancamento') === '2026-12-21', `${n}: hoje`);
    // valor: calculadora em todo toque
    for (let i = 0; i < 5; i++) { await tocar('.folha [name=valor]'); conferir(await pg.locator('.calc').count() === 1, `${n}: calculadora ${i + 1}`); await pg.tap('[data-calc=fechar]'); }
    // Esc e toque fora fecham só o menu
    await tocar('.folha [name=categoria]'); await pg.keyboard.press('Escape');
    conferir(await menu() === 0 && await pg.locator('.folha').count() === 1, `${n}: Esc`);
    await fecharFolha(pg);

    // editar: limites do mês; meta: campo de mês
    await pg.locator('.ext-linha').first().click(); await pg.click('.folha [data-editar]'); await espera(pg);
    await tocar('.folha [name=vencimento]'); await pg.tap('.opc [data-op=depois]');
    conferir(await pg.locator('.opc__casa:not(:disabled)').count() === 0, `${n}: fora do mês deveria estar desligado`);
    await pg.tap('.opc [data-op-fechar]'); await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/metas'; }); await pg.waitForSelector('.metas'); await espera(pg);
    await pg.tap('[data-nova-meta]'); await espera(pg);
    await tocar('.folha [name=mes]'); await semVazar(pg, '.opc', `${n} mês`); await print(pg, `${n}-mes`);
    await pg.tap('.opc [data-op="2027-08"]');
    conferir(await v('mes') === '2027-08', `${n}: mês da meta`);
    await fecharFolha(pg);

    // perfil: listas e foto
    await pg.evaluate(() => { location.hash = '#/perfil'; }); await pg.waitForSelector('.perfil'); await espera(pg);
    for (const f of ['contrato', 'pagamento', 'vale', 'adicionais']) {
      await pg.click(`[data-folha="${f}"]`); await espera(pg);
      for (const nome of await pg.$$eval('.folha :is(select, input[type=date]):not(:disabled)', (els) => els.filter((e) => e.offsetParent).map((e) => e.name))) {
        await tocar(`.folha [name=${nome}]`);
        conferir(await menu() === 1, `${n}: perfil ${f} ${nome}`);
        await semVazar(pg, '.opc', `${n} perfil ${nome}`);
        await pg.tap('.opc [data-op-fechar]');
      }
      await fecharFolha(pg);
    }
    await pg.click('[data-pessoa]'); await espera(pg);
    await pg.tap('.folha [data-foto]');
    const [s] = await Promise.all([pg.waitForEvent('filechooser'), pg.tap('.opc [data-op=fotos]')]);
    await s.setFiles([{ name: 'eu.png', mimeType: 'image/png', buffer: await pg.screenshot() }]);
    await pg.waitForFunction(() => window.__gravacoes.some((g) => JSON.stringify(g[2]).includes('data:image')));
    await ctx.close();
  }

  // computador: o menu do app não aparece no clique do mouse
  const { ctx, pg } = await abrir({ largura: 1366, altura: 768, tela: 'extrato' });
  await pg.click('.lado__novo [data-novo-global]'); await pg.waitForSelector('.folha form'); await espera(pg);
  await pg.click('.folha [name=categoria]');
  conferir(await pg.locator('.opc').count() === 0, 'computador: abriu o menu do celular');
  await pg.keyboard.press('Escape');
  await Promise.all([pg.waitForEvent('filechooser'), pg.click('.folha [data-adicionar-anexo]')]);
  await ctx.close();
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
