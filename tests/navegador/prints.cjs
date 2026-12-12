// Abre o Norte com o Firebase falso e tira prints de celular e computador.
// Uso: node tests/navegador/prints.cjs <pasta-de-saida>
// Precisa do Playwright instalado na máquina (não é dependência do projeto).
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
  const erros = [];
  async function pagina(opcoes) {
    const ctx = await navegador.newContext(opcoes);
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    const p = await ctx.newPage();
    // Data fixa para os prints serem sempre iguais (12/dez/2026, 10h).
    await p.clock.setFixedTime(new Date(2026, 11, 12, 10));
    p.on('pageerror', (e) => erros.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/fonts|Failed to load resource|Norte: falha ao gravar/.test(m.text()) && erros.push(m.text()));
    return p;
  }
  const url = `http://localhost:${porta}/app/`;
  const esperar = (p) => p.waitForTimeout(900);

  // Celular
  const cel = await pagina({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await cel.goto(url); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-login.png` });
  await cel.fill('input[name=email]', 'mauro@exemplo.com');
  await cel.fill('input[name=senha]', 'errada'); await cel.click('button[type=submit]'); await esperar(cel);
  const erroLogin = await cel.textContent('.login__erro');
  await cel.fill('input[name=senha]', 'certa'); await cel.click('button[type=submit]'); await esperar(cel);
  await cel.waitForTimeout(600);
  await cel.screenshot({ path: `${saida}/celular-inicio.png` });
  await cel.screenshot({ path: `${saida}/celular-inicio-inteiro.png`, fullPage: true });
  await cel.click('[data-olho]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-oculto.png` });
  await cel.click('[data-olho]');
  await cel.click('[data-mes="1"]'); await esperar(cel);
  const mesSeguinte = await cel.textContent('.seletor-mes__nome');
  await cel.screenshot({ path: `${saida}/celular-proximo-mes.png`, fullPage: true });
  await cel.click('[data-mes="hoje"]'); await esperar(cel);
  await cel.click('.barra [data-rota=planejar]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-planejar.png` });
  const gravacoesSoLeitura = await cel.evaluate(() => window.__gravacoes.length);

  // Movimentos: lista, marcar pago (com backup antes), detalhe, falha de rede
  const verificacoes = [];
  const conferir = (ok, texto) => { verificacoes.push(`${ok ? 'ok' : 'FALHOU'}: ${texto}`); if (!ok) erros.push(texto); };
  await cel.click('.barra [data-rota=movimentos]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-movimentos.png` });
  await cel.screenshot({ path: `${saida}/celular-movimentos-inteiro.png`, fullPage: true });
  await cel.click('[data-pagar="10"]'); await esperar(cel);
  let g = await cel.evaluate(() => window.__gravacoes);
  conferir(g[0]?.[1].startsWith('userData/teste/backups/') && g[0][2].nome === 'Antes do Norte', 'backup "Antes do Norte" antes da 1ª gravação');
  const snap = g[0] && JSON.parse(g[0][2].dados);
  conferir(snap?.bancoDeDados.length === 12 && snap.contasGlobais.length === 5 && snap.configHoleriteGlobal['12/2026'], 'backup tem lançamentos, contas e holerite');
  const academia = g.find((x) => x[1] === 'userData/teste/despesas/10')?.[2];
  conferir(academia?.pago === true && /^12\/12\/2026 às 10:00$/.test(academia.dataPagamento) && academia.dataEfetivacao === '16/12/2026', 'Academia gravada como paga no formato do app atual');
  conferir(!Object.keys(academia || {}).some((k) => k.startsWith('_')), 'nenhum campo interno (_) gravado');
  await cel.screenshot({ path: `${saida}/celular-movimentos-pago.png` });
  await cel.click('[data-abrir="2"]'); await cel.waitForTimeout(500);
  await cel.screenshot({ path: `${saida}/celular-detalhe.png` });
  await cel.click('.folha [data-pagar="2"]'); await esperar(cel);
  g = await cel.evaluate(() => window.__gravacoes);
  const aluguel = g.filter((x) => x[1] === 'userData/teste/despesas/2').pop()?.[2];
  conferir(aluguel?.pagamentos?.['202612'] && aluguel.pagamentos['202610'] === 'x' && aluguel.isRecorrente, 'fixa paga só em dez/2026 (pagamentos["202612"])');
  conferir(g.filter((x) => x[1].includes('/backups/')).length === 1, 'só um backup na sessão');
  await cel.screenshot({ path: `${saida}/celular-detalhe-pago.png` });
  await cel.click('.folha button[data-fechar]'); await cel.waitForTimeout(400);
  await cel.evaluate(() => sessionStorage.setItem('falso:falhar', '1'));
  const antesFalha = await cel.evaluate(() => window.__gravacoes.length);
  await cel.click('[data-pagar="5"]'); await esperar(cel);
  conferir(await cel.evaluate(() => !document.querySelector('[data-pagar="5"]').classList.contains('check--ok')), 'falha ao gravar desfaz a marcação');
  conferir((await cel.evaluate(() => window.__gravacoes.length)) === antesFalha, 'falha não registra gravação');
  await cel.screenshot({ path: `${saida}/celular-falha.png` });
  await cel.evaluate(() => sessionStorage.removeItem('falso:falhar'));
  await cel.fill('[data-busca]', 'uber'); await cel.waitForTimeout(300);
  conferir((await cel.$$('.tela--mov .linha-mov')).length === 1, 'busca "uber" acha 1 lançamento');
  await cel.fill('[data-busca]', ''); await cel.click('[data-status=apagar]'); await cel.waitForTimeout(300);
  await cel.screenshot({ path: `${saida}/celular-a-pagar.png` });
  await cel.click('.barra [data-rota=inicio]'); await esperar(cel);
  const gravacoes = await cel.evaluate(() => window.__gravacoes.length);

  // Computador
  const pc = await pagina({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await pc.goto(url); await esperar(pc);
  await pc.fill('input[name=email]', 'mauro@exemplo.com'); await pc.fill('input[name=senha]', 'certa');
  await pc.click('button[type=submit]'); await esperar(pc);
  await pc.waitForTimeout(600);
  await pc.screenshot({ path: `${saida}/computador-inicio.png` });
  await pc.screenshot({ path: `${saida}/computador-inicio-inteiro.png`, fullPage: true });
  const saldo = await pc.textContent('.hero__valor');
  await pc.click('.lateral [data-rota=movimentos]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-movimentos.png` });
  await pc.click('[data-abrir="3"]'); await pc.waitForTimeout(500);
  await pc.screenshot({ path: `${saida}/computador-detalhe.png` });

  console.log(JSON.stringify({ erroLogin, mesSeguinte, saldo: saldo.replace(/\s+/g, ' '), gravacoesSoLeitura, gravacoes, verificacoes, erros }, null, 2));
  await navegador.close(); servidor.close();
  process.exit(erros.length ? 1 : 0);
})();
