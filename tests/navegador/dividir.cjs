// Um lançamento pago de mais de um jeito (pedido do Mauro, 02/01/2027): a TV no Pix e no crédito, a renda
// extra no débito e no dinheiro. Lançar, ver no Extrato, abrir, editar, voltar a uma forma só e apagar.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const CARTOES = [{ id: 'cn', tipo: 'credito', contaId: 'conta_2', final: '2222', bandeira: 'master', fechamento: 3, vencimento: 10, limite: 9000 }, { id: 'di', tipo: 'debito', contaId: 'conta_1', final: '6813', bandeira: 'master' }];
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', `$& cartoes: ${JSON.stringify(CARTOES)},`).replace("nome: 'Itaú', banco: 'itau', saldoInicial: 9000", "nome: 'Itaú', banco: 'itau', saldoInicial: 90000");

  const rodar = async ([tema, largura]) => {
    const n = `${tema}-${largura}`, { ctx, pg } = await t.abrir({ tema, largura, altura: largura > 800 ? 900 : 844, tela: 'extrato', dados });
    const novo = async () => { await pg.locator('[data-novo-global]:visible').first().click(); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(450); };
    const parte = (i) => pg.locator(`.folha [data-parte="${i}"]`);
    const forma = (i, nome) => parte(i).locator('.segmento__op', { hasText: nome }).click();
    const valor = (i) => parte(i).locator('[data-p=valor]');
    const docs = (nome) => pg.evaluate((x) => window.__dados['userData/teste/despesas'].filter((d) => d.descricao === x), nome);
    const salvar = async () => { await pg.click('.folha [type=submit]'); await pg.waitForTimeout(500); if (await pg.$('.folha [data-lancar]')) await pg.click('.folha [data-lancar]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(700); };
    const e = (ok, msg) => t.conferir(ok, `${n}: ${msg}`);

    await novo();
    await pg.fill('.folha [name=descricao]', 'TV nova'); await pg.fill('.folha [name=valor]', '3000'); await pg.selectOption('.folha [name=categoria]', 'Compras');
    await pg.click('.folha [data-dividir]');
    e(await pg.locator('.folha [data-parte]').count() === 2, 'não abriu duas partes');
    e(!await pg.isVisible('.folha [name=contaId]') && !await pg.isVisible('.folha [data-forma]'), 'conta e forma do formulário continuam');
    await forma(0, 'Pix'); await valor(0).fill('100000');
    e(await valor(1).inputValue() === '2.000,00', `a 2ª parte não completou: ${await valor(1).inputValue()}`);
    await forma(1, 'Crédito'); await parte(1).locator('[data-p=vezes]').selectOption('10');
    e(/10x de R\$\s?200,00.*fatura de janeiro/.test(await parte(1).innerText()), `fatura: ${await parte(1).innerText()}`);
    await pg.locator('.folha [data-divisao]').scrollIntoViewIfNeeded(); await pg.waitForTimeout(200); await t.semVazar(pg, '.folha', n); await t.print(pg, `${n}-1-gasto`);
    // três partes, e de volta a duas
    await pg.click('.folha [data-mais-parte]'); await valor(2).fill('50000'); e(await valor(1).inputValue() === '1.500,00', `três partes: ${await valor(1).inputValue()}`);
    await pg.click('.folha [data-tirar-parte="2"]'); e(await valor(1).inputValue() === '2.000,00', `tirou a 3ª: ${await valor(1).inputValue()}`);
    await salvar();
    let d = await docs('TV nova');
    e(d.length === 11 && Math.abs(d.reduce((s, x) => s + Number(x.valor), 0) - 3000) < 0.01 && d.filter((x) => x.pago).length === 1, `gravou ${JSON.stringify(d.map((x) => [x.valor, x.forma, x.pago]))}`);
    const linha = pg.locator('[data-abrir]', { hasText: 'TV nova' });
    e(await linha.count() === 1 && /Pix, parte de R\$\s?3\.000,00/.test(await linha.innerText()), `linha: ${await linha.allInnerTexts()}`);
    await linha.click(); await pg.waitForTimeout(450);
    const det = await t.texto(pg, '.folha'); e(/3\.000,00/.test(det) && /Pix/.test(det) && /10x de/.test(det) && /Pago em parte/.test(det), `detalhe: ${det}`);
    await t.semVazar(pg, '.folha', `${n} detalhe`); await t.print(pg, `${n}-2-detalhe`);
    // editar: o nome e o valor do Pix
    await pg.click('.folha [data-editar]'); await pg.waitForTimeout(500);
    const form = pg.locator('.folha form[data-editando]');
    e(await form.locator('[name=valor]').inputValue() === '3.000,00' && await valor(0).inputValue() === '1.000,00', 'edição não traz a compra inteira');
    await form.locator('[name=descricao]').fill('TV da sala'); await valor(0).fill('120000'); await t.print(pg, `${n}-3-editar`);
    await salvar(); d = await docs('TV da sala');
    e(d.length === 11 && d.find((x) => x.forma === 'pix').valor === '1200.00' && Math.abs(d.reduce((s, x) => s + Number(x.valor), 0) - 3000) < 0.01, `editou ${JSON.stringify(d.map((x) => [x.valor, x.forma]))}`);
    e(!(await docs('TV nova')).length, 'sobrou parte com o nome antigo');
    // apagar leva tudo
    await pg.locator('[data-abrir]', { hasText: 'TV da sala' }).click(); await pg.waitForTimeout(400); await pg.click('.folha [data-apagar]'); await pg.waitForTimeout(300); await pg.click('.folha [data-confirmar-apagar]'); await pg.waitForTimeout(900);
    e(!(await docs('TV da sala')).length, 'apagar deixou partes');

    // entrada: débito e dinheiro, sem dizer o total antes
    await novo(); await pg.click('.folha [data-aba=entrada]'); await pg.waitForTimeout(250);
    await pg.fill('.folha [name=descricao]', 'Bico de sábado'); await pg.selectOption('.folha [name=categoria]', { index: 1 });
    await pg.click('.folha [data-dividir]'); await forma(0, 'Débito'); await valor(0).fill('30000'); await forma(1, 'Dinheiro'); await valor(1).fill('20000');
    e(await parte(1).locator('[data-p=contaId]').inputValue() === 'c_padrao', 'dinheiro não foi para a carteira');
    e(await pg.inputValue('.folha [name=valor]') === '500,00', 'o total não somou as partes');
    await pg.locator('.folha [data-divisao]').scrollIntoViewIfNeeded(); await pg.waitForTimeout(200); await t.semVazar(pg, '.folha', `${n} entrada`); await t.print(pg, `${n}-4-entrada`);
    await salvar(); d = await docs('Bico de sábado');
    e(d.length === 2 && d.every((x) => x.pago && x.natureza === 'Receita') && d.map((x) => `${x.valor} ${x.forma}`).join() === '300.00 debito,200.00 dinheiro', `entrada ${JSON.stringify(d)}`);
    await pg.click('[data-aba=entradas]'); const ent = pg.locator('[data-abrir]', { hasText: 'Bico de sábado' });
    e(await ent.count() === 1 && /500,00/.test(await ent.innerText()) && /Débito e Dinheiro/.test(await ent.innerText()), `linha da entrada: ${await ent.allInnerTexts()}`);
    await ent.scrollIntoViewIfNeeded(); await t.print(pg, `${n}-5-extrato`);
    // desmarcar vale para as duas
    await ent.click(); await pg.waitForTimeout(400); await pg.click('.folha [data-pagar]'); await pg.waitForTimeout(700);
    e((await docs('Bico de sábado')).every((x) => !x.pago), 'desmarcou só uma parte'); await t.fecharFolha(pg);

    // uma parte só: volta ao formulário comum; soma errada não passa; fechar sem salvar guarda as partes
    await pg.click('[data-aba=saidas]'); await novo(); await pg.fill('.folha [name=descricao]', 'Cadeira'); await pg.fill('.folha [name=valor]', '100'); await pg.selectOption('.folha [name=categoria]', 'Compras');
    await pg.click('.folha [data-dividir]'); await forma(0, 'Pix'); await valor(0).fill('15000'); await forma(1, 'Dinheiro');
    e(/Passou/.test(await t.texto(pg, '.folha [data-resto]')), 'passou do total sem avisar');
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(300); e(!!await pg.$('.folha form'), 'salvou soma errada');
    await valor(0).fill('4000'); await t.fecharFolha(pg); await novo();
    e(await valor(0).inputValue() === '40,00' && await valor(1).inputValue() === '60,00', 'perdeu as partes ao fechar');
    await pg.click('.folha [data-tirar-parte="1"]'); await pg.waitForTimeout(200);
    e(await pg.isVisible('.folha [name=contaId]') && await pg.locator('.folha [name=forma]:checked').inputValue() === 'pix', 'não voltou a uma forma só');
    await salvar(); d = await docs('Cadeira'); e(d.length === 1 && !d[0].divisaoId && d[0].valor === '100.00', `uma forma: ${JSON.stringify(d)}`);
    // dividir o que já estava lançado
    await pg.locator('[data-abrir]', { hasText: 'Cadeira' }).click(); await pg.waitForTimeout(400); await pg.click('.folha [data-editar]'); await pg.waitForTimeout(500);
    await pg.locator('.folha form[data-editando] [data-dividir]').click(); await forma(1, 'Débito'); await valor(1).fill('2500'); await salvar(); d = await docs('Cadeira');
    e(d.length === 2 && d.every((x) => x.pago && x.divisaoId) && d.map((x) => x.valor).join() === '75.00,25.00', `dividiu depois: ${JSON.stringify(d.map((x) => [x.valor, x.forma, x.pago]))}`);
    // falado: as partes saem da frase, e a conferência mostra cada uma
    await novo(); await pg.click('.folha [data-voz]'); await pg.waitForTimeout(300);
    if (await pg.$('.folha [data-voz-teclado]')) await pg.click('.folha [data-voz-teclado]');
    await pg.waitForSelector('.folha [data-voz-texto]');
    await pg.fill('.folha [data-voz-texto]', 'comprei uma geladeira de 4000 reais, 1500 no pix do Itaú e o resto no crédito em 5 vezes'); await pg.click('.folha [data-voz-ok]'); await pg.waitForTimeout(500);
    e(await valor(0).inputValue() === '1.500,00' && await valor(1).inputValue() === '2.500,00' && await parte(0).locator('[data-p=contaId]').inputValue() === 'conta_1' && await parte(1).locator('[data-p=vezes]').inputValue() === '5', 'a fala não virou partes');
    if (!await pg.inputValue('.folha [name=categoria]')) await pg.selectOption('.folha [name=categoria]', 'Compras');
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha .as-conf'); await pg.waitForTimeout(450);
    e(/Pix\s*R\$\s?1\.500,00, Itaú/.test(await t.texto(pg, '.folha .as-conf')) && /2\.500,00 em 5x/.test(await t.texto(pg, '.folha .as-conf')), `conferência: ${await t.texto(pg, '.folha .as-conf')}`);
    await t.print(pg, `${n}-6-falado`); await pg.click('.folha [data-lancar]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(700);
    d = await docs('Geladeira'); e(d.length === 6 && d.filter((x) => x.pago).length === 1, `falado: ${JSON.stringify(d.map((x) => [x.valor, x.forma]))}`);
    await ctx.close();
  };
  await Promise.all([['claro', 390], ['escuro', 1280]].map(rodar));
  await t.terminar();
})();
