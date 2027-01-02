// Importar extrato: escolher o arquivo, conferir, lançar, ver no Extrato, não repetir e
// desfazer; fatura do cartão; PDF com senha; arquivo que não serve. Firebase falso;
// data fixa: 21/12/2026. Uso: node tests/navegador/importar.cjs <pasta-de-saida> [0 a 3, uma
// tela só, "arquivos" ou "arrumar"]; sem o segundo, faz tudo.
const fs = require('fs');
const path = require('path');
const { preparar } = require('./comum.cjs');

const PASTA = path.join(__dirname, '../motor/importar');
const linha = (d, v, memo, id) => `<STMTTRN><TRNTYPE>OTHER<DTPOSTED>${d}<TRNAMT>${v}<FITID>${id}<MEMO>${memo}</STMTTRN>`;
const OFX = Buffer.from(`OFXHEADER:100\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>0260<ACCTID>123-4</BANKACCTFROM><BANKTRANLIST><DTEND>20261220
${[['20261201', '-32.90', 'Compra no débito - PADARIA SOL', 1], ['20261202', '-187.45', 'Compra no débito - SUPERMERCADO CONFIANCA', 2], ['20261203', '-60.00', 'Transferência enviada pelo Pix - Maria Souza Lima - •••.123.456-•• - ITAÚ', 3],
    ['20261204', '3200.00', 'SALARIO EMPRESA X', 4], ['20261205', '-500.00', 'Transferência enviada pelo Pix - Mauro Teodoro - •••.1 - ITAÚ (0341)', 5], ['20261206', '-142.31', 'Pagamento de boleto efetuado - CPFL PAULISTA', 6],
    ['20261207', '-60.00', 'Transferência enviada pelo Pix - Maria Souza Lima - •••.123.456-•• - ITAÚ', 7], ['20261208', '-300.00', 'Aplicação RDB', 8], ['20261211', '-438.02', 'Compra no débito - SUPERMERCADO BOM DIA', 9],
    ['20261212', '-24.90', 'Compra no débito - UBER *TRIP', 10], ['20261213', '-55.90', 'Pix QR Code - NETFLIX', 11], ['20261215', '-9.90', 'Tarifa mensal', 12], ['20261216', '-89.00', 'Compra no débito - DROGASIL 1234', 13]].map((x) => linha(...x)).join('\n')}
</BANKTRANLIST><LEDGERBAL><BALAMT>1500.25<DTASOF>20261220</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`);
const FATURA = Buffer.from('date,title,amount\n2026-11-05,Magalu - Parcela 2/6,150.00\n2026-11-20,Uber,30.00\n2026-11-23,Spotify,21.90\n2026-11-24,Loja Xpto,45.00\n2026-11-10,Pagamento recebido,-700.00\n');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, textos, semVazar, print } = t;
  const so = process.argv[3];
  const mandar = async (pg, arquivos) => {
    const [escolha] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-escolher]')]);
    await escolha.setFiles(arquivos);
  };
  const escolher = (pg, sel, v) => pg.$eval(sel, (s, x) => { s.value = x; for (const n of ['input', 'change']) s.dispatchEvent(new Event(n, { bubbles: true })); }, v);
  const abrirDobra = (pg, id) => pg.$eval(`[data-dobra=${id}]`, (e) => { e.open = true; });
  const ofx = { name: 'NU_123.ofx', mimeType: 'application/octet-stream', buffer: OFX };

  for (const [tema, largura] of [['claro', 390], ['escuro', 320], ['escuro', 390], ['claro', 1440]].filter((_, i) => !so || so === String(i))) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, altura: largura === 320 ? 568 : largura > 1000 ? 900 : 844, tela: 'extrato' });
    if (largura < 1000) {
      await pg.click('[data-mais]'); await pg.waitForSelector('.mais-fila'); await pg.waitForTimeout(350);
      await semVazar(pg, '.folha', `${n} Mais`); await print(pg, `mais-${n}`);
      await pg.click('.folha [data-ir=importar]');
    } else await pg.click('.barra-telas a[href="#/importar"]');
    await pg.waitForSelector('.importar'); await pg.waitForTimeout(400);
    await semVazar(pg, '.importar', `${n} início`); await print(pg, `1-inicio-${n}`);
    await abrirDobra(pg, 'imp-baixar'); await abrirDobra(pg, 'imp-seguro'); await pg.waitForTimeout(350);
    await escolher(pg, '[name=bancoAjuda]', 'nubank');
    conferir((await textos(pg, '.imp-passos li')).length === 4, `${n}: passos do Nubank`);
    await semVazar(pg, '.importar', `${n} como baixar`); await print(pg, `2-como-baixar-${n}`, true);

    await mandar(pg, ofx);
    await pg.waitForSelector('.imp-conferir'); await pg.waitForTimeout(300);
    conferir(await pg.$eval('[name=conta]', (e) => e.value) === 'conta_2', `${n}: não escolheu o Nubank`);
    conferir(await pg.$eval('[data-propria]', (e) => e.value) === 'conta_1', `${n}: não entendeu que foi para o Itaú`);
    await semVazar(pg, '.importar', `${n} conferir`); await print(pg, `3-conferir-${n}`, true);
    // quem é Maria? uma resposta vale para as duas
    await pg.click('.imp-secao .imp-item:has-text("Maria")'); await pg.waitForSelector('.folha [name=categoria]'); await pg.waitForTimeout(350);
    await semVazar(pg, '.folha', `${n} item`); await print(pg, `4-item-${n}`);
    await escolher(pg, '.folha [name=categoria]', 'Casa'); await escolher(pg, '.folha [name=subcategoria]', 'Limpeza');
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
    conferir(!(await textos(pg, '.imp-secao h2')).includes('Que gasto é este?'), `${n}: ainda pergunta da Maria`);
    for (const d of ['imp-lancar', 'imp-ja', 'imp-fora']) await abrirDobra(pg, d);
    await pg.waitForTimeout(350);
    const total = await texto(pg, '[data-dobra=imp-lancar] .dobra__resumo');
    conferir(total === '11', `${n}: ia lançar ${total}`); // 13, menos o supermercado já lançado e o guardado (o Nubank dele não tem cofrinho)
    conferir((await texto(pg, '[data-dobra=imp-ja]')).includes('Supermercado'), `${n}: não achou o supermercado já lançado`);
    await semVazar(pg, '.importar', `${n} listas`); await print(pg, `5-listas-${n}`, true);
    await pg.click('[data-lancar]'); await pg.waitForSelector('[data-ver]'); await pg.waitForTimeout(300);
    await semVazar(pg, '.importar', `${n} pronto`); await print(pg, `6-pronto-${n}`);
    const saldo = await pg.evaluate(() => { const g = new Map(); for (const [, c, d] of window.__gravacoes) if (d?.transacaoId || d?.contaId) g.set(String(c), d); return [...g.values()].filter((d) => d.importado && !d.importado.ajuste && !d.importado.par).map((d) => [d.descricao, d.categoria, d.subcategoria, d.pago]); });
    conferir(saldo.length === 11 && saldo.every((d) => d[3]), `${n}: gravou ${saldo.length}`);
    for (const x of ['Padaria Sol|Alimentação|Padaria', 'CPFL|Moradia|Energia', 'Uber|Transporte|Aplicativo', 'Netflix|Assinaturas|Streaming', 'Drogasil|Saúde|Farmácia', 'Maria Souza Lima|Casa|Limpeza']) conferir(saldo.some((d) => d.slice(0, 3).join('|') === x), `${n}: faltou ${x} em ${JSON.stringify(saldo)}`);
    await pg.click('[data-ver]'); await pg.waitForSelector('.extrato--mes'); await pg.waitForTimeout(500);
    conferir((await texto(pg, '[data-lista]')).includes('Padaria Sol'), `${n}: não apareceu no Extrato`);
    await semVazar(pg, '.extrato', `${n} extrato`); await print(pg, `7-extrato-${n}`);
    // de novo: nada repete; e desfaz
    await pg.click('.extrato__acoes a[href="#/importar"]'); await pg.waitForSelector('[data-escolher]');
    await mandar(pg, ofx); await pg.waitForSelector('.imp-conferir');
    conferir(await texto(pg, '[data-lancar]') === 'Nada para lançar', `${n}: repetiria: ${await texto(pg, '[data-lancar]')}`);
    await pg.click('[data-cancelar]'); await pg.waitForSelector('[data-dobra=imp-antes]'); await abrirDobra(pg, 'imp-antes'); await pg.waitForTimeout(350);
    await semVazar(pg, '.importar', `${n} anteriores`); await print(pg, `8-anteriores-${n}`, true);
    await pg.click('[data-desfazer]'); await pg.click('[data-desfazer]'); await pg.waitForSelector('[data-dobra=imp-antes]', { state: 'detached' });
    await pg.evaluate(() => { location.hash = '#/extrato'; }); await pg.waitForSelector('.extrato--mes'); await pg.waitForTimeout(200);
    conferir(!(await texto(pg, '[data-lista]')).includes('Padaria Sol'), `${n}: desfazer não tirou`);
    await ctx.close();
  }

  if (!so || so === 'arquivos') { // fatura sem cartão no Vard: cadastra ali mesmo; e PDF com senha, com o mesmo arquivo lido de verdade pela pdf.js
    const { ctx, pg } = await abrir({ tela: 'importar' });
    await pg.waitForSelector('[data-escolher]');
    await mandar(pg, { name: 'Nubank_2027-01-10.csv', mimeType: 'text/csv', buffer: FATURA });
    await pg.waitForSelector('[data-novo-cartao]'); await print(pg, 'fatura-1-sem-cartao');
    await pg.click('[data-novo-cartao]'); await pg.waitForSelector('.folha [name=final]');
    await pg.fill('.folha [name=final]', '9876'); await escolher(pg, '.folha [name=fechamento]', '3'); await escolher(pg, '.folha [name=vencimento]', '10');
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForSelector('[name=vencimento]');
    conferir(await pg.$eval('[name=vencimento]', (e) => e.value) === '2027-01-10', 'vencimento da fatura');
    conferir(!(await pg.$eval('[name=paga]', (e) => e.checked)), 'fatura futura marcada como paga');
    await abrirDobra(pg, 'imp-lancar'); await pg.waitForTimeout(300); await print(pg, 'fatura-2-conferir', true); await semVazar(pg, '.importar', 'fatura');
    await pg.click('[data-lancar]'); await pg.waitForSelector('[data-ver]');
    const docs = await pg.evaluate(() => window.__gravacoes.map((g) => g[2]).filter((d) => d?.importado).map((d) => [d.descricao, d.parcelaAtual || 1, d.vencimento, d.pago, d.forma]));
    conferir(docs.length === 8 && docs.every((d) => d[4] === 'credito' && !d[3]), `fatura gravou ${JSON.stringify(docs)}`);
    conferir(docs.some((d) => d.slice(0, 3).join() === 'Magazine Luiza,6,10/05/2027'), `faltou a última parcela em ${JSON.stringify(docs)}`);
    await pg.click('[data-ver]'); await pg.waitForSelector('.extrato--mes'); await pg.waitForTimeout(400); await print(pg, 'fatura-3-extrato');

    const pdf = path.join(PASTA, 'fatura-com-senha.pdf');
    await pg.evaluate(() => { location.hash = '#/importar'; }); await pg.waitForSelector('[data-escolher]');
    await mandar(pg, pdf); await pg.waitForSelector('[data-senha]'); await print(pg, 'pdf-1-senha');
    await pg.fill('[name=senha]', '99999'); await pg.click('[data-senha] [type=submit]'); await pg.waitForSelector('[data-senha] .imp-aviso');
    await pg.fill('[name=senha]', '12345'); await pg.click('[data-senha] [type=submit]'); await pg.waitForSelector('.imp-conferir');
    conferir((await texto(pg, '.imp-doc')).includes('Fatura Nubank'), 'PDF: não disse que é fatura do Nubank');
    conferir(await pg.$eval('[name=paga]', (e) => e.checked), 'PDF: fatura vencida devia vir como paga');
    conferir(!(await pg.$('.imp-aviso')), 'PDF: avisou de diferença sem ter');
    await abrirDobra(pg, 'imp-lancar'); await pg.waitForTimeout(300); await print(pg, 'pdf-2-conferir', true);
    conferir((await texto(pg, '[data-dobra=imp-lancar] .dobra__resumo')) === '2', 'PDF: devia ter 2 compras');
    await pg.click('[data-cancelar]');

    // conta que ainda não existe, dois arquivos de uma vez, e um que não serve
    await mandar(pg, [{ name: 'extrato.csv', mimeType: 'text/csv', buffer: Buffer.from('Banco do Brasil\nData;Histórico;Valor\n03/12/2026;PIX ENVIADO PADARIA SOL;-15,00\n') }, { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([255, 216, 255, 0, 0]) }, { name: 'santander.xlsx', mimeType: 'application/octet-stream', buffer: fs.readFileSync(path.join(PASTA, 'santander.xlsx')) }]);
    await pg.waitForSelector('.imp-conferir');
    conferir((await texto(pg, '#avisos')).includes('foto.jpg'), 'não avisou do arquivo ruim');
    conferir(await pg.$eval('[name=conta]', (e) => e.value) === 'nova', 'não ofereceu criar a conta do BB');
    await print(pg, 'conta-nova');
    await pg.click('[data-lancar]'); await pg.waitForFunction(() => document.querySelector('.imp-doc')?.textContent.includes('Santander'));
    await pg.click('[data-lancar]'); await pg.waitForSelector('[data-ver]');
    const contas = await pg.evaluate(() => window.__gravacoes.filter((g) => String(g[1]).includes('contas') || g[2]?.banco).map((g) => g[2]?.nome));
    conferir(contas.includes('Banco do Brasil') && contas.includes('Santander'), `contas criadas: ${contas}`);
    await pg.click('[data-outro]'); await pg.waitForSelector('[data-escolher]');
    await mandar(pg, { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('lista de compras: pão, leite') });
    await pg.waitForSelector('.imp-abre .imp-aviso'); await print(pg, 'erro');
    await ctx.close();
  }

  // dois bancos com a mesma transferência; o que já tinha entrado errado; e o ano na Análise
  if (!so || so === 'arrumar') for (const [tema, largura] of [['claro', 390], ['escuro', 320], ['claro', 1440]]) {
    const n = `arrumar ${tema}-${largura}`;
    const alt = largura === 320 ? 568 : largura > 1000 ? 900 : 844;
    { // como ficou em quem já tinha importado: em dobro e quase tudo em Outros
      const im = (id, contaId, v, texto) => ({ id, transacaoId: id, natureza: v < 0 ? 'Despesa' : 'Receita', tipo: v < 0 ? 'À Vista' : 'Receita', descricao: texto, categoria: 'Outros', subcategoria: '', valor: Math.abs(v).toFixed(2), contaId, dataLancamento: '05/12/2026', vencimento: '05/12/2026', vencimentoOriginal: '05/12/2026', dataEfetivacao: '05/12/2026', pago: true, importado: { lote: `imp_${contaId.slice(-1)}`, formato: 'ofx', texto, nome: texto, valor: v * 100, data: '05/12/2026', duvida: true } });
      const velhos = [im(901, 'conta_1', -5000, 'Pix enviado Mauro Teodoro'), im(902, 'conta_2', 5000, 'Pix recebido Mauro Teodoro'), im(903, 'conta_2', -80, 'Pix enviado LAVANDERIA AZUL'), im(904, 'conta_2', -300, 'Pix enviado ANA PEREIRA'), im(905, 'conta_1', -700, 'TED Mauro Teodoro')];
      const { ctx, pg } = await abrir({ tema, largura, altura: alt, tela: 'analise', dados: t.falso.replace("'userData/teste/despesas': [", `'userData/teste/despesas': [${velhos.map((d) => JSON.stringify(d)).join(',')},`) });
      await pg.waitForSelector('.analise'); await pg.click('[data-modo=ano]'); await pg.waitForTimeout(1200);
      const gasto = async () => Number((await textos(pg, '.ana-balanco li b'))[1].replace(/[^\d]/g, '')) / 100;
      const antes = await gasto();
      await print(pg, `13-ano-antes-${tema}-${largura}`, true);
      await pg.click('[data-arrumar]'); await pg.waitForSelector('[data-aplicar]'); await pg.waitForTimeout(300);
      conferir((await pg.$$('[data-revisar]')).length === 2 && await texto(pg, '[data-aplicar]') === 'Arrumar 3 lançamentos', `${n}: ${await texto(pg, '.importar')}`);
      await semVazar(pg, '.importar', `${n} antigos`); await print(pg, `14-antigos-${tema}-${largura}`, true);
      await pg.click('[data-aplicar]'); await pg.waitForSelector('[data-aplicar]', { state: 'detached' }); await pg.waitForTimeout(300);
      conferir((await textos(pg, '[data-grupo]')).length === 1, `${n}: sobrou ${await texto(pg, '.importar')}`);
      await pg.evaluate(() => { location.hash = '#/analise'; }); await pg.waitForSelector('.ana-balanco'); await pg.waitForTimeout(600);
      conferir(Math.abs(antes - (await gasto()) - 5700) < 0.01, `${n}: gasto era ${antes}, ficou ${await gasto()}`);
      await ctx.close();
    }
    const { ctx, pg } = await abrir({ tema, largura, altura: alt, tela: 'importar' });
    const csv = (nome, linhas) => ({ name: nome, mimeType: 'text/csv', buffer: Buffer.from(`Data;Histórico;Valor\n${linhas.join('\n')}\n`) });
    const nu = { ...ofx, buffer: Buffer.from(`<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>0260<ACCTID>123-4</BANKACCTFROM><BANKTRANLIST>${[['20261205', '-5000.00', 'Pix enviado', 1], ['20261207', '-450.00', 'Pix enviado JOAO PEREIRA', 2], ['20261209', '-120.00', 'Pix enviado JOAO PEREIRA', 3], ['20261210', '-77.00', 'Pix enviado LAVANDERIA AZUL', 4]].map((x) => linha(...x)).join('\n')}</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`) };
    await pg.waitForSelector('[data-escolher]'); await mandar(pg, nu); await pg.waitForSelector('.imp-conferir'); await pg.click('[data-lancar]'); await pg.waitForSelector('[data-outro]'); await pg.click('[data-outro]');
    await mandar(pg, csv('itau.csv', ['05/12/2026;PIX RECEBIDO;5000,00', '08/12/2026;PIX QRS PADARIA08/12;-10,00'])); await pg.waitForSelector('.imp-conferir');
    if (!(await pg.$eval('[name=conta]', (e) => e.value))) await escolher(pg, '[name=conta]', 'conta_1');
    await pg.waitForSelector('[data-par]');
    conferir(await pg.$eval('[data-par]', (e) => e.checked), `${n}: não ligou a transferência`);
    await semVazar(pg, '.importar', `${n} par`); await print(pg, `9-par-${tema}-${largura}`, true);
    // desligar e ligar de novo
    await pg.click('.imp-pares .interruptor'); await pg.waitForFunction(() => !document.querySelector('[data-par]').checked); conferir((await textos(pg, '.imp-secao h2')).includes('Que gasto é este?'), `${n}: desligado, devia perguntar`);
    await pg.click('.imp-pares .interruptor');
    await pg.click('[data-lancar]'); await pg.waitForSelector('[data-arrumar]'); await pg.click('[data-arrumar]'); await pg.waitForSelector('[data-grupo]'); await pg.waitForTimeout(300);
    conferir(!(await pg.$('[data-revisar]')), `${n}: ainda acha par`);
    await semVazar(pg, '.importar', `${n} arrumar`); await print(pg, `10-arrumar-${tema}-${largura}`, true);
    await pg.click('[data-grupo]'); await pg.waitForSelector('.folha [name=categoria]'); await pg.waitForTimeout(350);
    await escolher(pg, '.folha [name=categoria]', 'Família'); await semVazar(pg, '.folha', `${n} grupo`); await print(pg, `11-grupo-${tema}-${largura}`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(300);
    conferir((await texto(pg, '.importar')).includes('Tudo arrumado'), `${n}: ainda falta: ${await texto(pg, '.importar')}`);
    await pg.click('[data-analise]'); await pg.waitForSelector('.analise'); await pg.click('[data-modo=ano]'); await pg.waitForTimeout(1300);
    const b = await texto(pg, '.ana-balanco'); conferir(/Entrou/.test(b) && /Você gastou/.test(b) && !/Faltou/.test(b), `${n}: balanço ${b}`);
    await semVazar(pg, '.analise', `${n} ano`); await print(pg, `12-ano-${tema}-${largura}`, true);
    await ctx.close();
  }
  await t.terminar();
})();
