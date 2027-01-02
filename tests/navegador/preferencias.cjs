// As escolhas de Configurações não se perdem: ao sair e entrar, num ícone novo da tela
// inicial do iPhone (memória vazia) e quando outra pessoa entra no mesmo aparelho.
const fs = require('fs');
const path = require('path');
const { preparar } = require('./comum.cjs');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
/** O Firebase falso com o que a conta já guardava. */
const comConta = (p) => falso.replace("'userData/teste': {", () => `'userData/teste': { preferencias: ${JSON.stringify(p)},`);

(async () => {
  const t = await preparar(process.argv[2]);
  const autenticador = async ({ ctx, pg }) => {
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasUserVerification: true, isUserVerified: true, hasResidentKey: true, automaticPresenceSimulation: true } });
    return { cdp, authenticatorId };
  };
  const daConta = (pg) => pg.evaluate(() => window.__dados['userData/teste'].preferencias);
  const local = (pg, k) => pg.evaluate((x) => localStorage.getItem(x), k);
  const digitar = async (pg, n) => { for (const d of n) await pg.click(`.bloqueio [data-n="${d}"]`); };
  const titulo = (pg, x) => pg.waitForFunction((y) => document.querySelector('.bloqueio [data-titulo]')?.textContent === y, x);
  const livre = (pg) => pg.waitForSelector('.bloqueio', { state: 'detached' });
  const marcado = (pg, s) => pg.locator(`${s}[aria-checked="true"], ${s}:checked`).count();
  const entrar = async (pg) => { await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com'); await pg.fill('input[name=senha]', 'certa'); await pg.click('.login [type=submit]'); await pg.waitForSelector('.barra-telas'); };
  // o app pergunta uma vez se o aparelho tem biometria: o autenticador precisa vir antes da tela
  const ajustes = async (pg) => { await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('.conf'); };
  const sair = async (pg) => { await pg.click('[data-sair]'); await pg.waitForSelector('.login'); };
  /** Fecha o app de vez e abre de novo: só assim o bloqueio é pedido. */
  const reabrir = async (pg) => {
    await pg.evaluate(() => { const por = Storage.prototype.setItem; sessionStorage.removeItem('norte:pin-aberto'); Storage.prototype.setItem = function (k, v) { if (k !== 'norte:pin-aberto') por.call(this, k, v); }; });
    await pg.reload(); await pg.waitForSelector('.barra-telas', { state: 'attached' });
  };

  // 1. escolhe tudo e confere que foi para a conta
  const a = await t.abrir({ agente: IPHONE });
  const deA = await autenticador(a); await ajustes(a.pg);
  t.conferir(!(await daConta(a.pg))?.tom, 'gravou o tom que ninguém escolheu');
  await a.pg.click('[data-tom="sincerao"]');
  await a.pg.click('[data-tema-pref="escuro"]');
  await a.pg.click('label:has([data-ia])');
  await a.pg.click('label:has([data-biometria])'); await a.pg.waitForSelector('[data-biometria]:checked', { state: 'attached' });
  await a.pg.click('label:has([data-pin])'); await titulo(a.pg, 'Crie um PIN'); await digitar(a.pg, '2580'); await titulo(a.pg, 'Repita o PIN'); await digitar(a.pg, '2580'); await livre(a.pg);
  await a.pg.waitForTimeout(600);
  const salvas = await daConta(a.pg);
  t.conferir(salvas?.tom === 'sincerao' && salvas.ia === '0' && salvas.tema === 'escuro' && salvas.bloqueio?.ios?.biometria && salvas.bloqueio.ios.pin === true, `conta: ${JSON.stringify(salvas)}`);
  t.conferir(!/resumo|"sal"/.test(JSON.stringify(salvas)), 'o PIN foi para a conta');

  // 2. sai e entra: o Face ID volta sozinho, o PIN é criado de novo
  await sair(a.pg); t.conferir(!await local(a.pg, 'norte:pin'), 'o bloqueio ficou com ninguém na conta');
  await entrar(a.pg); await titulo(a.pg, 'Crie um PIN'); await t.semVazar(a.pg, '.bloqueio', 'recriar'); await t.print(a.pg, 'recriar-pin');
  await digitar(a.pg, '1470'); await titulo(a.pg, 'Repita o PIN'); await digitar(a.pg, '1470'); await livre(a.pg);
  t.conferir(await marcado(a.pg, '[data-tom="sincerao"]') === 1, 'saiu e entrou: perdeu o tom');
  const p = JSON.parse(await local(a.pg, 'norte:pin'));
  t.conferir(p.biometria === salvas.bloqueio.ios.biometria && p.resumo && !p.soConfirma && !p.recriar, `saiu e entrou: ${JSON.stringify(p)}`);

  // 3. ícone novo: memória vazia, tema posto sozinho, a mesma chave do rosto no aparelho
  const { credentials } = await deA.cdp.send('WebAuthn.getCredentials', { authenticatorId: deA.authenticatorId });
  const iconeNovo = (ctx) => ctx.addInitScript(() => { if (!localStorage.getItem('teste:novo')) { localStorage.setItem('teste:novo', '1'); localStorage.setItem('norte:tema', 'sistema'); localStorage.setItem('norte:tema-auto', '1'); } });
  const soRosto = { ...salvas, bloqueio: { ios: { casa: 'localhost', biometria: salvas.bloqueio.ios.biometria } } };
  const b = await t.abrir({ agente: IPHONE, dados: comConta(soRosto), tema: 'sistema', rotas: iconeNovo });
  const deB = await autenticador(b);
  for (const credential of credentials) await deB.cdp.send('WebAuthn.addCredential', { authenticatorId: deB.authenticatorId, credential });
  await ajustes(b.pg);
  t.conferir(await marcado(b.pg, '[data-tom="sincerao"]') === 1, 'ícone novo: perdeu o tom');
  t.conferir(await marcado(b.pg, '[data-tema-pref="escuro"]') === 1 && await b.pg.evaluate(() => document.documentElement.dataset.tema) === 'escuro', 'ícone novo: perdeu o tema');
  t.conferir(await marcado(b.pg, '[data-ia]') === 0, 'ícone novo: a IA voltou ligada');
  await b.pg.waitForSelector('[data-biometria]:checked', { state: 'attached' });
  t.conferir(!await b.pg.locator('.bloqueio').count(), 'ícone novo: trancou logo depois do login');
  await b.pg.locator('[data-seguranca]').scrollIntoViewIfNeeded(); await t.print(b.pg, 'icone-novo');
  await reabrir(b.pg); await livre(b.pg); // o rosto de antes abre
  t.conferir(await b.pg.evaluate(() => !document.getElementById('app').inert), 'ícone novo: não abriu com o rosto');
  // sem conseguir abrir: sai da conta e, ao entrar, não tranca de novo
  await deB.cdp.send('WebAuthn.setUserVerified', { authenticatorId: deB.authenticatorId, isUserVerified: false });
  await reabrir(b.pg); await b.pg.waitForSelector('.bloqueio--porta');
  await b.pg.click('.bloqueio [data-lado]'); await b.pg.click('.bloqueio [data-lado]'); await b.pg.waitForSelector('.login'); await livre(b.pg);
  await entrar(b.pg); await b.pg.waitForTimeout(600);
  t.conferir(!await local(b.pg, 'norte:pin') && !(await daConta(b.pg)).bloqueio.ios, 'quem não conseguia abrir voltou a ficar trancado');

  // 4. quem já tinha a escolha só no aparelho, de antes: ela sobe sozinha; a de outra pessoa, não
  const antes = (dono) => (ctx) => ctx.addInitScript((d) => { localStorage.setItem('norte:tom', localStorage.getItem('norte:tom') || 'sincerao'); if (d) localStorage.setItem('norte:preferencias-de', d); }, dono);
  const c = await t.abrir({ tela: 'ajustes', rotas: antes('') }); await c.pg.waitForTimeout(500);
  t.conferir((await daConta(c.pg))?.tom === 'sincerao', 'a escolha de antes não foi para a conta');
  const d = await t.abrir({ tela: 'ajustes', rotas: antes('outra') }); await d.pg.waitForTimeout(500);
  t.conferir(!(await daConta(d.pg))?.tom && await marcado(d.pg, '[data-tom="acolhedor"]') === 1, 'herdou o tom de outra pessoa');
  await t.terminar();
})();
