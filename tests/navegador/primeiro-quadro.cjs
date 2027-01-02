// O que os testadores viram quebrado em 31/dez era o meio de uma animação. Aqui se confere que
// o primeiro quadro já é o certo: menu do lado, anel do "pode gastar", cartões e carregamentos.
// Uso: node tests/navegador/primeiro-quadro.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const cartoes = [['k0', 'conta_2', 'ultravioleta', '4410'], ['k1', 'conta_1', '', '1234'], ['k2', 'conta_3', 'platinum', '9012']].map(([id, contaId, estilo, final]) => ({ id, tipo: 'credito', contaId, estilo, final, apelido: '', nome: '', bandeira: 'mastercard', cor: 'grafite', fechamento: 15, vencimento: 22, limite: 8000 }));
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', `reservaPessoal: { valor: 400 }, cartoes: ${JSON.stringify(cartoes)},`);
  await Promise.all([['claro', 1440, 900], ['escuro', 1280, 860]].map(async ([tema, largura, altura]) => {
    const { ctx, pg } = await t.abrir({ tema, largura, altura, dados });
    await pg.click('[data-gastar]'); await pg.waitForSelector('.folha .ini-pode__parte'); // o anel fica na janela do "Pode gastar"
    const anel = await pg.evaluate(() => {
      const [a, resto] = document.querySelector('.ini-pode__arco').getAttribute('stroke-dasharray').split(' ').map(Number);
      return { arco: (a / (a + resto)) * 100, volta: a + resto, r: 2 * Math.PI * 18, diz: +document.querySelector('.ini-pode__parte b').textContent.match(/\d+/)[0] };
    });
    t.conferir(Math.abs(anel.arco - anel.diz) <= 0.6 && Math.abs(anel.volta - anel.r) < 0.1, `o anel mostra ${anel.arco}% e o texto diz ${anel.diz}%`);
    await t.fecharFolha(pg);
    const rotas = await pg.$$eval('.barra-telas a.barra-telas__item[href^="#/"]:not([data-assistente])', (l) => l.filter((a) => a.offsetParent).map((a) => a.getAttribute('href')));
    for (const rota of rotas) {
      await pg.evaluate((r) => { location.hash = r; }, rota);
      await pg.waitForFunction((r) => document.querySelector(`.barra-telas a.barra-telas__item[href="${r}"]`).getAttribute('aria-current'), rota).catch(() => t.conferir(false, `${tema}: ${rota} não acendeu`));
      const acesos = await pg.$$eval('.barra-telas a.barra-telas__item[href^="#/"]:not([data-assistente])', (l) => { const p = document.body.appendChild(document.createElement('i')); p.style.background = 'var(--noite)'; const fundo = getComputedStyle(p).backgroundColor; p.remove(); return l.filter((a) => a.offsetParent && !['rgba(0, 0, 0, 0)', fundo].includes(getComputedStyle(a).backgroundColor)).map((a) => a.getAttribute('href')); });
      t.conferir(String(acesos) === rota, `${tema}: em ${rota}, aceso no menu: ${acesos}`);
      if (rota === '#/cartoes') t.conferir(await pg.$$eval('.cartoes .cc-ficha .cc:not(.cc .cc)', (l) => l.length === 3 && l.every((e) => { const q = e.getBoundingClientRect(), f = e.closest('.cc-ficha').getBoundingClientRect(); return Math.abs(Math.max(q.width, q.height) / Math.min(q.width, q.height) - 1.586) < 0.02 && q.right <= f.right && q.bottom <= f.bottom && !e.getAnimations().length; })), `${tema}: cartão fora da proporção, para fora ou ainda entrando`);
      if (['#/comunidade', '#/casa'].includes(rota)) t.conferir(!(await pg.$('.norte .giro, .norte .empilha')), `${tema}: ${rota} abriu com rodinha sozinha`);
    }
    t.conferir(await pg.evaluate(() => { const b = document.querySelector('.barra-telas'); return b.scrollHeight <= b.clientHeight + 1; }), `${tema}: o menu não cabe em ${altura}`);
    await ctx.close();
  }));
  await t.terminar();
})();
