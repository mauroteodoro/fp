// Confere o movimento do Norte: tira quadros no meio das animações e verifica que
//  - trocar de aba ou de mês anima a tela na direção certa e termina parada;
//  - salvar (redesenho com os mesmos rota/mês) NÃO anima de novo;
//  - com "reduzir movimento" nada se desloca.
// Uso: node tests/navegador/movimento.cjs [pasta-de-saida]
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.'); // RAIZ=publicado confere o que vai para a Cloudflare
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);

(async () => {
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const verificacoes = []; const erros = [];
  const conferir = (ok, texto) => { verificacoes.push(`${ok ? 'ok' : 'FALHOU'}: ${texto}`); if (!ok) erros.push(texto); };
  async function pagina(reduzir, tema = 'claro') {
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: reduzir ? 'reduce' : 'no-preference' });
    await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); localStorage.setItem('norte:entrada', '1'); }, tema);
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => erros.push(e.message));
    await p.goto(`http://localhost:${servidor.address().port}/app/`); await p.waitForTimeout(900);
    await p.fill('input[name=email]', 'mauro@exemplo.com'); await p.fill('input[name=senha]', 'certa');
    await p.click('button[type=submit]'); await p.waitForTimeout(1500);
    return p;
  }
  // Posição X da tela e opacidade do 2º bloco, ao longo do tempo depois de um clique.
  const amostrar = (p) => p.evaluate(async () => {
    const t = document.querySelector('#tela'); const pontos = [];
    // A troca de aba passa pelo evento hashchange: espera a tela começar a entrar (até 300 ms).
    const w0 = performance.now();
    while (!t.classList.contains('entrando') && performance.now() - w0 < 300) await new Promise((r) => requestAnimationFrame(r));
    const t0 = performance.now();
    while (performance.now() - t0 < 700) {
      const b = t.querySelectorAll('.surge')[1];
      pontos.push({ ms: Math.round(performance.now() - t0), x: +new DOMMatrix(getComputedStyle(t).transform).m41.toFixed(1), op: b ? +(+getComputedStyle(b).opacity).toFixed(2) : 1 });
      await new Promise((r) => requestAnimationFrame(r));
    }
    return pontos;
  });

  const p = await pagina(false);
  // Aba à direita (Início → Movimentos): começa deslocada para a direita (x > 0) e termina em 0.
  await p.click('.barra [data-rota=movimentos]');
  let a = await amostrar(p);
  conferir(a[0].x > 0 && a.at(-1).x === 0 && a.at(-1).op === 1, `aba à direita entra da direita (x ${a[0].x} → ${a.at(-1).x})`);
  // Mês anterior: entra da esquerda.
  await p.click('[data-mes="-1"]');
  a = await amostrar(p);
  conferir(a[0].x < 0 && a.at(-1).x === 0, `mês anterior entra da esquerda (x ${a[0].x} → ${a.at(-1).x})`);
  await p.click('[data-mes="hoje"]'); await p.waitForTimeout(800);
  // Quadros no meio da troca de aba, para ver a cascata.
  await p.click('.barra [data-rota=carteira]');
  for (const ms of [60, 160, 320]) { await p.waitForTimeout(ms === 60 ? 60 : 100); await p.screenshot({ path: `${saida}/movimento-carteira-${ms}ms.png` }); }
  await p.waitForTimeout(700);
  // Marcar como pago redesenha a lista: não deve animar a tela de novo.
  await p.click('.barra [data-rota=movimentos]'); await p.waitForTimeout(900);
  await p.click('[data-pagar="10"]');
  a = await amostrar(p);
  conferir(a.every((x) => x.x === 0 && x.op === 1), 'salvar não faz a tela entrar de novo');
  conferir(await p.evaluate(() => !!document.querySelector('[data-pagar="10"].check--agora')), 'círculo marcado ganha o "estalo"');
  await p.click('[data-abrir="2"]'); await p.waitForTimeout(120);
  await p.screenshot({ path: `${saida}/movimento-folha-120ms.png` });
  await p.waitForTimeout(600);
  const y = await p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.folha')).transform).m42);
  conferir(y === 0, 'folha termina parada no lugar');

  const r = await pagina(true);
  await r.click('.barra [data-rota=movimentos]');
  a = await amostrar(r);
  conferir(a.every((x) => x.x === 0), 'com "reduzir movimento" a tela não se desloca');

  console.log(JSON.stringify({ verificacoes, erros }, null, 2));
  await navegador.close(); servidor.close();
  process.exit(erros.length ? 1 : 0);
})();
