// Foto da nota: lê de verdade no aparelho (assets/leitor) notas inventadas, desenhadas na hora.
// Confere itens e total, soma que não bate, licença antes da IA, foto guardada ou não, busca
// pelo item, PDF e gasto de grupo. Data fixa: 21/12/2026. CASO=deitado|mercado|difere|pdf|ia|entrega|grupo|assistente roda um só.
// Uso: node tests/navegador/nota.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

const MERCADO = `MERCADO EXEMPLO LTDA
CNPJ 00.000.000/0001-00
NOTA DE TESTE - SEM VALOR FISCAL
------------------------------------------
ITEM CODIGO  DESCRICAO
  QTD UN  VL UNIT        VL ITEM
001 7891 ARROZ TIPO 1 5KG
  1 UN X 27,90             27,90
002 7892 FEIJAO CARIOCA 1KG
  2 UN X 8,49              16,98
003 7893 LEITE INTEGRAL 1L
  6 UN X 4,79              28,74
004 0021 BANANA PRATA KG
  1,236 KG X 6,98           8,63
------------------------------------------
QTD. TOTAL DE ITENS            4
VALOR TOTAL R$             82,25
DESCONTO R$                 2,25
VALOR A PAGAR R$           80,00
PIX                        80,00
------------------------------------------
20/12/2026 18:42:10`;
const ENTREGA = `PEDIDO N 10
99FOOD N 200
20/12/2026 21:00
ITENS DO PEDIDO
------------------------------------------
2 COMB CRISPY                    R$ 171,00
  2 COCA-COLA ZERO
------------------------------------------
Subtotal                         R$ 171,00
Taxa de entrega                  R$  11,99
Taxa adicional                   R$   5,34
Desconto                        -R$  69,62
Total                            R$ 118,71
------------------------------------------
FORMAS DE PAGAMENTO
99Food Voucher (PAGO)            R$  22,50
99Food (PAGO)                    R$  96,21
Loja: ARTES BURGER`;
const PAPELARIA = `KALUNGA
CNPJ 00.000.000/0001-00
NOTA DE TESTE - SEM VALOR FISCAL
------------------------------------------
001 1111 CADERNO 10 MATERIAS
  2 UN X 32,90             65,80
002 2222 CANETA AZUL CX 12
  1 CX X 18,50             18,50
003 3333 PAPEL SULFITE A4
  1 PC X 29,90             29,90
------------------------------------------
VALOR TOTAL R$            124,20
CARTAO DE DEBITO          124,20
------------------------------------------
19/12/2026 11:05:33`;
const ML = `<body style="font:13px Arial;padding:40px"><h3>DANFE - Documento Auxiliar da Nota Fiscal Eletrônica</h3><p>NOTA DE TESTE, SEM VALOR FISCAL</p><p>MERCADO LIVRE EXEMPLO LTDA<br>CNPJ: 00.000.000/0001-00</p><p>DATA DA EMISSÃO: 18/12/2026</p>
<table cellpadding="6"><tr><th>CÓDIGO</th><th>DESCRIÇÃO DO PRODUTO</th><th>NCM</th><th>CFOP</th><th>UN</th><th>QTD</th><th>VL UNIT</th><th>VL TOTAL</th></tr>
<tr><td>A100</td><td>FONE BLUETOOTH PRETO</td><td>85183000</td><td>5102</td><td>UN</td><td>1</td><td>189,90</td><td>189,90</td></tr>
<tr><td>A200</td><td>CABO USB-C 2M</td><td>85444200</td><td>5102</td><td>UN</td><td>2</td><td>24,90</td><td>49,80</td></tr></table>
<p>VALOR DO FRETE: 12,00</p><p>VALOR TOTAL DOS PRODUTOS: 239,70</p><p>VALOR TOTAL DA NOTA: 251,70</p></body>`;

(async () => {
  const t = await preparar(process.argv[2]), { conferir, texto, semVazar, print } = t;
  const limpo = (s) => s.replace(/\u00a0/g, ' ');
  const um = (caso) => !process.env.CASO || process.env.CASO === caso;
  const abrir = (o = {}) => t.abrir({ ignorar: /Estimating resolution|diacritics|too small|cannot be recognized/, ...o }); // recados do leitor
  const oficina = await abrir({ entrar: false });
  /** O papel fotografado torto sobre a mesa. `borrado`: não dá para ler. */
  const foto = async (cupom, borrado = 0) => {
    const pg = await oficina.ctx.newPage();
    await pg.setViewportSize({ width: 700, height: 980 });
    await pg.setContent(`<body style="margin:0;background:#8b7d6b"><div style="position:absolute;left:70px;top:50px;width:520px;padding:24px;background:#f4f1ea;color:#333;font:19px/1.45 'DejaVu Sans Mono',monospace;white-space:pre;transform:rotate(1.2deg);filter:blur(${borrado || 0.3}px)">${cupom}</div></body>`);
    const buffer = await pg.screenshot({ type: 'jpeg', quality: 85 });
    await pg.close();
    return { name: 'foto.jpg', mimeType: 'image/jpeg', buffer };
  };
  const pdf = async (corpo) => { const pg = await oficina.ctx.newPage(); await pg.setContent(corpo); const buffer = await pg.pdf({ format: 'A4' }); await pg.close(); return { name: 'nota.pdf', mimeType: 'application/pdf', buffer }; };
  const enviadas = [];
  const rotas = (resposta) => (ctx) => ctx.route('**/nota', async (r) => { enviadas.push(r.request().postDataJSON().fotos); await new Promise((ok) => { setTimeout(ok, 900); }); await r.fulfill({ json: { nota: resposta } }); });

  const novoGasto = async (pg) => { await pg.locator('[data-novo-global]:visible').first().click(); await pg.waitForSelector('.folha [data-nota]'); await pg.waitForTimeout(450); };
  const mandar = async (pg, arquivo) => { const [s] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.folha [data-nota=camera]')]); await s.setFiles(arquivo); };
  const conf = (pg) => pg.waitForSelector('.nota-conf', { timeout: 60000 });
  const itens = (pg) => pg.$$eval('.nota-conf [data-item]', (ls) => ls.map((l) => [...l.querySelectorAll('input')].map((i) => i.value).join('|')));
  const usar = async (pg, guardar) => { await pg.click(`.nota-guardar label:has([value=${guardar}])`); await pg.click('.nota-conf [type=submit]'); await pg.waitForSelector('.folha [data-itens-nota] .nota-itens'); };
  const salvar = async (pg) => { await t.comoPagou(pg); if (!await pg.inputValue('.folha [name=categoria]')) await pg.selectOption('.folha [name=categoria]', { index: 1 }); await pg.click('.folha [data-form=lancamento] [type=submit]'); await pg.waitForTimeout(600); const mesmo = pg.locator('.folha [data-lancar]'); if (await mesmo.count()) await mesmo.click(); await pg.waitForSelector('.folha', { state: 'detached' }).catch(async (e) => { await print(pg, 'nao-salvou'); throw e; }); };
  const gravado = (pg) => pg.evaluate(() => window.__gravacoes.map((g) => g[2]).filter((d) => d?.itens?.length && d.valor).at(-1));

  // foto como a do celular: papel longe, deitado, com sombra, em perspectiva e ondulado (cupom inventado)
  if (um('deitado')) {
    const { ctx, pg } = await abrir({ tela: 'extrato' });
    await novoGasto(pg); await mandar(pg, require('path').join(__dirname, 'fotos/cupom-deitado.jpg')); await conf(pg); await pg.waitForTimeout(300);
    conferir((await itens(pg)).map((x) => x.split('|')[2]).join(';') === '72,17;190,62;2,93;15,12;5,06;38,06;26,64;39,75;16,54;44,16', `deitado: itens ${(await itens(pg)).join(';')}`);
    conferir(await pg.inputValue('.nota-conf [name=total]') === '451,05' && await pg.inputValue('.nota-conf [name=data]') === '2026-12-02' && /Bate com o total/.test(await texto(pg, '[data-soma]')), 'deitado: total ou data');
    await print(pg, 'deitado'); await ctx.close();
  }

  if (um('mercado')) for (const [tema, largura] of [['claro', 390], ['escuro', 1280]]) {
    const n = `mercado-${tema}-${largura}`, { ctx, pg } = await abrir({ tema, largura, tela: 'extrato', altura: largura > 800 ? 900 : 844 });
    await novoGasto(pg); await semVazar(pg, '.folha', `${n} novo`); await print(pg, `${n}-1-botao`);
    await mandar(pg, await foto(MERCADO)); await pg.waitForSelector('.nota-lendo'); await print(pg, `${n}-2-lendo`);
    await conf(pg); await pg.waitForTimeout(300);
    const li = await itens(pg);
    conferir(li.join(';') === 'Arroz tipo 1 5kg|1|27,90;Feijao carioca 1kg|2|16,98;Leite integral 1l|6|28,74;Banana prata kg|1,236|8,63', `${n}: itens ${li.join(';')}`);
    conferir(await pg.inputValue('.nota-conf [name=total]') === '80,00' && await pg.inputValue('.nota-conf [name=desconto]') === '2,25', `${n}: total ou desconto`);
    conferir(await pg.inputValue('.nota-conf [name=data]') === '2026-12-20', `${n}: data`);
    conferir(/Bate com o total/.test(await texto(pg, '[data-soma]')), `${n}: a soma devia bater`);
    conferir(await pg.locator('.nota-conf [name=pagamento]:checked, .nota-conf [name=guardar]:checked').count() === 0, `${n}: algo veio marcado`);
    await semVazar(pg, '.folha', `${n} conferência`); await print(pg, `${n}-3-conferencia`);
    await pg.click('.nota-conf [type=submit]'); await pg.waitForTimeout(500);
    conferir(await pg.locator('.nota-conf').count() === 1, `${n}: seguiu sem dizer se guarda a foto`);
    await print(pg, `${n}-4-guardar`);
    await usar(pg, 'sim');
    await pg.waitForFunction(() => document.querySelectorAll('.folha .comp__ver').length === 1);
    conferir(await pg.inputValue('.folha [name=valor]') === '80,00' && /Mercado Exemplo/.test(await pg.inputValue('.folha [name=descricao]')), `${n}: formulário`);
    conferir(await pg.locator('.folha [name=forma][value=pix]').isChecked() && await pg.inputValue('.folha [name=contaId]') !== '', `${n}: a forma é a da nota (Pix) e a conta sai do uso`);
    await pg.$eval('.folha .nota-itens', (d) => { d.open = true; d.scrollIntoView({ block: 'center' }); }); await pg.waitForTimeout(250);
    await semVazar(pg, '.folha', `${n} formulário`); await print(pg, `${n}-5-formulario`);
    await salvar(pg);
    const d = await gravado(pg);
    conferir(d?.itens?.length === 4 && d.anexos?.length === 1 && d.valor === '80.00' && d.itens[3].qtd === 1.236, `${n}: gravou ${JSON.stringify(d)}`);
    await pg.click('[data-buscar]'); await pg.fill('[name=busca]', 'banana'); await pg.waitForTimeout(250);
    conferir(/Na nota: Banana prata/i.test(await texto(pg, '[data-resultados]')), `${n}: a busca não achou pelo item`);
    await print(pg, `${n}-6-busca`);
    await pg.click('[data-ir-lanc]'); await pg.waitForTimeout(700);
    if (!await pg.locator('.folha .nota-itens').count()) await pg.click(`[data-abrir="${d.id}"]`);
    await pg.waitForSelector('.folha .nota-itens'); await pg.click('.folha .nota-itens summary'); await pg.waitForTimeout(400);
    await semVazar(pg, '.folha', `${n} detalhe`); await print(pg, `${n}-7-detalhe`);
    // a mesma nota de novo: avisa
    await t.fecharFolha(pg); await novoGasto(pg); await mandar(pg, await foto(MERCADO)); await conf(pg);
    conferir(/já lançada/.test(await texto(pg, '.nota-conf')), `${n}: não avisou da nota repetida`);
    await ctx.close();
  }

  if (um('difere')) { // a soma não bate: pergunta da IA, recusa, aviso, sem guardar a foto
    const { ctx, pg } = await abrir({ tema: 'escuro', rotas: rotas({}) });
    await novoGasto(pg); await mandar(pg, await foto(PAPELARIA));
    await pg.waitForSelector('[data-nao-mandar]', { timeout: 60000 }); await pg.waitForTimeout(300);
    await semVazar(pg, '.folha', 'licença'); await print(pg, 'difere-1-licenca');
    await pg.click('[data-nao-mandar]'); await conf(pg);
    conferir(!enviadas.length, 'a foto saiu sem licença');
    conferir(/faltam R\$ 10,00/.test(limpo(await texto(pg, '[data-soma]'))), `difere: ${await texto(pg, '[data-soma]')}`);
    await pg.$eval('[data-soma]', (e) => e.scrollIntoView({ block: 'center' })); await print(pg, 'difere-2-aviso');
    await usar(pg, 'nao'); conferir(await pg.inputValue('.folha [name=valor]') === '124,20', 'difere: vale o total');
    // corrigir os itens depois
    await pg.click('.folha .nota-itens summary'); await pg.click('[data-editar-itens]'); await conf(pg); await pg.click('[data-mais-item]');
    await pg.locator('[data-item] [name=item]').last().fill('Sacola'); await pg.locator('[data-item] [name=valorItem]').last().fill('10,00'); await pg.waitForTimeout(150);
    conferir(/Bate com o total/.test(await texto(pg, '[data-soma]')), 'difere: corrigir não fechou a conta');
    await pg.click('.nota-conf [type=submit]'); await pg.waitForSelector('.folha [data-itens-nota]');
    await salvar(pg); const d = await gravado(pg);
    conferir(d?.itens?.length === 4 && !d.anexos?.length, `difere: gravou ${JSON.stringify(d)}`);
    await ctx.close();
  }

  if (um('pdf')) {
    const { ctx, pg } = await abrir({ tema: 'claro', largura: 1280, altura: 900 });
    await novoGasto(pg); await mandar(pg, await pdf(ML)); await conf(pg); await pg.waitForTimeout(300);
    const li = await itens(pg);
    conferir(li.length === 2 && /Fone bluetooth preto\|1\|189,90/.test(li[0]) && /Cabo usb-c 2m\|2\|49,80/i.test(li[1]), `pdf: ${li.join(';')}`);
    conferir(await pg.inputValue('.nota-conf [name=total]') === '251,70' && await pg.inputValue('.nota-conf [name=acrescimo]') === '12,00', 'pdf: total ou frete');
    await print(pg, 'pdf-conferencia'); await ctx.close();
  }

  if (um('ia')) { // ilegível: só vai para a IA depois do toque
    enviadas.length = 0;
    const lida = { loja: 'MERCADO EXEMPLO', data: '20/12/2026', hora: '18:42', forma: 'pix', final: '', desconto: 0, acrescimo: 0, total: 31.4, itens: [{ nome: 'ARROZ 5KG', qtd: 1, un: 'UN', preco: 27.9, valor: 27.9 }, { nome: 'PAO', qtd: 1, un: 'UN', preco: 3.5, valor: 3 }] };
    const { ctx, pg } = await abrir({ rotas: rotas(lida) });
    await novoGasto(pg); await mandar(pg, await foto(MERCADO, 7));
    await pg.waitForSelector('[data-deixar]', { timeout: 90000 }); conferir(!enviadas.length, 'ia: saiu antes do toque');
    await print(pg, 'ia-1-licenca'); await pg.click('[data-deixar]');
    await pg.waitForSelector('.nota-lendo__papel'); await pg.waitForTimeout(300);
    conferir(await pg.$eval('.nota-lendo__papel', async (e) => { const u = e.style.backgroundImage.slice(5, -2); if (!u) return false; const i = new Image(); i.src = u; await i.decode().catch(() => {}); return i.naturalWidth > 100; }), 'ia: o quadro ficou vazio enquanto a IA lia');
    await print(pg, 'ia-1b-lendo'); await conf(pg);
    conferir(enviadas.length === 1 && enviadas[0].length === 1 && enviadas[0][0].startsWith('data:image/jpeg;base64,/9j/'), 'ia: a foto enviada');
    conferir(await pg.locator('.nota-item--duvida').count() === 1, 'ia: a conta que não fecha devia vir marcada');
    await print(pg, 'ia-2-conferencia'); await ctx.close();
  }

  if (um('entrega')) { // comanda de entrega: taxas, desconto e voucher, que só sai do total se a pessoa tocar
    const { ctx, pg } = await abrir();
    await novoGasto(pg); await mandar(pg, await foto(ENTREGA)); await conf(pg); await pg.waitForTimeout(300);
    const campos = () => pg.$$eval('.nota-conf [name=loja], .nota-conf [name=desconto], .nota-conf [name=acrescimo], .nota-conf [name=total]', (els) => els.map((e) => e.value).join('|'));
    conferir(await campos() === 'Artes Burger|69,62|17,33|118,71', `entrega: ${await campos()}`);
    conferir((await itens(pg)).join(';') === 'Comb crispy + 2 coca-cola zero|2|171,00' && /Bate com o total/.test(await texto(pg, '[data-soma]')), `entrega: itens ${(await itens(pg)).join(';')}`);
    await pg.locator('[data-voucher]').scrollIntoViewIfNeeded(); await semVazar(pg, '.folha', 'entrega'); await print(pg, 'entrega'); await pg.click('[data-voucher]'); await pg.waitForTimeout(200);
    conferir(await campos() === 'Artes Burger|92,12|17,33|96,21' && /Bate com o total/.test(await texto(pg, '[data-soma]')), `entrega sem o voucher: ${await campos()}`);
    await ctx.close();
  }

  if (um('assistente')) {
    const { pg } = await abrir({ largura: 390, tema: 'escuro', tela: 'inicio', altura: 844 });
    await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); await pg.waitForSelector('[data-foto-nota]'); await pg.waitForTimeout(700);
    await print(pg, 'assistente-0');
    await pg.click('[data-foto-nota]'); await pg.waitForSelector('.opc'); await pg.waitForTimeout(400);
    await print(pg, 'assistente-1');
    const pedido = pg.waitForEvent('filechooser'); await pg.locator('.opc [data-op]').last().click();
    await (await pedido).setFiles(await foto(MERCADO)); await conf(pg); await usar(pg, 'nao');
    conferir(await pg.inputValue('.folha [name=valor]') === '80,00', 'assistente: a câmera não preencheu o lançamento');
    await pg.context().close();
  }

  if (um('grupo')) {
    const { ctx, pg } = await abrir({ tela: 'rateio' });
    await pg.click('.rateio [data-novo-grupo]'); await pg.waitForTimeout(450);
    await pg.fill('.folha [name=nome]', 'Churrasco');
    const pessoa = pg.locator('.folha [name=pessoa]'); if (await pessoa.count()) await pessoa.last().fill('Ana');
    await print(pg, 'grupo-0'); await pg.click('.folha [type=submit]'); await pg.waitForSelector('[data-novo-gasto]');
    await pg.waitForTimeout(400); await pg.click('[data-novo-gasto]'); await pg.waitForSelector('.folha [data-nota]'); await pg.waitForTimeout(400);
    await mandar(pg, await foto(MERCADO)); await conf(pg); conferir(await pg.locator('.nota-conf [name=pagamento]').count() === 0, 'grupo: perguntou a forma'); await usar(pg, 'nao');
    conferir(await pg.inputValue('.folha [name=valor]') === '80,00' && await pg.inputValue('.folha [name=data]') === '2026-12-20', 'grupo: não preencheu');
    await semVazar(pg, '.folha', 'grupo'); await print(pg, 'grupo-1'); await pg.click('.folha .grp-chips label'); await pg.click('.folha [type=submit]'); await pg.waitForTimeout(700);
    conferir(await pg.evaluate(() => JSON.stringify(window.__gravacoes).includes('"Banana prata kg"')), 'grupo: os itens não ficaram no gasto');
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
