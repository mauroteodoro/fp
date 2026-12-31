// Contagem de uso: nada sai sem o sim; com o sim, só nomes da lista; o dono vê o painel.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  const enviados = [];
  const rotas = async (ctx) => {
    await ctx.addInitScript(() => { globalThis.VARD_TESTAR_USO = true; });
    await ctx.route('**/uso', (r) => { enviados.push(r.request().postDataJSON()); r.fulfill({ json: { ok: true } }); });
    await ctx.route('**/uso/totais*', (r) => r.fulfill({ json: { totais: { 'tela.inicio': 9, 'tela.extrato': 4, 'lanc.falado': 3, 'lanc.falado_corrigido': 1, 'tour.passo1': 5, 'tour.fim': 2 }, teste: {} } }));
  };
  // a pesquisa já respondida, para o convite da contagem aparecer
  const dados = t.falso.replace("'userData/teste': {", "'userData/teste': { perfilNorte: { guia: true }, pesquisa: { aceite: false },");
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 1366, 768]]) {
    const n = `${tema}-${largura}`;
    enviados.length = 0;
    const { ctx, pg } = await t.abrir({ tema, largura, altura, dados, rotas });
    const ir = async (h) => { await pg.evaluate((x) => { location.hash = x; }, h); await pg.waitForTimeout(500); };
    await pg.waitForSelector('[data-uso="sim"]');
    conferir(!enviados.length, `${n}: enviou antes do sim`);
    await pg.screenshot({ path: `${process.argv[2]}/${n}-convite.png` });
    await pg.click('[data-uso="sim"]');
    await pg.waitForTimeout(800);
    await ir('#/extrato'); await ir('#/metas');
    await pg.evaluate(async () => { const m = await import('/app/js/dados/uso.js'); await m.enviarUso(); });
    const nomes = enviados.flatMap((e) => Object.keys(e.eventos));
    conferir(nomes.includes('tela.extrato') && nomes.includes('tela.metas'), `${n}: faltou contagem (${nomes})`);
    conferir(enviados.every((e) => Object.keys(e).join() === 'eventos' && Object.values(e.eventos).every(Number.isInteger)), `${n}: foi mais que números`);
    await ir('#/ajustes');
    await pg.locator('[data-contagem]').evaluate((c) => c.click());
    await pg.waitForTimeout(600);
    enviados.length = 0;
    await ir('#/extrato');
    await pg.evaluate(async () => { const m = await import('/app/js/dados/uso.js'); await m.enviarUso(); });
    conferir(!enviados.length, `${n}: enviou depois de desligar`);
    await ctx.close();
  }
  const { ctx, pg } = await t.abrir({ tela: 'comunidade', rotas: async (c) => { await rotas(c); await c.route('**/pessoas', (r) => r.fulfill({ json: { total: 12, novas: 3, lugar: 4, desde: Date.UTC(2026, 10, 3), dono: true } })); await c.route('**/pessoas/lista', (r) => r.fulfill({ json: { pessoas: [], espera: 7 } })); } });
  await pg.waitForSelector('.uso__lista', { timeout: 8000 }).catch(() => conferir(false, 'painel do dono não apareceu'));
  await pg.screenshot({ path: `${process.argv[2]}/painel.png`, fullPage: true });
  await ctx.close();
  await t.terminar();
})();
