// A lupa com o Firebase falso: busca enquanto digita e abre o lançamento no extrato.
// Uso: node tests/navegador/busca.cjs <pasta-de-saida>
const falso = require('fs').readFileSync(require('path').join(__dirname, 'firebase-falso.mjs'), 'utf8');
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print, terminar } = t;
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura });
    await print(pg, `${n}-0-topo`);
    await semVazar(pg, '.cabecalho', `${n} topo`);
    await pg.click('[data-buscar]'); await pg.waitForSelector('.busca'); await pg.waitForTimeout(400);
    await pg.keyboard.type('alug');
    await pg.waitForTimeout(300);
    const tx = await texto(pg, '.folha');
    conferir(/Aluguel/.test(tx) && /Conta fixa/.test(tx), `${n}: achou a fixa (${tx.slice(0, 200)})`);
    await semVazar(pg, '.folha', `${n} busca`);
    await print(pg, `${n}-1-busca`);
    await pg.click('.busca__lista button >> nth=0'); await pg.waitForTimeout(900);
    conferir(await pg.locator('.extrato-raiz').count() === 1, `${n}: foi para o extrato`);
    conferir(/Aluguel/.test(await texto(pg, '.folha')), `${n}: abriu o lançamento`);
    await print(pg, `${n}-2-aberto`);
    await ctx.close();
    // lançamentos antigos: sem `id` por dentro, com `id` diferente do documento ou sem vencimento
    const antigo = "{ natureza: 'Receita', categoria: 'Outros', valor: '1200.00', pago: true, contaId: 'conta_3',";
    const dados = falso.replace("  'userData/teste/despesas': [", `  'userData/teste/despesas': [
      ${antigo} __doc: 'velho_a', descricao: 'Teste A', vencimento: '25/10/2026' },
      ${antigo} __doc: 'velho_b', id: 777, descricao: 'Teste B', vencimento: '18/10/2026' },
      ${antigo} id: 778, descricao: 'Teste C', dataLancamento: '17/10/2026 10:20' },`);
    const v = await abrir({ tema, largura, dados });
    for (const [nome, doc] of [['Teste A', 'velho_a'], ['Teste B', 'velho_b'], ['Teste C', '778']]) {
      await v.pg.click('[data-buscar]'); await v.pg.waitForSelector('.busca');
      await v.pg.fill('.busca input', nome); await v.pg.click('.busca__lista button');
      await v.pg.waitForSelector('.folha [data-apagar]');
      await v.pg.click('.folha [data-apagar]'); await v.pg.click('[data-confirmar-apagar]');
      await v.pg.waitForSelector('.folha', { state: 'detached' });
      const apagados = await v.pg.evaluate(() => window.__gravacoes.filter(([a, c]) => a === 'deleteDoc' && /despesas/.test(c)).map(([, c]) => c.split('/').pop()));
      conferir(apagados.at(-1) === doc, `${n}: ${nome} apagou ${apagados.join()}`);
      await v.pg.click('[data-buscar]'); await v.pg.fill('.busca input', nome); await v.pg.waitForSelector('.busca__vazio');
      await t.fecharFolha(v.pg);
    }
    await v.ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
