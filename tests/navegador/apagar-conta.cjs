// Apagar a conta: dois avisos, o PIN (quem não tem cria), entrar de novo; desistir em
// qualquer passo não apaga nada; no fim não sobra documento, login nem memória do aparelho.
const { preparar } = require('./comum.cjs');

const CHAVE = 'k'.repeat(32);

(async () => {
  const t = await preparar(process.argv[2]);
  // as notificações do banco já ligadas: a caixa também precisa sair
  const dados = t.falso.replace("'userData/teste': {", `'userData/teste': { caixaNotificacoes: '${CHAVE}',`);
  for (const [tema, largura, altura, jeito] of [['claro', 390, 844, 'senha'], ['escuro', 320, 568, 'google']]) {
    const nome = `${tema} ${largura}`;
    let pg, semRede = false, paginas = 0, pesquisa = 0;
    // a lista de nomes (REST) lê os mesmos dados do Firebase falso, em páginas de 100
    const rotas = async (ctx) => {
      await ctx.route(/\/pesquisa$/, (r) => { if (semRede) return r.abort(); if (r.request().method() === 'DELETE') pesquisa += 1; return r.fulfill({ json: { ok: true } }); });
      await ctx.route('https://avisos.vard-app.workers.dev/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { ultimo: null } }));
      await ctx.route('https://firestore.googleapis.com/**', async (r) => {
      const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (semRede) return r.abort();
      const u = new URL(q.url()), caminho = u.pathname.split('/documents/')[1], de = Number(u.searchParams.get('pageToken') || 0);
      const ids = await r.request().frame().evaluate((c) => (window.__dados[c] || []).map((d) => String(d.__doc ?? d.id)), caminho);
      paginas += 1;
      return r.fulfill({ headers: cors, json: { documents: ids.slice(de, de + 100).map((id) => ({ name: `x/documents/${caminho}/${id}`, createTime: '2026-12-21T12:00:00Z' })), ...(ids.length > de + 100 ? { nextPageToken: String(de + 100) } : {}) } });
      });
    };
    const aberta = await t.abrir({ tema, largura, altura, tela: 'inicio', rotas, dados, ignorar: /apagar a conta|ERR_FAILED/, popup: jeito === 'google' ? 'conta' : undefined, entrar: jeito === 'senha' });
    pg = aberta.pg;
    if (jeito === 'google') { await pg.click('[data-prov=google]'); await pg.waitForSelector('.barra-telas'); }
    await pg.evaluate((chave) => {
      const d = window.__dados;
      d[`caixa/teste/${chave}`] = [{ id: 'aviso1', texto: 'x' }];
      d['userData/teste/anexos'] = [{ id: 'f.jpg' }, { id: 'f.jpg-0' }];
      d['userData/teste/backups'] = Array.from({ length: 250 }, (_, i) => ({ id: `b${i}` }));
      d['userData/outra'] = { perfil: { nome: 'Outra pessoa' } };
      d['userData/outra/despesas'] = [{ id: 1 }];
      localStorage.setItem('norte:tom', 'sincerao');
    }, CHAVE);
    await pg.evaluate(() => { location.hash = '#/ajustes'; });
    await pg.waitForSelector('[data-apagar-conta]');
    const apagados = () => pg.evaluate(() => window.__gravacoes.filter(([x]) => x === 'deleteDoc').length);
    const digitar = async (n) => { for (const d of n) await pg.click(`.bloqueio [data-n="${d}"]`); };
    const titulo = (x) => pg.waitForFunction((y) => document.querySelector('.bloqueio [data-titulo]')?.textContent === y, x);
    const livre = () => pg.waitForSelector('.bloqueio', { state: 'detached' });
    const ate = async (passo) => {
      await pg.click('[data-apagar-conta]'); await pg.waitForSelector('[data-passo=certeza]');
      if (passo === 1) return;
      await pg.click('[data-passo=certeza]'); await pg.waitForSelector('[data-passo=confirmar]');
      if (passo === 2) return;
      await pg.click('[data-passo=confirmar]'); await pg.waitForSelector('.bloqueio');
    };

    // desistir em cada passo
    await ate(1); await pg.waitForTimeout(400); await t.semVazar(pg, '.folha', `aviso 1 ${nome}`); await t.print(pg, `1-aviso-${tema}`); await pg.click('.folha__acoes [data-fechar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    await ate(2); await pg.waitForTimeout(200); await t.semVazar(pg, '.folha', `aviso 2 ${nome}`); await t.print(pg, `2-certeza-${tema}`); await t.fecharFolha(pg);
    // sem PIN: cria ali; cancelar não segue adiante
    await ate(3); await titulo('Crie um PIN'); await t.semVazar(pg, '.bloqueio', `pin ${nome}`); await t.print(pg, `3-pin-${tema}`);
    await pg.click('.bloqueio [data-lado]'); await livre();
    t.conferir(await pg.locator('[data-apagar]').count() === 0, `${nome}: seguiu sem PIN`);
    await pg.click('[data-passo=confirmar]'); await titulo('Crie um PIN'); await digitar('2580'); await titulo('Repita o PIN'); await digitar('2580'); await livre();
    await pg.waitForSelector('[data-apagar]'); await t.fecharFolha(pg);
    t.conferir(await pg.locator('[data-trocar-pin]:has-text("Trocar o PIN")').count() === 1, `${nome}: Configurações não viu o PIN novo`);
    // com PIN: errado não passa
    await ate(3); await titulo('Digite seu PIN'); await digitar('1111'); await pg.waitForTimeout(500);
    t.conferir(await pg.locator('[data-apagar]').count() === 0, `${nome}: seguiu com o PIN errado`);
    await digitar('2580'); await livre(); await pg.waitForSelector('[data-apagar]'); await pg.waitForTimeout(200);
    await t.semVazar(pg, '.folha', `login ${nome}`); await t.print(pg, `4-login-${tema}`);
    // o acesso errado não passa
    if (jeito === 'senha') {
      await pg.click('[data-apagar] [type=submit]'); await pg.waitForSelector('.login__erro:has-text("Digite sua senha")');
      await pg.fill('[name=senha]', 'errada'); await pg.click('[data-apagar] [type=submit]'); await pg.waitForSelector('.login__erro:has-text("Senha incorreta")');
      await pg.fill('[name=senha]', 'certa');
    } else {
      await pg.evaluate(() => sessionStorage.setItem('falso:popup', 'outra')); await pg.click('[data-apagar] [type=submit]'); await pg.waitForSelector('.login__erro:has-text("outra conta")');
      await pg.evaluate(() => sessionStorage.setItem('falso:popup', 'conta'));
    }
    t.conferir(await apagados() === 0, `${nome}: apagou antes da hora`);

    // sem conexão: não apaga nada, o login continua e dá para tentar de novo
    semRede = true; await pg.click('[data-apagar] [type=submit]'); await pg.waitForSelector('[data-de-novo]'); await t.semVazar(pg, '.apagar', `falha ${nome}`); await t.print(pg, `5-falha-${tema}`);
    t.conferir(await apagados() === 0 && !await pg.evaluate(() => window.__apagouAcesso), `${nome}: apagou sem ler o que havia`);
    // falha no meio: o login não pode sair antes dos dados
    semRede = false; await pg.evaluate(() => sessionStorage.setItem('falso:falhar', '1')); await pg.click('[data-de-novo]'); await pg.waitForSelector('[data-de-novo]');
    t.conferir(!await pg.evaluate(() => window.__apagouAcesso), `${nome}: apagou o acesso com dados sobrando`);
    await pg.evaluate(() => sessionStorage.removeItem('falso:falhar')); await pg.click('[data-de-novo]');
    await pg.waitForSelector('[data-fim]'); await t.semVazar(pg, '.apagar', `fim ${nome}`); await t.print(pg, `6-fim-${tema}`);
    const sobrou = await pg.evaluate(() => ({ docs: Object.entries(window.__dados).filter(([k, v]) => /teste/.test(k) && (!Array.isArray(v) || v.length)).map(([k]) => k), outra: !!window.__dados['userData/outra'] && window.__dados['userData/outra/despesas'].length === 1, acesso: window.__apagouAcesso, local: Object.keys(localStorage) }));
    t.conferir(!sobrou.docs.length, `${nome}: sobrou ${sobrou.docs}`);
    t.conferir(sobrou.outra, `${nome}: mexeu em outra pessoa`);
    t.conferir(sobrou.acesso === 'teste', `${nome}: o acesso ficou`);
    t.conferir(!sobrou.local.length, `${nome}: ficou no aparelho ${sobrou.local}`);
    t.conferir(pesquisa > 0, `${nome}: deixou as respostas da pesquisa`);
    t.conferir(paginas > 6, `${nome}: não leu todas as páginas`);
    await pg.click('[data-fim]'); await pg.waitForSelector('.login');
    await aberta.ctx.close();
  }
  await t.terminar();
})();
