// Correções do teste de 01/jan/2027: sinal e rótulo na Carteira, escolha do modelo do
// cartão e as transições da apresentação no celular.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, texto, semVazar, print } = t;
  const c = (id, nome, v, cat, x = '') => `{ id: ${id}, descricao: '${nome}', valor: '${v}', natureza: 'Despesa', categoria: '${cat}', contaId: 'conta_1', forma: 'credito', cartaoId: 'c1', pago: false, dataLancamento: '15/12/2026', vencimento: '20/01/2027'${x} }`;
  const dados = t.falso
    .replace(/perfil: \{ nome: 'Mauro Teodoro'.*\},\n/, "perfil: { nome: 'Mauro Teodoro', regime: 'PJ', salario: '' }, perfilNorte: { guia: true, recebePJ: 'variado' },\n")
    .replace(/configHolerite: \{[\s\S]*?\n    \},\n/, 'configHolerite: {},\n').replace(/metas: \[.*\],\n/, 'metas: [],\n')
    .replace('reservaPessoal: { valor: 400 },', "cartoes: [{ id: 'c1', tipo: 'credito', contaId: 'conta_1', final: '1111', bandeira: 'visa', fechamento: 5, vencimento: 20, limite: 3000 }],")
    .replace(/'userData\/teste\/contas': \[[\s\S]*?\n  \],/, "'userData/teste/contas': [{ id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 774.79, ordem: 0 }, { id: 'c_padrao', nome: 'Carteira', saldoInicial: 0, ordem: 4 }, { id: 'n', nome: 'Nubank', banco: 'nubank', saldoInicial: 0, ordem: 5 }],")
    .replace(/'userData\/teste\/despesas': \[[\s\S]*?\n  \],/, `'userData/teste/despesas': [${c(1, 'Aluguel', '200.00', 'Casa')}, ${c(2, 'PS5', '500.00', 'Lazer', ', totalParcelas: 10, parcelaAtual: 1')}, ${c(3, 'Tênis', '200.00', 'Compras')}],`);
  const quando = new Date(2027, 0, 1, 10);

  for (const [tema, largura] of [['claro', 390], ['escuro', 360], ['claro', 1280]]) {
    const n = `${tema}-${largura}`;
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'inicio', dados, quando });
    await pg.waitForSelector('.ini-pode');
    const pode = await texto(pg, '.ini-pode');
    conferir(/Vai faltar dinheiro/.test(pode) && /−R\$\s?125,21/.test(pode) && /20 de janeiro de 2027/.test(pode), `${n}: "pode gastar" sem rótulo, sinal ou data: ${pode}`);
    await pg.click('.ini-pode'); await pg.waitForSelector('.folha .ini-pode__arco');
    conferir(/86% das contas/.test(await texto(pg, '.folha')), `${n}: sem o anel com a porcentagem`);
    await pg.keyboard.press('Escape'); await pg.waitForSelector('.folha', { state: 'detached' });
    await pg.evaluate(() => { location.hash = '#/analise/mes'; }); await pg.waitForSelector('.ini-saldos');
    const sobra = await texto(pg, '[data-saldo=salario]');
    conferir(/Falta cobrir/.test(sobra) && /−R\$\s?900,00/.test(sobra) && !/100%/.test(sobra) && await pg.locator('[data-saldo=salario] .ini-meta__barra').count() === 0, `${n}: gasto aparece como faturamento: ${sobra}`);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.contas-fila');
    const fim = await pg.$$eval('.contas-fila > li', (l) => { const v = l.filter((e) => e.offsetWidth), b = v.at(-1).getBoundingClientRect(), a = v[0].getBoundingClientRect(); return [Math.round(a.width), Math.round(b.width), v.length]; });
    conferir(Math.abs(fim[0] - fim[1]) < 2, `${n}: blocos de conta desiguais ${fim}`);
    await semVazar(pg, '.inicio', `${n} carteira`);
    await print(pg, `${n}-1-carteira`, largura < 800);
    if (largura < 800) { await pg.evaluate(() => scrollTo(0, 330)); await pg.waitForTimeout(400); await print(pg, `${n}-2-rolada`); }
    await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForTimeout(700);
    conferir(/Janeiro fecha negativo[\s\S]*−R\$\s?900,00/.test(await texto(pg, '.extrato')), `${n}: extrato negativo sem sinal`);
    await print(pg, `${n}-3-extrato`);
    await pg.evaluate(() => { location.hash = '#/analise/mes'; }); await pg.waitForTimeout(900); await print(pg, `${n}-4-analise`, largura < 800);
    await pg.evaluate(() => { location.hash = '#/analise/frente'; }); await pg.waitForTimeout(700);
    conferir(!/Adiar PS5/.test(await texto(pg, '.analise')), `${n}: manda adiar parcela do cartão`);
    await print(pg, `${n}-5-frente`, largura < 800);

    await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForTimeout(600);
    await pg.locator('[data-novo-cartao]').first().click(); await pg.waitForSelector('.cc-bancos'); await pg.waitForTimeout(500);
    await pg.locator('.cc-bancos label', { hasText: /^\s*Nubank\s*$/ }).first().click(); await pg.waitForTimeout(1200);
    const visto = await pg.evaluate(() => {
      const f = document.querySelector('.folha').getBoundingClientRect(), q = (s) => document.querySelector(s).getBoundingClientRect();
      const topo = q('.folha .folha__topo'), m = q('[data-modelos]'), cc = [...document.querySelectorAll('.cc-slide')][0].getBoundingClientRect();
      return { topo: topo.top >= f.top - 1, modelos: m.top >= topo.bottom - 1, cartao: cc.top >= topo.bottom - 1 && cc.bottom <= innerHeight };
    });
    conferir(visto.topo && visto.modelos && visto.cartao, `${n}: escolhido o banco, o modelo não fica à vista ${JSON.stringify(visto)}`);
    await print(pg, `${n}-6-modelo`);
    await pg.click('[data-modelo="3"]'); await pg.waitForTimeout(900);
    conferir(await pg.inputValue('.folha [name=estilo]') === 'ultravioleta' && await pg.getAttribute('[data-modelo="3"]', 'aria-pressed') === 'true', `${n}: o nome não escolheu o modelo`);
    await semVazar(pg, '.folha', `${n} modelo`);
    await print(pg, `${n}-7-modelo-escolhido`);
    await ctx.close();
  }

  // a apresentação: o celular fica no mesmo lugar e os cartões nunca aparecem um sobre o outro
  const agente = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 360, 640]]) {
    const n = `${tema}-${largura}-apresentacao`;
    const { pg, ctx } = await t.abrir({ tema, largura, altura, entrar: false, agente, tela: 'inicio' });
    await pg.waitForSelector('[data-sobre]', { timeout: 15000 }); await pg.click('[data-sobre]'); await pg.waitForSelector('.entrada'); await pg.waitForTimeout(900);
    const passo = () => pg.$eval('.entrada', (e) => e.dataset.passo);
    const lugares = [];
    for (let i = 0; i < 20; i++) {
      const p = await passo();
      if (p === 'instalar') break;
      if (p === 'cartoes') await pg.click('[data-cartao-demo="2"]');
      if (p === 'mais') await pg.click('[data-ver=conquistas]');
      const fora = await pg.evaluate(() => { const b = document.querySelector('[data-ent-seguir]').getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - document.querySelector('.entrada').clientWidth / 2); });
      conferir(fora < 2, `${n} ${p}: a tela andou ${fora}px para o lado`);
      lugares.push([p, ...await pg.$eval('.ent__fone', (e) => [e.offsetTop, e.offsetWidth])]);
      await pg.click('[data-ent-seguir]'); await pg.waitForTimeout(800);
    }
    conferir(lugares.length > 5 && new Set(lugares.map(([, a, b]) => `${a}/${b}`)).size === 1, `${n}: o celular muda de lugar ${JSON.stringify(lugares)}`);
    conferir(await passo() === 'instalar' && await pg.$eval('.ent__fone', (e) => getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).opacity === '0'), `${n}: o celular fica por baixo das instruções`);
    await print(pg, `${n}-instalar`);
    await ctx.close();
  }
  await t.terminar();
})();
