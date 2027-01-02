// Ensinar o app: o convite, a pergunta limpa na revisão, o envio só com o toque e a lista do dono.
// O servidor é o de verdade. LARGURA=390 roda só esse tamanho.
const { preparar } = require('./comum.cjs');

(async () => {
  const { ligarEnsino } = await import('../ensino-falso.mjs');
  const { atenderEnsino } = await import('../../servidor/ensino.js');
  console.warn = () => {};
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print } = t;
  const EU = { sub: 'teste', email: 'dono@exemplo.com', email_verified: true };
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 568], ['claro', 1366, 768]].filter(([, l]) => !process.env.LARGURA || l === Number(process.env.LARGURA))) {
    const nome = `${tema} ${largura}`, s = ligarEnsino({ dono: EU.email });
    let quem = { ...EU, sub: `outro-${largura}`, email: 'outro@exemplo.com' };
    const rotas = (dono) => async (ctx) => {
      await ctx.route('**/ia', (r) => r.fulfill({ json: { texto: 'Resposta da IA', pedidos: [], cota: { resta: 57, geral: 90 } } }));
      await ctx.route(/\/ensino(\/apagar)?$/, async (r) => {
        const q = r.request(), x = await atenderEnsino(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }), s.env, quem);
        return r.fulfill({ status: x.status, contentType: 'application/json', body: await x.text() });
      });
      if (dono) await ctx.route('**/pessoas', (r) => r.fulfill({ status: 503, json: { erro: 'google', dono: true } }));
    };
    { // quem ajuda
      const { ctx, pg } = await abrir({ tema, largura, altura, rotas: rotas() });
      const fila = () => pg.evaluate(() => JSON.parse(localStorage.getItem('norte:a-ensinar:teste') || '[]'));
      const conversar = async () => { if (largura < 1024) { await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); } else await pg.click('[data-assistente]:visible'); await pg.waitForSelector('.as-caixa'); };
      const enviar = async (q) => { await pg.fill('.as-caixa textarea', q); await pg.press('.as-caixa textarea', 'Enter'); await pg.waitForFunction(() => !document.querySelector('.as-pensando')); await pg.waitForTimeout(150); };
      await conversar();
      await pg.evaluate(() => document.querySelector('[data-uso-caixa]')?.remove());
      await enviar('quanto gastei este mês?');
      conferir(!await pg.locator('[data-ensinar]').count(), `${nome}: convidou sem precisar`);
      await enviar('vale a pena trocar o streaming do Jeferson por 39,90?');
      conferir((await fila()).length === 0, `${nome}: separou sem autorização`);
      await semVazar(pg, '.folha', `convite ${nome}`); await print(pg, `1-convite-${nome}`);
      await pg.click('[data-ensinar=ver]'); await pg.waitForSelector('.ens-regras'); await pg.waitForTimeout(400);
      await semVazar(pg, '.folha', `como ${nome}`); await print(pg, `2-como-${nome}`);
      await pg.click('[data-ensinar=sim]'); await pg.waitForSelector('.as-caixa');
      await enviar('vale a pena trocar o streaming do Jeferson por 39,90?');
      await enviar('compensa negociar o aluguel com a dona Cleide?');
      conferir(JSON.stringify(await fila()) === JSON.stringify(['vale a pena trocar o streaming do [nome] por [número]?', 'compensa negociar o aluguel com a dona [nome]?']), `${nome}: fila ${JSON.stringify(await fila())}`);
      conferir(!s.pedidos.length, `${nome}: mandou sem o toque`);
      await pg.click('[data-ensinar=ver]'); await pg.waitForSelector('.ens-texto'); await pg.waitForTimeout(400);
      conferir(!/Jeferson|Cleide|39/.test(await texto(pg, '.folha')), `${nome}: mostrou o que não devia ir`);
      await semVazar(pg, '.folha', `revisão ${nome}`); await print(pg, `3-revisao-${nome}`);
      await pg.click('[data-ensinar-tirar="1"]'); await pg.click('[data-ensinar=mandar]'); await pg.waitForSelector('.as-caixa');
      conferir(s.linhas().length === 1 && /streaming/.test(s.linhas()[0].texto) && !(await fila()).length, `${nome}: chegou ${JSON.stringify(s.linhas())}`);
      // desligar apaga o que esperava
      await enviar('compensa negociar o aluguel com a dona Cleide?');
      conferir((await fila()).length === 1, `${nome}: não separou a seguinte`);
      await t.fecharFolha(pg);
      await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('[data-ensino]', { state: 'attached' });
      conferir(await pg.isChecked('[data-ensino]'), `${nome}: Ajustes não mostra ligado`);
      await semVazar(pg, '.conf', `ajustes ${nome}`);
      await pg.locator('label:has([data-ensino])').scrollIntoViewIfNeeded(); await print(pg, `4-ajustes-${nome}`);
      await pg.click('label:has([data-ensino])'); await pg.waitForTimeout(300);
      conferir(!(await fila()).length && !await pg.isChecked('[data-ensino]'), `${nome}: desligar não apagou`);
      await pg.evaluate(() => { location.hash = '#/comunidade'; }); await pg.waitForSelector('[data-total]');
      conferir(!await pg.isVisible('[data-ensino]'), `${nome}: mostrou a lista a quem não é o dono`);
      await ctx.close();
    }
    { // o dono lê e apaga
      await s.pedir({ ...quem, sub: 'x' }, 'POST', { perguntas: ['compensa antecipar as parcelas', 'compensa antecipar as parcelas'] });
      quem = EU;
      const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'comunidade', rotas: rotas(true), ignorar: /503/ });
      await pg.waitForSelector('[data-ensino] .dobra'); await t.abrirDobras(pg);
      conferir(await pg.locator('.ens-linha').count() === 2 && /2 vezes/.test(await texto(pg, '[data-ensino]')), `${nome}: não juntou as iguais`);
      await semVazar(pg, '#norte', `lista ${nome}`); await pg.locator('[data-ensino]').scrollIntoViewIfNeeded(); await print(pg, `5-dono-${nome}`);
      await pg.click('[data-ensino-apagar="0"]'); await pg.waitForFunction(() => document.querySelectorAll('.ens-linha').length === 1);
      await pg.click('[data-ensino-tudo]'); conferir(s.linhas().length === 1, `${nome}: apagou sem confirmar`);
      await pg.click('[data-ensino-tudo]'); await pg.waitForSelector('[data-ensino] .rec-vazio');
      conferir(!s.linhas().length, `${nome}: não apagou`);
      await ctx.close();
    }
  }
  await t.terminar();
})();
