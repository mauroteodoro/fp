// Lançar falando: a frase inteira vira o formulário preenchido, cada dado no
// seu campo, e é isso que fica gravado. O microfone é falso: "ouve" o texto
// que está em window.__fala.
const { preparar } = require('./comum.cjs');

const FRASE = 'Combustível R$25 festa Artefacto no Pix com o Banco Inter nas observações coloque que o pagamento será feito para minha mãe';
const MICROFONE = (ctx) => ctx.addInitScript(() => {
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { setTimeout(() => { this.onaudiostart?.(); this.onresult?.({ results: [[{ transcript: window.__fala }]] }); this.onend?.(); }, 50); }
    stop() {} abort() {}
  };
});

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'extrato', rotas: MICROFONE });
    const falar = async (frase) => {
      await pg.evaluate((f) => { window.__fala = f; }, frase);
      await pg.click('[data-voz]'); await pg.waitForSelector('.voz__pronto'); await pg.waitForTimeout(200);
    };
    const campo = (n) => pg.$eval('.form-lanc', (f, nome) => f.elements[nome].value, n);
    await pg.click('[data-novo]'); await pg.waitForSelector('.form-lanc');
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
    await pg.click('.form-lanc [type=submit]'); await pg.waitForTimeout(700);
    const gravado = await pg.evaluate(() => JSON.stringify(window.__gravacoes));
    t.conferir(gravado.includes('Combustível - Festa Artefacto') && gravado.includes('Pagar a minha mãe'), 'não gravou descrição e observação');
    await ctx.close();
  }
  await t.terminar();
})();
