// O menu do celular: Carteira, Extrato, a bolinha do +, Simulador e Mais. Nada
// flutua na tela; falar fica dentro do +, em Gasto, Entrada e Transferência.
const { preparar } = require('./comum.cjs');

// sem IA e com microfone falso: "ouve" a próxima frase de window.__falas
const MICROFONE = (ctx) => ctx.addInitScript(() => {
  localStorage.setItem('norte:ia', '0');
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { setTimeout(() => { this.onaudiostart?.(); this.onresult?.({ results: [[{ transcript: window.__falas.shift() }]] }); this.onend?.(); }, 50); }
    stop() {} abort() {}
  };
});

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 390, 844], ['claro', 320, 568], ['escuro', 430, 932]]) {
    const n = `${tema}-${largura}`;
    const { pg, ctx } = await t.abrir({ tema, largura, altura, rotas: MICROFONE });
    const itens = await pg.$$eval('.barra-telas > *', (els) => els.filter((e) => e.offsetParent !== null || getComputedStyle(e).display !== 'none').map((e) => ({ nome: e.textContent.trim() || e.getAttribute('aria-label'), escrito: e.textContent.trim(), ...e.getBoundingClientRect().toJSON() })));
    conferir(itens.map((i) => i.nome).join() === 'Carteira,Extrato,Novo lançamento,Simulador,Mais', `${n}: ordem do menu ${itens.map((i) => i.nome)}`);
    const mais = itens[2], meio = await pg.evaluate(() => { const r = document.querySelector('.barra-telas').getBoundingClientRect(); return r.left + r.width / 2; });
    conferir(!mais.escrito && Math.abs(mais.x + mais.width / 2 - meio) < 1, `${n}: o + tem nome (${mais.escrito}) ou não está no meio (${mais.x} + ${mais.width})`);
    conferir(mais.width === mais.height && mais.width >= 50 && mais.width <= 60, `${n}: o + tem ${mais.width}x${mais.height}`);
    conferir(Math.abs((mais.y + mais.height / 2) - (itens[0].y + itens[0].height / 2)) <= 1, `${n}: o + fora da altura das abas`);
    conferir(!(await pg.$('.lancar, .botao-novo, [data-falar]')), `${n}: ainda há botão flutuando`);
    await t.print(pg, `menu-${n}`);

    for (const tela of ['inicio', 'extrato', 'salario']) {
      await pg.evaluate((x) => { location.hash = `#/${x}`; }, tela); await pg.waitForTimeout(500);
      await pg.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await pg.waitForTimeout(200);
      const [fim, barra] = await pg.evaluate(() => {
        const nav = document.querySelector('.barra-telas');
        const caixas = [...document.querySelectorAll('#norte > div:not(.barra-telas) *')].filter((e) => e.checkVisibility() && e.children.length === 0).map((e) => e.getBoundingClientRect().bottom);
        return [Math.max(...caixas), nav.getBoundingClientRect().top];
      });
      conferir(fim <= barra && fim > barra - 90, `${n}: ${tela} termina em ${fim}, o menu começa em ${barra}`);
      await t.print(pg, `menu-${n}-${tela}-fim`);
    }

    await pg.click('.barra-telas [data-mais]'); await pg.waitForSelector('.mais-fila'); await pg.waitForTimeout(500);
    await t.semVazar(pg, '.folha', `${n} Mais`);
    await t.print(pg, `menu-${n}-mais`);
    await pg.click('.folha [data-ir=ajustes]'); await pg.waitForSelector('.conf'); await pg.waitForTimeout(300);
    conferir(await t.texto(pg, '.conf .extrato__titulo') === 'Ajustes' && !(await pg.$('.conf a[href="#/perfil"]')), `${n}: Ajustes misturado com o Perfil`);
    await t.print(pg, `menu-${n}-ajustes`);
    for (const alvo of ['.conta-botao', '.cabecalho__nome']) {
      await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.ini-cats');
      await pg.click(alvo); await pg.waitForSelector('.perfil');
    }
    await pg.waitForTimeout(300); await t.semVazar(pg, '.perfil', `${n} Perfil`); await t.print(pg, `menu-${n}-perfil`, true);
    await pg.click('.perfil a[href="#/ajustes"]'); await pg.waitForSelector('.conf');
    await pg.click('.barra-telas [data-mais]'); await pg.waitForSelector('.mais-fila');
    await pg.click('.folha [data-ir=analise]'); await pg.waitForSelector('.analise'); await pg.waitForTimeout(300);
    conferir(await pg.$eval('.barra-telas [data-mais]', (e) => e.getAttribute('aria-current')) === 'page', `${n}: em Análise, "Mais" não está marcado`);

    // no Extrato, vendo Entradas, o + já abre na aba Entrada
    await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForSelector('[data-aba=entradas]');
    const aba = () => t.texto(pg, '.abas-lanc .ativo');
    await pg.click('[data-aba=entradas]'); await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc');
    conferir(await aba() === 'Entrada', `${n}: abriu em ${await aba()}`);
    await t.fecharFolha(pg);
    await pg.click('[data-aba=saidas]'); await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc');
    for (const a of ['saida', 'entrada', 'transferencia']) {
      await pg.click(`.abas-lanc [data-aba=${a}]`); await pg.waitForTimeout(400);
      conferir(/Lançar falando/.test(await t.texto(pg, '.lanc-voz')), `${n}: ${a} sem "Lançar falando"`);
      await t.semVazar(pg, '.form-lanc', `${n} ${a}`);
      await t.print(pg, `menu-${n}-novo-${a}`);
    }

    // falada na aba Transferência: pergunta o que faltou e completa
    const contas = await pg.$$eval('[name=origemId] option', (os) => os.map((o) => ({ id: o.value, nome: o.textContent.trim() })));
    const [a, b] = contas.filter((c) => c.id && !/Outra|Carteira/.test(c.nome));
    const valor = (nome) => pg.$eval('.form-lanc', (f, x) => f.elements[x].value, nome);
    const falar = async (...frases) => { await pg.evaluate((f) => { window.__falas = f; }, frases); await pg.click('[data-voz]'); await pg.waitForSelector('.voz__pronto'); await pg.waitForTimeout(200); };
    await falar(`200 reais para o ${b.nome}`, `do ${a.nome}`);
    conferir(await valor('valor') === '200,00' && await valor('origemId') === a.id && await valor('destinoId') === b.id, `${n}: transferência falada: ${await valor('valor')} ${await valor('origemId')} ${await valor('destinoId')}`);
    await t.semVazar(pg, '.form-lanc', `${n} transferência falada`);
    await t.print(pg, `menu-${n}-transferencia-falada`);
    await pg.click('.form-lanc [type=submit]'); await pg.click('[data-lancar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    const gravado = await pg.evaluate(() => JSON.stringify(window.__gravacoes));
    conferir(gravado.includes(`${a.nome} → ${b.nome}`), `${n}: não gravou a transferência`);

    // dita na aba Gasto, vai para Transferência; um gasto dito em Transferência vai para Gasto
    await pg.waitForTimeout(300); await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc');
    await falar(`transferi 35 reais do ${b.nome} para o ${a.nome}`);
    conferir(await aba() === 'Transferência' && await valor('origemId') === b.id && await valor('valor') === '35,00', `${n}: do Gasto para a Transferência`);
    await falar('gastei 40 reais no mercado no Pix');
    conferir(await aba() === 'Gasto' && await valor('descricao') === 'Mercado', `${n}: da Transferência para o Gasto`);
    await ctx.close();
  }
  await t.terminar();
})();
