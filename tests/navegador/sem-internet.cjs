// Sem internet: o app publicado (com o service worker) abre, mostra, lança e, quando a
// internet volta, envia tudo e acerta com o que outro aparelho fez.
// Uso: npm run publicar && RAIZ=publicado node tests/navegador/sem-internet.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..', process.env.RAIZ || 'publicado');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');

// ---------- O Firestore único, fora do navegador ----------
const docs = new Map();
const pai = (c) => c.split('/').slice(0, -1).join('/');
const daColecao = (c) => [...docs].filter(([k]) => pai(k) === c).map(([k, d]) => [k.split('/').pop(), d]);
function gravar([tipo, caminho, dados, campos]) {
  if (tipo === 'apagar') { docs.delete(caminho); return; }
  if (!campos) { docs.set(caminho, dados); return; }
  const d = structuredClone(docs.get(caminho) || {});
  for (const k of campos) { const ps = k.split('.'), fim = ps.pop(); ps.reduce((a, p) => (a[p] ||= {}), d)[fim] = k.split('.').reduce((a, p) => a?.[p], dados); }
  docs.set(caminho, d);
}
const doServidor = (op, ...a) => (op === 'doc' ? docs.get(a[0]) ?? null : op === 'colecao' ? daColecao(a[0]) : a[0].forEach(gravar));
// como o SDK de verdade: sem rede, ler dá erro e gravar fica esperando a rede voltar
const FIRESTORE = `
export const getFirestore = () => ({});
export const doc = (_db, ...p) => ({ caminho: p.join('/') });
export const collection = doc;
const rede = () => sessionStorage.getItem('falso:sem-resposta') ? new Promise(() => {}) : null;
const pedir = async (...a) => { if (!navigator.onLine) throw erro('unavailable'); await rede(); return window.__servidor(...a); };
export async function getDoc(r) { const d = await pedir('doc', r.caminho); return { exists: () => !!d, data: () => structuredClone(d) }; }
export async function getDocs(r) { const l = await pedir('colecao', r.caminho); return { empty: !l.length, forEach: (fn) => l.forEach(([id, d]) => fn({ id, data: () => structuredClone(d) })) }; }
export { getDoc as getDocFromServer, getDocs as getDocsFromServer };
export async function getCountFromServer(r) { const l = await pedir('colecao', r.caminho); return { data: () => ({ count: l.length }) }; }
const mandar = async (l) => { while (!navigator.onLine) await new Promise((ok) => addEventListener('online', ok, { once: true })); return pedir('gravar', l); };
export const setDoc = (r, d, o) => mandar([['gravar', r.caminho, structuredClone(d), o?.mergeFields]]);
export const deleteDoc = (r) => mandar([['apagar', r.caminho]]);
export function writeBatch() { const l = []; return { set: (r, d, o) => { l.push(['gravar', r.caminho, structuredClone(d), o?.mergeFields]); }, delete: (r) => { l.push(['apagar', r.caminho]); }, commit: () => mandar(l) }; }
`;
const sdk = falso.slice(0, falso.indexOf('// firebase-firestore')) + FIRESTORE;
const despesa = (id, descricao, valor = '10.00') => ({ id, descricao, valor, natureza: 'Despesa', categoria: 'Casa', contaId: 'conta_1', pago: true, vencimento: '15/12/2026' });
docs.set('userData/teste', { perfil: { nome: 'Mauro Teodoro', regime: 'CLT', salario: '7.800,00' }, orcamentos: {}, termos: { versao: '9999-12-31' } });
docs.set('userData/teste/contas/conta_1', { id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 9000, ordem: 0 });
for (let i = 0; i < 30; i++) docs.set(`userData/teste/despesas/${1000 + i}`, despesa(1000 + i, `Compra ${i}`));

(async () => {
  let pedidos = [];
  const servidor = http.createServer((req, res) => {
    const caminho = decodeURIComponent(req.url.split('?')[0]);
    pedidos.push(caminho);
    let arq = path.join(raiz, caminho);
    if (fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
    if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); res.end(); return; }
    let corpo = fs.readFileSync(arq);
    // versão 2: outro main.js, com a soma e a marca trocadas
    if (servidor.v2 && arq.endsWith('app/js/main.js')) corpo = Buffer.concat([corpo, Buffer.from('\nglobalThis.__v2 = true;')]);
    if (arq.endsWith('arquivos.json')) { const l = JSON.parse(corpo); if (servidor.v2) { l.versao = 'v2'; l.arquivos['js/main.js'] = 'outra'; } servidor.lista = l; corpo = Buffer.from(JSON.stringify(l)); }
    const versao = servidor.v2 ? 'v2' : JSON.parse(fs.readFileSync(path.join(raiz, 'app/arquivos.json'))).versao;
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Versao': versao, 'X-Publicado': 'Thu, 24 Dec 2026 04:00:00 GMT' });
    res.end(corpo);
  }).listen(0);
  const url = `http://localhost:${servidor.address().port}/app/`;
  const navegador = await chromium.launch();
  const erros = [];
  const conferir = (ok, msg) => { console.log(ok ? 'ok ' : 'NÃO', msg); if (!ok) erros.push(msg); };
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: sdk }));
  await require('./taxas-falsas.cjs').taxasFalsas(ctx);
  await ctx.route('https://firestore.googleapis.com/**', (r) => (r.request().method() === 'OPTIONS'
    ? r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { documents: daColecao(new URL(r.request().url()).pathname.split('/documents/')[1]).map(([id, d]) => ({ name: `x/${id}`, fields: { id: { stringValue: id }, nome: { stringValue: d.nome || '' } } })) } })));
  await ctx.exposeFunction('__servidor', doServidor);
  await ctx.addInitScript(() => { if (location.protocol === 'about:') return; localStorage.setItem('norte:sw', '1'); if (!localStorage.getItem('norte:tema')) localStorage.setItem('norte:tema', 'claro'); sessionStorage.setItem('norte:abertura-vista', '1'); sessionStorage.setItem('norte:foco-guia', '1'); sessionStorage.setItem('falso:logado', 'teste'); });
  let pg;
  const novaPagina = async () => {
    await pg?.close();
    pg = await ctx.newPage(); pg.setDefaultTimeout(12000);
    pg.on('pageerror', (e) => erros.push(e.stack));
    await pg.goto(url);
    await pg.waitForSelector('.barra-telas');
  };
  const ir = async (tela) => { await pg.evaluate((t) => { location.hash = `#/${t}`; }, tela); await pg.waitForTimeout(400); };
  const texto = (sel = '#norte') => pg.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
  const rede = () => pg.$eval('[data-rede]', (b) => (b.hidden ? '' : b.textContent));
  const lancar = async (nome, valor) => {
    await ir('extrato');
    await pg.click('.barra-telas__novo');
    await pg.waitForSelector('.folha [name=descricao]'); await pg.waitForTimeout(400);
    await pg.fill('.folha [name=descricao]', nome); await pg.fill('.folha [name=valor]', valor);
    await pg.selectOption('.folha [name=categoria]', { index: 1 });
    await pg.click('.folha [type=submit]');
    await pg.waitForSelector('.folha', { state: 'detached' });
  };
  /** A versão atual está inteira no aparelho, e é a única? */
  const guardado = async () => {
    for (let i = 0; i < 100; i++) {
      if (await pg.evaluate(async () => { const v = (await caches.keys()).filter((k) => k.startsWith('vard-v-')); return v.length === 1 && !!await (await caches.open(v[0])).match('arquivos.json'); })) return;
      await pg.waitForTimeout(200);
    }
    throw new Error('os arquivos não ficaram todos no aparelho');
  };
  const noServidor = (nome) => [...docs.values()].some((d) => d.descricao === nome);

  // 1. uma única visita com internet já deixa tudo no aparelho
  await novaPagina();
  await guardado();
  conferir(await rede() === '', 'com internet, o cabeçalho não diz nada');
  const total = Object.keys(servidor.lista.arquivos).length;

  // 2. sem internet: abre fechado, na hora, com tudo
  await ctx.setOffline(true);
  let t = Date.now();
  await novaPagina();
  conferir(Date.now() - t < 3000, `sem internet, abre em ${Date.now() - t} ms`);
  conferir(await rede() === 'Sem internet', 'o cabeçalho diz "Sem internet"');
  conferir((await texto('[data-saudacao]')) === 'Olá, Mauro!', 'com o nome da pessoa');
  await pg.waitForTimeout(700); await pg.screenshot({ path: `${saida}/1-carteira.png` });
  await ir('extrato');
  conferir((await texto()).includes('Compra 7'), 'o extrato mostra os lançamentos');
  for (const tela of ['salario', 'analise', 'metas', 'contas', 'cartoes', 'calendario', 'investimentos', 'conquistas', 'perfil', 'categorias', 'backup', 'notificacoes', 'ajustes']) {
    await ir(tela);
    const quebradas = await pg.$$eval('#norte img', (l) => l.filter((i) => i.complete && !i.naturalWidth && i.src).map((i) => i.src));
    conferir((await texto()).length > 40 && !quebradas.length, `${tela} abre sem internet ${quebradas.join(' ')}`);
  }

  // 3. lança, muda uma meta do documento principal, fecha o app e abre de novo, ainda sem internet
  await lancar('Padaria offline', '12,50');
  conferir((await texto()).includes('Padaria offline'), 'o lançamento aparece na hora');
  await pg.waitForTimeout(1800);
  conferir((await texto('#avisos')).includes('Ficou guardado aqui'), 'avisa que ficou guardado');
  await pg.click('[data-rede]'); await pg.waitForSelector('.rede'); await pg.waitForTimeout(500);
  conferir((await texto('.rede__fila')).startsWith('1 mudança guardada'), 'a explicação conta o que falta enviar');
  await pg.screenshot({ path: `${saida}/2-explicacao.png` });
  await pg.keyboard.press('Escape'); await pg.waitForSelector('.folha', { state: 'detached' });
  await novaPagina();
  await lancar('Mercado offline', '80,00');
  conferir((await texto()).includes('Padaria offline'), 'fechou e abriu sem internet: o lançamento continua');
  conferir(!noServidor('Padaria offline'), 'nada chegou ao Firebase ainda');

  // 4. enquanto isso, outro aparelho mexe; a internet volta
  docs.set('userData/teste/despesas/5001', despesa(5001, 'Do outro aparelho'));
  docs.get('userData/teste').mudancas ||= { lista: {} };
  docs.get('userData/teste').mudancas.lista.outro = '["despesas/5001"]';
  await ctx.setOffline(false);
  await pg.waitForFunction(() => document.querySelector('#norte').textContent.includes('Do outro aparelho'), null, { timeout: 40000 });
  conferir(noServidor('Padaria offline') && noServidor('Mercado offline'), 'a internet voltou: os dois foram enviados');
  conferir([...docs.values()].filter((d) => /offline$/.test(d.descricao)).length === 2, 'sem repetir');
  const agora = await texto();
  conferir(['Padaria offline', 'Mercado offline', 'Do outro aparelho'].every((x) => agora.split(x).length === 2), 'a tela junta o que foi feito aqui e no outro aparelho');
  conferir(await rede() === '', 'o aviso do cabeçalho some');
  conferir(await pg.evaluate(() => !localStorage.getItem('norte:a-enviar:teste')), 'nada ficou para enviar');

  // 5. o que foi enviado está na cópia, mesmo sem reler do Firebase
  await lancar('Com internet', '5,00');
  await pg.waitForFunction(() => !localStorage.getItem('norte:a-enviar:teste'));
  await ctx.setOffline(true);
  await novaPagina(); await ir('extrato');
  conferir((await texto()).includes('Com internet'), 'o último lançamento enviado aparece na abertura sem internet');
  await ctx.setOffline(false);
  await pg.waitForFunction(() => document.querySelector('[data-rede]').hidden, null, { timeout: 40000 });

  // 6. com sinal, mas sem resposta: não fica preso no "Carregando"
  await pg.evaluate(() => { sessionStorage.setItem('falso:sem-resposta', '1'); });
  t = Date.now();
  await pg.reload(); await pg.waitForSelector('.barra-telas');
  conferir(Date.now() - t < 7000 && await rede() === 'Conectando…', `sinal sem resposta: abre com a cópia em ${Date.now() - t} ms`);

  // 7. saiu versão nova: baixa só o que mudou, e ela também abre sem internet
  servidor.v2 = true; pedidos = [];
  await novaPagina(); await pg.click('[data-atualizar]'); await pg.waitForFunction(() => globalThis.__v2); // só troca com o toque
  await guardado();
  conferir(pedidos.length < 40, `versão nova: ${pedidos.length} pedidos, de ${total} arquivos`);
  await ctx.setOffline(true);
  await novaPagina();
  conferir(await pg.evaluate(() => globalThis.__v2), 'a versão nova abre sem internet');

  // 8. o que não dá sem internet diz isso
  await ir('backup'); conferir((await texto()).includes('aparecem quando ela voltar'), 'Backup explica');
  await ir('ajustes'); await pg.click('[data-sair]'); await pg.waitForTimeout(200);
  conferir((await texto('#avisos')).includes('não daria para entrar de novo') && await pg.isVisible('.barra-telas'), 'não deixa sair da conta sem querer');
  await pg.evaluate(() => localStorage.setItem('norte:tema', 'escuro'));
  await pg.setViewportSize({ width: 320, height: 640 });
  await novaPagina(); await pg.setViewportSize({ width: 320, height: 640 }); await pg.waitForTimeout(700);
  conferir(await pg.evaluate(() => document.documentElement.scrollWidth <= 320), 'cabe em 320 px');
  await pg.screenshot({ path: `${saida}/3-escuro-320.png` });

  await navegador.close(); servidor.close();
  if (erros.length) { console.error('PROBLEMAS:\n- ' + erros.join('\n- ')); process.exit(1); }
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
