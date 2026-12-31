// Os pedidos menores do arquivo 04: ordem dos campos, sugestões ao digitar,
// 5º dia útil, busca de categorias, nomes dos ícones e ordem dos cartões.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const CARTOES = [{ id: 'ci', tipo: 'credito', contaId: 'conta_1', final: '1111', bandeira: 'master', fechamento: 3, vencimento: 10, limite: 9000 }, { id: 'cn', tipo: 'credito', contaId: 'conta_2', final: '2222', bandeira: 'master', fechamento: 3, vencimento: 10, limite: 5000 }];
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', `$& cartoes: ${JSON.stringify(CARTOES)},`);
  for (const [tema, largura] of [['claro', 390], ['escuro', 390], ['claro', 320]]) {
    const { pg } = await t.abrir({ tema, largura, tela: 'extrato', dados });
    await pg.waitForTimeout(800); await t.print(pg, `antes-${tema}-${largura}`); await pg.click('.barra-telas__novo');
    await pg.waitForSelector('form[data-form="lancamento"]');
    const ordem = await pg.$$eval('form[data-form="lancamento"] [name]', (els) => els.map((e) => e.name));
    t.conferir(ordem.indexOf('descricao') < ordem.indexOf('valor'), 'a descrição não vem antes do valor');
    await pg.locator('[name="descricao"]').pressSequentially('mer');
    await pg.waitForTimeout(300);
    await t.print(pg, `sugestoes-${tema}-${largura}`);
    await t.semVazar(pg, '.folha', `sugestões ${largura}`);
    const primeira = await pg.$('[data-repetir]');
    t.conferir(!!primeira, 'não sugere o que já foi lançado');
    if (primeira) {
      const esperado = await primeira.$eval('b', (e) => e.textContent);
      await primeira.click();
      t.conferir(await pg.inputValue('[name="descricao"]') === esperado, 'não preencheu a descrição');
      t.conferir(Number((await pg.inputValue('[name="valor"]')).replace(/\./g, '').replace(',', '.')) > 0, 'não preencheu o valor');
      t.conferir(!!(await pg.inputValue('[name="categoria"]')), 'não preencheu a categoria');
    }
    const antes = await pg.inputValue('[name="dataLancamento"]');
    await pg.click('[data-quinto="dataLancamento"]');
    t.conferir(await pg.inputValue('[name="dataLancamento"]') !== antes, 'o 5º dia útil não mudou a data');
    await pg.evaluate(() => document.querySelector('[data-quinto]').scrollIntoView({ block: 'center' }));
    await t.print(pg, `datas-${tema}-${largura}`);
    await pg.close();

    const { pg: cat } = await t.abrir({ tema, largura, tela: 'categorias', dados });
    await cat.fill('[data-busca-cat]', 'zzz');
    t.conferir(await cat.isVisible('[data-criar-busca]'), 'não oferece criar a categoria que não existe');
    await t.print(cat, `categorias-nada-${tema}-${largura}`);
    await cat.click('[data-criar-busca]');
    t.conferir(await cat.inputValue('.folha [name="nome"]') === 'zzz', 'o nome buscado não foi para a categoria nova');
    await cat.click('.folha [data-abrir-icones]');
    const icone = cat.locator('.cat-icones label[data-nome="Combustível"]');
    t.conferir(await icone.getAttribute('title') === 'Combustível', 'ícone sem nome');
    await icone.scrollIntoViewIfNeeded();
    await icone.dispatchEvent('pointerdown', { pointerType: 'touch' });
    await cat.waitForTimeout(600);
    await t.print(cat, `icone-nome-${tema}-${largura}`);
    await cat.close();

    const { pg: car } = await t.abrir({ tema, largura, tela: 'cartoes', dados });
    const botao = await car.$('[data-ordem="iniciar"]');
    if (botao) {
      await botao.click();
      const nomes = () => car.$$eval('.cc-ordem .cc-item small', (e) => e.map((x) => x.textContent));
      const a = await nomes();
      await car.click('[data-mover-cartao][data-dir="1"]');
      t.conferir((await nomes())[1] === a[0], 'a seta não trocou a ordem');
      await t.semVazar(car, '.cartoes', `ordem ${largura}`);
      await t.print(car, `ordem-${tema}-${largura}`);
      await car.click('[data-ordem="salvar"]');
      await car.waitForSelector('[data-leque]');
    } else t.conferir(false, 'dados de teste sem dois cartões');
    await car.close();
  }
  await t.terminar();
})();
