// Cartões com o Firebase falso: cadastrar, comprar no crédito, ver a fatura e o
// limite, pagar, e os cartões dentro da conta. Data fixa: 21/12/2026.
// Uso: node tests/navegador/cartoes.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, fecharFolha, print, terminar } = t;

  const folha = async (pg) => { await pg.waitForSelector('.folha'); await pg.waitForTimeout(900); };
  const cadastrar = async (pg, { conta, tipo = 'credito', final, nome = '', limite, debito }) => {
    await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
    await pg.click(`.folha label:has([name=contaId][value=${conta}])`);
    if (tipo === 'debito') await pg.click('.folha label:has([name=tipo][value=debito])');
    await pg.fill('.folha [name=final]', final);
    await pg.fill('.folha [name=nome]', nome);
    if (tipo === 'credito') {
      await pg.selectOption('.folha [name=fechamento]', '15');
      await pg.selectOption('.folha [name=vencimento]', '22');
      await pg.fill('.folha [name=limite]', limite);
      if (debito) await pg.click('.folha label.interruptor:has([name=debitoAutomatico])');
    }
  };
  const salvar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForTimeout(600); const inv = await pg.$$eval('.folha :invalid', (e) => e.map((x) => x.name)).catch(() => []); if (inv.length) console.log('inválidos', inv); const av = await pg.$$eval('.aviso, .avisos *', (e) => e.map((x) => x.textContent)).catch(() => []); if (av.length) console.log('avisos', av); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(900); };

  for (const [tema, largura] of [['claro', 390], ['escuro', 390], ['claro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, tela: 'cartoes' });
    await pg.waitForSelector('.cartoes');
    await print(pg, `${n}-0-vazio`);

    await cadastrar(pg, { conta: 'conta_1', final: '4321', nome: 'Platinum', limite: '800000' });
    await semVazar(pg, '.folha', `${n} cadastro`);
    await print(pg, `${n}-1-cadastro`);
    await salvar(pg);
    await cadastrar(pg, { conta: 'conta_1', tipo: 'debito', final: '9876' });
    await salvar(pg);
    await cadastrar(pg, { conta: 'conta_3', final: '1111', limite: '200000' });
    await salvar(pg);
    conferir(await pg.locator('.cc-item').count() === 3, `${n}: deveria ter 3 cartões`);

    // aparência: passa para o lado e salva
    await pg.click('.cc-item >> nth=2'); await folha(pg);
    await pg.click('.folha [data-editar-cartao]'); await folha(pg);
    await pg.click('.folha [data-passo="1"]'); await pg.waitForTimeout(900);
    conferir(await pg.inputValue('.folha [name=estilo]') === 'platinum', `${n}: seta troca a aparência`);
    await pg.$eval('.folha [data-carrossel]', (e) => e.scrollTo({ left: e.scrollWidth })); await pg.waitForTimeout(900);
    conferir(await pg.inputValue('.folha [name=estilo]') === 'win', `${n}: arrastar escolhe a aparência`);
    await print(pg, `${n}-10-carrossel`);
    await semVazar(pg, '.folha', `${n} carrossel`);
    await salvar(pg);
    conferir(await pg.locator('.cc-item .cc-e--win').count() === 1, `${n}: aparência salva`);
    // inclinar o celular mexe o reflexo
    await pg.evaluate(() => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: 40, gamma: 20 })));
    await pg.waitForTimeout(200);
    conferir(await pg.$eval('.cc', (e) => e.style.getPropertyValue('--gx')) === '0.909', `${n}: reflexo`);

    // só aparecem os bancos em que já há conta; a Caixa só depois de ganhar uma
    const bancosDoCadastro = async () => {
      await pg.click('.cartoes [data-novo-cartao]'); await folha(pg);
      return pg.$$eval('.folha .cc-bancos small', (o) => o.map((x) => x.textContent));
    };
    const bancos = await bancosDoCadastro();
    conferir(!bancos.some((b) => /Reserva|Viagem|Carteira|ISA|Nubank|Caixa/.test(b)), `${n}: só bancos com conta (${bancos})`);
    conferir(new Set(bancos).size === bancos.length, `${n}: banco repetido (${bancos})`);
    conferir(!(await pg.isVisible('.folha [name=final]')), `${n}: o resto só aparece depois do banco`);
    await print(pg, `${n}-1b-bancos`);
    await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/contas'; }); await pg.waitForSelector('.contas [data-nova-conta]'); await pg.waitForTimeout(600);
    await semVazar(pg, '.contas', `${n} contas`);
    await print(pg, `${n}-9-contas`, true);
    await pg.click('.contas [data-nova-conta]'); await folha(pg);
    conferir((await pg.locator('.folha .ini-banco-op').count()) === 10, `${n}: 10 opções em Nova conta`);
    await pg.click('.folha label:has([name=banco][value=caixa])');
    await salvar(pg);
    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cc-item');
    conferir((await bancosDoCadastro()).includes('Caixa'), `${n}: Caixa com conta aparece`);
    await pg.click('.folha .cc-bancos label:has-text("Caixa")');
    await pg.click('.folha label:has([name=tipo][value=debito])');
    await pg.fill('.folha [name=final]', '2222');
    await salvar(pg);
    conferir(await pg.locator('.cc-item .cc--caixa').count() === 1, `${n}: cartão da Caixa`);

    // compra no crédito: entra na fatura e não pede vencimento nem "pago"
    await pg.click('.barra-telas [data-mais]'); await folha(pg);
    await print(pg, `${n}-2-mais`);
    await pg.click('.folha [data-novo-lancamento]'); await folha(pg);
    await pg.fill('.folha [name=descricao]', 'Mercado');
    await pg.fill('.folha [name=valor]', '35000');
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
    await pg.click('.cc-item >> nth=0'); await folha(pg);
    let tx = await texto(pg, '.folha');
    conferir(tx.includes('Mercado') && tx.includes('350,00'), `${n}: compra na fatura (${tx.slice(0, 200)})`);
    conferir(tx.includes('7.650,00'), `${n}: limite disponível (${tx.slice(0, 200)})`);
    await semVazar(pg, '.folha', `${n} cartão`);
    await print(pg, `${n}-5-cartao`);
    await pg.click('.folha [data-pagar-fatura]');
    await pg.click('.folha [data-confirmar-fatura]');
    await pg.waitForTimeout(500);
    tx = await texto(pg, '.folha');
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
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio .ini-tile');
    conferir(await pg.locator('.inicio [data-nova-conta]').count() === 0, `${n}: Painel sem "Nova conta"`);
    await ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
