// A lupa com o Firebase falso: busca enquanto digita e abre o lançamento no extrato.
// Uso: node tests/navegador/busca.cjs <pasta-de-saida>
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
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
