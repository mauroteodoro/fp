// Lançar falando: a frase inteira vira o formulário preenchido, cada dado no
// seu campo, e é isso que fica gravado. O microfone é falso: "ouve" o texto
// que está em window.__fala.
const { preparar } = require('./comum.cjs');

// IA desligada: quem ouve é o reconhecimento do navegador ou o teclado
const SEM_IA = (ctx) => ctx.addInitScript(() => localStorage.setItem('norte:ia', '0'));

const FRASE = 'Combustível R$25 festa Artefacto no Pix com o Banco Inter nas observações coloque que o pagamento será feito para minha mãe';
const MICROFONE = (ctx) => SEM_IA(ctx).then(() => ctx.addInitScript(() => {
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { setTimeout(() => { this.onaudiostart?.(); this.onresult?.({ results: [[{ transcript: window.__falas?.shift() || window.__fala }]] }); this.onend?.(); }, 50); }
    stop() {} abort() {}
  };
}));

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'extrato', rotas: MICROFONE });
    const falar = async (frase) => {
      await pg.evaluate((f) => { window.__fala = f; }, frase);
      await pg.click('[data-voz]'); await pg.waitForSelector('.voz__pronto'); await pg.waitForTimeout(200);
    };
    const campo = (n) => pg.$eval('.form-lanc', (f, nome) => f.elements[nome].value, n);
    await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc');
    await pg.waitForTimeout(400);
    await t.print(pg, `voz-novo-${tema}-${largura}`);
    await falar(FRASE);
    const conta = await pg.$eval('.form-lanc', (f) => f.elements.contaId.selectedOptions?.[0]?.textContent || f.elements.contaId.value);
    const lido = { descricao: await campo('descricao'), observacao: await campo('observacao'), valor: await campo('valor'), categoria: await campo('categoria'), forma: await campo('forma'), conta };
    console.log(JSON.stringify(lido));
    t.conferir(lido.descricao === 'Combustível - Festa Artefacto', `descrição: ${lido.descricao}`);
    t.conferir(lido.observacao === 'Pagar a minha mãe', `observação: ${lido.observacao}`);
    t.conferir(lido.valor === '25,00' && lido.forma === 'pix' && /inter/i.test(lido.conta), `valor, forma ou conta: ${JSON.stringify(lido)}`);
    await t.semVazar(pg, '.form-lanc', `voz ${largura}`);
    await t.print(pg, `voz-${tema}-${largura}`);

    // falar de novo sem observação tira a que foi ditada, mas não a digitada
    await falar('mercado 40 reais no Pix');
    t.conferir(await campo('observacao') === '' && await campo('descricao') === 'Mercado', 'segunda fala ficou com a observação da primeira');
    await pg.fill('[name=observacao]', 'escrita à mão');
    await falar('padaria 12 reais no Pix');
    t.conferir(await campo('observacao') === 'escrita à mão', 'apagou a observação digitada');

    await falar(FRASE);
    await pg.click('.form-lanc [type=submit]'); await pg.click('[data-lancar]'); await pg.waitForTimeout(700);
    const gravado = await pg.evaluate(() => JSON.stringify(window.__gravacoes));
    t.conferir(gravado.includes('Combustível - Festa Artefacto') && gravado.includes('Pagar a minha mãe'), 'não gravou descrição e observação');

    // sem o valor, pergunta e completa com a resposta
    await pg.waitForSelector('.folha', { state: 'detached' });
    await pg.evaluate(() => { window.__falas = ['festa da artefacto', '32 reais no Pix com o Inter']; });
    await pg.click('.barra-telas__novo'); await pg.click('[data-voz]'); await pg.waitForSelector('.voz__pronto'); await pg.waitForTimeout(200);
    t.conferir(await campo('descricao') === 'Festa da Artefacto' && await campo('valor') === '32,00', `em duas falas: ${await campo('descricao')} ${await campo('valor')}`);
    // o X fica à vista mesmo com o formulário rolado, e fecha
    await pg.$eval('.folha', (f) => { f.scrollTop = 500; }); await pg.waitForTimeout(150);
    await t.print(pg, `voz-rolado-${tema}-${largura}`);
    const x = await pg.$eval('.folha [data-fechar]', (b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    t.conferir(x, 'X escondido com o formulário rolado');
    const acima = await pg.$eval('.folha', (f) => { const r = f.getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + 6).closest('.folha__topo'); });
    t.conferir(acima, 'o formulário aparece por cima do título');
    await pg.click('.folha [data-fechar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    await t.print(pg, `voz-tela-${tema}-${largura}`);
    await ctx.close();
  }

  // iPhone com o app instalado: sem microfone próprio, o campo do ditado pergunta e continua aberto
  const { pg } = await t.abrir({ tela: 'extrato', rotas: (ctx) => SEM_IA(ctx).then(() => ctx.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; })) });
  await pg.click('.barra-telas__novo'); await pg.click('[data-voz]'); await pg.waitForSelector('[data-voz-texto]');
  t.conferir(await pg.evaluate(() => document.activeElement?.matches('[data-voz-texto]')), 'campo do ditado sem foco');
  await pg.fill('[data-voz-texto]', 'festa da artefacto'); await pg.press('[data-voz-texto]', 'Enter');
  t.conferir(/Quanto foi/.test(await t.texto(pg, '[data-voz-aviso]')), 'não perguntou o valor');
  t.conferir(await pg.evaluate(() => document.activeElement?.matches('[data-voz-texto]')), 'perdeu o foco na pergunta');
  const dentro = await pg.$eval('.voz', (v) => [...v.querySelectorAll('*')].every((e) => e.getBoundingClientRect().right <= v.getBoundingClientRect().right));
  t.conferir(dentro, 'algo passa da borda do quadro de voz');
  await pg.waitForTimeout(400);
  await t.print(pg, 'voz-pergunta-claro-390');
  await pg.fill('[data-voz-texto]', '32 reais'); await pg.click('[data-voz-ok]'); await pg.waitForSelector('.voz__pronto');
  t.conferir(await pg.$eval('.form-lanc', (f) => `${f.elements.descricao.value} ${f.elements.valor.value}`) === 'Festa da artefacto 32,00', 'ditado em duas partes');
  await t.terminar();
})();
