// Prints e conferência do Extrato do Norte (login → extrato → marcar pago → novo lançamento),
// com o Firebase falso (nada toca nos dados reais). Data fixa: 21/12/2026.
// Uso: node tests/navegador/prints-extrato.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');

(async () => {
  const navegador = await chromium.launch();
  const erros = [];
  const conferir = (ok, msg) => { if (!ok) erros.push(msg); };
  const url = `http://localhost:${servidor.address().port}/app/`;

  async function abrir(tema, vp) {
    const ctx = await navegador.newContext({ viewport: vp, deviceScaleFactor: 2, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    await ctx.route(/cdn\.tailwindcss\.com|cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); localStorage.setItem('norte:entrada', '1'); sessionStorage.setItem('norte:abertura-vista', '1'); }, tema);
    const pg = await ctx.newPage();
    await pg.clock.install({ time: new Date(2026, 11, 21, 10, 0) });
    await pg.clock.resume();
    pg.on('pageerror', (e) => erros.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
    await pg.goto(url); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
    return { ctx, pg };
  }
  const entrar = async (pg) => {
    await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com');
    await pg.fill('input[name=senha]', 'certa');
    await pg.click('.login [type=submit]');
    await pg.waitForSelector('.inicio'); await pg.click('.barra-telas a[href="#/extrato"]'); await pg.waitForSelector('.extrato'); await pg.mouse.move(0, 0); await pg.waitForTimeout(300);
  };
  const textos = (pg, sel) => pg.$$eval(sel, (els) => els.map((e) => e.textContent.trim()));

  for (const tema of ['claro', 'escuro']) {
    // ---------- Celular ----------
    const { ctx, pg } = await abrir(tema, { width: 390, height: 844 });
    await pg.waitForSelector('.login');
    await pg.screenshot({ path: `${saida}/celular-${tema}-login.png` });
    await entrar(pg);
    await pg.screenshot({ path: `${saida}/celular-${tema}-extrato.png` });
    await pg.screenshot({ path: `${saida}/celular-${tema}-extrato-inteiro.png`, fullPage: true });

    // Ordem: a pagar com o vencimento mais próximo primeiro; já pago do mais recente para o mais antigo.
    const pend = await textos(pg, '.ext-grupo--pendente .ext-linha__texto b');
    const pagos = await textos(pg, '.ext-grupo--feito .ext-linha__texto b');
    conferir(JSON.stringify(pend) === JSON.stringify(['Notebook', 'Aluguel', 'Academia', 'Internet']), 'ordem do a pagar: ' + pend);
    conferir(pagos[0] === 'Padaria' || pagos[0] === 'Uber', 'já pago não começa pelo mais recente: ' + pagos);
    conferir(!pend.includes('Salário') && !pagos.includes('Salário'), 'entrada apareceu nas saídas');
    conferir((await pg.$$('.ext-grupo--feito .ext-linha__status--ok')).length === pagos.length, 'nem todo pago tem a marca');

    // Seletor de mês: as setas nunca saem do lugar e o nome nunca quebra de linha,
    // em nenhum mês, com ou sem o "Hoje", em telas de 390, 360 e 320 px.
    for (const largura of [390, 360, 320]) {
      await pg.setViewportSize({ width: largura, height: 844 });
      const caixas = async () => pg.evaluate(() => {
        const q = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; };
        const nome = document.querySelector('.ext-mes__nome');
        return { ant: q('[data-mes="-1"]'), prox: q('[data-mes="1"]'), linhas: Math.round(nome.getBoundingClientRect().height / parseFloat(getComputedStyle(nome).lineHeight || 20)), corta: nome.scrollWidth > nome.clientWidth };
      });
      const base = await caixas();
      for (let i = 0; i < 13; i++) {
        await pg.click('[data-mes="1"]'); await pg.waitForTimeout(30);
        const c = await caixas();
        const nome = await pg.textContent('.ext-mes__nome');
        conferir(JSON.stringify(c.ant) === JSON.stringify(base.ant) && JSON.stringify(c.prox) === JSON.stringify(base.prox), `setas mudaram de lugar em ${nome} (${largura}px)`);
        conferir(!c.corta, `nome do mês cortado em ${nome} (${largura}px)`);
        conferir((await pg.$eval('.ext-mes__nome', (e) => e.getClientRects().length)) === 1 && (await pg.$eval('.ext-mes__nome', (e) => e.offsetHeight)) < 30, `nome do mês em duas linhas em ${nome} (${largura}px)`);
        if (largura === 320 && /Fevereiro/.test(nome)) await pg.screenshot({ path: `${saida}/celular-${tema}-fevereiro-320.png` });
      }
      await pg.click('[data-mes="hoje"]'); await pg.waitForTimeout(50);
      conferir(JSON.stringify((await caixas()).prox) === JSON.stringify(base.prox), `setas mudaram ao voltar para hoje (${largura}px)`);
    }
    await pg.setViewportSize({ width: 390, height: 844 });

    // Tema: dois toques seguidos no botão respondem os dois (sem trava) e voltam ao tema de antes.
    await pg.click('.botao-tema'); await pg.waitForTimeout(80); await pg.click('.botao-tema'); await pg.waitForTimeout(600);
    conferir(await pg.evaluate((t) => document.documentElement.dataset.tema === t, tema), 'o segundo toque no tema não respondeu');

    // A lista vem primeiro: a primeira conta já aparece inteira na tela, e o resumo é uma linha só
    for (const largura of [320, 390]) {
      await pg.setViewportSize({ width: largura, height: 664 });
      conferir(!(await pg.isVisible('.ext-saldo')), 'o resumo inteiro voltou para antes da lista');
      const fim = await pg.$eval('.ext-linha', (e) => e.getBoundingClientRect().bottom + scrollY);
      conferir(fim < 480, `a primeira conta só termina em ${fim}px (${largura}px)`);
      conferir(await pg.$eval('.ext-resumo', (e) => e.offsetHeight <= 46 && e.scrollWidth <= e.clientWidth), `a linha do resumo quebrou ou cortou (${largura}px)`);
      await pg.screenshot({ path: `${saida}/celular-${tema}-topo-${largura}.png` });
    }
    await pg.setViewportSize({ width: 390, height: 844 });

    // O resumo inteiro na folha; por que o mês e as contas são diferentes, e a seta volta ao resumo
    await pg.click('[data-ver-resumo]'); await pg.waitForSelector('.folha .ext-saldo'); await pg.waitForTimeout(400);
    await pg.screenshot({ path: `${saida}/celular-${tema}-resumo.png` });
    await pg.click('.folha [data-contas-hoje]'); await pg.waitForSelector('.folha .ini-conta-mes'); await pg.waitForTimeout(400);
    conferir(/de dezembro.*Fora da conta de dezembro.*Nas suas contas hoje/.test((await textos(pg, '.folha'))[0].replace(/\s+/g, ' ')), 'conta entre o mês e as contas');
    await pg.screenshot({ path: `${saida}/celular-${tema}-contas-hoje.png` });
    await pg.click('.folha [data-folha-voltar]'); await pg.waitForSelector('.folha .ext-saldo');
    await pg.click('.folha [data-fechar]'); await pg.waitForTimeout(400);

    // Olho esconde os valores
    await pg.click('[data-olho-topo]'); await pg.waitForTimeout(300);
    conferir(await pg.evaluate(() => document.documentElement.classList.contains('ocultar-valores')), 'o olho não escondeu');
    await pg.screenshot({ path: `${saida}/celular-${tema}-oculto.png` });
    await pg.click('[data-olho-topo]'); await pg.waitForTimeout(300);

    // Entradas
    await pg.click('[data-aba="entradas"]'); await pg.waitForTimeout(200);
    conferir((await textos(pg, '.ext-grupo--pendente .ext-linha__texto b')).sort().join() === '13º, 2ª parcela,Freela site,Vale', 'a receber errado');
    await pg.screenshot({ path: `${saida}/celular-${tema}-entradas.png` });
    await pg.click('[data-aba="saidas"]'); await pg.waitForTimeout(200);

    // Detalhe e marcar como pago: Academia sai de "A pagar" e vai para "Já pago" com a marca.
    const academia = pg.locator('.ext-grupo--pendente .ext-linha', { hasText: 'Academia' });
    await academia.click(); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
    await pg.screenshot({ path: `${saida}/celular-${tema}-detalhe.png` });
    await pg.click('.folha [data-pagar]'); await pg.waitForTimeout(400);
    await pg.click('.folha [data-fechar]'); await pg.waitForTimeout(400);
    conferir(!(await textos(pg, '.ext-grupo--pendente .ext-linha__texto b')).includes('Academia'), 'Academia continuou em A pagar');
    conferir((await textos(pg, '.ext-grupo--feito .ext-linha__texto b')).includes('Academia'), 'Academia não foi para Já pago');
    const grav = await pg.evaluate(() => window.__gravacoes.filter((g) => g[1].includes('/despesas/10')));
    conferir(grav.length === 1 && grav[0][2].pago === true, 'gravação de pago errada: ' + JSON.stringify(grav));
    await pg.screenshot({ path: `${saida}/celular-${tema}-depois-de-pagar.png` });

    // Novo lançamento
    await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc'); await pg.waitForTimeout(400);
    await pg.screenshot({ path: `${saida}/celular-${tema}-novo.png` });
    await pg.fill('[data-moeda]', '85,90');
    await pg.fill('input[name=descricao]', 'Farmácia');
    await pg.selectOption('select[name=categoria]', { index: 1 });
    await pg.fill('input[name=vencimento]', '23/12/2026'.split('/').reverse().join('-'));
    await pg.screenshot({ path: `${saida}/celular-${tema}-novo-preenchido.png` });
    await pg.click('.form-lanc [type=submit]'); await pg.waitForTimeout(700);
    const pend2 = await textos(pg, '.ext-grupo--pendente .ext-linha__texto b');
    conferir(pend2.includes('Farmácia'), 'o novo lançamento não apareceu em A pagar: ' + pend2);
    conferir(pend2.indexOf('Farmácia') > pend2.indexOf('Aluguel'), 'o novo lançamento ficou fora da ordem de data: ' + pend2);
    const novo = await pg.evaluate(() => window.__gravacoes.find((g) => g[0] === 'setDoc' && g[2]?.descricao === 'Farmácia'));
    conferir(novo && novo[2].valor !== undefined && novo[2].vencimento === '23/12/2026', 'gravação do novo errada: ' + JSON.stringify(novo));
    const backup = await pg.evaluate(() => window.__gravacoes.some((g) => g[1].includes('/backups/')));
    conferir(backup, 'não fez backup antes de gravar');
    await pg.screenshot({ path: `${saida}/celular-${tema}-depois-de-salvar.png` });

    // Outro mês
    await pg.click('[data-mes="1"]'); await pg.waitForTimeout(300);
    await pg.screenshot({ path: `${saida}/celular-${tema}-janeiro.png` });

    // Ajustes (em Mais): "Sair" leva ao login
    await pg.click('.barra-telas [data-mais]'); await pg.click('.mais [data-ir=ajustes]'); await pg.waitForSelector('.conf');
    await pg.screenshot({ path: `${saida}/celular-${tema}-configuracoes.png` });
    await pg.click('[data-sair]'); await pg.waitForSelector('.login');
    await ctx.close();

    // ---------- Computador ----------
    const c = await abrir(tema, { width: 1536, height: 864 });
    await entrar(c.pg);
    await c.pg.screenshot({ path: `${saida}/computador-${tema}-extrato.png` });
    conferir(await c.pg.isVisible('[data-resumo] .ext-saldo') && !(await c.pg.isVisible('.ext-resumo')), 'no computador o resumo fica inteiro ao lado da lista');
    await c.pg.click('[data-contas-hoje]'); await c.pg.waitForSelector('.folha .ini-conta-mes');
    conferir(!(await c.pg.$('[data-folha-voltar]')), 'sobrou seta de voltar no computador');
    await c.ctx.close();
  }
  await navegador.close(); servidor.close();
  if (erros.length) { console.error(erros); process.exit(1); }
  console.log('ok');
})();
