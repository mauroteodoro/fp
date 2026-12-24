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
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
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
    // o passo a passo: cada desenho cabe na moldura e mostra onde tocar
    const total = Number((await t.texto(pg, '.guia__fala small')).match(/de (\d+)/)[1]);
    for (let i = 1; i <= total; i++) {
      t.conferir((await t.texto(pg, '.guia__fala small')) === `Passo ${i} de ${total}`, `esperava o passo ${i}`);
      await t.semVazar(pg, '.cheg-tela', `passo ${i} ${largura}`);
      const fora = await pg.evaluate(() => {
        const cel = document.querySelector('.cel'), m = cel.getBoundingClientRect();
        const aneis = [...cel.querySelectorAll('.cel-alvo')];
        const cortado = aneis.some((a) => { const r = a.getBoundingClientRect(); return r.left < m.left + 3 || r.right > m.right - 3 || r.top < m.top + 3 || r.bottom > m.bottom - 3; });
        const texto = [...cel.querySelectorAll('.cel-linha, .cel-campo, .cel-bloco, .cel-quadro, .cel-menu, .cel-texto')].some((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
        return [!aneis.length && 'sem anel', cortado && 'anel cortado', texto && 'texto passa da peça'].filter(Boolean).join();
      });
      t.conferir(!fora, `passo ${i} ${largura}: ${fora}`);
      await t.print(pg, `guia-${tema}-${largura}-${String(i).padStart(2, '0')}`);
      if (i === 5) { // foi ao Atalhos e o app recarregou: volta no mesmo passo
        await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('a[href="#/notificacoes"]');
        await pg.click('a[href="#/notificacoes"]'); await pg.waitForSelector('.guia');
      }
      if (i < total) await pg.click('.guia .botao--branco');
    }
    const resultado = (re) => pg.waitForFunction((x) => new RegExp(x).test(document.querySelector('[data-resultado]').textContent), re);
    await pg.click('[data-testar]'); await resultado('ainda não mandou');
    por(' |  | '); // o atalho rodado à mão, sem notificação
    await pg.click('[data-testar]'); await resultado('Tudo certo');
    await t.print(pg, `notificacoes-tela-${tema}-${largura}`, true);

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
    t.conferir(await pg.evaluate(() => window.__gravacoes.filter(([a, c]) => a === 'deleteDoc' && /^caixa\//.test(c)).length) === 7, 'não limpou a caixa');
    t.conferir(await pg.locator('.cheg-aviso').count() === 0, 'aviso ficou depois de conferir tudo');

    proibido = true;
    await pg.evaluate(() => { location.hash = '#/notificacoes'; }); await pg.waitForSelector('[data-testar]');
    await pg.evaluate(() => { console.warn = () => {}; });
    await pg.click('[data-testar]'); await pg.waitForFunction(() => /permissão/.test(document.querySelector('[data-resultado]').textContent));
    await ctx.close();
  }
  await t.terminar();
})();
