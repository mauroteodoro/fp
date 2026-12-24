// Notificações do banco: ligar em Configurações, testar o endereço, e o que
// chega aparece na Carteira para lançar, editar ou ignorar. A caixa (REST do
// Firestore) é falsa e guarda em memória.
const { preparar } = require('./comum.cjs');

const TEXTOS = [
  'Itaú | Compra aprovada | Compra no débito de R$ 45,90 em POSTO SHELL',
  'Inter | Pix enviado | Você enviou um Pix de R$ 50,00 para MARIA DA SILVA.',
  'Itaú | Compra | Compra no crédito de R$ 199,90 em LOJA DE MATERIAIS DE CONSTRUCAO SAO JOAO',
  'Inter | Oferta | Ganhe até R$ 50,00 de cashback',
  'Inter | Pix recebido | Você recebeu um Pix de R$ 80,00 de JOAO SOUZA',
];

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]].filter(([x]) => !process.env.TEMA || x === process.env.TEMA)) {
    let caixa = [], proibido = false, n = 0;
    const por = (texto, min = 0) => { const d = { name: `x/caixa/teste/k/item${++n}`, fields: { texto: { stringValue: texto } }, createTime: new Date(Date.UTC(2026, 11, 21, 12, min)).toISOString() }; caixa.push(d); return d; };
    const rotas = (ctx) => ctx.route('https://firestore.googleapis.com/**', async (r) => {
      const q = r.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      t.conferir(/\/documents\/caixa\/teste\/[a-z0-9]{32}(\?|$)/.test(q.url()), `endereço: ${q.url()}`);
      if (proibido) return r.fulfill({ status: 403, headers: cors, json: {} });
      if (q.method() === 'POST') { t.conferir(!q.headers().authorization, 'o envio leva a conta da pessoa'); return r.fulfill({ headers: cors, json: por(q.postDataJSON().fields.texto.stringValue) }); }
      t.conferir(q.headers().authorization === 'Bearer token-falso', 'leitura sem a conta');
      return r.fulfill({ headers: cors, json: caixa.length ? { documents: caixa } : {} });
    });
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'ajustes', rotas, ignorar: /status of 403/ });
    await pg.click('a[href="#/notificacoes"]'); await pg.waitForSelector('[data-ligar]');
    await pg.click('[data-ligar]'); await pg.waitForSelector('.guia');
    // o passo a passo: nada muda de lugar, o anel aparece inteiro e o texto cabe
    const ativa = '.guia__fala:not(.guia__fala--some)';
    const copiado = () => pg.evaluate(() => navigator.clipboard.readText());
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    for (const modo of ['ia', 'mao']) {
      if (modo === 'mao') {
        while (!await pg.locator(`${ativa} [data-guia-modo=mao]`).count()) await pg.click('.guia__passar .botao--vidro');
        await pg.click(`${ativa} [data-guia-modo=mao]`);
      }
      const total = Number((await t.texto(pg, `${ativa} small`)).match(/de (\d+)/)[1]);
      let botoes = '';
      for (let i = 1; i <= total; i++) {
        t.conferir((await t.texto(pg, `${ativa} small`)) === `Passo ${i} de ${total}`, `${modo}: esperava o passo ${i}`);
        await t.semVazar(pg, '.guia', `${modo} ${i} ${largura}`);
        const v = await pg.evaluate(() => {
          const r = (s) => document.querySelector(s).getBoundingClientRect();
          const ip = document.querySelector('.ip'), m = ip.getBoundingClientRect(), tela = document.querySelector('.ip-tela').getBoundingClientRect(), v = [];
          const aneis = [...ip.querySelectorAll('.ip-anel, .ip-toque')].map((a) => a.getBoundingClientRect());
          if (!aneis.length) v.push('sem anel');
          if (aneis.some((a) => a.left < m.left || a.right > m.right || a.top < m.top + 3 || a.bottom > m.bottom - 3)) v.push('anel cortado');
          if (tela.top > m.top + 1 || tela.bottom < m.bottom - 1) v.push('moldura com vazio');
          if (m.height < 200) v.push(`desenho com ${Math.round(m.height)} px`);
          if ([...ip.querySelectorAll('.ip-bloco, .ip-frase, .ip-linha')].some((e) => e.scrollWidth > e.clientWidth + 1)) v.push('texto passa da peça');
          const b = r('.guia__passar');
          if (b.bottom > innerHeight) v.push('botões fora da tela');
          return { falhas: v.join(), botoes: [...document.querySelectorAll('.guia__passar button')].map((x) => [x.offsetLeft, x.offsetTop, x.offsetWidth, x.offsetHeight]).join('|') };
        });
        t.conferir(!v.falhas, `${modo} ${i} ${largura}: ${v.falhas}`);
        t.conferir(!botoes || v.botoes === botoes, `${modo} ${i} ${largura}: os botões saíram do lugar`);
        botoes = v.botoes;
        await t.print(pg, `guia-${modo}-${tema}-${largura}-${String(i).padStart(2, '0')}`);
        if (modo === 'ia' && i === 2) {
          await pg.click(`${ativa} [data-copiar]`);
          const pedido = await copiado();
          t.conferir(/Obter App/.test(pedido) && pedido.includes('{"fields": {"texto": {"stringValue": Texto}}}') && !pedido.includes('/caixa/'), `pedido: ${pedido}`);
        }
        if (modo === 'ia' && i === 5) { // foi ao Atalhos e o app recarregou: volta no mesmo passo
          await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('a[href="#/notificacoes"]');
          await pg.evaluate(() => localStorage.setItem('norte:guia-aberto', String(Date.now())));
          await pg.click('a[href="#/notificacoes"]'); await pg.waitForSelector('.guia');
        }
        if (i < total) await pg.click('.guia__passar .botao--branco');
      }
    }
    const nota = (re) => pg.waitForFunction((x) => new RegExp(x).test(document.querySelector('.guia__nota').textContent), re);
    await pg.click('[data-guia-conferir]'); await nota('ainda não mandou');
    por(' |  | '); // o atalho rodado à mão, sem notificação
    await pg.click('[data-guia-conferir]'); await nota('Tudo certo');
    await pg.click('[data-guia-fechar]'); await pg.waitForSelector('.guia', { state: 'detached' });
    t.conferir(/Funcionando/.test(await t.texto(pg, '[data-resultado]')), 'a tela não diz que funciona');
    await t.semVazar(pg, '.cheg-tela', `tela ${largura}`);
    await t.print(pg, `notificacoes-tela-${tema}-${largura}`, true);
    await pg.click('[data-testar]'); await pg.waitForFunction(() => /Tudo certo/.test(document.querySelector('[data-resultado]').textContent));

    caixa = []; TEXTOS.forEach((x, i) => por(x, i));
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio');
    t.conferir(await pg.locator('.cheg-aviso').count() === 0, 'aviso antes de ler a caixa');
    await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // voltou ao app
    await pg.waitForSelector('.cheg-aviso');
    t.conferir(/4 movimentos/.test(await t.texto(pg, '.cheg-aviso')), 'a propaganda entrou na conta');
    await t.semVazar(pg, '.cheg-aviso', `aviso ${largura}`);
    await t.print(pg, `notificacoes-carteira-${tema}-${largura}`);
    await pg.click('[data-chegadas]'); await pg.waitForSelector('.cheg'); await pg.waitForTimeout(400);
    await t.semVazar(pg, '.folha', `lista ${largura}`);
    await t.print(pg, `notificacoes-lista-${tema}-${largura}`);

    const gravadas = () => pg.evaluate(() => window.__gravacoes.filter(([, c]) => /despesas/.test(c)).map(([, , d]) => [d.descricao, Number(d.valor), d.forma || '', d.natureza]));
    const antes = (await gravadas()).length;
    // editar abre o formulário preenchido
    const loja = pg.locator('.cheg', { hasText: 'Loja' });
    await loja.locator('[data-editar]').click(); await pg.waitForSelector('.form-lanc');
    t.conferir(await pg.$eval('.form-lanc', (f) => f.elements.valor.value) === '199,90', 'formulário sem o valor');
    await pg.click('[data-folha-voltar]'); await pg.waitForSelector('.cheg');
    await loja.locator('[data-ignorar]').click(); await pg.waitForFunction(() => document.querySelectorAll('.cheg').length === 3);
    await pg.locator('.cheg', { hasText: 'Posto Shell' }).locator('[data-lancar]').click(); await pg.waitForFunction(() => document.querySelectorAll('.cheg').length === 2);
    await pg.click('[data-lancar-todas]'); await pg.waitForSelector('.folha', { state: 'detached' });
    const novas = (await gravadas()).slice(antes);
    t.conferir(JSON.stringify(novas) === JSON.stringify([['Posto Shell', 45.9, 'debito', 'Despesa'], ['Joao Souza', 80, '', 'Receita'], ['Maria da Silva', 50, 'pix', 'Despesa']]), `gravou ${JSON.stringify(novas)}`);
    t.conferir(await pg.evaluate(() => window.__gravacoes.filter(([a, c]) => a === 'deleteDoc' && /^caixa\//.test(c)).length) === 8, 'não limpou a caixa');
    t.conferir(await pg.locator('.cheg-aviso').count() === 0, 'aviso ficou depois de conferir tudo');

    proibido = true;
    await pg.evaluate(() => { location.hash = '#/notificacoes'; }); await pg.waitForSelector('[data-testar]');
    await pg.evaluate(() => { console.warn = () => {}; });
    await pg.click('[data-testar]'); await pg.waitForFunction(() => /permissão/.test(document.querySelector('[data-resultado]').textContent));
    await ctx.close();
  }
  await t.terminar();
})();
