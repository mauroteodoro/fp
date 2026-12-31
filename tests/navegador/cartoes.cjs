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
    conferir(await pg.locator('.lq .cc-e--prime').count() === 1, `${n}: aparência salva`);

    // o leque: passar o dedo levanta o que está embaixo dele; tocar deita o cartão na frente
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio');
    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cc-item'); await pg.waitForTimeout(1500);
    const medidas = () => pg.$$eval('.lq-c', (els) => els.map((e) => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, l: q.width, a: q.height, z: +e.style.zIndex }; }));
    const palco = await (await pg.$('.lq')).boundingBox();
    let m = await medidas();
    conferir(m.every((q) => q.a > q.l), `${n}: todos em pé`);
    conferir(m[0].z > m[1].z && m[1].z > m[2].z, `${n}: um por cima do outro`);
    const ultimo = m[2].x + m[2].l - 15, meio = palco.y + palco.height / 2;
    await pg.mouse.move(palco.x + 20, meio); await pg.mouse.down();
    for (let i = 1; i <= 10; i++) { await pg.mouse.move(palco.x + 20 + ((ultimo - palco.x - 20) * i) / 10, meio); await pg.waitForTimeout(16); }
    await pg.waitForTimeout(700);
    const levantado = await medidas();
    conferir(levantado[2].y < levantado[0].y - 20 && levantado[2].a > levantado[0].a, `${n}: o do dedo se levanta (${JSON.stringify(levantado)})`);
    conferir((await texto(pg, '[data-legenda]')).includes('1111'), `${n}: legenda do cartão levantado`);
    await print(pg, `${n}-11-leque`);
    await pg.mouse.up();
    conferir(await pg.locator('.cc-aberto').count() === 0, `${n}: passear com o dedo não abre`);
    await pg.mouse.click(ultimo, meio); await pg.waitForTimeout(1100);
    m = await medidas();
    conferir(m[2].l > m[2].a && m[2].z > m[0].z && m[2].z > m[1].z, `${n}: o tocado deita na frente`);
    conferir(await pg.locator('.cc-aberto').count() === 1, `${n}: informações do cartão`);
    await semVazar(pg, '.cc-aberto', `${n} aberto`);
    await print(pg, `${n}-12-aberto`, true);
    await pg.mouse.click(palco.x + palco.width / 2, palco.y + palco.height - 60); await pg.waitForTimeout(1100);
    m = await medidas();
    conferir(m.every((q) => q.a > q.l) && await pg.locator('.cc-item').count() === 3, `${n}: tocar de novo volta ao leque`);

    // todos os bancos aparecem; os sem conta dizem "criar conta"
    const bancosDoCadastro = async () => {
      await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
      return pg.$$eval('.folha .cc-bancos label', (o) => o.map((x) => [x.querySelector('small').textContent, !!x.querySelector('em')]));
    };
    const bancos = await bancosDoCadastro();
    conferir(bancos.length >= 70 && ['Sicoob', 'Cora', 'BTG', 'Pan', 'Neon', 'Agibank', 'BMG', 'Original', 'Santander', 'Caixa', 'PicPay', 'C6 Bank', 'Banco do Brasil', 'Next', 'XP', 'Rico'].every((b) => bancos.some(([x, novo]) => x === b && novo)), `${n}: todos os bancos (${bancos})`);
    conferir(!(await pg.isVisible('.folha [name=final]')), `${n}: o resto só aparece depois do banco`);
    await print(pg, `${n}-1b-bancos`);
    await pg.click('.folha .cc-bancos label:has-text("Nubank")'); await pg.waitForTimeout(700);
    conferir(await pg.locator('.folha .cc--nubank').count() === 3, `${n}: prévia do Nubank`);
    conferir(await pg.locator('.folha .cc-slide').count() === 3, `${n}: Roxinho, Empresas e Ultravioleta`);
    await print(pg, `${n}-1c-nubank`);
    // inclinar o celular mexe o reflexo
    await pg.evaluate(() => { for (let i = 0; i < 30; i++) dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 40, gamma: 20 })); });
    await pg.waitForTimeout(200);
    conferir(await pg.$eval('.folha .cc', (e) => e.style.getPropertyValue('--gx')) === '0.667', `${n}: reflexo`);

    await pg.click('.folha .cc-bancos label:has-text("Original")'); await pg.waitForTimeout(700);
    conferir(await pg.locator('.folha .cc--original').count() === 3 && (await pg.getAttribute('.folha .cc--original img', 'src')).endsWith('original-verde.svg') && !(await pg.isVisible('.folha [name=final]')), `${n}: prévia sem conta`);
    conferir((await pg.textContent('.folha [type=submit]')).includes('Criar conta Original'), `${n}: botão criar conta`);
    await print(pg, `${n}-1d-original`);
    // cada banco: percorre as aparências e confere que todas as artes carregam
    for (const banco of ['Santander', 'Bradesco', 'Itaú', 'Caixa', 'Revolut', 'Inter', 'Nubank', 'Original', 'PicPay', 'Mercado Pago', 'PagBank', 'C6 Bank', 'Banco do Brasil', 'Next', 'XP', 'Rico']) {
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
    conferir(await pg.locator('.lq .cc--caixa').count() === 1, `${n}: cartão da Caixa`);

    await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
    await pg.click('.folha .cc-bancos label:has-text("Original")'); await pg.waitForTimeout(500);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('[data-form-conta]'); await pg.waitForTimeout(600);
    conferir(await pg.$eval('.folha [name=banco]:checked', (e) => e.value) === 'original', `${n}: nova conta já no Original`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha [data-carrossel] .cc--original'); await pg.waitForTimeout(600);
    conferir(await pg.isVisible('.folha [name=final]'), `${n}: volta ao cartão com a conta criada`);
    await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cc-item');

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
    await pg.selectOption('.folha [name=cartaoId]', cartaoPlat);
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
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio .ini-tile');
    conferir(await pg.locator('.inicio [data-nova-conta]').count() === 0, `${n}: Painel sem "Nova conta"`);
    await ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
