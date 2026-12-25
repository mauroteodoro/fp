// O Varde num Android: o botão voltar fecha a janela da frente, a instalação de um
// toque, o lembrete na Carteira, o passo a passo do MacroDroid e o aviso no celular.
const { preparar } = require('./comum.cjs');

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';

(async () => {
  const t = await preparar(process.argv[2]);
  const dados = t.falso.replace("'userData/teste': {", "'userData/teste': { perfilNorte: { guia: true },"); // o lembrete espera a configuração inicial
  const caixa = [], servidor = { aparelhos: 0, ultimo: null };
  const rotas = async (ctx) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    await ctx.route('https://firestore.googleapis.com/**', (r) => r.fulfill({ status: r.request().method() === 'OPTIONS' ? 204 : 200, headers: cors, json: caixa.length ? { documents: caixa } : {} }));
    await ctx.route('https://avisos.vard-app.workers.dev/**', (r) => {
      const q = r.request(), caminho = new URL(q.url()).pathname;
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (caminho === '/chave') return r.fulfill({ headers: cors, json: { chave: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8' } });
      if (/\/estado$/.test(caminho)) return r.fulfill({ headers: cors, json: { ultimo: servidor.ultimo } });
      if (/\/aparelho$/.test(caminho)) { servidor.aparelhos++; return r.fulfill({ headers: cors, json: { ok: true, ultimo: servidor.ultimo } }); }
      if (/\/(visto|sair)$/.test(caminho)) return r.fulfill({ headers: cors, json: { ok: true } });
      const d = { name: `x/caixa/teste/k/item${caixa.length}`, fields: q.postDataJSON().fields, createTime: new Date(Date.UTC(2026, 11, 21, 12)).toISOString() };
      caixa.push(d);
      return r.fulfill({ headers: cors, json: d });
    });
    await ctx.addInitScript(() => {
      window.PushManager ||= class {};
      window.Notification = class { static permission = 'default'; static async requestPermission() { this.permission = 'granted'; return 'granted'; } };
      delete Navigator.prototype.setAppBadge; delete Navigator.prototype.clearAppBadge; // no Android não existe
      let inscricao = null;
      navigator.serviceWorker.getRegistration = async () => ({ getNotifications: async () => [], pushManager: { getSubscription: async () => inscricao, subscribe: async (o) => (inscricao = { endpoint: 'https://fcm.googleapis.com/x', options: o, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'a', auth: 'b' } }) }) } });
      window.oferecer = (resposta) => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.pediu = (window.pediu || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: resposta }); dispatchEvent(e); };
    });
  };

  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    caixa.length = 0; servidor.ultimo = null; servidor.aparelhos = 0;
    const { pg, ctx } = await t.abrir({ tema, largura, agente: ANDROID, rotas, dados });
    // o lembrete: um aviso só, com o caminho do navegador; o toque único aparece quando o Android oferece
    await pg.waitForSelector('.inst-convite');
    t.conferir(await pg.locator('.pesq-convite, .cheg-aviso').count() === 1, 'mais de um aviso na Carteira');
    await t.print(pg, `convite-${tema}-${largura}`);
    await pg.click('[data-instalar]'); await pg.waitForSelector('.folha .inst__passos');
    await t.semVazar(pg, '.folha', `instalar ${largura}`); await pg.waitForTimeout(400); await t.print(pg, `instalar-${tema}-${largura}`);
    await pg.evaluate(() => oferecer('dismissed')); await pg.click('[data-instalar-ja]');
    t.conferir(await pg.evaluate(() => window.pediu) === 1, 'não abriu a pergunta do Android');
    await pg.waitForSelector('.folha .inst__passos'); // recusou: continua ensinando
    await t.fecharFolha(pg);
    await pg.click('[data-instalar-nao]');
    t.conferir(!await pg.$('.inst-convite'), 'o convite não saiu');

    // o botão voltar do Android (o pedido de fechar do navegador, que aqui vem pelo teclado)
    await pg.click('.cabecalho .avatar, [data-config], a[href="#/ajustes"]').catch(() => pg.evaluate(() => { location.hash = '#/ajustes'; }));
    await pg.waitForSelector('[data-apresentar]');
    await pg.waitForTimeout(300); await t.print(pg, `config-${tema}-${largura}`, true);
    await pg.click('[data-apresentar]'); await pg.waitForSelector('.ent--viva');
    t.conferir(await t.texto(pg, '[data-ent-pular]') === 'Fechar', 'rever não fecha');
    await pg.click('[data-ent-pular]'); await pg.waitForSelector('.entrada', { state: 'detached' });

    // notificações do banco
    await pg.click('a[href="#/notificacoes"]'); await pg.click('[data-ligar]');
    await pg.waitForSelector('.and-passos');
    const folha = await t.texto(pg, '.folha');
    t.conferir(/MacroDroid/.test(folha) && !/iPhone|Atalhos/.test(folha), 'o guia do Android fala de iPhone');
    const copias = await pg.$$eval('[data-copiar]', (l) => l.map((b) => b.dataset.copiar));
    t.conferir(copias[0] === 'R$' && /^https:\/\/app\.vard-app\.workers\.dev\/avisos\/teste\/[a-z0-9]{32}$/.test(copias[1]) && copias[2] === '{not_app_name} | {not_title} | {notification}', `cópias: ${copias}`);
    t.conferir(!folha.includes(copias[1]), 'o endereço secreto aparece na tela');
    await t.semVazar(pg, '.folha', `guia android ${largura}`); await pg.waitForTimeout(400); await t.print(pg, `guia-${tema}-${largura}`);
    await pg.click('.folha [data-conferir]'); await pg.waitForFunction(() => /ainda não mandou/.test(document.querySelector('[data-resposta]').textContent));
    servidor.ultimo = Date.UTC(2026, 11, 21, 12, 30);
    await pg.click('.folha [data-conferir]'); await pg.waitForSelector('.and-pronto'); await pg.waitForTimeout(300); await t.print(pg, `pronto-${tema}-${largura}`);
    await pg.click('[data-avisar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    t.conferir(servidor.aparelhos === 1, 'o celular não foi cadastrado para receber avisos');
    const tela = await t.texto(pg, '.cheg-tela');
    t.conferir(/MacroDroid conectado/.test(tela) && /Avisar neste celular/.test(tela) && !/iPhone|Atalho/.test(tela), `tela: ${tela}`);
    await t.semVazar(pg, '.cheg-tela', `notificações ${largura}`); await t.print(pg, `notificacoes-${tema}-${largura}`, true);
    await ctx.close();
  }

  // o voltar: um vigia por vez, uma janela por toque, um passo por vez
  {
    const { pg, ctx } = await t.abrir({ agente: ANDROID, dados, rotas: async (c) => { await rotas(c); await c.addInitScript(() => { window.CloseWatcher = class { constructor() { window.vigia = this; } destroy() { window.vigia = null; } }; window.voltarAndroid = () => { const v = window.vigia; window.vigia = null; v?.onclose(); return !!v; }; }); } });
    t.conferir(!await pg.evaluate(() => voltarAndroid()), 'sem janela, o voltar é do navegador');
    const janelas = () => pg.locator('.folha:not(.saindo)').count();
    await pg.click('[data-instalar]'); await pg.waitForSelector('.folha');
    t.conferir(await pg.evaluate(() => voltarAndroid()), 'a janela não pegou o voltar');
    await pg.waitForSelector('.folha', { state: 'detached' });
    await pg.waitForTimeout(100);
    t.conferir(!await pg.evaluate(() => window.vigia), 'o vigia ficou preso');
    // a calculadora por cima do lançamento: primeiro ela
    await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.click('[data-apresentar]'); await pg.waitForSelector('.ent--viva');
    await pg.click('[data-ent-seguir]'); await pg.evaluate(() => voltarAndroid());
    t.conferir(await pg.$eval('.entrada', (e) => e.dataset.passo) === 'oi', 'na apresentação, o voltar não voltou um passo');
    await pg.waitForTimeout(100); await pg.evaluate(() => voltarAndroid()); await pg.waitForSelector('.entrada', { state: 'detached' });
    t.conferir(await janelas() === 0, 'sobrou janela');
    await ctx.close();
  }
  await t.terminar();
})();
