// Lançar falando pela mesma via do assistente: grava, /ouvir devolve o texto e o
// formulário sai preenchido. O microfone é um som gerado; /ouvir e /lancar são de mentira.
const { preparar } = require('./comum.cjs');

const NOTEBOOK = 'Notebook Lenovo IdeaPad 3 Slim 4.299,90 em 10 parcelas no cartão de crédito do Itaú comprado no dia 20 de dezembro de 2026 e coloque nas observações Mercado Livre.';
const FUTURA = 'Geladeira Electrolux R$ 4.000 em 10 parcelas no cartão de crédito do Itaú, dia 1º de janeiro de 2027';
const ENROLADA = 'aquela geladeira que eu vi brastempi duas portas quatro mil reais no pix';
const ouvidos = [], lapidados = [];
let falas = [], ouvir = null, lapidar = () => ({ json: {} });
const ROTAS = async (ctx) => {
  await ctx.route('**/ouvir**', (r) => { ouvidos.push(r.request().url()); return r.fulfill(ouvir ? ouvir() : { json: { texto: falas.shift() } }); });
  await ctx.route('**/lancar', async (r) => { lapidados.push(r.request().postDataJSON().texto); await new Promise((ok) => { setTimeout(ok, 400); }); return r.fulfill(lapidar()); });
  await ctx.addInitScript(() => {
    window.__mic = { abertos: 0, parados: 0 };
    navigator.mediaDevices.getUserMedia = async () => {
      if (window.__mic.nega) throw new DOMException('não', 'NotAllowedError');
      const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(), d = c.createMediaStreamDestination();
      g.gain.value = 0.2; o.connect(g).connect(d); o.start();
      window.__mic.abertos += 1;
      d.stream.getTracks().forEach((t) => { const p = t.stop.bind(t); t.stop = () => { window.__mic.parados += 1; p(); }; });
      return d.stream;
    };
  });
};

(async () => {
  const t = await preparar(process.argv[2]);
  const comCartao = t.falso.replace("reservaPessoal: { valor: 400 },", "$& cartoes: [{ id: 'ci', tipo: 'credito', contaId: 'conta_1', final: '1111', bandeira: 'master', fechamento: 3, vencimento: 10, limite: 9000 }],");
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 640]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, altura, tela: 'extrato', rotas: ROTAS, dados: comCartao, ignorar: /status of (429|502)/ });
    const campo = (n) => pg.$eval('.form-lanc', (f, nome) => f.elements[nome]?.value, n);
    const pronto = async () => { await pg.waitForSelector('[data-voz-pronto]'); await pg.waitForTimeout(700); await pg.click('[data-voz-pronto]'); };
    const falar = async (frase) => { falas = [].concat(frase); await pg.click('[data-voz]'); await pronto(); };
    const preenchido = async () => { await pg.waitForSelector('.voz__pronto'); await pg.waitForTimeout(150); };

    falas = [NOTEBOOK];
    await pg.click('.barra-telas__novo'); await pg.click('[data-voz]'); await pg.waitForSelector('[data-voz-pronto]'); await pg.waitForTimeout(500);
    t.conferir(/Electrolux/.test(await t.texto(pg, '[data-voz-aviso]')), 'exemplo antigo');
    await t.semVazar(pg, '.form-lanc', `gravando ${largura}`); await t.print(pg, `ia-gravando-${tema}`);
    await pg.click('[data-voz-pronto]'); await preenchido();
    t.conferir(/para=lancamento/.test(ouvidos.at(-1)), 'não avisou que é lançamento');
    const lido = {};
    for (const n of ['descricao', 'valor', 'parcelas', 'forma', 'dataLancamento', 'observacao', 'categoria', 'subcategoria', 'tipo']) lido[n] = await campo(n);
    console.log(JSON.stringify(lido));
    t.conferir(JSON.stringify(Object.values(lido)) === JSON.stringify(['Notebook Lenovo IdeaPad 3 Slim', '4.299,90', '10', 'credito', '2026-12-20', 'Mercado Livre', 'Compras', 'Eletrônicos', 'A Prazo']), `caso 1: ${JSON.stringify(lido)}`);
    t.conferir(!lapidados.length, 'gastou a IA à toa');
    await t.print(pg, `ia-caso1-${tema}`);

    // data que ainda não chegou: é a da 1ª parcela, e nada fica pago
    await falar(FUTURA); await preenchido();
    t.conferir(await campo('vencimento') === '2027-01-01' && await campo('categoria') === 'Casa' && await campo('subcategoria') === 'Eletrodomésticos', `futura: ${await campo('vencimento')} ${await campo('categoria')}/${await campo('subcategoria')}`);
    await t.print(pg, `ia-futura-${tema}`);
    const n0 = await pg.evaluate(() => window.__gravacoes.length);
    // nada do que foi falado é gravado sem confirmar: nem pela tecla de ir, nem ao tocar em Salvar, nem no X
    const gravadas = () => pg.evaluate((n) => window.__gravacoes.slice(n).filter((x) => x[1].includes('/despesas/')).length, n0);
    await pg.focus('[name=descricao]'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(300);
    t.conferir(await pg.locator('.form-lanc').count() === 1 && !await pg.locator('[data-lancar]').count(), 'a tecla de ir lançou');
    await pg.click('.form-lanc [type=submit]'); await pg.waitForSelector('[data-lancar]'); await pg.waitForTimeout(300);
    const resumo = await t.texto(pg, '.folha');
    t.conferir(/4\.000,00/.test(resumo) && /Geladeira Electrolux/.test(resumo) && /10 de R\$\s?400,00/.test(resumo) && /01\/01\/2027/.test(resumo) && /Eletrodomésticos/.test(resumo), `resumo: ${resumo}`);
    await t.semVazar(pg, '.folha', `confirmar ${largura}`); await t.print(pg, `ia-confirmar-${tema}`);
    await pg.click('[data-corrigir]'); await pg.waitForSelector('.form-lanc');
    t.conferir(await campo('descricao') === 'Geladeira Electrolux', 'voltar perdeu o que foi falado');
    await pg.click('.form-lanc [type=submit]'); await pg.waitForSelector('[data-lancar]'); await pg.waitForTimeout(300);
    await pg.click('.folha [data-fechar]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(700);
    t.conferir(!await gravadas() && /Nada foi lançado/.test(await t.texto(pg, 'body')), 'fechar no X lançou ou não avisou');
    await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc'); await pg.waitForTimeout(400);
    await falar(FUTURA); await preenchido();
    await pg.click('.form-lanc [type=submit]'); await pg.click('[data-lancar]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(500);
    const docs = await pg.evaluate((n) => window.__gravacoes.slice(n).filter((x) => x[1].includes('/despesas/')).map((x) => x[2]), n0);
    t.conferir(docs.length === 10 && docs.every((d) => !d.pago) && docs[0].vencimento === '01/01/2027' && docs[9].vencimento === '01/10/2027', `parcelas: ${docs.length} ${docs.map((d) => d.vencimento)}`);

    // com cartão cadastrado: compra de hoje vai para a fatura; com a 1ª parcela dita, vale a data dita
    await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc'); await pg.waitForTimeout(400);
    await falar('sofá 900 reais em 3 vezes no cartão do Itaú'); await preenchido();
    t.conferir(await campo('vencimento') === '2027-01-10' && /Entra na fatura/.test(await t.texto(pg, '[data-fatura]')), `fatura: ${await campo('vencimento')}`);
    await falar(FUTURA); await preenchido();
    t.conferir(await campo('cartaoId') === 'ci' && await campo('vencimento') === '2027-01-01' && /1ª parcela em 01\/01\/2027/.test(await t.texto(pg, '[data-fatura]')), `1ª parcela: ${await campo('vencimento')}`);
    await pg.fill('[name=dataLancamento]', '2026-12-21'); await pg.dispatchEvent('[name=dataLancamento]', 'change');
    t.conferir(await campo('vencimento') === '2027-01-10', `mudou a data à mão: ${await campo('vencimento')}`);
    await t.fecharFolha(pg);

    // enrolada: preenche na hora e a IA arruma depois, sem mexer no que a pessoa mudou
    lapidar = () => ({ json: { descricao: 'Geladeira Brastemp duas portas', observacao: '', categoria: '', subcategoria: '' } });
    await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc'); await pg.waitForTimeout(400);
    await falar(ENROLADA); await preenchido();
    await pg.waitForFunction(() => /Confira/.test(document.querySelector('.voz__pronto')?.textContent));
    t.conferir(await campo('descricao') === 'Geladeira Brastemp duas portas' && await campo('valor') === '4.000,00', `enrolada: ${await campo('descricao')}`);
    await falar(ENROLADA); await preenchido();
    await pg.fill('[name=descricao]', 'Do meu jeito'); await pg.waitForTimeout(700);
    t.conferir(await campo('descricao') === 'Do meu jeito', 'a IA passou por cima da pessoa');
    lapidar = () => ({ status: 502, json: { erro: 'ia' } });
    await falar(ENROLADA); await preenchido(); await pg.waitForTimeout(700);
    t.conferir(/Confira/.test(await t.texto(pg, '.voz__pronto')), 'IA fora do ar deixou a pessoa esperando');

    // faltou o valor: pergunta e já ouve a resposta
    await t.fecharFolha(pg); await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc'); await pg.waitForTimeout(400);
    falas = ['festa da artefacto', '32 reais no Pix'];
    await pg.click('[data-voz]'); await pronto(); await pg.waitForSelector('.voz__pergunta'); await t.print(pg, `ia-pergunta-${tema}`); await pronto(); await preenchido();
    t.conferir(await campo('valor') === '32,00', `duas falas: ${await campo('valor')}`);

    // reserva: pelo teclado, sem permissão, sem cota e sem internet
    await pg.click('[data-voz]'); await pg.waitForSelector('[data-voz-pronto]'); await pg.click('[data-voz-teclado]'); await pg.waitForSelector('[data-voz-texto]');
    await pg.fill('[data-voz-texto]', 'mercado 40 reais no Pix'); await pg.click('[data-voz-ok]'); await preenchido();
    t.conferir(await campo('valor') === '40,00' && await campo('tipo') === 'À Vista', 'teclado ou parcelas da fala anterior');
    await pg.evaluate(() => { window.__mic.nega = true; });
    await pg.click('[data-voz]'); await pg.waitForSelector('[data-voz-texto]');
    t.conferir(/não foi liberado/.test(await t.texto(pg, '[data-voz-aviso]')), 'permissão negada sem saída');
    await t.semVazar(pg, '.form-lanc', `sem permissão ${largura}`); await t.print(pg, `ia-negado-${tema}`);
    await pg.evaluate(() => { window.__mic.nega = false; delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
    const antes = ouvidos.length;
    await ctx.setOffline(true);
    await t.fecharFolha(pg); await pg.click('.barra-telas__novo'); await pg.click('[data-voz]'); await pg.waitForSelector('[data-voz-texto]');
    t.conferir(ouvidos.length === antes, 'tentou gravar sem internet');
    await pg.fill('[data-voz-texto]', 'padaria 12 reais no Pix'); await pg.click('[data-voz-ok]'); await preenchido();
    t.conferir(await campo('descricao') === 'Padaria', 'sem internet não preencheu');
    await ctx.setOffline(false);
    ouvir = () => ({ status: 429, json: { erro: 'cota' } });
    await pg.click('[data-voz]'); await pronto(); await pg.waitForSelector('[data-voz-texto]');
    t.conferir(/A IA de hoje acabou para todos e volta às/.test(await t.texto(pg, '[data-voz-aviso]')), 'sem cota sem explicação');
    ouvir = null;
    t.conferir(await pg.evaluate(() => window.__mic.abertos === window.__mic.parados), 'o microfone ficou ligado');
    lapidados.length = 0;
    await ctx.close();
  }
  await t.terminar();
})();
