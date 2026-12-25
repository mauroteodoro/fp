// Prints e verificações do Início por mês, saudação, setas e atalho de Próximos 7 dias.
// Uso: node tests/navegador/prints-inicio-mes.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);

(async () => {
  const porta = servidor.address().port;
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const erros = [], verificacoes = [];
  const conferir = (ok, texto) => { verificacoes.push(`${ok ? 'ok' : 'FALHOU'}: ${texto}`); if (!ok) erros.push(texto); };
  async function pagina(opcoes) {
    const ctx = await navegador.newContext(opcoes);
    await ctx.addInitScript(() => localStorage.setItem('norte:entrada', '1'));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date(2026, 11, 12, 10));
    p.on('pageerror', (e) => erros.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/fonts|Failed to load resource/.test(m.text()) && erros.push(m.text()));
    return p;
  }
  const url = `http://localhost:${porta}/app/`;
  const esperar = (p, ms = 900) => p.waitForTimeout(ms);
  const texto = async (p, sel) => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();

  const cel = await pagina({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await cel.goto(url); await esperar(cel);
  await cel.fill('input[name=email]', 'mauro@exemplo.com'); await cel.fill('input[name=senha]', 'certa');
  await cel.click('button[type=submit]'); await esperar(cel, 1500);

  // 1) Início por mês
  const hojeTitulo = await texto(cel, '.hero__topo'); const hojeValor = await texto(cel, '.hero__valor');
  const contasHoje = await cel.$$eval('.grade-contas .conta b', (bs) => bs.map((b) => b.textContent.trim()));
  await cel.click('[data-mes="1"]'); await esperar(cel, 1500);
  const janTitulo = await texto(cel, '.hero__topo'); const janValor = await texto(cel, '.hero__valor');
  const contasJan = await cel.$$eval('.grade-contas .conta b', (bs) => bs.map((b) => b.textContent.trim()));
  conferir(/previsto no fim de janeiro/.test(janTitulo) && janValor !== hojeValor, `janeiro mostra saldo previsto (${janValor}) diferente de hoje (${hojeValor})`);
  conferir(JSON.stringify(contasJan) !== JSON.stringify(contasHoje), 'cards da Carteira mudam em janeiro');
  await cel.screenshot({ path: `${saida}/celular-inicio-janeiro.png` });
  await cel.screenshot({ path: `${saida}/celular-inicio-janeiro-inteiro.png`, fullPage: true });
  await cel.click('[data-mes="hoje"]'); await esperar(cel);
  await cel.click('[data-mes="-1"]'); await esperar(cel, 1500);
  const novTitulo = await texto(cel, '.hero__topo'); const novValor = await texto(cel, '.hero__valor');
  conferir(/no fim de novembro/.test(novTitulo), `novembro mostra saldo no fim do mês (${novValor})`);
  await cel.screenshot({ path: `${saida}/celular-inicio-novembro.png` });
  await cel.click('[data-mes="hoje"]'); await esperar(cel, 1800);
  conferir((await texto(cel, '.hero__valor')) === hojeValor && /Saldo hoje/.test(await texto(cel, '.hero__topo')), 'mês atual volta ao saldo de hoje');
  await cel.screenshot({ path: `${saida}/celular-inicio.png` });

  // 2) Próximos 7 dias → Movimentos
  const linha = cel.locator('[data-ir-mov]').first();
  await linha.scrollIntoViewIfNeeded();
  await cel.screenshot({ path: `${saida}/celular-proximos-7-dias.png` });
  const idAlvo = await linha.getAttribute('data-ir-mov');
  await linha.click(); await cel.waitForTimeout(700);
  const hash = await cel.evaluate(() => location.hash);
  const destaque = await cel.$(`.linha-mov--foco [data-abrir="${idAlvo}"]`);
  conferir(hash === '#/movimentos' && !!destaque, `clicar em Próximos 7 dias abre Movimentos com o lançamento ${idAlvo} destacado`);
  await cel.screenshot({ path: `${saida}/celular-destaque.png` });
  await cel.waitForTimeout(500);
  const folha = await cel.$('.folha [data-pagar]');
  conferir(!!folha, 'detalhe do lançamento abre com as ações (pagar/editar/apagar)');
  await cel.screenshot({ path: `${saida}/celular-detalhe-vindo-do-inicio.png` });
  await cel.click('.folha button[data-fechar]'); await cel.waitForTimeout(400);

  // 3) Setas: entradas verdes, despesas vermelhas
  const cores = await cel.evaluate(() => {
    const cor = (sel) => { const e = document.querySelector(sel); return e && getComputedStyle(e).color; };
    return { sai: cor('.linha-mov__ic.sai'), entra: cor('.linha-mov__ic.entra') };
  });
  conferir(cores.sai === 'rgb(210, 69, 61)' && cores.entra === 'rgb(31, 143, 95)', `seta de despesa vermelha (${cores.sai}) e de entrada verde (${cores.entra})`);
  await cel.evaluate(() => window.scrollTo(0, 0));
  await cel.screenshot({ path: `${saida}/celular-movimentos-setas.png` });

  // 4) Nome em Ajustes atualiza a saudação na hora
  await cel.click('.avatar-mini'); await esperar(cel);
  await cel.click('[data-editar-perfil]'); await cel.waitForTimeout(400);
  await cel.fill('.folha [name=nome]', 'Ciclano de Tal');
  await cel.click('.folha [type=submit]'); await esperar(cel, 1200);
  const ola = await texto(cel, '.ola');
  conferir(ola === 'Ciclano', `saudação muda na hora: "${ola}"`);
  await cel.screenshot({ path: `${saida}/celular-ajustes-nome.png` });

  // Computador
  const pc = await pagina({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await pc.goto(url); await esperar(pc);
  await pc.fill('input[name=email]', 'mauro@exemplo.com'); await pc.fill('input[name=senha]', 'certa');
  await pc.click('button[type=submit]'); await esperar(pc, 1500);
  await pc.click('[data-mes="1"]'); await esperar(pc, 1500);
  await pc.screenshot({ path: `${saida}/computador-inicio-janeiro.png` });

  console.log(JSON.stringify({ hoje: [hojeTitulo, hojeValor, contasHoje], janeiro: [janTitulo, janValor, contasJan], novembro: [novTitulo, novValor], verificacoes, erros }, null, 2));
  await navegador.close(); servidor.close();
  process.exit(erros.length ? 1 : 0);
})();
