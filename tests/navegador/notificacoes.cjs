// Notificações do banco: ligar em Configurações, testar o endereço, e o que
// chega aparece na Carteira para lançar, editar ou ignorar. A caixa (REST do
// Firestore) é falsa e guarda em memória.
const { preparar } = require('./comum.cjs');

const TEXTOS = [
  'Itaú | Compra aprovada | Compra no débito de R$ 45,90 em POSTO SHELL',
  'Inter | Pix enviado | Você enviou um Pix de R$ 50,00 para MARIA DA SILVA.',
  'Itaú | Compra | Compra no crédito de R$ 199,90 em LOJA DE MATERIAIS DE CONSTRUCAO SAO JOAO',
  'Inter | Oferta | Ganhe até R$ 50,00 de cashback',
  'Inter | Pix recebido | Você recebeu um Pix de R$ 80,00 de JOAO SOUZA',
];

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]].filter(([x]) => !process.env.TEMA || x === process.env.TEMA)) {
    let caixa = [], proibido = false, n = 0;
    const por = (texto, min = 0) => { const d = { name: `x/caixa/teste/k/item${++n}`, fields: { texto: { stringValue: texto } }, createTime: new Date(Date.UTC(2026, 11, 21, 12, min)).toISOString() }; caixa.push(d); return d; };
    const rotas = (ctx) => ctx.route('https://firestore.googleapis.com/**', async (r) => {
      const q = r.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      t.conferir(/\/documents\/caixa\/teste\/[a-z0-9]{32}(\?|$)/.test(q.url()), `endereço: ${q.url()}`);
      if (proibido) return r.fulfill({ status: 403, headers: cors, json: {} });
      if (q.method() === 'POST') { t.conferir(!q.headers().authorization, 'o envio leva a conta da pessoa'); return r.fulfill({ headers: cors, json: por(q.postDataJSON().fields.texto.stringValue) }); }
      t.conferir(q.headers().authorization === 'Bearer token-falso', 'leitura sem a conta');
      return r.fulfill({ headers: cors, json: caixa.length ? { documents: caixa } : {} });
    });
    // o servidor de avisos (servidor/) também é falso: repassa para a mesma caixa
    const casa = 'https://avisos.vard-app.workers.dev', servidor = { aparelhos: [], visto: null, saiu: 0, ultimo: null };
    const comServidor = async (ctx) => {
      await rotas(ctx);
      await ctx.route(`${casa}/**`, async (r) => {
        const q = r.request(), caminho = new URL(q.url()).pathname;
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
        if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
        if (caminho === '/chave') return r.fulfill({ headers: cors, json: { chave: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8' } });
        const [, acao] = caminho.match(/^\/teste\/[a-z0-9]{32}(?:\/(\w+))?$/) || t.conferir(false, `servidor: ${caminho}`) || [];
        const corpo = q.postDataJSON();
        if (acao === 'visto') servidor.visto = corpo.n;
        else if (acao === 'estado') return r.fulfill({ headers: cors, json: { ultimo: servidor.ultimo } });
        else if (acao === 'sair') servidor.saiu++;
        else if (acao === 'aparelho') { servidor.aparelhos.push(corpo); return r.fulfill({ headers: cors, json: { ok: true, ultimo: servidor.ultimo } }); }
        else { if (proibido) return r.fulfill({ status: 403, headers: cors, json: {} }); return r.fulfill({ headers: cors, json: por(corpo.fields.texto.stringValue) }); }
        return r.fulfill({ headers: cors, json: { ok: true } });
      });
      // o navegador de teste não tem permissão, inscrição nem ícone: ficam de mentira
      await ctx.addInitScript(() => {
        window.PushManager ||= class {};
        window.Notification = class { static permission = localStorage.getItem('falso:permissao') || 'default'; static async requestPermission() { this.permission = 'granted'; localStorage.setItem('falso:permissao', 'granted'); return 'granted'; } };
        navigator.setAppBadge = async (n) => { window.__icone = n; };
        navigator.clearAppBadge = async () => { window.__icone = 0; };
        let inscricao = null;
        navigator.serviceWorker.getRegistration = async () => ({ getNotifications: async () => [], pushManager: { getSubscription: async () => inscricao, subscribe: async (o) => (inscricao = { endpoint: 'https://web.push.apple.com/x', options: o, toJSON: () => ({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'a', auth: 'b' } }) }) } });
      });
    };
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'ajustes', rotas: comServidor, ignorar: /status of 403/ });
    await pg.click('a[href="#/notificacoes"]'); await pg.waitForSelector('[data-ligar]');
    // a tela só diz o essencial; o resto abre ao tocar
    const palavras = async (limite, onde) => { const n = (await t.texto(pg, '.cheg-tela')).split(' ').length; t.conferir(n <= limite, `texto demais em ${onde}: ${n} palavras`); };
    const saber = async (qual, re) => {
      await pg.click(`[data-saber=${qual}]`); await pg.waitForSelector('.cheg-saber'); await pg.waitForTimeout(400);
      t.conferir(re.test(await t.texto(pg, '.folha')), `${qual}: faltou a explicação`);
      await t.semVazar(pg, '.folha', `${qual} ${largura}`); await t.print(pg, `saber-${qual}-${tema}-${largura}`); await t.fecharFolha(pg);
    };
    t.conferir(await pg.locator('.cheg-caminho li').count() === 3, 'desligado, não mostra o caminho');
    await palavras(45, 'desligado'); await t.semVazar(pg, '.cheg-tela', `desligado ${largura}`); await t.print(pg, `desligado-${tema}-${largura}`);
    await saber('como', /só lê o que o banco avisa.*Pix enviado/); await saber('seguro', /não sabe a sua senha/);
    await pg.click('[data-ligar]'); await pg.waitForSelector('.guia');
    // a demonstração: o topo do iPhone, a data e o aviso do banco inteiros no quadro; tocar passa a cena
    const demo = await pg.evaluate(() => { const g = document.querySelector('.guia'), n = [], r = (s) => document.querySelector(s).getBoundingClientRect();
      g.filme.ir(0); document.querySelectorAll('.filme *').forEach((e) => e.getAnimations().forEach((a) => a.finish()));
      const q = r('.filme'), b = r('.ip-banner');
      if (r('.filme__aparelho').top < q.top) n.push('topo do iPhone cortado');
      if (b.top < q.top || b.bottom > q.bottom - 12) n.push('aviso do banco cortado');
      if (!/13 de mar/.test(g.innerText) || !/289,00 de Isabella/.test(g.innerText)) n.push('faltou a data ou o Pix');
      return n.join(); });
    t.conferir(!demo, `demonstração ${largura}: ${demo}`);
    for (const diz of ['O Vard já sabe', 'toque em Lançar', 'já está na sua Carteira']) {
      await pg.click('.filme'); await pg.waitForFunction((d) => document.querySelector('.guia__legenda').textContent.includes(d), diz, { timeout: 1500 });
      await pg.waitForTimeout(900); await t.print(pg, `demo-${tema}-${largura}-${diz.split(' ').at(-1)}`);
    }
    // arrastar para os lados passa os passos; na ponta, arrastando pouco ou para baixo, fica onde está
    const arrastar = async (dx, dy = 0) => {
      await pg.evaluate(async ([ax, ay]) => {
        const alvo = document.querySelector('.guia .filme'), r = alvo.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        const manda = (tipo, p) => { const toque = new Touch({ identifier: 1, target: alvo, clientX: x + ax * p, clientY: y + ay * p }); alvo.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [toque], changedTouches: [toque] })); };
        manda('touchstart', 0);
        for (let i = 1; i <= 8; i++) { await new Promise(requestAnimationFrame); manda('touchmove', i / 8); }
        await new Promise((ok) => setTimeout(ok, 120));
        manda('touchend', 1);
      }, [dx, dy]);
      await pg.waitForTimeout(700);
      return pg.locator('.guia__fala:not(.guia__fala--some) small b').first().textContent();
    };
    for (const [dx, dy, fica] of [[150, 0, 0], [-30, 0, 0], [-20, 140, 0], [-150, 0, 1], [-150, 0, 2], [150, 0, 1], [150, 0, 0]]) {
      const passo = await arrastar(dx, dy);
      t.conferir(passo === (fica ? `Passo ${fica}` : 'Como funciona'), `arrastar ${dx},${dy}: ${passo}, era ${fica}`);
    }
    t.conferir(await pg.evaluate(() => [...document.querySelectorAll('.guia__falas, .filme, .guia__legenda')].every((e) => !e.style.translate && !e.style.opacity)), 'sobrou deslocamento depois de arrastar');
    // o passo a passo: nada muda de lugar, o anel aparece inteiro e o texto cabe
    const ativa = '.guia__fala:not(.guia__fala--some)';
    const copiado = () => pg.evaluate(() => navigator.clipboard.readText());
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const dicas = new Set();
    for (const modo of ['ia', 'mao']) {
      if (modo === 'mao') {
        while (!await pg.locator(`${ativa} [data-guia-modo=mao]`).count()) await pg.click('.guia__passar .botao--vidro');
        await pg.click(`${ativa} [data-guia-modo=mao]`);
      }
      const passos = await pg.locator('.guia__trilho i').count(), abre = modo === 'ia' ? 1 : 0, total = passos + abre; // a demonstração não conta como passo
      let botoes = '';
      for (let i = 1; i <= total; i++) {
        t.conferir((await t.texto(pg, `${ativa} small`)) === (i > abre ? `Passo ${i - abre} de ${passos}` : 'Como funciona'), `${modo}: esperava o passo ${i}`);
        await t.semVazar(pg, '.guia', `${modo} ${i} ${largura}`);
        // cada cena do filme, parada: o toque dentro do quadro e nenhum texto passando da peça
        const cenas = await pg.evaluate(() => document.querySelector('.guia').filme.total);
        for (let c = 0; c < cenas; c++) {
          const v = await pg.evaluate((n) => {
            document.querySelector('.guia').filme.ir(n);
            const r = (s) => document.querySelector(s).getBoundingClientRect(), v = [];
            const quadro = r('.filme'), camada = document.querySelector('.filme__camada'), dedo = document.querySelector('.filme__dedo');
            dedo.style.transition = 'none';
            const d = dedo.getBoundingClientRect();
            if (dedo.classList.contains('filme__dedo--vem') && (d.left < quadro.left || d.right > quadro.right || d.top < quadro.top || d.bottom > quadro.bottom)) v.push('toque fora do quadro');
            if (document.querySelectorAll('.filme__camada').length !== 1) v.push('telas empilhadas');
            if (quadro.height < 90) v.push(`quadro com ${Math.round(quadro.height)} px`);
            if ([...camada.querySelectorAll('.ip-linha, .ip-url .ip-frase')].some((e) => e.scrollWidth > e.clientWidth + 1)) v.push('texto passa da peça');
            if (r('.guia__passar').bottom > innerHeight) v.push('botões fora da tela');
            const l = document.querySelector('.guia__legenda');
            if (l.scrollHeight > l.clientHeight + 1) v.push('legenda cortada');
            return { falhas: v.join(), botoes: [...document.querySelectorAll('.guia__passar button')].map((x) => [x.offsetLeft, x.offsetTop, x.offsetWidth, x.offsetHeight]).join('|') };
          }, c);
          t.conferir(!v.falhas, `${modo} ${i}.${c} ${largura}: ${v.falhas}`);
          const dica = (await t.texto(pg, '.guia__legenda')).match(/nome parecido|pelo X/)?.[0]; // os dois tropeços vistos em dez/2026
          if (dica) { dicas.add(dica); await t.print(pg, `guia-${dica.replace(' ', '-')}-${tema}-${largura}`); }
          t.conferir(!botoes || v.botoes === botoes, `${modo} ${i}.${c} ${largura}: os botões saíram do lugar`);
          botoes = v.botoes;
        }
        t.conferir(!await pg.evaluate(() => /caixa\/teste/.test(document.querySelector('.guia').innerText)), `${modo} ${i}: o endereço secreto está à vista`);
        t.conferir(await pg.locator('.filme button').count() === 0, `${modo} ${i}: o filme tem botão`);
        await t.print(pg, `guia-${modo}-${tema}-${largura}-${String(i).padStart(2, '0')}`);
        if (modo === 'ia' && i === 2) {
          await pg.click(`${ativa} [data-reserva]`);
          t.conferir(/^Quando eu receber/.test(await copiado()) && (await copiado()).length < 330, `pedido curto: ${await copiado()}`);
          await t.semVazar(pg, '.guia', `pedido curto ${largura}`); await t.print(pg, `guia-curto-${tema}-${largura}`);
          await pg.click(`${ativa} [data-levar]`);
          t.conferir(/destes apps: Itaú, Nubank, Inter, Mercado Pago, Revolut\. O nome/.test(await copiado()), `pedido só com os bancos da pessoa: ${await copiado()}`);
          // copiar primeiro, abrir depois: o destaque passa de um botão para o outro e, na volta, para o Próximo
          t.conferir(/Copiado.*Abrir Atalhos/s.test(await t.texto(pg, `${ativa} .guia__levar--copiado`)), 'não disse que copiou nem o que fazer');
          await pg.evaluate((a) => { const l = document.querySelector(`${a} a[href^="shortcuts:"]`); l.addEventListener('click', (e) => e.preventDefault(), { once: true }); l.click(); }, ativa);
          t.conferir(!await pg.locator('.guia--levar').count(), 'depois de abrir o Atalhos, o Próximo não ganhou destaque');
          const pedido = await copiado();
          t.conferir(!/nome exato|contém/.test(pedido) && /Obter App/.test(pedido) && pedido.includes('{"fields": {"texto": {"stringValue": Texto}}}') && !pedido.includes('/caixa/'), `pedido: ${pedido}`);
        }
        if (modo === 'ia' && i === 3) { // tocou no X: o plano B abre aqui, sobrevive à ida ao Atalhos e leva de volta ao pedido
          await pg.click(`${ativa} [data-guia-refazer]`);
          t.conferir(/^Plano B/.test(await t.texto(pg, `${ativa} small`)), 'o plano B não abriu');
          await t.semVazar(pg, '.guia', `plano B ${largura}`);
          for (const c of [0, 1, 2]) {
            await pg.evaluate((n) => { document.querySelector('.filme__dedo').style.transition = 'none'; document.querySelector('.guia').filme.ir(n); }, c);
            t.conferir(await pg.evaluate(() => { const l = document.querySelector('.guia__legenda'), f = document.querySelector('.filme').getBoundingClientRect(), d = document.querySelector('.filme__dedo'); const r = d.getBoundingClientRect(); return f.height >= 90 && l.scrollHeight <= l.clientHeight + 1 && (!d.classList.contains('filme__dedo--vem') || (r.top >= f.top && r.bottom <= f.bottom)); }), `plano B ${c} ${largura}: não coube`);
            await t.print(pg, `guia-planob-${tema}-${largura}-${c}`);
          }
          t.conferir(await pg.evaluate(() => JSON.parse(localStorage.getItem('norte:guia-lugar')).refazer), 'o plano B não ficou guardado');
          await pg.click('.guia__passar .botao--vidro');
          t.conferir(/^Passo 2 /.test(await t.texto(pg, `${ativa} small`)), 'voltar do plano B não voltou ao passo');
          await pg.click(`${ativa} [data-guia-refazer]`); await pg.click('.guia__passar .botao--branco');
          t.conferir(/^Passo 1 /.test(await t.texto(pg, `${ativa} small`)), 'o plano B não levou ao pedido');
          await pg.click('.guia__passar .botao--branco');
        }
        if (modo === 'ia' && i === 3) { // foi ao Atalhos e o app recarregou: volta no mesmo passo
          const lugar = await pg.evaluate(() => localStorage.getItem('norte:guia-lugar'));
          const abrir = async (agora) => {
            await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('a[href="#/notificacoes"]');
            await pg.evaluate(([l, a]) => { if (a) { localStorage.setItem('norte:guia-lugar', l); localStorage.setItem('norte:guia-aberto', String(Date.now())); } }, [lugar, agora]);
            await pg.click('a[href="#/notificacoes"]');
            if (!agora) await pg.click('[data-guia-abrir]');
            await pg.waitForSelector('.guia');
          };
          await pg.click('[data-guia-fechar]');
          t.conferir(/Atalho não conectado/.test(await t.texto(pg, '.cheg-estado')), 'não diz que falta conectar');
          await t.semVazar(pg, '.cheg-tela', `falta ${largura}`); await pg.waitForTimeout(400); await t.print(pg, `atalho-falta-${tema}-${largura}`, true);
          await abrir(false);
          t.conferir(/^Como funciona/.test(await t.texto(pg, `${ativa} small`)), 'depois de fechado, não voltou ao início');
          await abrir(true);
        }
        if (i < total) await pg.click('.guia__passar .botao--branco');
      }
    }
    t.conferir(dicas.size === 2, `faltou avisar dos tropeços: ${[...dicas]}`);
    const nota = (re) => pg.waitForFunction((x) => new RegExp(x).test(document.querySelector('.guia__legenda').textContent), re);
    await pg.click('[data-guia-conferir]'); await nota('ainda não mandou');
    por(' |  | '); // o atalho rodado à mão, sem notificação
    await pg.click('[data-guia-conferir]'); await pg.waitForSelector('.guia__festa'); await pg.waitForTimeout(1300);
    t.conferir(/Parabéns, Mauro!/.test(await t.texto(pg, '.guia__festa')), 'faltou a comemoração');
    await t.semVazar(pg, '.guia', `festa ${largura}`); await t.print(pg, `guia-festa-${tema}-${largura}`);
    await pg.click('[data-guia-numero]'); await pg.waitForSelector('.guia', { state: 'detached' });
    t.conferir(servidor.aparelhos.length > 0 && await pg.isChecked('[data-numero]'), 'o número não ficou ligado');
    t.conferir(/Atalho conectado/.test(await t.texto(pg, '.cheg-estado')), 'depois do primeiro envio não ficou conectado');
    await t.semVazar(pg, '.cheg-tela', `número ${largura}`); await t.print(pg, `numero-trocar-${tema}-${largura}`, true);
    await pg.click('[data-copiar-endereco]');
    t.conferir((await copiado()).startsWith(`${casa}/teste/`), 'não copiou o endereço do servidor');
    servidor.ultimo = Date.now(); // o atalho já fala com o servidor
    await pg.click('.interruptor:has([data-numero])'); await pg.waitForFunction(() => !document.querySelector('[data-numero]').checked && !document.querySelector('[data-numero]').disabled);
    t.conferir(servidor.saiu === 1, 'desligar não avisou o servidor');
    await pg.click('.interruptor:has([data-numero])'); await pg.waitForFunction(() => document.querySelector('[data-numero]').checked && !document.querySelector('[data-numero]').disabled);
    t.conferir(await pg.locator('[data-copiar-endereco]').count() === 0, 'ainda pede para trocar o endereço');
    t.conferir(/Atalho conectado/.test(await t.texto(pg, '.cheg-estado')), 'a tela não diz que está conectado');
    await t.semVazar(pg, '.cheg-tela', `tela ${largura}`);
    await palavras(45, 'conectado'); await saber('sumiu', /Mensagem contém R\$/);
    await pg.waitForFunction(() => !document.querySelector('#avisos')?.textContent.trim()); await t.print(pg, `notificacoes-tela-${tema}-${largura}`);
    await pg.click('[data-testar]'); await pg.waitForFunction(() => /Tudo certo/.test(document.querySelector('[data-resultado]').textContent));

    caixa = []; TEXTOS.forEach((x, i) => por(x, i));
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio');
    t.conferir(await pg.locator('.cheg-aviso').count() === 0, 'aviso antes de ler a caixa');
    // há contas vencendo, mas elas não são movimento para confirmar: o ícone fica sem número
    t.conferir(await pg.evaluate(() => window.__icone) === 0, 'número no ícone sem nada para confirmar');
    await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // voltou ao app
    await pg.waitForSelector('.cheg-aviso');
    t.conferir(/4 movimentos/.test(await t.texto(pg, '.cheg-aviso')), 'a propaganda entrou na conta');
    await pg.waitForFunction(() => window.__icone === 4);
    await t.semVazar(pg, '.cheg-aviso', `aviso ${largura}`);
    await t.print(pg, `notificacoes-carteira-${tema}-${largura}`);
    await pg.click('[data-chegadas]'); await pg.waitForSelector('.cheg'); await pg.waitForTimeout(400);
    await t.semVazar(pg, '.folha', `lista ${largura}`);
    await t.print(pg, `notificacoes-lista-${tema}-${largura}`);

    // a propaganda fica à parte, com o motivo, e dá para apagar
    await pg.click('.folha [data-barradas]'); await pg.waitForFunction(() => /Propaganda/.test(document.querySelector('.folha .cheg')?.textContent)); await pg.waitForTimeout(400);
    await t.semVazar(pg, '.folha', `barradas ${largura}`); await t.print(pg, `barradas-${tema}-${largura}`);
    await pg.click('[data-folha-voltar]'); await pg.waitForSelector('[data-lancar]');

    const gravadas = () => pg.evaluate(() => window.__gravacoes.filter(([, c]) => /despesas/.test(c)).map(([, , d]) => [d.descricao, Number(d.valor), d.forma || '', d.natureza]));
    const antes = (await gravadas()).length;
    // editar abre o formulário preenchido
    const loja = pg.locator('.cheg', { hasText: 'Loja' });
    await loja.locator('[data-editar]').click(); await pg.waitForSelector('.form-lanc');
    t.conferir(await pg.$eval('.form-lanc', (f) => f.elements.valor.value) === '199,90', 'formulário sem o valor');
    await pg.click('[data-folha-voltar]'); await pg.waitForSelector('.cheg');
    await loja.locator('[data-ignorar]').click(); await pg.waitForFunction(() => document.querySelectorAll('.cheg').length === 3);
    await pg.locator('.cheg', { hasText: 'Posto Shell' }).locator('[data-lancar]').click(); await pg.waitForFunction(() => document.querySelectorAll('.cheg').length === 2);
    // a mensagem não diz a categoria: o app não inventa, a pessoa escolhe e salva
    t.conferir(await pg.locator('.cheg [data-lancar]').count() === 0 && await pg.locator('.cheg [data-editar]', { hasText: 'Escolher a categoria' }).count() === 2, 'sem categoria, tinha que pedir');
    for (const quem of ['Joao Souza', 'Maria da Silva']) {
      await pg.locator('.cheg', { hasText: quem }).locator('[data-editar]').click(); await pg.waitForSelector('.form-lanc');
      t.conferir(await pg.locator('.form-lanc [name=categoria]').inputValue() === '', `${quem}: categoria inventada`);
      await pg.selectOption('.form-lanc [name=categoria]', { index: 1 }); await pg.click('.form-lanc [type=submit]'); await pg.waitForSelector('.form-lanc', { state: 'detached' });
    }
    await pg.waitForSelector('.folha', { state: 'detached' });
    const novas = (await gravadas()).slice(antes);
    t.conferir(JSON.stringify(novas) === JSON.stringify([['Posto Shell', 45.9, 'debito', 'Despesa'], ['Joao Souza', 80, '', 'Receita'], ['Maria da Silva', 50, 'pix', 'Despesa']]), `gravou ${JSON.stringify(novas)}`);
    t.conferir(await pg.evaluate(() => window.__gravacoes.filter(([a, c]) => a === 'deleteDoc' && /^caixa\//.test(c)).length) === 7, 'não limpou a caixa');
    t.conferir(await pg.locator('.cheg-aviso').count() === 0, 'aviso ficou depois de conferir tudo');

    await pg.waitForFunction(() => window.__icone === 0); await pg.waitForTimeout(300);
    t.conferir(await pg.evaluate(() => window.__icone) === 0, 'o número voltou depois de conferir tudo');
    t.conferir(servidor.visto === 0, `servidor ficou com ${servidor.visto}`);

    // as contas a pagar só entram no número se a pessoa ligar em Ajustes, e saem ao desligar
    await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('[data-somar-contas]');
    t.conferir(!await pg.isVisible('[data-quando-avisar]'), 'antecedência à vista com a soma desligada');
    await pg.locator('label:has([data-somar-contas])').click(); await pg.waitForSelector('[data-quando-avisar]');
    await pg.waitForFunction(() => window.__icone > 0);
    await t.semVazar(pg, '.conf', `ajustes ${largura}`); await pg.locator('[data-quando-avisar]').scrollIntoViewIfNeeded(); await t.print(pg, `contas-no-icone-${tema}-${largura}`);
    await pg.locator('label:has([data-somar-contas])').click(); await pg.waitForFunction(() => window.__icone === 0);

    // só a propaganda na caixa: nada na Carteira, e o caminho para vê-la é a tela Notificações
    await pg.evaluate(() => { location.hash = '#/notificacoes'; }); await pg.waitForSelector('.cheg-tela [data-barradas]');
    await t.semVazar(pg, '.cheg-tela', `tela com barradas ${largura}`); await t.print(pg, `notificacoes-barradas-${tema}-${largura}`, true);
    await pg.click('[data-barradas]'); await pg.click('.folha [data-ignorar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    t.conferir(await pg.locator('[data-barradas]').count() === 0, 'a barrada apagada continua');

    // dúvida e banco sem conta não têm Lançar; sem conta, só salva depois de escolher
    caixa = []; por('PagBank | Novidade | R$ 50,00 esperando por você', 30); por('PagBank | Compra aprovada | Compra no crédito de R$ 30,00 aprovada em PADARIA SOL', 31);
    por('PagBank | 🚨 Não perca seu cashback! | Ainda dá tempo de atingir seu desafio mensal de R$ 2.310,00 em vendas, cadastrar sua chave Pix e ganhar R$ 10,00 de cashback exclusivo.', 32);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio');
    await pg.clock.fastForward(21000); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pg.waitForSelector('.cheg-aviso');
    t.conferir(/2 movimentos/.test(await t.texto(pg, '.cheg-aviso')), 'a propaganda do PagBank entrou na conta');
    await pg.click('[data-chegadas]'); await pg.waitForSelector('.cheg'); await pg.waitForTimeout(400);
    t.conferir(await pg.locator('[data-lancar]').count() === 0, 'dúvida com Lançar');
    await t.semVazar(pg, '.folha', `dúvida ${largura}`); await t.print(pg, `notificacoes-duvida-${tema}-${largura}`);
    await pg.locator('.cheg', { hasText: 'Padaria Sol' }).locator('[data-editar]').click(); await pg.waitForSelector('.form-lanc');
    t.conferir(await pg.$eval('.form-lanc', (f) => f.elements.contaId.value === '' && !f.elements.contaId.closest('.campo').hidden), 'veio uma conta escolhida');
    const antesDela = (await gravadas()).length;
    await pg.click('.form-lanc [type=submit]'); await pg.waitForFunction(() => /Escolha a conta/.test(document.querySelector('#avisos')?.textContent));
    t.conferir((await gravadas()).length === antesDela, 'salvou sem conta');
    await t.print(pg, `sem-conta-${tema}-${largura}`);
    await pg.selectOption('.form-lanc [name=contaId]', { index: 1 }); await pg.click('.form-lanc [type=submit]');
    // o crédito dito pelo banco não tem cartão cadastrado: avisa uma vez e, se a pessoa insiste, salva sem inventar
    await pg.waitForFunction(() => /toque em Salvar de novo/.test(document.querySelector('#avisos')?.textContent)); t.conferir((await gravadas()).length === antesDela, 'salvou sem dizer como pagou');
    await pg.click('.form-lanc [type=submit]');
    await pg.waitForFunction((n) => window.__gravacoes.filter(([, c]) => /despesas/.test(c)).length > n, antesDela);

    // volta para o que ainda falta conferir
    await pg.waitForSelector('.cheg [data-editar]'); await t.fecharFolha(pg);
    proibido = true;
    await pg.evaluate(() => { location.hash = '#/notificacoes'; }); await pg.waitForSelector('[data-testar]');
    await pg.evaluate(() => { console.warn = () => {}; });
    await pg.click('[data-testar]'); await pg.waitForFunction(() => /permissão/.test(document.querySelector('[data-resultado]').textContent));
    // trocar e desligar só depois de confirmar
    const chave = () => pg.evaluate(() => window.__gravacoes.filter(([, , d]) => d && 'caixaNotificacoes' in d).length);
    const antesDaTroca = await chave();
    await pg.click('[data-endereco]'); await pg.waitForTimeout(400); await t.semVazar(pg, '.folha', `endereço ${largura}`); await t.print(pg, `endereco-${tema}-${largura}`); await pg.click('[data-trocar]'); await pg.waitForSelector('[data-sim]'); await pg.waitForTimeout(400);
    await t.semVazar(pg, '.folha', `trocar ${largura}`); await t.print(pg, `trocar-${tema}-${largura}`);
    await pg.click('.folha__acoes [data-folha-voltar]'); await pg.waitForSelector('[data-desligar]'); await t.fecharFolha(pg);
    t.conferir(await chave() === antesDaTroca, 'trocou sem confirmar');
    await pg.click('[data-endereco]'); await pg.click('[data-trocar]'); await pg.click('[data-sim]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForSelector('[data-copiar-endereco], [data-numero]:checked');
    t.conferir(await chave() === antesDaTroca + 1, 'confirmou e não trocou');
    await pg.click('[data-endereco]'); await pg.click('[data-desligar]'); await pg.click('[data-sim]'); await pg.waitForSelector('[data-ligar]');
    await ctx.close();
  }
  await t.terminar();
})();
