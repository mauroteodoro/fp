// Assistente: responde no aparelho, só grava depois do Confirmar e, com a IA
// ligada (módulos falsos no lugar do Firebase AI Logic), usa as ferramentas.
const { preparar } = require('./comum.cjs');

const js = (body) => ({ contentType: 'text/javascript', body });
const IA_FALSA = async (ctx) => {
  await ctx.route('**/app/js/dados/ia-config.js', (r) => r.fulfill(js("export const CHAVE_APP_CHECK = 'teste'; export const MODELO = 'falso';")));
  await ctx.route('**/13.5.1/firebase-app.js', (r) => r.fulfill(js('export const initializeApp = () => ({});')));
  await ctx.route('**/13.5.1/firebase-app-check.js', (r) => r.fulfill(js('export const initializeAppCheck = () => {}; export class ReCaptchaEnterpriseProvider {}')));
  await ctx.route('**/13.5.1/firebase-ai.js', (r) => r.fulfill(js(`
    export class GoogleAIBackend {}
    export const getAI = () => ({});
    const x = (o) => o; export const Schema = { object: x, string: x, number: x, integer: x, boolean: x };
    export const getGenerativeModel = () => ({ startChat: () => ({ async sendMessage(m) {
      if (typeof m === 'string') return { response: { functionCalls: () => [{ name: 'consultar_periodo', args: { de: '2026-12-01', ate: '2026-12-31' } }], text: () => '' } };
      window.__ferramenta = m[0].functionResponse.response;
      return { response: { functionCalls: () => undefined, text: () => 'Resposta da IA' } };
    } }) });`)));
};

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { pg, ctx } = await t.abrir({ tema, largura });
    const enviar = async (q) => { await pg.fill('.as-caixa input', q); await pg.press('.as-caixa input', 'Enter'); await pg.waitForTimeout(250); };
    const gravadas = () => pg.evaluate(() => window.__gravacoes.length);
    // o tom é escolhido uma vez, em Configurações; a conversa não tem seletor
    await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('[data-tom="sincerao"]');
    await pg.click('[data-tom="sincerao"]');
    await t.semVazar(pg, '.conf', `configurações ${largura}`);
    await t.print(pg, `configuracoes-${tema}-${largura}`, true);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-assistente]');
    await pg.click('[data-assistente]'); await pg.waitForSelector('.as-caixa');
    t.conferir(await pg.locator('.as [name=tom]').count() === 0, 'seletor de tom ainda na conversa');
    await enviar('quanto gastei este mês?');
    t.conferir(/você gastou R\$/.test(await t.texto(pg, '.as-falas')), `sem total (${largura})`);
    await enviar('gastei 25,90 no mercado ontem');
    t.conferir((await gravadas()) === 0, 'gravou antes de confirmar');
    await pg.click('[data-confirmar]'); await pg.waitForTimeout(700);
    t.conferir((await gravadas()) > 0, 'não gravou depois de confirmar');
    t.conferir(/Salvo no extrato/.test(await t.texto(pg, '.as-falas')), 'sem aviso de salvo');
    await t.semVazar(pg, '.as', `assistente ${largura}`);
    await t.print(pg, `assistente-${tema}-${largura}`);
    await t.fecharFolha(pg);
    await ctx.close();
  }
  const { pg } = await t.abrir({ rotas: IA_FALSA });
  await pg.click('[data-assistente]'); await pg.waitForSelector('.as-caixa');
  await pg.click('.as .interruptor');
  await pg.fill('.as-caixa input', 'como foi meu mês?'); await pg.press('.as-caixa input', 'Enter');
  await pg.waitForTimeout(800);
  t.conferir(/Resposta da IA/.test(await t.texto(pg, '.as-falas')), 'IA não respondeu');
  t.conferir(await pg.evaluate(() => window.__ferramenta?.gasto_ate_hoje > 0), 'ferramenta sem números');
  await t.terminar();
})();
