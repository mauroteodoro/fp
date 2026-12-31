// Falar com o assistente e o botão dele em Mais. O microfone é um som gerado na
// página (o colhedor de amostras é o de verdade) e /ouvir é de mentira.
const { preparar } = require('./comum.cjs');

const FRASE = 'hã, quanto quanto eu gastei no mercado este mês, né? E quanto ainda posso gastar até o fim de janeiro, sem ficar no vermelho?';
const pedidos = [];
let resposta = () => ({ json: { texto: FRASE } });
const ROTAS = async (ctx) => {
  await ctx.route('**/ouvir', (r) => { pedidos.push({ corpo: r.request().postData(), conta: r.request().headers().authorization }); return r.fulfill(resposta()); });
  await ctx.route('**/ia', (r) => r.fulfill({ status: 502, json: { erro: 'ia' } }));
  await ctx.addInitScript(() => {
    window.__mic = { volume: 0.2, abertos: 0, parados: 0 };
    window.__tela = 0; // quantas travas de tela acesa estão valendo
    Object.defineProperty(navigator, 'wakeLock', { value: { async request() { window.__tela += 1; return { async release() { window.__tela -= 1; } }; } } });
    navigator.mediaDevices.getUserMedia = async () => {
      if (window.__mic.nega) throw new DOMException('não', 'NotAllowedError');
      const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(), d = c.createMediaStreamDestination();
      g.gain.value = window.__mic.volume; o.connect(g).connect(d); o.start();
      window.__mic.abertos += 1;
      d.stream.getTracks().forEach((t) => { const p = t.stop.bind(t); t.stop = () => { window.__mic.parados += 1; p(); }; });
      return d.stream;
    };
  });
};

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 640], ['claro', 1366, 768]]) {
    pedidos.length = 0;
    const { pg, ctx } = await t.abrir({ tema, largura, altura, rotas: ROTAS, ignorar: /status of (429|502)/ });
    // no computador, o Assistente fica no menu do lado
    const abrirAssistente = async () => { if (largura >= 1024) return pg.click('.barra-telas [data-assistente]'); await pg.click('.barra-telas [data-mais]'); return pg.click('[data-assistente-mais]'); };
    const valor = () => pg.inputValue('.as-caixa textarea');
    const parado = async () => { await pg.waitForSelector('.as-voz', { state: 'hidden' }); };
    const falar = async (ms = 1200) => { await pg.click('[data-falar-aqui]'); await pg.waitForSelector('[data-voz-pronto]'); await pg.waitForTimeout(ms); };

    if (largura >= 1024) await pg.click('.barra-telas [data-assistente]'); // no computador, o Assistente fica no menu do lado
    else {
      await pg.click('.barra-telas [data-mais]'); await pg.waitForSelector('.mais');
      await pg.waitForTimeout(500); // a folha entra deslizando
      const m = await pg.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        const ia = r('.mais__ia'), grade = r('.mais'), ic = r('.mais__ia-ic'), nome = r('.mais__ia > span:last-child');
        const outros = [...document.querySelectorAll('.mais__grupo .mais__item')].map((e) => e.getBoundingClientRect().bottom);
        return { aoLado: Math.abs(ia.right - grade.right) < 1 && ia.width > grade.width * 0.4, embaixo: ia.top >= Math.max(...outros) - 1, desvio: Math.abs((ic.left + nome.right) / 2 - (ia.left + ia.right) / 2) };
      });
      t.conferir(m.aoLado && m.embaixo && m.desvio < 1, `Assistente em Mais: ${JSON.stringify(m)}`);
      await t.semVazar(pg, '.mais__item', `mais ${largura}`);
      const cortados = await pg.$$eval('.mais__item', (l) => l.filter((e) => e.scrollWidth > e.clientWidth && !e.matches('.mais__ia')).map((e) => e.textContent.trim()));
      t.conferir(!cortados.length, `nome cortado em Mais: ${cortados}`);
      await pg.waitForTimeout(900); await t.print(pg, `mais-${tema}-${largura}`);
      await pg.waitForTimeout(700);
      await pg.click('[data-assistente-mais]');
    }
    await pg.waitForSelector('.as-caixa');
    await pg.waitForTimeout(400);
    // no computador a conversa vazia começa com o campo no meio da tela (computador.cjs confere)
    if (largura < 1024) t.conferir(await pg.evaluate(() => innerHeight - document.querySelector('.as-caixa').getBoundingClientRect().bottom < 40), 'a caixa não está presa embaixo');
    await t.print(pg, `conversa-${tema}-${largura}`);

    await falar(2300);
    t.conferir(await pg.evaluate(() => window.__tela) === 1, 'a tela pode apagar enquanto a pessoa fala');
    t.conferir(!/não fica guardado/.test(await t.texto(pg, '.as-voz')), 'o aviso saiu da tela do microfone (fica nos Termos e em Ajustes)');
    t.conferir(/0:0[12]/.test(await t.texto(pg, '.as-voz__tempo')), 'o tempo não anda');
    t.conferir(await pg.$eval('.as-voz__barras i:last-child', (e) => Number(e.style.transform.match(/[\d.]+/)?.[0]) > 0.3), 'as barras não seguem a voz');
    await t.semVazar(pg, '.as', `falando ${largura}`); await t.print(pg, `falando-${tema}-${largura}`);
    await pg.click('[data-voz-pronto]'); await parado();
    const wav = Buffer.from(pedidos[0].corpo, 'base64');
    const seg = (wav.length - 44) / 32000;
    t.conferir(wav.toString('latin1', 0, 4) === 'RIFF' && seg > 1.5 && seg < 4 && pedidos[0].conta === 'Bearer token-falso', `áudio: ${seg} s`);
    t.conferir((await valor()).startsWith('Quanto eu gastei no mercado este mês? E quanto'), `texto: ${await valor()}`);
    t.conferir(await pg.locator('.as-fala--voce').count() === 0, 'enviou sem a pessoa conferir');
    t.conferir(await pg.evaluate(() => window.__mic.abertos === window.__mic.parados), 'o microfone ficou ligado');
    t.conferir(await pg.evaluate(() => window.__tela) === 0, 'a tela ficou presa acesa');
    await t.semVazar(pg, '.as', `texto falado ${largura}`); await t.print(pg, `conferir-${tema}-${largura}`);

    // falar de novo completa; descartar não muda nada
    await falar(); await pg.click('[data-voz-cancelar]'); await parado();
    t.conferir(pedidos.length === 1, 'descartou e mandou mesmo assim');
    await pg.fill('.as-caixa textarea', 'Oi.');
    resposta = () => ({ status: 502, json: { erro: 'ia' } });
    await falar(); await pg.click('[data-voz-pronto]'); await pg.waitForSelector('[data-voz-denovo]');
    await t.semVazar(pg, '.as', `voz falhou ${largura}`); await t.print(pg, `falhou-${tema}-${largura}`);
    resposta = () => ({ json: { texto: 'Quanto gastei este mês?' } });
    await pg.click('[data-voz-denovo]'); await parado();
    t.conferir(await valor() === 'Oi. Quanto gastei este mês?', `completou: ${await valor()}`);
    t.conferir(pedidos[1].corpo === pedidos[2].corpo, 'perdeu a fala ao tentar de novo');
    await pg.click('.as-enviar'); await pg.waitForTimeout(400);
    t.conferir(/você gastou R\$/.test(await t.texto(pg, '.as-falas')) && await valor() === '', 'não enviou');

    // silêncio, permissão negada, cota e fechar no meio
    await pg.evaluate(() => { window.__mic.volume = 0; });
    await falar(); await pg.click('[data-voz-pronto]'); await parado();
    t.conferir(pedidos.length === 3 && /Não ouvi nada/.test(await t.texto(pg, '#avisos')), 'silêncio foi para a IA');
    await pg.evaluate(() => { window.__mic.nega = true; });
    await pg.click('[data-falar-aqui]'); await pg.waitForTimeout(300);
    t.conferir(/não foi liberado/.test(await t.texto(pg, '#avisos')) && await pg.evaluate(() => document.activeElement.name === 'pergunta'), 'permissão negada sem saída');
    await pg.evaluate(() => { window.__mic.nega = false; window.__mic.volume = 0.2; });
    await falar(); await t.fecharFolha(pg);
    t.conferir(await pg.evaluate(() => window.__mic.abertos === window.__mic.parados) && pedidos.length === 3, 'fechou a conversa com o microfone ligado');
    await abrirAssistente(); await pg.waitForSelector('.as-caixa');
    resposta = () => ({ status: 429, json: { erro: 'cota' } });
    await falar(); await pg.click('[data-voz-pronto]'); await parado();
    t.conferir(/volta às 21h/.test(await t.texto(pg, '#avisos')), 'não diz quando a voz volta');
    resposta = () => ({ json: { texto: FRASE } });
    await ctx.close();
  }
  await t.terminar();
})();
