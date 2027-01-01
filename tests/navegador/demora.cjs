// Internet lenta (3 s por ida ao Firebase): salvar tem que responder na hora, e o que
// não chegou precisa ir depois, mesmo se o app fechar; se o Firebase recusar, volta atrás.
// Uso: node tests/navegador/demora.cjs <pasta-de-saida>
const fs = require('fs');
const path = require('path');
const { preparar } = require('./comum.cjs');

const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8')
  .replace('export async function setDoc(ref, dados, opcoes) {', '$&\n  await window.__lento();')
  .replace("export async function getDocs(ref) {", "$& if (ref.caminho.endsWith('/backups')) await window.__lento();")
  .replace('window.__gravacoes = [];', 'window.__gravacoes = []; window.__lento = () => new Promise((ok) => { setTimeout(ok, 3000); });');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, terminar } = t;
  const { pg } = await abrir({ dados: falso, ignorar: /falha/ });
  const LIMITE = 400; // ms entre o toque e a tela pronta
  const cronometro = async (nome, tocar, pronto) => {
    const de = Date.now(); await tocar(); await pronto(); const ms = Date.now() - de;
    console.log(`${nome}: ${ms} ms`);
    conferir(ms < LIMITE, `${nome} demorou ${ms} ms`);
  };
  const semFolha = () => pg.waitForSelector('.folha-fundo:not(.saindo)', { state: 'detached' });

  // lançamento
  await pg.click('.barra-telas__novo'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(700);
  await pg.fill('.folha [name=descricao]', 'Feira lenta'); await pg.fill('.folha [name=valor]', '42,00');
  await pg.selectOption('.folha [name=categoria]', { index: 1 });
  await t.comoPagou(pg);
  await cronometro('lançamento', () => pg.click('.folha [type=submit]'), semFolha);
  conferir((await pg.evaluate(() => window.__gravacoes.length)) === 0, 'o Firebase ainda não respondeu');
  await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForTimeout(400);
  conferir((await texto(pg, '#norte')).includes('Feira lenta'), 'o lançamento já aparece no extrato');
  conferir((await pg.evaluate(() => localStorage.getItem('norte:a-enviar:teste') || '')).includes('Feira lenta'), 'fica guardado no aparelho até chegar');

  // cartão, com o lançamento ainda a caminho
  await pg.evaluate(() => { location.hash = '#/cartoes'; }); await pg.waitForSelector('.cartoes [data-novo-cartao]');
  await pg.click('.cartoes [data-novo-cartao]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(700);
  await pg.click('.folha label:has([name=contaId][value=conta_2])');
  await pg.fill('.folha [name=final]', '4321'); await pg.fill('.folha [name=apelido]', 'Viagens');
  await pg.selectOption('.folha [name=fechamento]', '15'); await pg.selectOption('.folha [name=vencimento]', '22');
  await cronometro('cartão', () => pg.click('.folha [type=submit]'), async () => { await semFolha(); await pg.waitForSelector('.cartoes .cc-ficha'); });
  conferir((await texto(pg, '.cartoes .cc-ficha')).includes('Viagens'), 'apelido embaixo do cartão');

  // o app fecha antes de tudo chegar: na volta, os dois continuam lá e seguem para o Firebase
  await pg.reload(); await pg.waitForSelector('.cartoes .cc-ficha');
  conferir((await texto(pg, '.cartoes .cc-ficha')).includes('Viagens'), 'cartão continua depois de reabrir');
  await pg.waitForFunction(() => !localStorage.getItem('norte:a-enviar:teste'), null, { timeout: 30000 });
  const g = await pg.evaluate(() => window.__gravacoes);
  const ordem = g.map(([, c]) => c);
  conferir(ordem.findIndex((c) => c.includes('/backups/')) === 0 || !ordem.some((c) => c.includes('/backups/')), `backup antes de gravar (${ordem})`);
  conferir(g.some((x) => x[2]?.descricao === 'Feira lenta') && g.some((x) => x[2]?.cartoes?.[0]?.apelido === 'Viagens'), 'os dois chegaram');

  // o Firebase recusa: a mudança é desfeita e a pessoa fica sabendo
  await pg.evaluate(() => { window.__lento = () => Promise.resolve(); sessionStorage.setItem('falso:falhar', '1'); });
  await pg.click('[data-apagar-cartao]'); await pg.click('[data-apagar-cartao]');
  await pg.waitForSelector('.aviso--erro');
  conferir(await pg.locator('.cartoes .cc-ficha').count() === 1, 'cartão volta quando o Firebase recusa');
  await terminar();
})();
