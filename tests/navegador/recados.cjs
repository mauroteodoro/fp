// Problemas e sugestões: qualquer pessoa manda por Ajustes ou Comunidade; só o dono lê.
// O servidor é o de verdade. LARGURA=390 roda só esse tamanho.
const { preparar } = require('./comum.cjs');

(async () => {
  const { ligarRecados } = await import('../recados-falso.mjs');
  const { atenderRecados } = await import('../../servidor/recados.js');
  console.warn = () => {};
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print, abrirDobras } = t;
  const EU = { sub: 'teste', email: 'mauro@exemplo.com', email_verified: true };

  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 568], ['claro', 1366, 768]].filter(([, l]) => !process.env.LARGURA || l === Number(process.env.LARGURA))) {
    const nome = `${tema} ${largura}`;
    const s = ligarRecados({ dono: EU.email });
    let quem = { ...EU, sub: `outro-${largura}`, email: 'outro@exemplo.com' }, falhar = false;
    const rotas = (pessoas) => async (ctx) => {
      await ctx.route(/\/recados(\/mudar)?$/, async (r) => {
        if (falhar) return r.fulfill({ status: 502, json: { erro: 'recados' } });
        const q = r.request();
        const x = await atenderRecados(new Request(q.url(), { method: q.method(), body: q.postData() || undefined }), s.env, quem);
        return r.fulfill({ status: x.status, contentType: 'application/json', body: await x.text() });
      });
      if (pessoas) await ctx.route('**/pessoas', (r) => r.fulfill(pessoas));
    };
    { // qualquer pessoa manda
      const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'ajustes', rotas: rotas(), ignorar: /502/ });
      await pg.click('.conf [data-recado]'); await pg.waitForSelector('[data-form-recado]'); await pg.waitForTimeout(500);
      await semVazar(pg, '.folha', `mandar ${nome}`); await print(pg, `1-mandar-${nome}`);
      await pg.click('[data-form-recado] [type=submit]');
      conferir(/Escreva/.test(await texto(pg, '[data-form-recado] .login__erro')), `${nome}: mandou vazio`);
      await pg.fill('[name=texto]', 'Ao trocar o tema em Conquistas, a moeda <b>pisca</b>.\nAcontece sempre.');
      falhar = true; await pg.click('[data-form-recado] [type=submit]');
      await pg.waitForFunction(() => /Não foi enviado/.test(document.querySelector('[data-form-recado] .login__erro').textContent));
      falhar = false; await pg.keyboard.press('Escape'); await pg.waitForSelector('.folha', { state: 'detached' });
      await pg.click('.conf [data-recado]'); await pg.waitForSelector('[data-form-recado]');
      conferir(/moeda/.test(await pg.inputValue('[name=texto]')), `${nome}: perdeu o que foi escrito`);
      await pg.click('[data-form-recado] [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
      conferir(s.linhas().length === 1 && s.linhas()[0].tipo === 'problema' && s.linhas()[0].aparelho === 'Computador', `${nome}: guardou ${JSON.stringify(s.linhas())}`);
      // pela Comunidade, uma sugestão; e nada da lista aparece a quem não é o dono
      await pg.evaluate(() => { location.hash = '#/comunidade'; }); await pg.waitForSelector('[data-total]');
      await pg.click('.com-recado'); await pg.waitForSelector('[data-form-recado]');
      conferir(await pg.inputValue('[name=texto]') === '', `${nome}: não limpou depois de enviar`);
      await pg.click('.segmento__op:has([value=sugestao])'); await pg.fill('[name=texto]', 'Seria bom escolher a cor do app, com mais opções de tema, para combinar com o papel de parede de cada um e deixar a tela com a cara da pessoa.');
      await pg.click('[data-form-recado] [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
      conferir(s.linhas().some((l) => l.tipo === 'sugestao'), `${nome}: a sugestão não chegou`);
      conferir(!await pg.isVisible('[data-recados]'), `${nome}: mostrou os recados a quem não é o dono`);
      await semVazar(pg, '#norte', `comunidade ${nome}`);
      await ctx.close();
    }
    { // o dono lê, mesmo com o cadastro do Firebase fora do ar
      quem = EU;
      const { ctx, pg } = await abrir({ tema, largura, altura, tela: 'comunidade', rotas: rotas({ status: 503, json: { erro: 'google', dono: true } }), ignorar: /503/ });
      await pg.waitForSelector('.rec-linha'); await pg.waitForTimeout(500);
      conferir(await pg.locator('.rec-linha').count() === 2, `${nome}: faltou recado`);
      await semVazar(pg, '#norte', `lista ${nome}`); await pg.locator('[data-recados]').scrollIntoViewIfNeeded(); await print(pg, `2-lista-${nome}`);
      await pg.click('.rec-linha:has(.rec-tipo--problema)'); await pg.waitForSelector('.rec-texto'); await pg.waitForTimeout(500);
      conferir(/<b>pisca<\/b>/.test(await texto(pg, '.rec-texto')), `${nome}: o texto virou código na tela`);
      await semVazar(pg, '.folha', `recado ${nome}`); await print(pg, `3-recado-${nome}`);
      await pg.click('[data-mudar=resolver]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForSelector('.rec-prontos');
      await abrirDobras(pg);
      await pg.click('.rec-prontos .rec-linha'); await pg.click('[data-apagar-recado]'); await pg.waitForSelector('[data-mudar=apagar]');
      conferir(s.linhas().length === 2, `${nome}: apagou antes de confirmar`);
      await pg.click('[data-mudar=apagar]'); await pg.waitForSelector('.rec-prontos', { state: 'detached' });
      conferir(s.linhas().length === 1, `${nome}: não apagou`);
      await ctx.close();
    }
  }
  await t.terminar();
})();
