// A apresentação de quem chega (telas/entrada.js): aparece uma vez, antes da conta;
// passa com botão, dedo e seta; as cenas respondem ao toque; o último passo ensina a
// instalar conforme o navegador; quem já usou o Varde não vê.
const { preparar } = require('./comum.cjs');

const IPHONE = (v) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v}.0 Mobile/15E148 Safari/604.1`;
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';

(async () => {
  const t = await preparar(process.argv[2]);
  const abrir = async (o) => {
    // o init do comum marca como vista a cada carga; aqui a chave verdadeira é respeitada
    const r = await t.abrir({ entrar: false, ...o, rotas: async (ctx) => { await ctx.addInitScript(() => {
      const por = Storage.prototype.setItem; let primeira = true;
      Storage.prototype.setItem = function (k, v) { if (k === 'norte:entrada' && primeira) { primeira = false; return; } por.call(this, k, v); };
    }); await o.rotas?.(ctx); } });
    return r.pg;
  };
  const passo = (pg) => pg.$eval('.entrada', (e) => e.dataset.passo);
  const assentar = (pg) => pg.waitForFunction(() => !document.getAnimations().some((a) => a instanceof CSSTransition && a.playState !== 'finished'));
  const seguir = async (pg) => { await pg.click('[data-ent-seguir]'); await pg.waitForTimeout(60); await assentar(pg); };

  await Promise.all([['claro', 390, 844], ['escuro', 390, 844], ['claro', 320, 568], ['escuro', 360, 640], ['claro', 430, 932], ['claro', 768, 1024], ['claro', 1366, 768]].map(async ([tema, largura, altura]) => {
    const onde = `${tema}-${largura}`, celular = largura < 800;
    const pg = await abrir({ tema, largura, altura, agente: celular ? IPHONE(27) : undefined });
    await pg.waitForSelector('.ent--viva'); await pg.waitForTimeout(1300);
    // primeira cena: nenhuma serra vaza por cima do chão e a base do marco encosta nele, dos dois lados
    if (celular) t.conferir(await pg.evaluate(() => {
      const alto = (e, x) => { // onde o contorno do desenho começa, na coluna x da tela
        const p = e.querySelector('path'), m = p.getScreenCTM(), total = p.getTotalLength(); let y = Infinity;
        for (let i = 0; i <= 900; i++) { const q = p.getPointAtLength(total * i / 900).matrixTransform(m); if (Math.abs(q.x - x) < 6) y = Math.min(y, q.y); }
        return y;
      };
      const chao = document.querySelector('.ent__serra--frente'), base = [...document.querySelectorAll('.ent__marco path')].map((p) => p.getBoundingClientRect()).sort((a, b) => b.bottom - a.bottom)[0];
      const serras = [...document.querySelectorAll('.ent__cena .ent__serra')];
      for (let x = 4; x < innerWidth; x += 12) if (serras.some((s) => alto(s, x) < alto(chao, x))) return false;
      return [base.left, base.right].every((x) => alto(chao, x) < base.bottom - base.height * .15);
    }), `${onde}: sobra de paisagem ao lado do marco`);
    const total = await pg.$$eval('.ent__fala', (l) => l.length);
    t.conferir(total === 12, `${onde}: ${total} passos`);
    t.conferir(!(await pg.$('[data-ent-pular]')) && await pg.$eval('[data-ent-outro]', (b) => b.hidden), `${onde}: a primeira vez deixa pular`);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);
    t.conferir(!!(await pg.$('.entrada:not(.entrada--sai)')), `${onde}: Esc fechou a primeira vez`);
    t.conferir(await pg.$$eval('.entrada svg.ic', (l) => l.every((x) => x.childElementCount)), `${onde}: há ícone que não existe`);
    for (let i = 0; i < total; i++) {
      if (i) await seguir(pg);
      const p = await passo(pg);
      if (p === 'voz') { await pg.click('[data-falar-demo]'); await pg.waitForSelector('.ent--anotou'); await pg.waitForTimeout(900); }
      if (p === 'banco') { await pg.click('[data-lancar-demo]'); await pg.waitForTimeout(900); t.conferir(await t.texto(pg, '[data-lancar-demo]') === 'Lançado', `${onde}: não lançou`); }
      if (p === 'salario') { await pg.click('[data-salario="6000"]'); t.conferir(await t.texto(pg, '[data-cai]') === 'R$ 4.973,39', `${onde}: ${await t.texto(pg, '[data-cai]')}`);
        await pg.click('[data-extra="ferias"]'); t.conferir(/Férias.*Salário/.test(await t.texto(pg, '[data-cai-dias]')), `${onde}: férias`);
        await pg.click('[data-extra="decimo"]'); t.conferir(await t.texto(pg, '[data-cai]') === 'R$ 6.946,78', `${onde}: 13º ${await t.texto(pg, '[data-cai]')}`);
        await pg.click('[data-extra="ferias"]'); }
      if (p === 'sobra') { await pg.click('[data-sobra="1"]'); t.conferir(/R\$ 1\.400.*R\$ 650.*R\$ 750/.test(await t.texto(pg, '[data-sobra-diz]')), `${onde}: sobra do vale`); }
      if (p === 'analise') { await pg.click('[data-fatia="1"]'); t.conferir(/32%Alimentação/.test(await t.texto(pg, '[data-fatia-diz]')), `${onde}: fatia ${await t.texto(pg, '[data-fatia-diz]')}`); }
      if (p === 'mais') { // a cada troca, durante e depois, só um painel à vista e no mesmo lugar
        for (const id of ['bolsa', 'conquistas', 'renda', 'conquistas', 'bolsa']) {
          await pg.click(`[data-ver="${id}"]`);
          const v = await pg.evaluate(async (qual) => {
            const l = [...document.querySelectorAll('[data-painel]')], x = l.map((e) => e.getBoundingClientRect().left), t0 = performance.now(); let dois = 0;
            while (performance.now() - t0 < 600) { await new Promise(requestAnimationFrame); if (l.filter((e) => +getComputedStyle(e).opacity > .05 && getComputedStyle(e).visibility === 'visible').length > 1) dois += 1; }
            const vistos = l.filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.painel).join();
            return dois ? `dois painéis juntos em ${dois} quadros` : vistos !== qual ? `ficou ${vistos}` : l.some((e, i) => Math.abs(e.getBoundingClientRect().left - x[i]) > .5) ? 'o painel andou' : '';
          }, id);
          t.conferir(!v, `${onde} ${id}: ${v}`);
          await t.print(pg, `entrada-${onde}-${i}-${id}`);
        }
      }
      if (p === 'meses') { await pg.click('[data-mes="2"]'); t.conferir(/Em março.*Já tinhaR\$ 300Usa− R\$ 100Fica com= R\$ 200/.test(await t.texto(pg, '[data-mes-diz]')), `${onde}: mês`); }
      await assentar(pg);
      await t.print(pg, `entrada-${onde}-${i}-${p}`);
      // nada da vez cobre a fala nem os botões, nem sai da tela
      const ruim = await pg.evaluate(() => {
        const cx = (s) => { const e = document.querySelector(s); return e && e.getBoundingClientRect(); }, n = [];
        const fala = cx('.ent__fala[data-lugar=agora]'), botao = cx('[data-ent-seguir]');
        const passo = document.querySelector('.entrada').dataset.passo;
        const passoDoFilme = passo === 'instalar' && cx('.ent__instalar [aria-current]');
        if (passoDoFilme && (passoDoFilme.left < 0 || passoDoFilme.right > innerWidth)) n.push('o passo do filme sai da tela');
        for (const [nome, r] of [['solto', cx('.ent__solto[data-lugar=agora]')], ['passos', passo === 'instalar' && cx('.ent__instalar')]]) {
          if (!r) continue;
          if (r.left < 0 || r.right > innerWidth) n.push(`${nome} sai da tela`);
          if (innerWidth < 900 && r.top < fala.bottom - 1) n.push(`${nome} cobre a fala`);
          if (innerWidth < 900 && r.bottom > botao.top + 1) n.push(`${nome} cobre o botão`);
        }
        const oculta = [...document.querySelectorAll('.ent__fala[data-lugar=agora] :is(p, h1 span)')].some((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; });
        if (oculta) n.push('texto da fala sai da tela');
        if (!document.querySelector('.ent__fala[data-lugar=agora] .ent__como') && !['oi', 'instalar'].includes(passo)) n.push('não diz onde tocar');
        if ([...document.querySelectorAll('.entrada img')].some((i) => !i.naturalWidth)) n.push('logo não carregou');
        if (!['oi', 'instalar'].includes(passo) && cx('.ent__fone').top > innerHeight * 0.6) n.push('o celular não apareceu');
        if (cx('.ent__chao').right < innerWidth) n.push('o chão acabou');
        if (passo !== 'oi' && cx('.ent__seguir').top < fala.bottom + 8) n.push('a fala encosta no botão');
        if (fala.left < 0 || fala.right > innerWidth) n.push('fala sai da tela');
        return n;
      });
      t.conferir(!ruim.length, `${onde} ${p}: ${ruim}`);
    }
    await pg.click('[data-ent-seguir]');
    await pg.waitForSelector('.entrada', { state: 'detached' });
    t.conferir(await pg.isVisible('.login'), `${onde}: não chegou à conta`);
    t.conferir(await pg.evaluate(() => localStorage.getItem('norte:entrada') === '1'), `${onde}: não lembrou`);
    // pelo login dá para rever; Já tenho conta leva a entrar
    await pg.click('[data-sobre]'); await pg.waitForSelector('.ent--viva');
    t.conferir(await t.texto(pg, '[data-ent-pular]') === 'Pular', `${onde}: quem pede para ver não consegue pular`);
    await pg.click('[data-ent-outro]'); await pg.waitForSelector('.entrada', { state: 'detached' });
    await pg.context().close();
  }));

  // dedo, setas, voltar e Pular
  {
    const pg = await abrir({ agente: IPHONE(26) });
    await pg.waitForSelector('.ent--viva');
    const cdp = await pg.context().newCDPSession(pg);
    const arrastar = async (de, ate) => {
      const ponto = (x) => [{ x, y: 500 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: ponto(de) });
      for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ponto(de + (ate - de) * i / 6) }); await pg.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(200);
    };
    await arrastar(320, 90); t.conferir(await passo(pg) === 'saldo', 'o dedo não avançou');
    await arrastar(90, 320); t.conferir(await passo(pg) === 'oi', 'o dedo não voltou');
    await arrastar(90, 320); t.conferir(await passo(pg) === 'oi', 'passou do começo');
    await arrastar(200, 170); t.conferir(await passo(pg) === 'oi' && await pg.$eval('.entrada', (e) => e.style.getPropertyValue('--n')) === '0', 'arrasto curto não voltou ao lugar');
    await pg.keyboard.press('ArrowRight'); t.conferir(await passo(pg) === 'saldo', 'seta');
    await pg.click('[data-ent-voltar]'); t.conferir(await passo(pg) === 'oi', 'voltar');
    // fechar no meio não livra: na volta, a apresentação está lá, ainda sem Pular
    await pg.evaluate(() => localStorage.setItem('norte:qualquer', '1'));
    await pg.reload(); await pg.waitForSelector('.ent--viva');
    t.conferir(!(await pg.$('[data-ent-pular]')), 'recarregar no meio deixou pular');
    await pg.context().close();
  }

  // trocar o tema nela: o sol se põe e a lua nasce; no computador, o passo de instalar fala do celular
  {
    const pg = await abrir({ tema: 'claro', largura: 1366, altura: 768 });
    await pg.waitForSelector('.ent--viva'); await pg.waitForTimeout(1500);
    const astros = () => pg.evaluate(() => ['.ent__sol', '.ent__lua'].map((s) => document.querySelector(s).getBoundingClientRect().top < innerHeight));
    t.conferir(String(await astros()) === 'true,false', `no claro: ${await astros()}`);
    await pg.click('.entrada .botao-tema'); await pg.waitForTimeout(650);
    // no meio do caminho: o sol já desceu um pouco, sem ter saído de uma vez
    const meio = await pg.$eval('.ent__sol', (e) => getComputedStyle(e).translate);
    t.conferir(/px/.test(meio) && parseFloat(meio.split(' ')[1]) < 768 * 0.7, `o sol pulou em vez de se pôr: ${meio}`);
    await t.print(pg, 'entrada-por-do-sol'); await pg.waitForTimeout(1100);
    t.conferir(String(await astros()) === 'false,true', `no escuro: ${await astros()}`);
    await t.print(pg, 'entrada-lua');
    for (let i = 0; i < 10; i++) await seguir(pg);
    t.conferir(await passo(pg) === 'instalar', `computador: ${await passo(pg)}`);
    for (const [id, espera] of [['android', /Instalar e criar atalho/], ['iphone', /linhas ao lado do endereço/]]) {
      await pg.click(`[data-qual="${id}"]`); await pg.waitForTimeout(700);
      t.conferir(espera.test(await t.texto(pg, '[data-instalar-como]')), `computador, ${id}: ${await t.texto(pg, '[data-instalar-como]')}`);
      t.conferir(await pg.evaluate(() => { const c = document.querySelector('.ent__instalar').getBoundingClientRect(), f = document.querySelector('.ent__fala[data-lugar=agora]').getBoundingClientRect(); return c.left >= f.right && c.right <= innerWidth && c.bottom <= innerHeight; }), `computador, ${id}: não cabe`);
      await t.print(pg, `entrada-computador-${id}`);
    }
    await pg.context().close();
  }

  // cada navegador, o seu caminho
  for (const [agente, espera] of [
    [IPHONE(27), /linhas ao lado do endereço/], [IPHONE(26), /três pontos do endereço/], [IPHONE(18), /Toque em Compartilhar/],
    [`${IPHONE(27)} Instagram 400.0`, /abrir no Safari/], [ANDROID, /Instalar e criar atalho/],
    [ANDROID.replace('Chrome/', 'SamsungBrowser/29.0 Chrome/'), /Adicionar página a/], ['Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', /Toque em Instalar/],
  ]) {
    const pg = await abrir({ agente });
    await pg.waitForSelector('.ent--viva');
    t.conferir(espera.test(await t.texto(pg, '[data-instalar-como]')), `passos de ${agente.slice(-40)}: ${await t.texto(pg, '[data-instalar-como]')}`);
    await pg.context().close();
  }

  // o filme do Safari na janela "Varde na tela inicial": os seis momentos, o toque dentro do quadro e tudo cabendo
  for (const [tema, largura, altura] of [['claro', 390, 700], ['escuro', 375, 560]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, altura, tela: 'ajustes', agente: IPHONE(27) });
    await pg.evaluate(async () => (await import(new URL('js/telas/instalar.js', location.href))).abrirInstalar());
    await pg.waitForSelector('.folha .inst__filme'); await pg.waitForTimeout(700);
    const passos = await pg.$$eval('.folha [data-cena]', (b) => b.map((x) => x.textContent.replace(/^\d/, '')));
    t.conferir(/linhas.*Compartilhar.*Ver Mais.*Tela de Início.*Adicionar.*Pronto/s.test(passos.join(' ')), `ordem dos passos: ${passos}`);
    for (let c = 0; c < passos.length; c++) {
      const v = await pg.evaluate((n) => {
        const f = document.querySelector('.inst__filme'), dedo = f.querySelector('.filme__dedo'); dedo.style.transition = 'none'; f.filme.ir(n);
        const q = f.querySelector('.filme').getBoundingClientRect(), d = dedo.getBoundingClientRect(), falhas = [];
        if (dedo.classList.contains('filme__dedo--vem') ? d.top < q.top || d.bottom > q.bottom || d.left < q.left || d.right > q.right : n < 5) falhas.push('toque fora do quadro');
        if (f.querySelectorAll('[aria-current]').length !== 1 || !f.querySelector(`[data-cena="${n}"][aria-current]`)) falhas.push('o passo da vez não está marcado');
        if (f.querySelector('ol').getBoundingClientRect().bottom > innerHeight) falhas.push('a lista passa da tela');
        return falhas.join();
      }, c);
      t.conferir(!v, `filme ${c} ${largura}: ${v}`);
      await t.print(pg, `instalar-${tema}-${largura}-${c}`);
    }
    await pg.click('[data-cena="2"]'); t.conferir(await pg.$('[data-cena="2"][aria-current]'), 'tocar no passo não foi até ele');
    await ctx.close();
  }

  // quem já usou o Varde neste aparelho não vê; e quem já entrou fica marcado
  {
    const pg = await abrir({ agente: IPHONE(27), rotas: (ctx) => ctx.addInitScript(() => localStorage.setItem('norte:nome', 'Mauro')) });
    await pg.waitForTimeout(600);
    t.conferir(!await pg.$('.entrada'), 'apareceu para quem já usava');
    await pg.context().close();
  }
  await t.terminar();
})();
