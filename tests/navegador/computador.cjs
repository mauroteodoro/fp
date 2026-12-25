// Versão de computador com o Firebase falso: o menu do lado leva a todas as telas,
// nada vaza nem fica sob outra coisa, e a janela não empurra a tela de trás.
// Uso: node tests/navegador/computador.cjs <pasta-de-saida> (CASO=claro-1536 roda um só)
const { preparar } = require('./comum.cjs');

const MENU = ['inicio', 'extrato', 'salario', 'analise', 'calendario', 'investimentos', 'contas', 'cartoes', 'metas', 'conquistas', 'ajustes'];
const OUTRAS = ['ritmo', 'perfil', 'categorias', 'backup', 'sobre', 'notificacoes', 'termos', 'privacidade'];

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, semVazar, fecharFolha, print, terminar } = t;
  const casos = [['claro', 1536, 730], ['escuro', 1366, 650], ['claro', 1024, 700]].filter(([a, b]) => !process.env.CASO || process.env.CASO === `${a}-${b}`);
  await Promise.all(casos.map(async ([tema, largura, altura]) => {
    const n = `${tema}-${largura}`;
    const { pg } = await abrir({ tema, largura, altura });
    const menu = await pg.$eval('.barra-telas', (e) => ({ l: e.getBoundingClientRect().width, sobra: e.scrollHeight - e.clientHeight }));
    conferir(menu.l < 260 && menu.sobra <= 0, `${n}: o menu cabe inteiro do lado (${JSON.stringify(menu)})`);
    conferir(!(await pg.isVisible('.barra-telas [data-mais]')) && !(await pg.isVisible('.barra-telas__novo')), `${n}: "Mais" e a bolinha do + são só do celular`);

    for (const tela of [...MENU, ...OUTRAS]) {
      if (MENU.includes(tela)) await pg.click(`.barra-telas a.barra-telas__item[href="#/${tela}"]`);
      else await pg.evaluate((h) => { location.hash = `#/${h}`; }, tela);
      await pg.waitForTimeout(500);
      const marcados = await pg.$$eval('.barra-telas [aria-current]', (els) => els.filter((e) => e.offsetParent).map((e) => e.getAttribute('href')));
      conferir(String(marcados) === (MENU.includes(tela) ? `#/${tela}` : ''), `${n} ${tela}: marcado no menu (${marcados})`);
      conferir(await pg.isVisible('[data-voltar-tela]') === OUTRAS.includes(tela), `${n} ${tela}: seta de voltar só no que não está no menu`);
      await semVazar(pg, '#norte', `${n} ${tela}`);
      // cartões da tela não passam por cima uns dos outros nem do menu
      const juntos = await pg.evaluate(() => {
        const r = [...document.querySelectorAll('.ini-heroi, .ini-tile, .ini-vidro, .ini-saldo, .ini-gastar, .ini-linha, .ext-saldo, .ext-grupo, .proj, .ana-total, .ana-bloco, .sal-bloco, .sal-recebe, .per-bloco, .contas__banco, .inv-cartao, .cc-item, .cq-nivel, .cq-origem, .cq-medalhas, .cat-item, .conf__grupo')]
          .filter((e) => e.offsetParent).map((e) => ({ e: e.className, b: e.getBoundingClientRect() }));
        const lado = document.querySelector('.barra-telas').getBoundingClientRect().right;
        const ruim = r.filter((x) => x.b.left < lado).map((x) => x.e);
        r.forEach((x, i) => r.slice(i + 1).forEach((y) => { if (Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left) > 1 && Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top) > 1) ruim.push(`${x.e} × ${y.e}`); }));
        return ruim.slice(0, 3);
      });
      conferir(!juntos.length, `${n} ${tela}: sobrepostos: ${juntos.join('; ')}`);
      await print(pg, `${n}-${tela}`);
    }

    await pg.click('.barra-telas a.barra-telas__item[href="#/inicio"]'); await pg.waitForTimeout(400);
    const lugar = () => pg.$eval('.ini-heroi', (e) => { const r = e.getBoundingClientRect(); return `${r.left} ${r.width}`; });
    const antes = await lugar();
    await pg.click('.lado__novo [data-novo-global]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(500);
    conferir(await lugar() === antes, `${n}: a janela não mexe a tela de trás (${antes} / ${await lugar()})`);
    const fim = await pg.$eval('.folha', (e) => innerWidth - e.getBoundingClientRect().right);
    conferir(Math.abs(fim) < 1, `${n}: a janela vai até a borda (${fim})`);
    await print(pg, `${n}-lancar`);
    await fecharFolha(pg);
    await pg.click('.barra-telas [data-assistente]'); await pg.waitForSelector('.as-caixa'); await pg.waitForTimeout(300);
    await fecharFolha(pg);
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
