// Botões que abrem opções: no toque, listas, datas e meses abrem o menu do app em
// todo toque, mudam o valor do campo e avisam a tela; no computador, abrem junto
// do campo, no clique e no teclado.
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

  // computador: o mesmo menu, junto do campo, com mouse e com teclado
  for (const [tema, largura, altura] of [['claro', 1536, 893], ['escuro', 1366, 650]]) {
    const n = `computador ${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'extrato' });
    const v = (nome) => pg.$eval(`.folha [name=${nome}]`, (c) => c.value);
    const menu = () => pg.locator('.opc').count();
    await pg.click('.lado__novo [data-novo-global]'); await pg.waitForSelector('.folha form'); await espera(pg);
    for (const c of ['categoria', 'contaId', 'dataLancamento', 'vencimento']) {
      await pg.click(`.folha [name=${c}]`); await espera(pg, 200);
      const [campo, caixa] = await pg.evaluate((s) => ['.folha ' + s, '.opc'].map((x) => { const r = document.querySelector(x).getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; }), `[name=${c}]`);
      conferir(caixa.x >= 0 && caixa.y >= 0 && caixa.r <= largura && caixa.b <= altura, `${n}: ${c} fora da tela ${JSON.stringify(caixa)}`);
      conferir(caixa.y < campo.b + 12 && caixa.b > campo.y - 12 && caixa.x < campo.r, `${n}: ${c} longe do campo`);
      await print(pg, `${n}-${c}`);
      await pg.mouse.click(5, 5); // fora: fecha só o menu
      conferir(await menu() === 0 && await pg.locator('.folha').count() === 1, `${n}: ${c} fora`);
    }
    await pg.click('.folha [name=categoria]'); await pg.click('.opc__linha:has-text("Transporte")');
    conferir(await v('categoria') === 'Transporte', `${n}: categoria`);
    // teclado: seta abre, letra pula, Enter escolhe e o foco volta ao campo
    await pg.focus('.folha [name=categoria]'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('l'); await pg.keyboard.press('Enter');
    conferir(await v('categoria') === 'Lazer' && await pg.evaluate(() => document.activeElement.name) === 'categoria', `${n}: teclado ${await v('categoria')}`);
    await pg.click('.folha [name=vencimento]'); await pg.click('.opc [data-op=depois]'); await pg.click('.opc [data-op="2027-01-15"]');
    conferir(await v('vencimento') === '2027-01-15', `${n}: vencimento`);
    await pg.focus('.folha [name=vencimento]'); await pg.keyboard.press('Space'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter');
    conferir(await v('vencimento') === '2027-01-22', `${n}: seta no calendário ${await v('vencimento')}`);
    await pg.click('.folha [name=categoria]'); await pg.keyboard.press('Escape');
    conferir(await menu() === 0 && await pg.locator('.folha').count() === 1, `${n}: Esc`);
    await Promise.all([pg.waitForEvent('filechooser'), pg.click('.folha [data-adicionar-anexo]')]);
    await ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
