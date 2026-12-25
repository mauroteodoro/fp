// Logos nos lançamentos: extrato, transferências, formulário e Bolsa.
// Uso: CASO=claro-390 node tests/navegador/logos.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');
const { taxasFalsas } = require('./taxas-falsas.cjs');

const l = (id, descricao, valor, dia, categoria, outros = {}) => ({ id, descricao, valor, natureza: 'Despesa', categoria, contaId: 'conta_1', pago: true, vencimento: `${dia}/12/2026`, ...outros });
const LISTA = [
  l(101, '99Pop', '23.40', '20', 'Transporte', { subcategoria: 'Aplicativo' }), l(102, 'Netflix', '44.90', '19', 'Assinaturas', { subcategoria: 'Streaming' }),
  l(103, 'Geladeira Electrolux Frost Free duas portas', '4299.90', '18', 'Casa', { subcategoria: 'Eletrodomésticos', observacao: 'Magazine Luiza', pago: false }),
  l(104, 'Air Fryer Philco', '399.00', '18', 'Casa'), l(105, 'Lojas Renner', '189.80', '17', 'Compras'), l(106, 'Prime Video', '19.90', '16', 'Assinaturas'),
  l(107, 'Transferência', '300.00', '15', 'Transferência', { isTransferencia: true, transferenciaId: 'tr1', direcao: 'saida', subcategoria: 'Nubank' }),
  l(108, 'Transferência', '300.00', '15', 'Transferência', { natureza: 'Receita', tipo: 'Receita', contaId: 'conta_2', isTransferencia: true, transferenciaId: 'tr1', direcao: 'entrada', subcategoria: 'Itaú' }),
  l(109, 'TikTok Shop', '59.90', '14', 'Compras'), l(110, 'PlayStation Store', '299.90', '13', 'Lazer', { subcategoria: 'Jogos' }),
  l(111, 'Claro celular', '54.90', '19', 'Moradia', { subcategoria: 'Celular' }), l(112, 'iCloud', '5.90', '19', 'Assinaturas', { subcategoria: 'Apps e nuvem' }),
];
const papeis = [{ c: 'PETR4', n: 'Petrobras', t: 'acao', p: 38.5, v: 1.2, l: 1 }, { c: 'QUEB3', n: 'Logo que não chega', t: 'acao', p: 10, v: 0, l: 1 }, { c: 'SEML3', n: 'Sem logo', t: 'acao', p: 9, v: -1 }];

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, semVazar, print, fecharFolha } = t;
  const dados = t.falso.replace("'userData/teste/despesas': [", (x) => x + JSON.stringify(LISTA).slice(1, -1) + ',');
  const casos = (process.env.CASO ? [process.env.CASO] : ['claro-390', 'escuro-360', 'claro-320']).map((c) => c.split('-'));
  for (const [tema, larg] of casos) {
    const largura = Number(larg), n = `logos-${tema}-${larg}`;
    const { ctx, pg } = await abrir({ tema, largura, tela: 'extrato', dados, ignorar: /404/, rotas: async (c) => {
      await taxasFalsas(c);
      await c.route('**/bolsa', (r) => r.fulfill({ json: { em: Date.parse('2026-12-21T09:50:00-03:00'), ibovespa: null, papeis } }));
      await c.route('**/logo/*', (r) => (/PETR4/.test(r.request().url()) ? r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><rect width="56" height="56" fill="green"/></svg>' }) : r.fulfill({ status: 404 })));
    } });
    await pg.waitForSelector('.ext-linha'); await pg.waitForTimeout(300);
    const linhas = await pg.$$eval('.ext-linha', (els) => els.map((e) => ({ nome: e.querySelector('.ext-linha__texto b').textContent, srcs: [...e.querySelectorAll('.ext-linha__marca img')].map((i) => `${i.src.split('/').pop()}${i.naturalWidth ? '' : '!'}`), sem: !!e.querySelector('.logo-item--sem'),
      dia: e.querySelector('.ext-linha__dia').textContent, x: Math.round(e.querySelector('.ext-linha__texto').getBoundingClientRect().left), h: Math.round(e.getBoundingClientRect().height) })));
    const da = (nome) => linhas.find((x) => x.nome.startsWith(nome));
    for (const [nome, arq] of [['Netflix', 'netflix.webp'], ['Geladeira', 'magazine-luiza.webp'], ['Lojas Renner', 'renner.webp'], ['Prime Video', 'prime-video.webp'], ['TikTok', 'tiktok-shop.webp'], ['PlayStation', 'playstation-store.webp'], ['Uber', 'uber.webp']]) conferir(da(nome)?.srcs[0] === arq && !da(nome).sem, `${n}: ${nome} ${JSON.stringify(da(nome))}`);
    for (const nome of ['Air Fryer Philco', 'Padaria', 'Aluguel']) conferir(da(nome)?.sem && !da(nome).srcs.length, `${n}: ${nome} deveria ter o ícone da categoria`);
    conferir(da('Transferência')?.srcs.length === 2 && da('Transferência').srcs[0] !== da('Transferência').srcs[1], `${n}: transferência com os dois bancos ${JSON.stringify(da('Transferência'))}`);
    conferir(linhas.every((x) => /\d+ (dom|seg|ter|qua|qui|sex|sáb)/.test(x.dia)), `${n}: dia e dia da semana`);
    conferir(new Set(linhas.map((x) => x.x)).size === 1, `${n}: textos desalinhados`);
    console.log(n, 'alturas', [...new Set(linhas.map((x) => x.h))].join(' '), 'texto em x =', linhas[0].x);
    await semVazar(pg, '.extrato', n); await print(pg, `${n}-extrato`, true);

    // formulário: nada de logo antes de escrever ou escolher a categoria
    await pg.evaluate(() => document.querySelector('.barra-telas__novo').click()); await pg.waitForSelector('.form-lanc');
    conferir(await pg.locator('.form-lanc .logo-item').count() === 0, `${n}: logo antes da hora`);
    await pg.selectOption('[name=categoria]', 'Assinaturas');
    const atalhos = await pg.$$eval('[data-marca]', (b) => b.map((x) => x.dataset.marca));
    conferir(atalhos.includes('Netflix') && atalhos.includes('Prime Video') && atalhos.includes('Disney+'), `${n}: atalhos ${atalhos}`);
    await pg.waitForTimeout(300); await semVazar(pg, '.form-lanc .campo', `${n} form`); await pg.$eval('[data-marcas]', (e) => e.scrollIntoView({ block: 'center' })); await print(pg, `${n}-atalhos`);
    await pg.selectOption('[name=subcategoria]', 'Música');
    conferir((await pg.$eval('[data-marca]', (b) => b.dataset.marca)) === 'Spotify', `${n}: subcategoria manda`);
    await pg.click('[data-marca=Spotify]');
    conferir(await pg.inputValue('[name=descricao]') === 'Spotify' && await pg.locator('[data-marcas]').isHidden(), `${n}: atalho preenche`);
    const logo = () => pg.$eval('[data-logo-desc]', (e) => e.querySelector('img')?.src.split('/').pop() || (e.querySelector('.logo-item') ? 'icone' : 'nada'));
    conferir(await logo() === 'spotify.webp', `${n}: logo do atalho`);
    await fecharFolha(pg);
    await pg.evaluate(() => document.querySelector('.barra-telas__novo').click()); await pg.waitForSelector('.form-lanc');
    for (const [escrito, quer] of [['Uber', 'uber.webp'], ['Padaria', 'icone'], ['zzzz', 'nada'], ['', 'nada'], ['Geladeira Electrolux', 'icone'], ['Mercado Livre', 'mercado-livre.webp']]) {
      await pg.fill('[name=descricao]', escrito);
      conferir(await logo() === quer, `${n}: escreveu "${escrito}" e veio ${await logo()}`);
    }
    await pg.waitForTimeout(200); await print(pg, `${n}-digitando`);
    await fecharFolha(pg);

    await pg.evaluate(() => { location.hash = '#/investimentos'; });
    await pg.click('.inv-partes label:has(input[value=bolsa])'); await pg.waitForSelector('.bol-lista'); await pg.waitForTimeout(300);
    const bolsa = await pg.$$eval('.bol-lista button', (b) => b.map((x) => `${x.dataset.papel}:${x.querySelector('.logo-item--sem') ? x.querySelector('.logo-item b').textContent : 'logo'}`));
    conferir(bolsa.join() === 'PETR4:logo,QUEB3:QU,SEML3:SE', `${n}: bolsa ${bolsa}`);
    await pg.click('label:has(input[value=eua])').catch(() => conferir(false, `${n}: sem aba dos EUA`));
    await pg.fill('[name=papel]', 'apple'); await pg.waitForSelector('[data-papel="NASDAQ:AAPL"]'); await pg.waitForTimeout(500);
    conferir(await pg.$eval('[data-papel="NASDAQ:AAPL"] img', (i) => i.naturalWidth) === 72, `${n}: logo da Apple`);
    await semVazar(pg, '.investimentos', `${n} bolsa`); await print(pg, `${n}-eua`, true);
    await ctx.close();
  }
  await t.terminar();
})();
