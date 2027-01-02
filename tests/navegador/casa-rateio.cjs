// Rodada 4, 1.3: o caminho inteiro da Casa compartilhada (duas pessoas na mesma casa, uma
// despesa por pessoa e uma por pet) e do Rateio (três pessoas, divisão própria, acerto).
// Uso: node tests/navegador/casa-rateio.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { ligarCasa } = await import('../casa-falsa.mjs');
  const abrirPelaLupa = async (pg, palavra, hash) => {
    await pg.click('[data-buscar]'); await pg.waitForSelector('.folha input'); await pg.fill('.folha input', palavra);
    await pg.click(`.busca__telas a[href="${hash}"]`); await pg.waitForSelector('.extrato__titulo'); await pg.waitForTimeout(300);
  };
  const salvar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(250); };
  const abrir = async (pg, sel) => { await pg.click(sel); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450); };
  const limpo = (s) => s.replace(/\u00a0/g, ' ');

  await Promise.all([['claro', 390, 844], ['escuro', 1280, 860], ['escuro', 390, 844], ['claro', 1280, 860]].map(async ([tema, largura, altura]) => {
    const n = (x) => `${x}-${largura}-${tema}`;
    // ---------- Rateio ----------
    {
      const { ctx, pg } = await t.abrir({ tema, largura, altura });
      const antes = await t.texto(pg, '[data-gastar]');
      if (largura < 1024) { await pg.click('[data-mais]'); await pg.waitForSelector('.mais-fila'); await pg.waitForTimeout(400); await t.print(pg, n('0-mais')); await pg.click('[data-ir=rateio]'); } else await pg.click('.barra-telas a[href="#/rateio"]');
      await pg.waitForSelector('.rateio [data-novo-grupo]'); await pg.waitForTimeout(400); await t.print(pg, n('r1-vazio'));
      await abrir(pg, '[data-novo-grupo]');
      await pg.fill('.folha [name=nome]', 'Praia no feriado'); await pg.fill('.folha [name=orcamento]', '1500,00');
      await pg.locator('[name=pessoa]').nth(0).fill('Ana'); await pg.locator('[name=pessoa]').nth(1).fill('Bruno');
      await t.semVazar(pg, '.folha', 'novo grupo'); await t.print(pg, n('r2-novo-grupo')); await salvar(pg);
      const gasto = async (valor, oQue, quem, valores) => {
        await abrir(pg, '[data-novo-gasto]');
        t.conferir(await pg.locator('[name=quem]:checked').count() === 0, 'quem pagou não pode vir marcado');
        await pg.fill('.folha [name=valor]', valor); await pg.fill('.folha [name=descricao]', oQue); await pg.locator('.grp-chips label', { hasText: quem }).first().click();
        if (valores) { await pg.locator('.segmento__op', { hasText: 'Valores diferentes' }).click(); for (const [i, v] of valores.entries()) await pg.locator('[name=parte]').nth(i).fill(v); await pg.waitForTimeout(100); t.conferir(/Fechou certinho/.test(await t.texto(pg, '[data-falta]')), 'a soma das partes'); }
        await t.semVazar(pg, '.folha', 'gasto'); if (valores) { await pg.locator('[data-divide=valores]').scrollIntoViewIfNeeded(); await t.print(pg, n('r3-divisao')); }
        await salvar(pg);
      };
      await gasto('900,00', 'Pousada', 'Você', ['500,00', '250,00', '150,00']);
      await gasto('300,00', 'Mercado', 'Ana');
      await t.semVazar(pg, '.rateio', 'grupo'); await t.print(pg, n('r4-grupo'));
      t.conferir(/R\$ 1\.200,00/.test(limpo(await t.texto(pg, '.grp-total'))) && /Restam R\$ 300,00/.test(limpo(await t.texto(pg, '.rateio'))), 'total e orçamento');
      await abrir(pg, '[data-acertar]');
      const acerto = limpo(await t.texto(pg, '.grp-acertos'));
      t.conferir(/Ana passa para você ?R\$ 50,00/.test(acerto) && /Bruno passa para você ?R\$ 250,00/.test(acerto), `acerto: ${acerto}`);
      await t.semVazar(pg, '.folha', 'acerto'); await t.print(pg, n('r5-acerto'));
      const gravou = await pg.evaluate(() => window.__gravacoes.filter((g) => /despesas/.test(JSON.stringify(g[1] || ''))).length);
      t.conferir(gravou === 0, 'o rateio não pode criar lançamento');
      await pg.click('[data-para-extrato]'); await pg.waitForSelector('.folha [name=categoria]'); await pg.waitForTimeout(400);
      t.conferir(await pg.locator('.folha [name=forma]:checked').count() === 0 && await pg.inputValue('.folha [name=contaId]') !== '', 'mandar a parte: a conta sai do uso e a forma, sem uso, fica por dizer');
      t.conferir(/600,00/.test(await pg.inputValue('.folha [name=valor]')), 'a minha parte');
      await t.fecharFolha(pg);
      await abrir(pg, '[data-acertar]'); await pg.click('[data-arquivar]'); await pg.waitForSelector('.folha', { state: 'detached' });
      t.conferir(/Grupo arquivado/.test(await t.texto(pg, '.rateio')) && await pg.locator('[data-novo-gasto]').count() === 0, 'arquivado');
      await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-gastar]');
      t.conferir(await t.texto(pg, '[data-gastar]') === antes, 'o rateio mexeu no pode gastar');
      await abrirPelaLupa(pg, 'dividir com amigos', '#/rateio');
      await ctx.close();
    }
    // ---------- Casa ----------
    {
      const casa = ligarCasa();
      const { ctx, pg } = await t.abrir({ tema, largura, altura, casa, quem: 'ana' });
      const antes = await t.texto(pg, '[data-gastar]');
      await abrirPelaLupa(pg, 'casa', '#/casa');
      await pg.waitForSelector('[data-criar]'); await t.semVazar(pg, '.casa', 'sem casa'); await t.print(pg, n('c1-comeco'));
      await abrir(pg, '[data-criar]'); await pg.fill('.folha [name=casa]', 'Apê da Vila'); await salvar(pg);
      await abrir(pg, '[data-gente]'); await pg.click('[data-convidar]'); await pg.waitForSelector('[data-codigo]'); await t.semVazar(pg, '.folha', 'convite'); await pg.waitForTimeout(300); await t.print(pg, n('c2-convite'));
      const codigo = (await t.texto(pg, '[data-codigo]')).replace(/\s/g, '');
      await t.fecharFolha(pg);
      // a outra pessoa abre o convite, vê a casa e aceita
      const outra = await t.abrir({ tema, largura, altura, casa, quem: 'bia' });
      await outra.pg.evaluate((c) => { location.hash = `#/casa/${c}`; }, codigo);
      await outra.pg.waitForSelector('.folha [name=codigo]'); await outra.pg.waitForTimeout(400); await outra.pg.click('.folha [type=submit]');
      await outra.pg.waitForSelector('[data-form-folha=aceitar]'); await outra.pg.waitForTimeout(500); await outra.pg.fill('.folha [name=nome]', 'Bia');
      t.conferir(/Mauro/.test(await t.texto(outra.pg, '.folha')), 'o convite mostra quem mora'); await t.print(outra.pg, n('c3-aceitar')); await salvar(outra.pg);
      // etiquetas e gastos
      await abrir(pg, '[data-etiquetas]');
      for (const [nome, tipo] of [['Léo', 'Pessoa'], ['Rex', 'Pet']]) { await pg.fill('.folha [name=nome]', nome); await pg.locator('.folha .segmento__op', { hasText: tipo }).click(); await pg.click('.folha [type=submit]'); await pg.locator('.folha .grp-item', { hasText: nome }).waitFor(); }
      await t.fecharFolha(pg);
      for (const [valor, oQue, quem, eti] of [['850,00', 'Escola', 'Você', 'Léo'], ['189,90', 'Ração', 'Bia', 'Rex']]) {
        await abrir(pg, '[data-anotar]');
        t.conferir(await pg.locator('[name=pagou]:checked').count() === 0, 'quem pagou não pode vir marcado');
        await pg.fill('.folha [name=valor]', valor); await pg.fill('.folha [name=descricao]', oQue);
        for (const x of [quem, eti]) await pg.locator('.folha .grp-chips label', { hasText: x }).first().click();
        await t.semVazar(pg, '.folha', 'gasto da casa'); if (eti === 'Rex') await t.print(pg, n('c4-gasto-pet')); await salvar(pg);
      }
      t.conferir(/Léo.*850,00/.test(await t.texto(pg, '.grp-chips--filtro')) && /Rex.*189,90/.test(await t.texto(pg, '.grp-chips--filtro')), 'totais por etiqueta');
      t.conferir(/Bia passa R\$ 330,05 para/.test(limpo(await t.texto(pg, '.casa'))), 'o acerto da casa: 1.039,90 por dois'); // 519,95 de cada; Bia pagou 189,90
      await pg.evaluate(() => scrollTo(0, 0)); await t.semVazar(pg, '.casa', 'casa'); await t.print(pg, n('c5-casa'));
      await pg.locator('.grp-chips--filtro').scrollIntoViewIfNeeded(); await pg.evaluate(() => scrollBy(0, 300)); await pg.waitForTimeout(200); await t.print(pg, n('c6-etiquetas'));
      await outra.pg.click('[data-mes="-1"]'); await outra.pg.waitForTimeout(200); await outra.pg.click('[data-mes="1"]'); await outra.pg.waitForTimeout(400);
      t.conferir(/Escola/.test(await t.texto(outra.pg, '.casa')) && !/Supermercado|Aluguel/.test(await t.texto(outra.pg, '.casa')), 'a outra pessoa vê o comum e só ele');
      await outra.pg.click('[data-gente]'); await outra.pg.waitForSelector('[data-sair]'); await outra.pg.click('[data-sair]'); await outra.pg.click('[data-sair]'); await outra.pg.waitForSelector('[data-criar]');
      t.conferir(!/Escola/.test(await t.texto(outra.pg, '.casa')), 'quem saiu não pode ver');
      await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-gastar]');
      t.conferir(await t.texto(pg, '[data-gastar]') === antes, 'a casa mexeu no pode gastar');
      await ctx.close(); await outra.ctx.close();
    }
  }));
  await t.terminar();
})();
