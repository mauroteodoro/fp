// Versão de computador com o Firebase falso: o menu do lado leva a todas as telas,
// nada vaza nem fica sob outra coisa, e a janela não empurra a tela de trás.
// Uso: node tests/navegador/computador.cjs <pasta-de-saida> (CASO=claro-1536 roda um só)
const { preparar } = require('./comum.cjs');

const MENU = ['inicio', 'extrato', 'salario', 'analise', 'calendario', 'investimentos', 'contas', 'cartoes', 'metas', 'conquistas', 'ajustes'];
const OUTRAS = ['ritmo', 'perfil', 'categorias', 'backup', 'comunidade', 'sobre', 'notificacoes', 'termos', 'privacidade'];

/** Linhas de borda reta encostadas no canto redondo de um cartão que não as recorta: o fundo do mouse apareceria por fora. */
async function cantosVazando(pg) {
  const suspeitos = await pg.evaluate(() => [...document.querySelectorAll('#norte :is(button, a)')].filter((e) => {
    if (!e.offsetParent || e.closest('.barra-telas')) return false;
    const b = e.getBoundingClientRect(), raio = parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0;
    for (let p = e.parentElement; p && p.id !== 'norte'; p = p.parentElement) {
      const c = getComputedStyle(p), r = parseFloat(c.borderTopLeftRadius) || 0, q = p.getBoundingClientRect();
      if (c.overflowX !== 'visible' && r) return false;
      if (r > raio + 4 && c.backgroundColor !== 'rgba(0, 0, 0, 0)') return b.left - q.left < 3 && (b.top - q.top < 3 || q.bottom - b.bottom < 3);
    }
    return false;
  }).map((e, i) => { e.dataset.canto = i; return i; }));
  const ruins = [];
  for (const i of suspeitos) {
    const alvo = pg.locator(`[data-canto="${i}"]`), cor = () => alvo.evaluate((e) => getComputedStyle(e).backgroundColor);
    const antes = await cor();
    await alvo.hover(); await pg.waitForTimeout(250);
    if (await cor() !== antes) ruins.push(await alvo.getAttribute('class'));
  }
  await pg.mouse.move(700, 2);
  return ruins;
}

(async () => {
  const t = await preparar(process.argv[2], { barras: true });
  const { abrir, conferir, semVazar, fecharFolha, print, terminar } = t;
  const casos = [['claro', 1536, 730], ['escuro', 1366, 650], ['claro', 1024, 700]].filter(([a, b]) => !process.env.CASO || process.env.CASO === `${a}-${b}`);
  await Promise.all(casos.map(async ([tema, largura, altura]) => {
    const n = `${tema}-${largura}`;
    const { pg } = await abrir({ tema, largura, altura });
    const menu = await pg.$eval('.barra-telas', (e) => ({ l: e.getBoundingClientRect().width, rola: getComputedStyle(e).overflowY }));
    const pe = await pg.$eval('.barra-telas [data-assistente]', (e) => e.getBoundingClientRect().bottom);
    conferir(menu.l < 260 && pe <= altura, `${n}: o menu fica do lado, com o Assistente à vista (${JSON.stringify(menu)}, ${pe})`);
    // no computador tudo tem lugar no menu: "Mais" é só do celular
    conferir(!(await pg.isVisible('.barra-telas [data-mais]')) && !(await pg.isVisible('.barra-telas__novo')), `${n}: sem "Mais" e sem a bolinha do +`);

    for (const tela of [...MENU, ...OUTRAS]) {
      if (MENU.includes(tela)) await pg.click(`.barra-telas a.barra-telas__item[href="#/${tela}"]`);
      else await pg.evaluate((h) => { location.hash = `#/${h}`; }, tela);
      await pg.waitForTimeout(500);
      const marcados = await pg.$$eval('.barra-telas [aria-current]', (els) => els.filter((e) => e.offsetParent).map((e) => e.getAttribute('href')));
      const esperado = MENU.includes(tela) || tela === 'comunidade' ? `#/${tela}` : ['categorias', 'backup', 'sobre', 'notificacoes', 'termos', 'privacidade'].includes(tela) ? '#/ajustes' : '';
      conferir(String(marcados) === esperado, `${n} ${tela}: marcado no menu (${marcados})`);
      conferir(await pg.isVisible('[data-voltar-tela]') === OUTRAS.includes(tela), `${n} ${tela}: seta de voltar só no que não está no menu`);
      await semVazar(pg, '#norte', `${n} ${tela}`);
      // cartões da tela não passam por cima uns dos outros nem do menu
      const juntos = await pg.evaluate(() => {
        const r = [...document.querySelectorAll('.ini-pode, .conta-peca, .cat, .ini-vidro, .ini-saldo, .ini-gastar, .ini-linha, .ext-saldo, .ext-grupo, .proj, .ana-total, .ana-bloco, .sal-bloco, .sal-recebe, .per-bloco, .contas__banco, .inv-cartao, .cc-item, .cq-nivel, .cq-origem, .cq-medalhas, .cat-item, .conf__grupo')]
          .filter((e) => e.offsetParent).map((e) => ({ e: e.className, b: e.getBoundingClientRect() }));
        const lado = document.querySelector('.barra-telas').getBoundingClientRect().right;
        const ruim = r.filter((x) => x.b.left < lado).map((x) => x.e);
        r.forEach((x, i) => r.slice(i + 1).forEach((y) => { if (Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left) > 1 && Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top) > 1) ruim.push(`${x.e} × ${y.e}`); }));
        return ruim.slice(0, 3);
      });
      conferir(!juntos.length, `${n} ${tela}: sobrepostos: ${juntos.join('; ')}`);
      const vazados = await cantosVazando(pg);
      conferir(!vazados.length, `${n} ${tela}: o destaque do mouse vaza os cantos do cartão: ${vazados.join('; ')}`);
      await print(pg, `${n}-${tela}`);
    }

    await pg.click('.barra-telas a.barra-telas__item[href="#/inicio"]'); await pg.waitForTimeout(400);
    const lugar = () => pg.$eval('.ini-hoje', (e) => { const r = e.getBoundingClientRect(); return `${r.left} ${r.width}`; });
    const antes = await lugar();
    await pg.click('.lado__novo [data-novo-global]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(500);
    conferir(await lugar() === antes, `${n}: a janela não mexe a tela de trás (${antes} / ${await lugar()})`);
    const meio = await pg.$eval('.folha', (e) => { const b = e.getBoundingClientRect(); return { x: b.left - (innerWidth - b.right), y: b.top - (innerHeight - b.bottom), cabe: b.top >= 0 && b.bottom <= innerHeight }; });
    conferir(Math.abs(meio.x) < 2 && Math.abs(meio.y) < 2 && meio.cabe, `${n}: a janela abre no meio da tela (${JSON.stringify(meio)})`);
    await print(pg, `${n}-lancar`);
    // com a tela rolada: nada anda ao abrir nem ao fechar (a barra de rolagem é de verdade neste teste)
    await fecharFolha(pg);
    await pg.click('.barra-telas a[href="#/extrato"]'); await pg.waitForSelector('.ext-linha'); await pg.waitForTimeout(400);
    await pg.locator('.ext-linha:has-text("Uber")').scrollIntoViewIfNeeded(); await pg.evaluate(() => scrollBy(0, 40)); await pg.waitForTimeout(100);
    const lugares = (ms) => pg.evaluate((t) => new Promise((ok) => {
      const vistos = {}, ini = performance.now();
      (function quadro() {
        for (const x of ['.folha', '.cabecalho__acoes', '.ext-grupo']) { const e = document.querySelector(x); if (e) { const b = e.getBoundingClientRect(); (vistos[x] ||= new Set()).add(`${Math.round(b.x)},${Math.round(b.y)}`); } }
        if (performance.now() - ini < t) requestAnimationFrame(quadro); else ok(Object.entries(vistos).filter(([, v]) => v.size > 1).map(([x, v]) => `${x}: ${[...v].join(' ')}`));
      })();
    }), ms);
    const quieto = lugares(700);
    await pg.click('.ext-linha:has-text("Uber")'); await pg.waitForTimeout(100);
    conferir(!(await quieto).filter((x) => !x.startsWith('.folha')).length, `${n}: a tela anda ao abrir a janela: ${await quieto}`);
    conferir(await pg.locator('.folha .folha__quem .logo-item img').count() === 1, `${n}: o logo vem junto do lançamento aberto`);
    const saindo = lugares(500); await pg.keyboard.press('Escape');
    conferir(!(await saindo).length, `${n}: treme ao fechar a janela: ${await saindo}`);
    const lista = await pg.evaluate(() => { const g = document.querySelector('.ext-grupo').getBoundingClientRect(), t = document.querySelector('#norte').getBoundingClientRect(), l = document.querySelector('.ext-linha'), c = l.getBoundingClientRect(); return { parte: g.width / t.width, folga: Math.min(l.firstElementChild.getBoundingClientRect().left - c.left, c.right - l.lastElementChild.getBoundingClientRect().right) }; });
    conferir(lista.parte > 0.55 && lista.folga >= 14, `${n}: a lista ocupa a maior parte da tela, com folga no destaque (${JSON.stringify(lista)})`);
    await pg.click('.barra-telas [data-assistente]'); await pg.waitForSelector('.as-caixa'); await pg.waitForTimeout(400);
    // a conversa: no meio do espaço ao lado do menu, que continua funcionando
    const conversa = () => pg.evaluate(() => { const c = document.querySelector('.as-caixa').getBoundingClientRect(), lado = document.querySelector('.barra-telas').getBoundingClientRect().right; return { torto: Math.round(c.left - lado - (innerWidth - c.right)), base: innerHeight - c.bottom }; });
    const vazia = await conversa();
    conferir(Math.abs(vazia.torto) <= 2 && vazia.base > altura * 0.2, `${n}: a conversa começa no meio (${JSON.stringify(vazia)})`);
    await print(pg, `${n}-assistente`);
    await pg.click('[data-sugestao]'); await pg.waitForFunction(() => document.querySelectorAll('.as-fala').length > 2);
    const cheia = await conversa();
    conferir(Math.abs(cheia.torto) <= 2 && cheia.base >= 0 && cheia.base < 80, `${n}: com a conversa, o campo fica embaixo (${JSON.stringify(cheia)})`);
    await pg.click('.barra-telas a[href="#/contas"]'); await pg.waitForSelector('.contas__banco');
    conferir(await pg.locator('.folha').count() === 0, `${n}: o menu sai da conversa`);

    // o menu se recolhe, a tela aproveita o espaço e a escolha fica guardada
    const largo = () => pg.$eval('.barra-telas', (e) => e.getBoundingClientRect().width);
    const inteiro = await largo();
    // quadro a quadro: os ícones ficam parados, nenhum nome passa da coluna e nenhuma etiqueta aparece
    const rastro = pg.evaluate(() => new Promise((ok) => {
      const icones = {}, fora = new Set(), ini = performance.now();
      (function quadro() {
        const borda = document.querySelector('.barra-telas').getBoundingClientRect().right;
        for (const e of document.querySelectorAll('.barra-telas__item.so-pc, .lado__novo .botao')) {
          if (e.matches('a')) { const c = e.querySelector('.ic').getBoundingClientRect(); const x = icones[e.dataset.dica] ||= { x: c.x, y: c.y, andou: 0 }; x.andou = Math.max(x.andou, Math.abs(c.x - x.x), Math.abs(c.y - x.y)); }
          const r = e.querySelector('.rot'), o = +getComputedStyle(r).opacity;
          if (o > 0.02 && r.getBoundingClientRect().right > borda) fora.add(e.dataset.dica);
          if (getComputedStyle(e, '::after').visibility === 'visible' && getComputedStyle(e, '::after').content.includes(e.dataset.dica)) fora.add(`etiqueta ${e.dataset.dica}`);
        }
        if (performance.now() - ini < 600) requestAnimationFrame(quadro);
        else ok({ andou: Math.max(...Object.values(icones).map((x) => x.andou)), fora: [...fora] });
      })();
    }));
    await pg.click('[data-recolher]'); await pg.waitForTimeout(450);
    conferir((await rastro).andou <= 2 && !(await rastro).fora.length, `${n}: rastro ao recolher (${JSON.stringify(await rastro)})`);
    conferir(await largo() < 90 && await pg.getAttribute('[data-recolher]', 'aria-expanded') === 'false', `${n}: o menu recolhe (${await largo()})`);
    await semVazar(pg, '#norte', `${n} menu recolhido`);
    await pg.hover('.barra-telas a[href="#/metas"]'); await pg.waitForTimeout(600);
    if (altura > 900) conferir(await pg.$eval('.barra-telas a[href="#/metas"]', (e) => { const c = getComputedStyle(e, '::after'); return c.opacity === '1' && c.content === '"Metas"'; }), `${n}: recolhido, o nome aparece com o mouse`);
    await print(pg, `${n}-recolhido`);
    await pg.click('.barra-telas [data-assistente]'); await pg.waitForSelector('.as-caixa');
    conferir(await pg.evaluate(() => +getComputedStyle(document.querySelector('.barra-telas')).zIndex > +getComputedStyle(document.querySelector('.folha-fundo')).zIndex), `${n}: na conversa, o nome do ícone fica por cima`);
    await fecharFolha(pg);
    conferir(await pg.evaluate(() => localStorage.getItem('norte:lado')) === 'fino', `${n}: a escolha fica guardada`);
    await pg.click('[data-recolher]'); await pg.waitForTimeout(450);
    conferir(await largo() === inteiro, `${n}: o menu volta inteiro`);
  }));
  // entrar e criar conta: tudo cabe sem rolar, e o alto não mostra a pessoa que ainda não existe
  for (const [largura, altura] of [[1536, 825], [1366, 650], [1024, 768]]) {
    const { pg, ctx } = await abrir({ largura, altura, entrar: false });
    for (const jeito of ['inicio', 'entrar', 'criar']) {
      if (jeito !== 'inicio') await pg.click(`.login__troca [data-${jeito === 'entrar' ? 'email' : 'criar'}]`);
      if (jeito !== 'inicio') await pg.click('.login [type=submit]'); // com a mensagem de erro à vista
      const sobra = await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      conferir(sobra <= 0, `login ${largura}, ${jeito}: rola ${sobra}px`);
    }
    conferir(!await pg.isVisible('.conta-botao') && !await pg.isVisible('.cabecalho__nome'), `login ${largura}: o boneco e o nome ainda aparecem`);
    await ctx.close();
  }
  await terminar();
})();
