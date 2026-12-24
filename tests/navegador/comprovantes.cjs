// Adicionar comprovante: seletor que sobrevive a redesenho, toque com o dedo
// escorregando, envio lento, troca de lançamento no meio do envio e erros.
// Firebase falso; data fixa: 21/12/2026.
// Uso: node tests/navegador/comprovantes.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, fecharFolha, print, terminar, falso } = t;
  // o envio espera window.__soltar() quando window.__segurar está ligado
  const marca = 'export async function uploadString(r, dataUrl) {';
  conferir(falso.includes(marca), 'os dados falsos mudaram');
  const dados = falso.replace(marca, `${marca}\n  if (window.__segurar) await new Promise((ok) => { window.__soltar = ok; });`);
  const espera = (pg, ms = 350) => pg.waitForTimeout(ms);
  const soltar = (pg) => pg.evaluate(() => { window.__segurar = false; window.__soltar(); });
  const segurar = (pg) => pg.evaluate(() => { window.__segurar = true; });
  const fotos = (pg) => pg.locator('.folha .comp__ver').count();
  const girando = (pg) => pg.locator('.folha .comp--enviando').count();
  const gravados = (pg) => pg.evaluate(() => window.__gravacoes.filter((g) => g[2]?.anexos?.length).map((g) => [String(g[2].id), g[2].anexos.length]));

  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, tela: 'extrato', dados });
    const foto = await pg.screenshot();
    const arq = (name, mimeType = 'image/png', buffer = foto) => ({ name, mimeType, buffer });
    const tocar = async () => { const [s] = await Promise.all([pg.waitForEvent('filechooser'), pg.tap('.folha [data-adicionar-anexo]')]); return s; };
    const ids = await pg.$$eval('[data-abrir]', (els) => [...new Set(els.map((e) => e.dataset.abrir))]);
    conferir(ids.length > 1, `${n}: faltam lançamentos`);
    const abrirItem = async (id) => { await pg.click(`[data-abrir="${id}"]`); await pg.waitForSelector('.folha [data-adicionar-anexo]'); await espera(pg); };

    // --- detalhe: a galeria é refeita com o seletor aberto e a foto chega assim mesmo
    await abrirItem(ids[0]);
    await pg.$eval('.folha [data-adicionar-anexo]', (e) => e.scrollIntoView({ block: 'center' }));
    // o dedo escorrega um pouco: o movimento não pode ser cancelado (o iPhone perderia o clique)
    const cancelados = await pg.$eval('.folha [data-adicionar-anexo]', (el) => {
      const r = el.getBoundingClientRect(); const x = r.x + 20, y = r.y + 20;
      const ev = (tipo, dy) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y + dy }); const e = new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [t], changedTouches: [t] }); el.dispatchEvent(e); return e.defaultPrevented; };
      return [4, -4].map((dy) => { ev('touchstart', 0); const c = ev('touchmove', dy); ev('touchend', dy); return c; });
    });
    conferir(!cancelados.some(Boolean), `${n}: o toque escorregado foi cancelado`);
    // abre ao soltar o dedo, mesmo que o clique nunca chegue; rolar a lista não abre
    let abertos = 0;
    pg.on('filechooser', () => { abertos++; });
    const arrastar = (dy) => pg.$eval('.folha [data-adicionar-anexo]', (el, d) => {
      const r = el.getBoundingClientRect(); const x = r.x + 20, y = r.y + 20;
      for (const [tipo, m] of [['touchstart', 0], ['touchend', d]]) { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y + m }); el.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [t], changedTouches: [t] })); }
    }, dy);
    await arrastar(6); await espera(pg);
    conferir(abertos === 1, `${n}: sem o clique, abriu ${abertos}`);
    await arrastar(40); await espera(pg);
    conferir(abertos === 1, `${n}: rolar abriu o seletor`);
    await espera(pg, 500);
    // vinte toques seguidos, cancelando o seletor: abre uma vez em cada um
    for (let i = 0; i < 20; i++) { await pg.tap('.folha [data-adicionar-anexo]'); await espera(pg, 60); }
    conferir(abertos === 21, `${n}: 20 toques abriram ${abertos - 1}`);
    await espera(pg, 800);
    await pg.click('.folha [data-adicionar-anexo]'); await espera(pg);
    conferir(abertos === 22, `${n}: o clique do mouse não abriu`);
    const s1 = await tocar();
    await pg.$eval('.folha [data-galeria]', (e) => { e.innerHTML = String(e.innerHTML); });
    await s1.setFiles([arq('a.png'), arq('b.png')]);
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 2);
    conferir(await girando(pg) === 0, `${n}: giro sobrando`);
    conferir(/\(2\)/.test(await texto(pg, '.folha__anexos > span')), `${n}: contagem`);
    await semVazar(pg, '.folha', `${n} detalhe`);
    await print(pg, `${n}-1-detalhe`);
    // a mesma foto de novo
    await (await tocar()).setFiles([arq('a.png')]);
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 3);
    await pg.click('.folha [data-remover-anexo="0"]');
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 2);

    // --- fecha no meio do envio e abre outro: vai para o lançamento certo
    await segurar(pg);
    await (await tocar()).setFiles([arq('c.png')]);
    await pg.waitForFunction(() => window.__soltar);
    conferir(await girando(pg) === 1, `${n}: sem giro no envio`);
    await fecharFolha(pg);
    await abrirItem(ids[1]);
    const antes = await fotos(pg);
    await soltar(pg); await espera(pg, 500);
    const ultimo = (await gravados(pg)).pop();
    conferir(ultimo[0] === ids[0] && ultimo[1] === 3, `${n}: comprovante no lançamento errado (${ultimo}, era ${ids[0]})`);
    conferir(await fotos(pg) === antes, `${n}: o outro lançamento mudou`);
    await fecharFolha(pg);

    // --- lançamento novo: troca de aba durante o envio, sem perder o giro
    await pg.click('[data-novo], [data-novo-global]'); await pg.waitForSelector('.folha form'); await espera(pg);
    await pg.evaluate(() => { window.__soltar = null; }); await segurar(pg);
    await (await tocar()).setFiles([arq('nota.heic.png')]);
    await pg.waitForFunction(() => window.__soltar);
    await pg.click('.folha [data-aba=entrada]'); await espera(pg);
    conferir(await girando(pg) === 1, `${n}: o giro sumiu ao trocar de aba`);
    await soltar(pg);
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 1);
    // imagem que não abre: avisa e o botão continua funcionando
    await (await tocar()).setFiles([arq('ruim.jpg', 'image/jpeg', Buffer.from('nada'))]);
    await pg.waitForFunction(() => /Não deu para abrir essa foto/.test(document.querySelector('#avisos')?.textContent));
    conferir(await girando(pg) === 0, `${n}: giro preso depois do erro`);
    await (await tocar()).setFiles([arq('x.pdf', 'application/pdf', Buffer.from('%PDF-1.4'))]);
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 2);
    // internet parada: desiste, avisa e libera
    await pg.evaluate(() => { window.__soltar = null; }); await segurar(pg);
    await (await tocar()).setFiles([arq('d.png')]);
    await pg.waitForFunction(() => window.__soltar);
    await pg.clock.fastForward(91000);
    await pg.waitForFunction(() => /demorou demais/.test(document.querySelector('#avisos')?.textContent));
    conferir(await girando(pg) === 0, `${n}: giro preso sem internet`);
    await pg.$eval('.folha [data-galeria]', (e) => e.scrollIntoView({ block: 'center' }));
    await print(pg, `${n}-2-novo`);
    await ctx.close();
  }
  await terminar();
})().catch((e) => { console.error(e); process.exit(1); });
