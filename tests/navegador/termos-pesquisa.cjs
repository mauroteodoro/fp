// Termos e pesquisa de público: a linha do login abre os textos; a conta nova guarda o
// aceite; quem já tinha conta é perguntado uma vez; a pesquisa só vai com a chave ligada,
// e dá para mudar, retirar e, sendo o dono, ver os totais.
const { preparar } = require('./comum.cjs');

(async () => {
  const { ligarPesquisa } = await import('../pesquisa-falsa.mjs');
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print, fecharFolha } = t;
  const semAceite = t.falso.replace(/ {4}termos: \{[^\n]*\n/, '');
  conferir(semAceite !== t.falso, 'o Firebase falso mudou: não tirei o aceite');
  const comGuia = t.falso.replace("'userData/teste': {", "'userData/teste': { perfilNorte: { guia: true },");
  const raiz = (pg, uid = 'teste') => pg.evaluate((u) => window.__dados[`userData/${u}`] || {}, uid);
  const pousar = (pg) => pg.waitForTimeout(400);

  await Promise.all([['claro', 390, 844], ['escuro', 320, 568]].map(async ([tema, largura, altura]) => {
    const nome = `${tema} ${largura}`;
    { // conta nova: lê os textos antes, sem perder o que digitou, e o aceite fica guardado
      const { ctx, pg } = await abrir({ tema, largura, altura, entrar: false });
      await print(pg, `1-login-${tema}`, true);
      await pg.click('[data-criar]'); await pg.fill('[name=nome]', 'Ana Souza'); await pg.fill('[name=email]', 'ana@exemplo.com'); await pg.fill('[name=senha]', 'segredo-longo');
      await semVazar(pg, '.login__caixa', `criar ${nome}`); await print(pg, `2-criar-${tema}`, true);
      for (const qual of ['termos', 'privacidade']) {
        await pg.click(`.login [data-legal=${qual}]`); await pg.waitForSelector('.folha .legal'); await pousar(pg);
        await semVazar(pg, '.folha', `${qual} ${nome}`); await print(pg, `3-${qual}-${tema}`); await fecharFolha(pg);
      }
      conferir(await pg.inputValue('[name=senha]') === 'segredo-longo', `${nome}: ler os termos apagou o que foi digitado`);
      await pg.click('.login [type=submit]'); await pg.waitForFunction(() => window.__dados['userData/novo']?.termos);
      await t.passarApresentacao(pg);
      const { termos } = await raiz(pg, 'novo');
      conferir(/^\d{4}-\d\d-\d\d(-\d)?$/.test(termos.versao) && !Number.isNaN(Date.parse(termos.em)), `${nome}: aceite ${JSON.stringify(termos)}`);
      await pg.waitForTimeout(600);
      conferir(!await pg.$('[data-concordo]'), `${nome}: perguntou de novo a quem acabou de aceitar`);
      await ctx.close();
    }
    { // sem marcar a caixa, não cria conta (nem pelo Google, nem com e-mail)
      const { ctx, pg } = await abrir({ tema, largura, altura, entrar: false, marcarAceite: false });
      await pg.click('[data-prov=google]'); await pg.waitForSelector('.login__erro:not([hidden])');
      conferir(/marque que aceita/.test(await texto(pg, '.login')), `${nome}: entrou pelo Google sem aceitar`);
      await pg.click('[data-criar]'); await pg.fill('[name=nome]', 'Ana Souza'); await pg.fill('[name=email]', 'ana@exemplo.com'); await pg.fill('[name=senha]', 'segredo-longo');
      await pg.click('.login [type=submit]'); await pg.waitForTimeout(300);
      conferir(!await pg.$('.barra-telas') && /marque que aceita/.test(await texto(pg, '.login')), `${nome}: criou a conta sem aceitar`);
      await semVazar(pg, '.login__caixa', `sem aceite ${nome}`); await print(pg, `2b-sem-aceite-${tema}`, true);
      await ctx.close();
    }
    { // conta antiga: pergunta; fechar não trava o app; concordar guarda
      const { ctx, pg } = await abrir({ tema, largura, altura, dados: semAceite, entrar: false });
      await pg.click('[data-email]'); await pg.fill('[name=email]', 'mauro@exemplo.com'); await pg.fill('[name=senha]', 'certa'); await pg.click('.login [type=submit]');
      await pg.waitForSelector('[data-concordo]'); await pousar(pg);
      await semVazar(pg, '.folha', `aceite ${nome}`); await print(pg, `4-aceite-${tema}`);
      await pg.click('.folha [data-legal=termos]'); await pg.waitForSelector('.folha .legal'); await pg.click('[data-folha-voltar]'); await pg.waitForSelector('[data-concordo]');
      conferir(!(await raiz(pg)).termos, `${nome}: guardou o aceite antes do toque`);
      // "Depois" fecha, guarda nada na conta e não pergunta de novo no mesmo dia
      await pg.click('[data-depois]'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.reload(); await pg.waitForSelector('.barra-telas'); await pg.waitForTimeout(900);
      conferir(!await pg.$('[data-concordo]') && !(await raiz(pg)).termos, `${nome}: Depois não valeu`);
      await pg.evaluate(() => localStorage.removeItem('norte:aceite-depois:teste'));
      await pg.reload(); await pg.waitForSelector('[data-concordo]');
      await pg.click('[data-concordo]'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.waitForFunction(() => window.__dados['userData/teste'].termos);
      conferir((await raiz(pg)).perfil?.nome === 'Mauro Teodoro', `${nome}: o aceite mexeu nos dados`);
      await ctx.close();
    }
    // quem já concordou com a versão atual não é perguntado; com versão nova, vê só o que mudou e em qual parte
    const aceita = (versao) => t.falso.replace('9999-12-31', versao);
    const { VERSAO, mudancasAAceitar } = await import('../../app/js/textos/legais.js');
    for (const versao of [VERSAO]) {
      const { ctx, pg } = await abrir({ tema, largura, altura, dados: aceita(versao) }); await pg.waitForTimeout(900);
      conferir(!await pg.$('[data-concordo]'), `${nome}: perguntou a quem aceitou ${versao}`);
      await ctx.close();
    }
    {
      const { ctx, pg } = await abrir({ tema, largura, altura, dados: aceita('2026-12-24'), entrar: false });
      await pg.click('[data-email]'); await pg.fill('[name=email]', 'mauro@exemplo.com'); await pg.fill('[name=senha]', 'certa'); await pg.click('.login [type=submit]');
      await pg.waitForSelector('[data-concordo]'); await pousar(pg);
      conferir(await pg.locator('.legal__mudancas li').count() === mudancasAAceitar('2026-12-24').length, `${nome}: lista do que mudou`);
      conferir(/versão de 24 de dezembro de 2026/.test(await texto(pg, '.folha')), `${nome}: não diz qual versão a pessoa aceitou`);
      await semVazar(pg, '.folha', `mudou ${nome}`); await print(pg, `4b-mudou-${tema}`);
      const secao = await pg.getAttribute('.legal__mudancas [data-legal]', 'data-secao');
      await pg.click('.legal__mudancas [data-legal]'); await pg.waitForSelector('.folha .legal'); await pousar(pg);
      conferir(await pg.evaluate((s) => { const h = [...document.querySelectorAll('.legal section h2')].find((x) => x.textContent.endsWith(s)).getBoundingClientRect(); return h.top > 40 && h.top < innerHeight / 2; }, secao), `${nome}: não abriu na parte que mudou`);
      await print(pg, `4c-parte-${tema}`);
      // o Firebase não recebe: o aceite fica no aparelho, e na próxima abertura vai sem perguntar
      await pg.click('[data-folha-voltar]'); await pg.waitForSelector('[data-concordo]');
      await pg.evaluate(() => sessionStorage.setItem('falso:falhar', '1'));
      await pg.click('[data-concordo]'); await pg.waitForTimeout(400);
      await pg.evaluate(() => sessionStorage.removeItem('falso:falhar'));
      await pg.reload(); await pg.waitForSelector('.barra-telas'); await pg.waitForTimeout(900);
      conferir(!await pg.$('[data-concordo]'), `${nome}: concordou, fechou o app e foi perguntado de novo`);
      conferir((await raiz(pg)).termos.versao === VERSAO && (await pg.evaluate(() => JSON.parse(localStorage.getItem('norte:aceite:teste'))))?.enviado, `${nome}: o aceite guardado no aparelho não foi enviado`);
      await ctx.close();
    }
    { // pesquisa
      const servidor = ligarPesquisa({ dono: 'mauro@exemplo.com' });
      const eu = { sub: 'teste', email: 'mauro@exemplo.com', email_verified: true };
      const rotas = (ctx) => ctx.route(/\/pesquisa(\/totais)?$/, async (r) => {
        const q = r.request();
        const x = await servidor.pedir(eu, q.method(), q.postData() ? JSON.parse(q.postData()) : null, q.url().endsWith('/totais') ? '/totais' : '');
        return r.fulfill({ status: x.status, contentType: 'application/json', body: await x.text() });
      });
      const { ctx, pg } = await abrir({ tema, largura, altura, dados: comGuia, rotas });
      await pg.waitForSelector('.pesq-convite'); await semVazar(pg, '.pesq-convite', `convite ${nome}`); await print(pg, `5-convite-${tema}`);
      await pg.click('.pesq-convite [data-pesquisa]'); await pg.waitForSelector('[data-form-pesquisa]'); await pousar(pg);
      conferir(!await pg.isChecked('[name=aceito]'), `${nome}: o aceite já veio ligado`);
      await pg.selectOption('[name=trabalho]', 'clt'); await pg.fill('[name=empresa]', 'Empresa Exemplo'); await pg.fill('[name=cargo]', 'Operador'); await pg.selectOption('[name=idade]', '25');
      await semVazar(pg, '.folha', `perguntas ${nome}`); await print(pg, `6-perguntas-${tema}`);
      await pg.click('[data-form-pesquisa] [type=submit]');
      conferir(/Concordo/.test(await texto(pg, '[data-form-pesquisa] .login__erro')) && !servidor.linhas().length, `${nome}: enviou sem o aceite`);
      await pg.fill('[name=cidade]', 'ana@exemplo.com'); await pg.click('[data-form-pesquisa] [type=submit]');
      conferir(/Cidade/.test(await texto(pg, '[data-form-pesquisa] .login__erro')), `${nome}: aceitou e-mail como cidade`);
      await pg.fill('[name=cidade]', 'Sorocaba - SP'); await pg.click('label:has([name=aceito])'); await pousar(pg); await print(pg, `7-aceite-pesquisa-${tema}`);
      await pg.click('[data-form-pesquisa] [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
      conferir(servidor.linhas().length === 6 && !await pg.$('.pesq-convite'), `${nome}: ${servidor.linhas().length} linhas, ou o convite ficou`);
      await pg.waitForFunction(() => window.__dados['userData/teste'].pesquisa?.aceite === true);
      conferir(!/Exemplo|Operador/.test(JSON.stringify((await raiz(pg)).pesquisa)), `${nome}: a resposta foi para a conta`);
      for (let n = 0; n < 8; n++) await servidor.pedir({ sub: `x${n}` }, 'PUT', { aceito: true, respostas: { trabalho: n < 6 ? 'clt' : 'pj', empresa: n < 5 ? 'Empresa Exemplo' : 'Rara', ramo: 'industria', idade: n < 5 ? '25' : '35', cidade: 'Sorocaba' } });
      await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('.conf [data-pesquisa]');
      conferir(/Participando/.test(await texto(pg, '.conf [data-pesquisa]')), `${nome}: Configurações não diz que participa`);
      await pg.locator('.conf [data-pesquisa]').scrollIntoViewIfNeeded(); await print(pg, `8-configuracoes-${tema}`);
      await pg.click('.conf [data-pesquisa]'); await pg.waitForSelector('[data-totais]');
      conferir(await pg.inputValue('[name=empresa]') === 'Empresa Exemplo' && await pg.isChecked('[name=aceito]'), `${nome}: não trouxe as respostas`);
      await pg.click('[data-totais]'); await pg.waitForSelector('.pesq-total'); await pousar(pg);
      conferir(!/Rara/.test(await texto(pg, '.folha')), `${nome}: mostrou um grupo pequeno`);
      await semVazar(pg, '.folha', `totais ${nome}`); await print(pg, `9-totais-${tema}`);
      await pg.click('[data-folha-voltar]'); await pg.click('[data-retirar]'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.waitForFunction(() => window.__dados['userData/teste'].pesquisa?.aceite === false);
      conferir((await (await servidor.pedir(eu, 'GET')).json()).respostas === null, `${nome}: não retirou`);
      for (const tela of ['termos', 'privacidade']) { await pg.click(`.conf a[href="#/${tela}"]`); await pg.waitForSelector('.legal'); await semVazar(pg, '#norte', `${tela} ${nome}`); await pg.click('[data-voltar-tela]'); await pg.waitForSelector('.conf'); }
      await ctx.close();
      // "Agora não" some com o convite e não envia nada
      const outra = await abrir({ tema, largura, altura, dados: comGuia, rotas: (c) => c.route(/\/pesquisa(\/totais)?$/, () => conferir(false, `${nome}: recusar chamou o servidor`)) });
      await outra.pg.click('[data-pesquisa-nao]'); await outra.pg.waitForSelector('.pesq-convite', { state: 'detached' });
      await outra.pg.waitForFunction(() => window.__dados['userData/teste'].pesquisa?.aceite === false);
      await outra.ctx.close();
    }
  }));
  await t.terminar();
})();
