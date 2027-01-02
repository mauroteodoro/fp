// Conta, forma e cartão no lançamento novo: saem do uso da pessoa, e o que ela escolhe à mão manda.
// O caso do Mauro (02/01/2027): conta Itaú no débito só pode ser o cartão de débito do Itaú.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const cartao = (id, tipo, contaId, final) => ({ id, tipo, contaId, final, bandeira: 'master', ...(tipo === 'credito' ? { fechamento: 3, vencimento: 10, limite: 9000 } : {}) });
  const CARTOES = [cartao('di', 'debito', 'conta_1', '6813'), cartao('dn', 'debito', 'conta_2', '6913'), cartao('cn', 'credito', 'conta_2', '2222'), cartao('cn2', 'credito', 'conta_2', '3333')];
  const g = (id, descricao, categoria, contaId, forma, cartaoId = '') => JSON.stringify({ id, descricao, categoria, contaId, forma, cartaoId, valor: '30.00', natureza: 'Despesa', pago: true, dataLancamento: '15/12/2026', vencimento: '15/12/2026' });
  const USO = [g(901, 'Padaria', 'Alimentação', 'conta_1', 'debito', 'di'), g(902, 'Padaria', 'Alimentação', 'conta_1', 'debito', 'di'), g(903, 'Gasolina', 'Transporte', 'conta_2', 'credito', 'cn2'), g(904, 'Gasolina', 'Transporte', 'conta_2', 'credito', 'cn2'), ...[905, 906, 907, 908, 909].map((i) => g(i, 'Loja', 'Compras', 'conta_1', 'pix'))];
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', `$& cartoes: ${JSON.stringify(CARTOES)},`).replace("{ id: 8, descricao: 'Cinema'", `${USO.join(', ')}, $&`);
  const estado = (pg) => pg.$eval('.folha form', (f) => [f.elements.contaId.value, f.querySelector('[name=forma]:checked')?.value || '', f.elements.cartaoId?.value || ''].join(' ').trim());
  const forma = (pg, nome) => pg.locator('.folha [data-forma] .segmento__op', { hasText: nome }).click();

  for (const [tema, largura] of [['claro', 390], ['escuro', 1280]]) {
    const n = `${tema}-${largura}`, { ctx, pg } = await t.abrir({ tema, largura, altura: largura > 800 ? 900 : 844, tela: 'extrato', dados });
    const novo = async () => { await pg.locator('[data-novo-global]:visible').first().click(); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(450); };
    const e = async (esperado, onde) => { const tem = await estado(pg); t.conferir(tem === esperado, `${n} ${onde}: ${tem} em vez de ${esperado}`); };
    await novo();
    t.conferir(!/Já vir marcado/.test(await t.texto(pg, '.folha')), `${n}: a opção manual continua`);
    await e('conta_1 pix', 'ao abrir');
    await pg.fill('.folha [name=descricao]', 'Gasolina'); await e('conta_2 credito cn2', 'gasolina');
    t.conferir(!await pg.isVisible('.folha [name=vencimento]'), `${n}: crédito pede vencimento`);
    await pg.fill('.folha [name=descricao]', 'Padaria'); await e('conta_1 debito di', 'padaria');
    t.conferir(await pg.isChecked('.folha [name=pago]') && await pg.isVisible('.folha [name=vencimento]'), `${n}: saiu do crédito e não voltou a pago hoje`);
    t.conferir(!await pg.isVisible('.folha [name=cartaoId]') && /6813/.test(await t.texto(pg, '.cartao-unico')), `${n}: um cartão só não é pergunta`);
    await pg.locator('.folha [data-forma]').scrollIntoViewIfNeeded(); await t.semVazar(pg, '.folha', n); await t.print(pg, `${n}-debito`);
    // à mão: não muda mais sozinho
    await pg.selectOption('.folha [name=contaId]', 'conta_2'); await forma(pg, 'Débito'); await e('conta_2 debito dn', 'conta 2 no débito');
    await pg.fill('.folha [name=descricao]', 'Gasolina'); await e('conta_2 debito dn', 'escolhido à mão');
    await forma(pg, 'Crédito'); await e('conta_2 credito cn2', 'dois cartões: o mais usado');
    const ops = await pg.$$eval('.folha [name=cartaoId] option', (o) => o.map((x) => x.value).join(' '));
    t.conferir(ops === 'cn cn2', `${n}: só os cartões da conta (${ops})`);
    await t.print(pg, `${n}-credito`);
    await pg.selectOption('.folha [name=cartaoId]', 'cn'); await e('conta_2 credito cn', 'cartão à mão');
    await pg.selectOption('.folha [name=contaId]', 'conta_1'); await e('conta_1 credito', 'Itaú sem crédito');
    t.conferir(/Nenhum cartão de crédito cadastrado em/.test(await t.texto(pg, '.folha [data-forma]')), `${n}: não explicou`);
    await forma(pg, 'Débito'); await e('conta_1 debito di', 'volta ao débito');
    await pg.fill('.folha [name=valor]', '25,00'); if (!await pg.inputValue('.folha [name=categoria]')) await pg.selectOption('.folha [name=categoria]', { index: 1 });
    // fechar sem salvar e voltar: o que estava escolhido continua
    await t.fecharFolha(pg); await novo(); await e('conta_1 debito di', 'rascunho');
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(500);
    if (await pg.locator('.folha [data-lancar]').count()) await pg.click('.folha [data-lancar]');
    await pg.waitForSelector('.folha', { state: 'detached' });
    const d = await pg.evaluate(() => window.__gravacoes.map((x) => x[2]).filter((x) => x?.descricao === 'Gasolina').at(-1));
    t.conferir(d?.contaId === 'conta_1' && d.forma === 'debito' && d.cartaoId === 'di', `${n}: gravou ${JSON.stringify(d)}`);
    // entrada: a conta também sai do uso
    await novo(); await pg.click('.folha [data-aba=entrada]'); await pg.waitForTimeout(200);
    t.conferir(await pg.inputValue('.folha [name=contaId]') !== '', `${n}: entrada sem conta`);
    await ctx.close();
  }
  await t.terminar();
})();
