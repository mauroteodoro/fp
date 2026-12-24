// A página dos links de e-mail (app/conta/): confirmar o endereço e criar senha nova.
// A API do Firebase é imitada aqui; nada sai para a rede. Uso: node tests/navegador/conta.cjs <pasta>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || '.'); // RAIZ=publicado confere o que vai para a Cloudflare
const saida = path.resolve(process.argv[2] || 'prints');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

(async () => {
  fs.mkdirSync(saida, { recursive: true });
  const servidor = http.createServer((req, res) => {
    let arq = path.join(raiz, req.url.split('?')[0]);
    if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
    if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
    fs.createReadStream(arq).pipe(res);
  }).listen(0);
  const navegador = await chromium.launch();
  const erros = [];
  const conferir = (ok, msg) => { if (!ok) erros.push(msg); };

  async function abrir(busca, { tema = 'light', largura = 390, altura = 844 } = {}) {
    const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2, colorScheme: tema, locale: 'pt-BR' });
    const api = { pedidos: [], semRede: false, usado: false };
    await ctx.route('https://identitytoolkit.googleapis.com/**', (r) => {
      if (api.semRede) return r.abort();
      const acao = r.request().url().match(/accounts:(\w+)/)[1], corpo = r.request().postDataJSON();
      const gasta = acao === 'update' || !!corpo.newPassword;
      const falha = corpo.oobCode === 'velho' ? 'EXPIRED_OOB_CODE' : corpo.oobCode !== 'bom' || api.usado ? 'INVALID_OOB_CODE' : '';
      api.pedidos.push([acao, corpo]);
      if (!falha && gasta) api.usado = true;
      return r.fulfill({ status: falha ? 400 : 200, headers: { 'Access-Control-Allow-Origin': '*' }, json: falha ? { error: { message: falha } } : { email: 'uma.pessoa.com.nome.bem.comprido@exemplo.com.br' } });
    });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
    pg.on('pageerror', (e) => erros.push(e.message));
    await pg.goto(`http://localhost:${servidor.address().port}/app/conta/${busca}`);
    await pg.waitForSelector('[data-area] h1');
    const titulo = (x) => pg.waitForFunction((y) => document.querySelector('[data-area] h1')?.textContent === y, x);
    const print = async (nome) => {
      await pg.waitForTimeout(600);
      const larg = await pg.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      conferir(larg[0] <= larg[1], `${nome}: passou da largura (${larg})`);
      await pg.screenshot({ path: `${saida}/${nome}.png` });
    };
    return { ctx, pg, api, titulo, print };
  }

  for (const [tema, largura, altura] of [['light', 390, 844], ['dark', 320, 568]]) {
    { // confirmar: abrir não gasta o código; o toque, sim
      const { ctx, pg, api, titulo, print } = await abrir('?mode=verifyEmail&oobCode=bom&apiKey=x&lang=pt-BR', { tema, largura, altura });
      await titulo('Confirme seu e-mail'); await print(`confirmar-${tema}`);
      conferir(!api.usado, 'só de abrir a página o código foi gasto');
      api.semRede = true; await pg.click('.botao'); await pg.waitForSelector('.login__erro:has-text("Sem conexão")');
      api.semRede = false; await pg.click('.botao'); await titulo('E-mail confirmado'); await print(`confirmado-${tema}`);
      conferir(api.pedidos.at(-1)[0] === 'update', 'não confirmou');
      await pg.reload(); await titulo('Este link não vale mais'); await print(`nao-vale-${tema}`);
      await ctx.close();
    }
    { // senha nova
      const { ctx, pg, api, titulo, print } = await abrir('?mode=resetPassword&oobCode=bom', { tema, largura, altura });
      await titulo('Crie uma senha nova'); await print(`senha-${tema}`);
      await pg.fill('[name=senha]', '1234567'); await pg.click('[type=submit]'); await pg.waitForSelector('.login__erro:has-text("8 caracteres")');
      conferir(!api.usado, 'senha curta foi enviada');
      await pg.fill('[name=senha]', 'segredo-longo'); await pg.click('[data-ver]'); conferir(await pg.getAttribute('[name=senha]', 'type') === 'text', 'não mostrou a senha');
      await pg.click('[type=submit]'); await titulo('Senha nova salva'); await print(`senha-salva-${tema}`);
      conferir(api.pedidos.at(-1)[1].newPassword === 'segredo-longo', 'senha enviada errada');
      await ctx.close();
    }
  }
  for (const [busca, t] of [['?mode=verifyEmail&oobCode=velho', 'Este link não vale mais'], ['?mode=resetPassword&oobCode=errado', 'Este link não vale mais'], ['', 'Link incompleto'], ['?mode=outro&oobCode=bom', 'Link incompleto'], ['?mode=recoverEmail&oobCode=bom', 'Voltar ao e-mail anterior'], ['?mode=verifyAndChangeEmail&oobCode=bom', 'Confirme o e-mail novo']]) {
    const { ctx, titulo } = await abrir(busca); await titulo(t).catch(() => erros.push(`${busca || 'sem nada'}: não mostrou "${t}"`)); await ctx.close();
  }
  await navegador.close(); servidor.close();
  if (erros.length) { console.error(`PROBLEMAS:\n- ${erros.join('\n- ')}`); process.exit(1); }
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
