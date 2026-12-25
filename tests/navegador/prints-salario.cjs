// Prints e conferência da tela Salário do Norte (mês, 13º, ano e folhas), com o Firebase falso (nada toca nos dados reais). Data fixa: 21/12/2026.
// Uso: node tests/navegador/prints-salario.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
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
    await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); localStorage.setItem('norte:entrada', '1'); sessionStorage.setItem('norte:abertura-vista', '1'); sessionStorage.setItem('norte:foco-guia', '1'); }, tema);
    const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
    await pg.clock.install({ time: new Date(2026, 11, 21, 10, 0) });
    await pg.clock.resume();
    pg.on('pageerror', (e) => erros.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
    await pg.goto(url); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
    await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com');
    await pg.fill('input[name=senha]', 'certa');
    await pg.click('.login [type=submit]');
    await pg.waitForSelector('.inicio'); await pg.click('.barra-telas a[href="#/salario"]'); await pg.waitForSelector('.salario'); await pg.mouse.move(0, 0); await pg.waitForTimeout(400);
    return { ctx, pg };
  }
  const texto = (pg, sel) => pg.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());

  const abrirFolha = async (pg, sel) => { await pg.click(sel); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(450); };
  const enviar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(250); };
  const cabe = async (pg, nome) => {
    const r = await pg.evaluate(() => {
      const f = document.querySelector('.folha') || document.documentElement;
      const lim = f.getBoundingClientRect();
      const fora = [...f.querySelectorAll('*')].find((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > lim.right + 0.5 && b.left >= 0 && !e.closest('.cabecalho'); });
      return fora ? `${fora.tagName}.${fora.className}` : f.scrollWidth > f.clientWidth ? 'rola para os lados' : '';
    });
    conferir(!r, `${nome}: vaza (${r})`);
  };

  const salvos = (pg) => pg.evaluate(() => window.__gravacoes.filter((g) => g[3]?.mergeFields?.includes('configHolerite')).pop()[2]);
  for (const tema of ['claro', 'escuro']) {
    for (const largura of [390, 320]) {
      const { ctx, pg } = await abrir(tema, { width: largura, height: 844 });
      const nome = (n) => `${saida}/celular-${tema}-${largura}-${n}.png`;
      const tag = `${tema} ${largura}`;
      const foto = async (n) => { await cabe(pg, `${tag} ${n}`); const inteira = !(await pg.$('.folha')); if (inteira) await pg.evaluate(() => scrollTo(0, 0)); await pg.screenshot({ path: nome(n), fullPage: inteira, style: `#avisos${inteira ? ', .barra-telas, .barra-telas__alca, .lancar' : ''} { visibility: hidden !important; }` }); };
      await foto('dezembro');
      await pg.$$eval('.dobra', (els) => els.forEach((e) => { e.open = true; })); // as linhas do recibo ficam fechadas
      await pg.waitForTimeout(350); await foto('dezembro-aberto');
      conferir(/2ª parcela/.test(await texto(pg, '[data-bloco=decimo]')), 'dezembro sem o bloco da 2ª parcela');

      // Hora extra: grava na hora, só em dezembro.
      const antes = await texto(pg, '.ext-saldo__valor');
      await abrirFolha(pg, '[data-editar=horas]');
      await pg.fill('.folha [name=ext50]', '11'); await pg.fill('.folha [name=ext100]', '5,5');
      await foto('folha-horas'); await enviar(pg);
      conferir(await texto(pg, '.ext-saldo__valor') !== antes, 'hora extra não mudou o líquido');
      conferir(await pg.$('[data-linha=dsr]'), 'sem DSR');
      const hol = await salvos(pg);
      conferir(hol.configHolerite['12/2026'].ext50 === 11 && hol.configHolerite['11/2026'].salarioLiquido === 4100, 'mês gravado errado');

      // A conta de uma linha, valor trocado e volta ao cálculo.
      await pg.click('[data-linha=dsr]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450); await foto('conta-dsr');
      await pg.click('.folha [data-trocar]'); await pg.waitForSelector('[data-form-folha=trocar]'); await pg.fill('.folha [name=valor]', '12345'); await enviar(pg);
      conferir(/123,45/.test(await texto(pg, '[data-linha=dsr]')) && /Editado/.test(await texto(pg, '[data-linha=dsr]')), 'valor trocado não ficou');
      await pg.click('[data-linha=dsr]'); await pg.click('.folha [data-voltar-calculo]'); await pg.waitForSelector('.folha', { state: 'detached' });
      conferir(!/Editado/.test(await texto(pg, '[data-linha=dsr]')), 'não voltou ao cálculo');

      // 13º: parcelas separadas e a média das horas salvas.
      await pg.click('[data-bloco=decimo] [data-editar]'); await pg.waitForTimeout(200);
      conferir(/1ª parcela/.test(await texto(pg, '.salario')) && await pg.getAttribute('[data-aba=decimo]', 'aria-selected') === 'true', '13º não abriu');
      await abrirFolha(pg, '.sal-aviso [data-editar]');
      await pg.click('[data-usar-media]');
      conferir(await pg.inputValue('[name=media50]') === '1' && await pg.inputValue('[name=media100]') === '0,5', 'média errada');
      await foto('folha-decimo'); await enviar(pg);
      conferir(/Média de horas extras/.test(await texto(pg, '[data-bloco=decimo-bruto]')), 'média não apareceu no 13º');
      const dec = await salvos(pg);
      conferir(dec.decimoTerceiro['2026'].media50 === 1 && dec.decimoTerceiro['2026'].media100 === 0.5 && dec.configHolerite['12/2026'].valor13 > 0, '13º gravado errado: ' + JSON.stringify(dec.decimoTerceiro));
      await foto('decimo');
      await pg.click('[data-aba=ano]'); await pg.waitForTimeout(200); await foto('ano');

      // Janeiro com férias.
      await pg.click('[data-mes="1"]'); await pg.click('[data-ir-mes="0"]'); await pg.waitForTimeout(200);
      conferir(/janeiro/.test(await texto(pg, '.ext-saldo__topo')), 'não abriu janeiro');
      await abrirFolha(pg, '[data-editar=ferias]');
      await pg.click('.folha .interruptor'); await foto('folha-ferias');
      await pg.selectOption('.folha [name=feriasDias]', '20'); await enviar(pg);
      conferir(/1\/3 constitucional/.test(await texto(pg, '[data-bloco=ferias]')), 'férias não entraram');
      await foto('janeiro-ferias');

      await pg.evaluate(() => { window.print = () => {}; }); await pg.click('[data-recibo]');
      await pg.emulateMedia({ media: 'print' });
      conferir(await pg.isVisible('#impressao') && !(await pg.isVisible('.salario')), 'recibo impresso errado');
      await pg.screenshot({ path: nome('recibo') }); await pg.emulateMedia({ media: 'screen' });

      // Autônomo: sem INSS nem 13º.
      await pg.evaluate(() => { location.hash = '#/perfil'; }); await abrirFolha(pg, '[data-folha=regime]');
      await pg.click('.folha .per-regime:has([value=PJ])'); await pg.selectOption('.folha [name=desdeRegime]', 'sempre'); await enviar(pg);
      await abrirFolha(pg, '[data-folha=ganhos]'); await pg.click('.folha .per-regime:has([value=fixo])'); await enviar(pg);
      await pg.click('.barra-telas a[href="#/salario"]'); await pg.waitForSelector('.salario'); await pg.waitForTimeout(200);
      conferir(/Faturamento/.test(await texto(pg, '.salario')) && !(await pg.$('[data-aba=decimo]')) && !(await pg.$('[data-linha=inss]')), 'PJ errado');
      await foto('pj');
      await ctx.close();
    }
  }
  const { ctx, pg } = await abrir('claro', { width: 1366, height: 768 });
  await pg.screenshot({ path: `${saida}/computador-claro.png` });
  await pg.click('[data-zerar]'); await pg.waitForSelector('.folha'); await pg.click('[data-confirmar-zerar]'); await pg.waitForSelector('.folha', { state: 'detached' });
  const z = await salvos(pg);
  conferir(!z.configHolerite['12/2026'] && z.configHolerite['01/2027'], 'zerar errado');
  await ctx.close();
  await navegador.close(); servidor.close();
  if (erros.length) { console.error('FALHOU:\n' + [...new Set(erros)].join('\n')); process.exit(1); }
  console.log('ok: Salário (claro/escuro, 390/320)');
})();
