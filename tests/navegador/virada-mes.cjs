// Na virada do mês, conta atrasada segue valendo até ser paga, e o que se faz na
// janela aberta pela Carteira vale para o mês DA CONTA, não para o mês do relógio.
const { preparar } = require('./comum.cjs');
(async () => {
  const t = await preparar(process.argv[2] || '/tmp/virada-mes');
  const ok = (v, m) => t.conferir(v, m), igual = (x, y, m) => t.conferir(x === y, `${m}: ${x} e ${y}`);
  const caso = async (nome, f) => { await f(); console.log('ok', nome); };
  const conta = { id: 'c1', nome: 'Itaú corrente', banco: 'itau', saldoInicial: 1000, tipo: 'conta' };
  const base = { natureza: 'Despesa', contaId: 'c1', categoria: 'Casa' };
  const D = {
    'userData/teste': { termos: { versao: '9999-12-31' }, perfil: {} },
    'userData/teste/contas': [conta], 'userData/teste/categorias': [],
    'userData/teste/despesas': [
      { ...base, id: 1, descricao: 'Conta de luz', valor: 187.42, vencimento: '22/12/2026', pago: false },
      { ...base, id: 2, descricao: 'Internet', valor: 99.9, isRecorrente: true, vencimentoOriginal: '28/11/2026', pagamentos: { 202611: '28/11/2026' } },
      { ...base, id: 3, descricao: 'Aluguel', valor: 300, isRecorrente: true, vencimentoOriginal: '05/12/2026', pagamentos: { 202612: '05/12/2026' } },
    ],
  };
  const a = t.falso.indexOf('const DADOS = {'), b = t.falso.indexOf('\n};', a) + 3;
  const dados = `${t.falso.slice(0, a)}const DADOS = ${JSON.stringify(D)};${t.falso.slice(b)}`;
  const gastar = (pg) => pg.evaluate(() => document.querySelector('.inicio').innerText.match(/Pode gastar\s+R\$\s?([\d.,]+)/)?.[1]);
  const pagamentos = (pg, id) => pg.evaluate((i) => { const g = JSON.stringify(window.__gravacoes); const m = [...g.matchAll(/"pagamentos":(\{[^}]*\})/g)].map((x) => x[1]); return m.filter((x) => x.includes(i)).pop() || g.slice(0, 300); }, id);
  const pagar = async (pg, nome) => {
    await pg.locator('.olho', { hasText: nome }).first().click();
    await pg.waitForSelector('.folha [data-pagar]');
    await pg.click('.folha [data-pagar]');
    await pg.waitForFunction(() => /Desmarcar/.test(document.querySelector('.folha [data-pagar]')?.innerText || ''));
    await t.fecharFolha(pg);
  };

  await caso('conta de dezembro segue no Fique de olho e no pode gastar em janeiro', async () => {
    const { pg } = await t.abrir({ largura: 390, tela: 'inicio', dados, quando: new Date(Date.UTC(2027, 0, 2, 13)) });
    const olho = (await t.textos(pg, '.olho')).join(' | ');
    ok(/Conta de luz/.test(olho) && /Internet/.test(olho), olho);
    const antes = await gastar(pg);
    await pg.click('[data-gastar]');
    await pg.waitForSelector('.folha');
    ok(/Conta de luz, venceu 22\/12/.test(await t.texto(pg, '.folha')), 'o detalhe diz quando venceu');
    await t.fecharFolha(pg);
    await pagar(pg, 'Internet');
    igual(await gastar(pg), antes, 'pagar o atrasado não muda o que sobra');
    ok(/"202612":/.test(await pagamentos(pg, '202611')) && !/"202701":/.test(await pagamentos(pg, '202611')), `marca dezembro, não janeiro: ${await pagamentos(pg, '202611')}`);
    ok(!/Venceu[^|]*Internet/.test((await t.textos(pg, '.olho')).join(' | ')), 'paga, some dos atrasados');
  });
  await caso('no fim de dezembro, pagar o aluguel de janeiro marca janeiro', async () => {
    const { pg } = await t.abrir({ largura: 390, tela: 'inicio', dados, quando: new Date(Date.UTC(2026, 11, 31, 13)) });
    await pg.locator('.olho', { hasText: 'Aluguel' }).first().click();
    await pg.waitForSelector('.folha [data-editar]');
    await pg.click('.folha [data-editar]');
    await pg.waitForSelector('[data-mes-fixo]');
    ok(/janeiro de 2027/.test(await t.texto(pg, '[data-mes-fixo]')), 'editar também vale para janeiro');
    await t.fecharFolha(pg);
    await t.fecharFolha(pg).catch(() => {});
    await pagar(pg, 'Aluguel');
    ok(/"202701":/.test(await pagamentos(pg, '05/12/2026')) && /"202612":/.test(await pagamentos(pg, '05/12/2026')), await pagamentos(pg, '05/12/2026'));
  });
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
