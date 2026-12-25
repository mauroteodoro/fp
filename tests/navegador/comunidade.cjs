// Comunidade: todos veem quantos são; só o dono vê o controle, congela e, depois da
// espera e com o e-mail digitado, apaga. O servidor é o de verdade, com o Google falso.
// LARGURA=390 roda só esse tamanho.
const { preparar } = require('./comum.cjs');

const DIA = 864e5;
const HOJE = Date.UTC(2026, 11, 21, 12); // a data do navegador (comum.cjs)
(async () => {
  const { google, CHAVE } = await import('../google-falso.mjs');
  const { atenderPessoas, esquecerContagem } = await import('../../servidor/pessoas.js');
  console.warn = () => {};
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print, fecharFolha } = t;
  const rede = globalThis.fetch;
  const nomes = ['Mauro Teodoro', 'Ana Souza', 'Bruno Lima', 'Carla Menezes de Albuquerque Figueiredo', 'Davi Rocha', 'Eva Prado', 'Fábio Nunes', 'Gabi Reis', 'Hugo Dias', 'Íris Melo', 'João Pires', 'Lia Costa'];
  const usuarios = () => nomes.map((n, i) => ({
    localId: i ? `u${i}` : 'teste', displayName: n, email: i === 3 ? 'carla.menezes.albuquerque.figueiredo@empresa-exemplo.com.br' : `${n.split(' ')[0].normalize('NFD').replace(/\W/g, '').toLowerCase()}@exemplo.com`, emailVerified: i % 3 > 0,
    createdAt: String(HOJE - (60 - i * 5) * DIA), lastLoginAt: String(HOJE - i * 2 * DIA), providerUserInfo: [{ providerId: i % 2 ? 'google.com' : 'password' }],
    ...(i === 4 ? { disabled: true, customAttributes: JSON.stringify({ congelada: HOJE - 10 * DIA }) } : {}),
  }));
  const deposito = { idFromName: (n) => n, get: () => ({ fetch: async () => Response.json({ ok: true }) }) };

  // um de cada vez: o Google falso entra no lugar do fetch do Node
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 568], ['claro', 1366, 768]].filter(([, l]) => !process.env.LARGURA || l === Number(process.env.LARGURA))) {
    const nome = `${tema} ${largura}`;
    const ligar = (dono, chave = CHAVE) => {
      esquecerContagem();
      const g = google({ usuarios: usuarios(), docs: { 'userData/u4': 1, 'userData/u4/contas/a': 1, 'userData/u1/contas/a': 1 } });
      globalThis.fetch = g.fetch;
      const env = { DONO: dono, FIREBASE_ADMIN: chave, PESQUISA: deposito, COTA: deposito };
      const pedidos = [];
      return { g, pedidos, rotas: (ctx) => ctx.route(/\/pessoas(\/\w+)?$/, async (r) => {
        const q = r.request();
        pedidos.push(new URL(q.url()).pathname);
        const x = await atenderPessoas(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }), env, { sub: 'teste', email: 'mauro@exemplo.com', email_verified: true }, 'p');
        return r.fulfill({ status: x.status, contentType: 'application/json', body: await x.text() });
      }) };
    };
    { // pessoa comum: entra por Ajustes, vê o número e nada do controle
      const s = ligar('outro@exemplo.com');
      const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'ajustes', rotas: s.rotas });
      await pg.click('.conf a[href="#/comunidade"]'); await pg.waitForSelector('[data-total]'); await pg.waitForTimeout(1500);
      conferir(await texto(pg, '[data-total]') === '11', `${nome}: total ${await texto(pg, '[data-total]')}`);
      conferir(await pg.locator('.com-marco i').count() === 11 && await pg.locator('.com-marco .minha').count() === 1, `${nome}: pedras`);
      conferir(!await pg.isVisible('[data-controle]') && !/exemplo\.com/.test(await texto(pg, '#norte')), `${nome}: mostrou o controle a quem não é o dono`);
      conferir(!s.pedidos.includes('/pessoas/lista'), `${nome}: pediu a lista sem ser o dono`);
      await semVazar(pg, '#norte', `comunidade ${nome}`); await print(pg, `1-todos-${nome}`, largura < 1000);
      await ctx.close();
    }
    { // o dono
      const s = ligar('mauro@exemplo.com');
      const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'comunidade', rotas: s.rotas });
      await pg.waitForSelector('.com-pessoa'); await pg.waitForTimeout(1300);
      conferir(await pg.locator('.com-pessoa').count() === 12, `${nome}: lista incompleta`);
      await semVazar(pg, '#norte', `controle ${nome}`); await print(pg, `2-dono-${nome}`, largura < 1000);
      await pg.fill('[data-busca]', 'iris'); conferir(await pg.locator('.com-pessoa').count() === 1, `${nome}: busca sem acento`); await pg.fill('[data-busca]', '');
      // a própria conta não tem botão nenhum
      await pg.click('[data-pessoa=teste]'); await pg.waitForSelector('.com-ficha');
      conferir(!await pg.$('.folha [data-congelar], .folha [data-apagar-pessoa]'), `${nome}: dá para congelar a si mesmo`); await fecharFolha(pg);
      // congelar pede confirmação, e quem não está congelado não tem como apagar
      await pg.click('[data-pessoa=u3]'); await pg.waitForSelector('.com-ficha'); await pg.waitForTimeout(400);
      conferir(!await pg.$('[data-apagar-pessoa]'), `${nome}: apagar à mão sem congelar`);
      await semVazar(pg, '.folha', `ficha ${nome}`); await print(pg, `3-ficha-${nome}`);
      await pg.click('[data-congelar]'); await pg.waitForSelector('[data-congelar-sim]'); await semVazar(pg, '.folha', `congelar ${nome}`); await print(pg, `4-congelar-${nome}`);
      await pg.click('[data-folha-volta]'); await pg.waitForSelector('.com-ficha');
      conferir(!s.g.usuarios.find((u) => u.localId === 'u3').disabled, `${nome}: congelou antes da confirmação`);
      await pg.click('[data-congelar]'); await pg.click('[data-congelar-sim]'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.waitForSelector('.com-pessoa--parada[data-pessoa=u3]');
      conferir(await texto(pg, '[data-total]') === '10', `${nome}: a congelada ainda conta`);
      await pg.click('[data-pessoa=u3]'); await pg.waitForSelector('[data-descongelar]');
      conferir(!await pg.$('[data-apagar-pessoa]'), `${nome}: apagar sem esperar`); await pg.waitForTimeout(400); await print(pg, `5-congelada-${nome}`);
      await pg.click('[data-descongelar]'); await pg.waitForSelector('.com-pessoa[data-pessoa=u3]:not(.com-pessoa--parada)');
      // apagar: só quem já esperou, e só com o e-mail inteiro
      await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.click('[data-pessoa=u4]'); await pg.click('[data-apagar-pessoa]'); await pg.waitForSelector('[data-form-apagar]');
      await pg.fill('.folha [name=email]', 'davi@exemplo.co'); conferir(await pg.isDisabled('[data-form-apagar] [type=submit]'), `${nome}: aceitou o e-mail errado`);
      await pg.keyboard.press('Enter'); conferir(!!s.g.docs['userData/u4'], `${nome}: Enter apagou`);
      await pg.fill('.folha [name=email]', 'davi@exemplo.com'); await semVazar(pg, '.folha', `apagar ${nome}`); await print(pg, `6-apagar-${nome}`);
      await pg.click('[data-form-apagar] [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.waitForSelector('[data-pessoa=u4]', { state: 'detached' });
      conferir(Object.keys(s.g.docs).join() === 'userData/u1/contas/a', `${nome}: sobrou ou saiu demais: ${Object.keys(s.g.docs)}`);
      await ctx.close();
    }
    { // sem a chave: os outros veem um recado simples; o dono, o que falta fazer
      const s = ligar('mauro@exemplo.com', '');
      const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'comunidade', rotas: s.rotas, ignorar: /503/ });
      await pg.waitForSelector('.com-chave'); await semVazar(pg, '#norte', `sem chave ${nome}`); await print(pg, `7-sem-chave-${nome}`, true);
      await ctx.close();
    }
  }
  globalThis.fetch = rede;
  await t.terminar();
})();
