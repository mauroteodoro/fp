// Cartões com o Firebase falso: cadastrar, comprar no crédito, ver a fatura e o
// limite, pagar, e os cartões dentro da conta. Data fixa: 21/12/2026.
// Uso: node tests/navegador/cartoes.cjs <pasta-de-saida> (CASO=claro-390|escuro-390|claro-320 roda um só)
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, fecharFolha, print, terminar } = t;

  const folha = async (pg) => { await pg.waitForSelector('.folha'); await pg.waitForTimeout(900); };
  const cadastrar = async (pg, { conta, tipo = 'credito', final, limite, debito }) => {
    await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
    await pg.click(`.folha label:has([name=contaId][value=${conta}])`);
    if (tipo === 'debito') await pg.click('.folha label:has([name=tipo][value=debito])');
    await pg.fill('.folha [name=final]', final);
    if (tipo === 'credito') {
      await pg.selectOption('.folha [name=fechamento]', '15');
      await pg.selectOption('.folha [name=vencimento]', '22');
      await pg.fill('.folha [name=limite]', limite);
      if (debito) await pg.click('.folha label.interruptor:has([name=debitoAutomatico])');
    }
  };
  const salvar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForTimeout(600); const inv = await pg.$$eval('.folha :invalid', (e) => e.map((x) => x.name)).catch(() => []); if (inv.length) console.log('inválidos', inv); const av = await pg.$$eval('.aviso, .avisos *', (e) => e.map((x) => x.textContent)).catch(() => []); if (av.length) console.log('avisos', av); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(900); };

  for (const [tema, largura] of [['claro', 390], ['escuro', 390], ['claro', 320]].filter((c) => !process.env.CASO || process.env.CASO === c.join('-'))) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, tela: 'cartoes' });
    await pg.waitForSelector('.cartoes');
    await print(pg, `${n}-0-vazio`);

    await cadastrar(pg, { conta: 'conta_1', final: '4321', limite: '800000' });
    await semVazar(pg, '.folha', `${n} cadastro`);
    await print(pg, `${n}-1-cadastro`);
    await salvar(pg);
    await cadastrar(pg, { conta: 'conta_1', tipo: 'debito', final: '9876' });
    await salvar(pg);
    await cadastrar(pg, { conta: 'conta_3', final: '1111', limite: '200000' });
    await salvar(pg);
    conferir(await pg.locator('.cc-item').count() === 3, `${n}: deveria ter 3 cartões`);

    // aparência: passa para o lado e salva
    await pg.click('.cc-item >> nth=2'); await pg.waitForSelector('.cc-aberto'); await pg.waitForTimeout(900);
    await pg.click('.cc-aberto [data-editar-cartao]'); await folha(pg);
    await pg.click('.folha [data-passo="1"]'); await pg.waitForTimeout(900);
    conferir(await pg.inputValue('.folha [name=estilo]') === 'platinum', `${n}: seta troca a aparência`);
    await pg.$eval('.folha [data-carrossel]', (e) => e.scrollTo({ left: 0 })); await pg.waitForTimeout(900);
    conferir(await pg.inputValue('.folha [name=estilo]') === '', `${n}: arrastar volta à primeira`);
    await pg.$eval('.folha [data-carrossel]', (e) => e.scrollTo({ left: e.scrollWidth })); await pg.waitForTimeout(900);
    conferir(await pg.inputValue('.folha [name=estilo]') === 'prime', `${n}: arrastar escolhe a aparência`);
    await print(pg, `${n}-10-carrossel`);
    await semVazar(pg, '.folha', `${n} carrossel`);
    await salvar(pg);
    conferir(await pg.locator('.cc-mesa img[src*="inter-prime"]').count() === 1, `${n}: aparência salva`);

    // a mesa: todos em pé, na proporção real, com os números à vista
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio');
    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cc-item'); await pg.waitForTimeout(400);
    const mesa = await pg.$$eval('.cc-mesa .cc-item', (els) => els.map((e) => { const q = e.querySelector('.cc').getBoundingClientRect(); return { l: q.width, a: q.height, dentro: q.left >= 0 && q.right <= innerWidth, diz: e.textContent }; }));
    conferir(mesa.length === 3 && mesa.every((q) => Math.abs(Math.max(q.l, q.a) / Math.min(q.l, q.a) - 1.586) < 0.01 && q.dentro) && mesa[0].a > mesa[0].l && mesa[2].a > mesa[2].l, `${n}: em pé e na proporção real (${JSON.stringify(mesa)})`);
    conferir(mesa.some((q) => /Fatura/.test(q.diz) && /limite/i.test(q.diz) && /[Vv]ence/.test(q.diz)), `${n}: fatura, limite e vencimento à vista`);
    await semVazar(pg, '.cartoes', `${n} mesa`); await print(pg, `${n}-11-mesa`, true);
    await pg.click('.cc-item >> nth=2'); await pg.waitForSelector('.cc-aberto'); await pg.waitForTimeout(600);
    await semVazar(pg, '.cc-aberto', `${n} aberto`); await print(pg, `${n}-12-aberto`); await fecharFolha(pg);

    // todos os bancos aparecem, com ou sem conta
    const bancosDoCadastro = async () => {
      await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
      return pg.$$eval('.folha .cc-bancos label', (o) => o.map((x) => [x.querySelector('small').textContent, x.querySelector('input').value.startsWith('novo:')]));
    };
    const bancos = await bancosDoCadastro();
    conferir(bancos.length >= 70 && ['Sicoob', 'Cora', 'BTG', 'Pan', 'Neon', 'Agibank', 'BMG', 'Original', 'Santander', 'Caixa', 'PicPay', 'C6 Bank', 'Banco do Brasil', 'Next', 'XP', 'Rico'].every((b) => bancos.some(([x, novo]) => x === b && novo)), `${n}: todos os bancos (${bancos})`);
    conferir(!(await pg.isVisible('.folha [name=final]')), `${n}: o resto só aparece depois do banco`);
    await print(pg, `${n}-1b-bancos`);
    await pg.click('.folha .cc-bancos label:has-text("Nubank")'); await pg.waitForTimeout(700);
    conferir(await pg.locator('.folha .cc--nubank').count() === 4, `${n}: prévia do Nubank`);
    conferir(await pg.locator('.folha .cc-slide').count() === 4, `${n}: Roxinho, Croma, Empresas e Ultravioleta`);
    await print(pg, `${n}-1c-nubank`);
    await pg.click('.folha .cc-bancos label:has-text("Original")'); await pg.waitForTimeout(700);
    conferir(await pg.locator('.folha .cc--original').count() === 3 && (await pg.getAttribute('.folha .cc--original img', 'src')).endsWith('original-verde.svg') && await pg.isVisible('.folha [name=final]') && await pg.isVisible('.folha [name=paga]'), `${n}: sem conta no banco, o formulário segue aberto`);
    // trocar a bandeira muda a arte na hora, e o campo e o desenho dizem a mesma
    await pg.selectOption('.folha [name=bandeira]', 'visa'); await pg.waitForTimeout(200);
    conferir(await pg.locator('.folha .cc-slide:first-child .cc-vaga .cc-visa').count() === 1 && (await pg.getAttribute('.folha .cc--original img', 'src')).endsWith('verde-sem.svg'), `${n}: bandeira trocada não mudou a arte`);
    await pg.click('.folha .cc-bancos label:has-text("Nubank")'); await pg.click('.folha .cc-bancos label:has-text("Original")');
    await print(pg, `${n}-1d-original`);
    // cada banco: percorre as aparências e confere que todas as artes carregam
    for (const banco of ['Santander', 'Bradesco', 'Itaú', 'Caixa', 'Revolut', 'Inter', 'Nubank', 'Original', 'PicPay', 'Mercado Pago', 'PagBank', 'C6 Bank', 'Banco do Brasil', 'Next', 'XP', 'Rico', 'Pan', 'Neon', 'BTG']) {
      await pg.click(`.folha .cc-bancos label:has-text("${banco}")`); await pg.waitForTimeout(300);
      const slides = await pg.locator('.folha .cc-slide').count();
      for (let i = 0; i < slides; i++) {
        await pg.$eval('.folha [data-carrossel]', (t, k) => { const el = t.children[k]; t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: 'instant' }); }, i);
        await pg.waitForTimeout(250);
        conferir(await pg.$$eval('.folha .cc-slide img', (im) => Promise.all(im.map((x) => x.decode().then(() => true, () => false))).then((r) => r.every(Boolean))), `${n}: artes do ${banco}`);
        const desvio = await pg.$eval('.folha [data-carrossel]', (t, k) => { const a = t.getBoundingClientRect(), b = t.children[k].getBoundingClientRect(); return Math.abs(a.left + a.width / 2 - (b.left + b.width / 2)); }, i);
        conferir(desvio < 3, `${n}: ${banco} ${i + 1} no meio (${desvio})`);
        if (n === 'claro-390') await (await pg.$(`.folha .cc-slide >> nth=${i} >> .cc`)).screenshot({ path: `${process.argv[2]}/arte-${banco.replace(' ', '')}-${String(i).padStart(2, '0')}.png` });
      }
    }
    await pg.click('.folha .cc-bancos label:has-text("Original")'); await pg.waitForTimeout(400);
    await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/contas'; }); await pg.waitForSelector('.contas [data-nova-conta]'); await pg.waitForTimeout(600);
    await semVazar(pg, '.contas', `${n} contas`);
    await print(pg, `${n}-9-contas`, true);
    await pg.click('.contas [data-nova-conta]'); await folha(pg);
    conferir((await pg.locator('.folha .ini-banco-op:not([hidden])').count()) === 27, `${n}: 27 opções à vista em Nova conta`);
    await pg.click('.folha label:has([name=banco][value=caixa])');
    await salvar(pg);
    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cc-item');
    conferir((await bancosDoCadastro()).some(([x, novo]) => x === 'Caixa' && !novo), `${n}: Caixa com conta aparece`);
    await pg.click('.folha .cc-bancos label:has-text("Caixa")');
    await pg.click('.folha label:has([name=tipo][value=debito])');
    await pg.fill('.folha [name=final]', '2222');
    await salvar(pg);
    conferir(await pg.locator('.cc-mesa .cc--caixa').count() === 1, `${n}: cartão da Caixa`);

    await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
    // banco sem conta: salva do mesmo jeito, aqui criando a conta junto
    await pg.click('.folha .cc-bancos label:has-text("Original")'); await pg.waitForTimeout(500);
    await pg.click('.folha label:has([name=tipo][value=debito])'); await pg.fill('.folha [name=final]', '3333');
    await pg.selectOption('.folha [name=paga]', 'criar');
    await salvar(pg);
    conferir(await pg.locator('.cc-mesa .cc--original').count() === 1 && await pg.evaluate(() => Object.keys(window.__dados).length > 0 && JSON.stringify(window.__dados).includes('"banco":"original"')), `${n}: cartão com a conta criada junto`);
    // ou sem ligar a conta nenhuma
    await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
    await pg.click('.folha .cc-bancos label:has-text("Next")'); await pg.waitForTimeout(400);
    await pg.click('.folha label:has([name=tipo][value=debito])'); await pg.fill('.folha [name=final]', '4444');
    await salvar(pg);
    conferir(await pg.locator('.cc-mesa .cc--next').count() === 1, `${n}: cartão sem conta ligada`);
    // editar e fechar com mudança pede confirmação
    await pg.click('.cc-item:has(.cc--next)'); await pg.waitForSelector('.cc-aberto'); await pg.click('.cc-aberto [data-editar-cartao]'); await folha(pg);
    await pg.fill('.folha [name=final]', '5555'); await pg.click('.folha button[data-fechar]'); await pg.waitForTimeout(200);
    conferir(await pg.isVisible('.folha [data-descartar]'), `${n}: fechou sem perguntar`); await print(pg, `${n}-1e-descartar`);
    await pg.click('.folha [data-jogar]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(300);
    conferir(/4444/.test(await texto(pg, '.cc-mesa')), `${n}: descartar salvou`);

    // compra no crédito: entra na fatura e não pede vencimento nem "pago"
    await pg.click('.barra-telas [data-mais]'); await folha(pg);
    await print(pg, `${n}-2-mais`);
    await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.barra-telas__novo');
    await pg.click('.barra-telas__novo'); await folha(pg);
    await pg.fill('.folha [name=descricao]', 'Mercado');
    await pg.fill('.folha [name=valor]', '350,00');
    await pg.selectOption('.folha [name=categoria]', { index: 1 });
    await pg.click('.folha label:has([name=forma][value=credito])');
    await pg.waitForTimeout(200);
    const cartaoPlat = await pg.$eval('.folha [name=cartaoId]', (s) => [...s.options].find((o) => o.text.includes('4321')).value);
    if (await pg.isVisible('.folha [name=cartaoId]')) await pg.selectOption('.folha [name=cartaoId]', cartaoPlat); // um só na conta: já veio
    conferir(await pg.inputValue('.folha [name=cartaoId]') === cartaoPlat, `${n}: cartão do lançamento`);
    conferir(!(await pg.isVisible('.folha [name=vencimento]')), `${n}: crédito não deveria pedir vencimento`);
    conferir(!(await pg.isVisible('.folha label.interruptor:has([name=pago])')), `${n}: crédito não deveria ter "pago"`);
    conferir((await texto(pg, '.folha')).includes('Entra na fatura'), `${n}: aviso da fatura`);
    await semVazar(pg, '.folha', `${n} lançar`);
    await pg.locator('.folha [data-forma]').scrollIntoViewIfNeeded();
    await print(pg, `${n}-3-lancar`);
    await salvar(pg);

    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cc-item'); await pg.waitForTimeout(1200);
    await semVazar(pg, '.cartoes', `${n} tela`);
    await print(pg, `${n}-4-tela`, true);
    await pg.click('.cc-item >> nth=0'); await pg.waitForSelector('.cc-aberto'); await pg.waitForTimeout(900);
    let tx = await texto(pg, '.cc-aberto');
    conferir(tx.includes('Mercado') && tx.includes('350,00'), `${n}: compra na fatura (${tx.slice(0, 200)})`);
    conferir(tx.includes('7.650,00'), `${n}: limite disponível (${tx.slice(0, 200)})`);
    await semVazar(pg, '.cc-aberto', `${n} cartão`);
    await print(pg, `${n}-5-cartao`);
    await pg.click('.cc-aberto [data-pagar-fatura]');
    await pg.click('.cc-aberto [data-confirmar-fatura]');
    await pg.waitForTimeout(500);
    tx = await texto(pg, '.cc-aberto');
    conferir(tx.includes('Paga') && tx.includes('8.000,00'), `${n}: fatura paga (${tx.slice(0, 200)})`);
    await print(pg, `${n}-6-paga`);
    await fecharFolha(pg);

    // dentro da conta, no Painel
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio [data-banco="itau"]');
    await pg.click('.inicio [data-banco="itau"]'); await folha(pg);
    conferir(await pg.locator('.folha .cc-botao').count() === 2, `${n}: Itaú deveria mostrar 2 cartões`);
    await semVazar(pg, '.folha__corpo > :not(.cc-da-conta)', `${n} banco`);
    await pg.locator('.folha .cc-da-conta').scrollIntoViewIfNeeded();
    await print(pg, `${n}-7-conta`);
    await pg.click('.folha .cc-botao >> nth=1'); await folha(pg);
    conferir((await texto(pg, '.folha')).includes('9876'), `${n}: abre o cartão da conta`);
    await print(pg, `${n}-8-debito`);
    await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio .conta-peca');
    conferir(await pg.locator('.inicio [data-nova-conta]').count() === 0, `${n}: Painel sem "Nova conta"`);
    await ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
