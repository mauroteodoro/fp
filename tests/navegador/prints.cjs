// Abre o Norte com o Firebase falso e tira prints de celular e computador.
// Uso: node tests/navegador/prints.cjs <pasta-de-saida>
// Precisa do Playwright instalado na máquina (não é dependência do projeto).
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);

(async () => {
  const porta = servidor.address().port;
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const erros = [];
  async function pagina(opcoes) {
    const ctx = await navegador.newContext(opcoes);
    await ctx.addInitScript(() => localStorage.setItem('norte:entrada', '1'));
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    const p = await ctx.newPage();
    // Data fixa para os prints serem sempre iguais (12/dez/2026, 10h).
    await p.clock.setFixedTime(new Date(2026, 11, 12, 10));
    p.on('pageerror', (e) => erros.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/fonts|Failed to load resource|Norte: falha ao gravar/.test(m.text()) && erros.push(m.text()));
    return p;
  }
  const url = `http://localhost:${porta}/app/`;
  const esperar = (p) => p.waitForTimeout(900);

  // Celular
  const cel = await pagina({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await cel.goto(url); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-login.png` });
  await cel.fill('input[name=email]', 'mauro@exemplo.com');
  await cel.fill('input[name=senha]', 'errada'); await cel.click('button[type=submit]'); await esperar(cel);
  const erroLogin = await cel.textContent('.login__erro');
  await cel.fill('input[name=senha]', 'certa'); await cel.click('button[type=submit]'); await esperar(cel);
  await cel.waitForTimeout(600);
  await cel.screenshot({ path: `${saida}/celular-inicio.png` });
  await cel.screenshot({ path: `${saida}/celular-inicio-inteiro.png`, fullPage: true });
  await cel.click('[data-olho]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-oculto.png` });
  await cel.click('[data-olho]');
  await cel.click('[data-mes="1"]'); await esperar(cel);
  const mesSeguinte = await cel.textContent('.seletor-mes__nome');
  await cel.screenshot({ path: `${saida}/celular-proximo-mes.png`, fullPage: true });
  await cel.click('[data-mes="hoje"]'); await esperar(cel);
  await cel.click('.barra [data-rota=planejar]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-planejar.png` });
  const gravacoesSoLeitura = await cel.evaluate(() => window.__gravacoes.length);

  // Movimentos: lista, marcar pago (com backup antes), detalhe, falha de rede
  const verificacoes = [];
  const conferir = (ok, texto) => { verificacoes.push(`${ok ? 'ok' : 'FALHOU'}: ${texto}`); if (!ok) erros.push(texto); };
  await cel.click('.barra [data-rota=movimentos]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-movimentos.png` });
  await cel.screenshot({ path: `${saida}/celular-movimentos-inteiro.png`, fullPage: true });
  await cel.click('[data-pagar="10"]'); await esperar(cel);
  let g = await cel.evaluate(() => window.__gravacoes);
  conferir(g[0]?.[1].startsWith('userData/teste/backups/') && g[0][2].nome === 'Antes do Norte', 'backup "Antes do Norte" antes da 1ª gravação');
  const snap = g[0] && JSON.parse(g[0][2].dados);
  conferir(snap?.bancoDeDados.length === 12 && snap.contasGlobais.length === 5 && snap.configHoleriteGlobal['12/2026'], 'backup tem lançamentos, contas e holerite');
  const academia = g.find((x) => x[1] === 'userData/teste/despesas/10')?.[2];
  conferir(academia?.pago === true && /^12\/12\/2026 às 10:00$/.test(academia.dataPagamento) && academia.dataEfetivacao === '16/12/2026', 'Academia gravada como paga no formato do app atual');
  conferir(!Object.keys(academia || {}).some((k) => k.startsWith('_')), 'nenhum campo interno (_) gravado');
  await cel.screenshot({ path: `${saida}/celular-movimentos-pago.png` });
  await cel.click('[data-abrir="2"]'); await cel.waitForTimeout(500);
  await cel.screenshot({ path: `${saida}/celular-detalhe.png` });
  await cel.click('.folha [data-pagar="2"]'); await esperar(cel);
  g = await cel.evaluate(() => window.__gravacoes);
  const aluguel = g.filter((x) => x[1] === 'userData/teste/despesas/2').pop()?.[2];
  conferir(aluguel?.pagamentos?.['202612'] && aluguel.pagamentos['202610'] === 'x' && aluguel.isRecorrente, 'fixa paga só em dez/2026 (pagamentos["202612"])');
  conferir(g.filter((x) => x[1].includes('/backups/')).length === 1, 'só um backup na sessão');
  await cel.screenshot({ path: `${saida}/celular-detalhe-pago.png` });
  await cel.click('.folha button[data-fechar]'); await cel.waitForTimeout(400);
  await cel.evaluate(() => sessionStorage.setItem('falso:falhar', '1'));
  const antesFalha = await cel.evaluate(() => window.__gravacoes.length);
  await cel.click('[data-pagar="5"]'); await esperar(cel);
  conferir(await cel.evaluate(() => !document.querySelector('[data-pagar="5"]').classList.contains('check--ok')), 'falha ao gravar desfaz a marcação');
  conferir((await cel.evaluate(() => window.__gravacoes.length)) === antesFalha, 'falha não registra gravação');
  await cel.screenshot({ path: `${saida}/celular-falha.png` });
  await cel.evaluate(() => sessionStorage.removeItem('falso:falhar'));
  await cel.fill('[data-busca]', 'uber'); await cel.waitForTimeout(300);
  conferir((await cel.$$('.tela--mov .linha-mov')).length === 1, 'busca "uber" acha 1 lançamento');
  await cel.fill('[data-busca]', ''); await cel.click('[data-status=apagar]'); await cel.waitForTimeout(300);
  await cel.screenshot({ path: `${saida}/celular-a-pagar.png` });
  // Fase 3: lançar, parcelar, transferir, editar, apagar, encerrar fixa
  const ultima = (caminho) => cel.evaluate((c) => window.__gravacoes.filter((x) => x[1] === c).pop(), caminho);
  const novasDesde = async (n) => (await cel.evaluate(() => window.__gravacoes)).slice(n);
  await cel.click('[data-status=todos]'); await cel.waitForTimeout(200);
  await cel.click('.barra__mais'); await cel.waitForTimeout(500);
  await cel.screenshot({ path: `${saida}/celular-novo.png` });
  let n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.fill('.folha [name=valor]', '45,90');
  conferir((await cel.inputValue('.folha [name=valor]')) === '45,90', 'máscara de valor (4590 → 45,90)');
  await cel.fill('.folha [name=descricao]', 'Farmácia');
  await cel.selectOption('.folha [name=categoria]', 'Saúde');
  await cel.selectOption('.folha [name=contaId]', 'conta_2');
  await cel.screenshot({ path: `${saida}/celular-novo-preenchido.png` });
  await cel.click('.folha [type=submit]'); await esperar(cel);
  let novas = await novasDesde(n0);
  const farm = novas.find((x) => x[1].includes('/despesas/'))?.[2];
  conferir(novas.length === 1 && farm?.valor === '45.90' && farm.tipo === 'À Vista' && farm.vencimento === '12/12/2026' && farm.contaId === 'conta_2' && farm.categoria === 'Saúde' && farm.origem === 'Salário', 'gasto avulso gravado no formato do app atual');
  conferir((await cel.$$('.folha-fundo')).length === 0, 'formulário fecha depois de salvar');

  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.barra__mais'); await cel.waitForTimeout(500);
  await cel.fill('.folha [name=valor]', '300,00');
  await cel.fill('.folha [name=descricao]', 'Cadeira');
  await cel.selectOption('.folha [name=categoria]', 'Moradia');
  await cel.click('.folha .segmento__op:has(input[value="A Prazo"])');
  await cel.fill('.folha [name=parcelas]', '3');
  await cel.waitForTimeout(200);
  await cel.screenshot({ path: `${saida}/celular-parcelado.png` });
  await cel.click('.folha [type=submit]'); await esperar(cel);
  novas = await novasDesde(n0);
  conferir(novas.length === 3 && novas.every((x) => x[2].valor === '100.00' && x[2].totalParcelas === 3) && novas[2][2].vencimento === '12/02/2027', 'parcelado 3x de 100,00 até fev/2027');

  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.barra__mais'); await cel.waitForTimeout(500);
  await cel.click('.folha [data-aba=transferencia]'); await cel.waitForTimeout(300);
  await cel.fill('.folha [name=valor]', '100,00');
  await cel.screenshot({ path: `${saida}/celular-transferencia.png` });
  await cel.click('.folha [type=submit]'); await esperar(cel);
  novas = await novasDesde(n0);
  conferir(novas.length === 2 && novas[0][2].contaId === 'conta_1' && novas[1][2].contaId === 'conta_2' && novas[1][2].ocultoExtrato === true && novas[0][2].transferenciaId === novas[1][2].transferenciaId, 'transferência Itaú → Nubank cria o par');

  await cel.click('[data-abrir="4"]'); await cel.waitForTimeout(400);
  await cel.click('.folha [data-editar]'); await cel.waitForTimeout(500);
  await cel.fill('.folha [name=valor]', '30,00');
  await cel.screenshot({ path: `${saida}/celular-editar.png` });
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const padaria = (await ultima('userData/teste/despesas/4'))?.[2];
  conferir(padaria?.valor === '30.00' && padaria.descricao === 'Padaria' && padaria.pago === true, 'edição mantém o resto e muda o valor');

  await cel.click('[data-abrir="8"]'); await cel.waitForTimeout(400);
  await cel.click('.folha [data-apagar]'); await cel.waitForTimeout(300);
  await cel.screenshot({ path: `${saida}/celular-apagar.png` });
  await cel.click('.folha [data-confirmar-apagar]'); await esperar(cel);
  conferir(!!(await ultima('userData/teste/despesas/8')) && (await cel.evaluate(() => window.__gravacoes.some((x) => x[0] === 'deleteDoc' && x[1] === 'userData/teste/despesas/8'))) && !(await cel.$('[data-abrir="8"]')), 'apagar remove Cinema');

  await cel.click('[data-abrir="6"]'); await cel.waitForTimeout(400);
  await cel.click('.folha [data-encerrar]'); await esperar(cel);
  conferir((await ultima('userData/teste/despesas/6'))?.[2].encerradoEm === 202701, 'encerrar fixa grava encerradoEm 202701');
  await cel.screenshot({ path: `${saida}/celular-fixa-encerrada.png` });
  await cel.click('.folha button[data-fechar]'); await cel.waitForTimeout(400);
  conferir((await cel.evaluate(() => window.__gravacoes.filter((x) => x[1].includes('/backups/')).length)) === 1, 'continua um backup só na sessão');

  // Fase 4: vários comprovantes
  const foto = await cel.screenshot({ clip: { x: 0, y: 0, width: 390, height: 520 } });
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  await cel.click('[data-abrir="3"]'); await cel.waitForTimeout(400);
  conferir((await cel.$$('.folha .comp__ver')).length === 1, 'anexo antigo aparece na galeria');
  await cel.setInputFiles('.folha [data-enviar-anexo]', [
    { name: 'nota.png', mimeType: 'image/png', buffer: foto },
    { name: 'boleto.pdf', mimeType: 'application/pdf', buffer: pdf },
  ]);
  await esperar(cel);
  let mercado = (await ultima('userData/teste/despesas/3'))?.[2];
  const envios = await cel.evaluate(() => window.__envios || []);
  conferir(mercado?.anexos?.length === 3 && mercado.anexo === (await cel.evaluate(() => window.__reciboAntigo)) && mercado.anexos[0].legado === true, 'lista com antigo + 2 novos; anexo antigo continua no campo anexo');
  conferir(envios.length === 2 && envios[0].caminho.startsWith('anexos/teste/') && envios[0].tipo === 'image/jpeg' && envios[1].tipo === 'application/pdf', 'foto comprimida em JPEG e PDF enviados para anexos/{uid}/');
  await cel.screenshot({ path: `${saida}/celular-comprovantes.png` });
  await cel.click('.folha [data-ver-anexo="1"]'); await cel.waitForTimeout(400);
  await cel.screenshot({ path: `${saida}/celular-visor.png` });
  await cel.click('.visor__fechar'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-remover-anexo="2"]'); await esperar(cel);
  mercado = (await ultima('userData/teste/despesas/3'))?.[2];
  conferir(mercado?.anexos?.length === 2 && mercado.anexos.every((a) => a.tipo !== 'pdf'), 'remover tira o PDF da lista');
  await cel.click('.folha button[data-fechar]'); await cel.waitForTimeout(400);
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.barra__mais'); await cel.waitForTimeout(500);
  await cel.fill('.folha [name=valor]', '12,00');
  await cel.fill('.folha [name=descricao]', 'Estacionamento');
  await cel.selectOption('.folha [name=categoria]', 'Transporte');
  await cel.setInputFiles('.folha [data-enviar-anexo]', [{ name: 'ticket.png', mimeType: 'image/png', buffer: foto }]);
  await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-novo-com-comprovante.png` });
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const est = (await novasDesde(n0)).find((x) => x[1].includes('/despesas/'))?.[2];
  conferir(est?.anexos?.length === 1 && est.anexo === est.anexos[0].url && est.anexos[0].nome === 'ticket.png', 'novo lançamento já nasce com o comprovante');

  // Fase 5: Carteira
  await cel.click('.barra [data-rota=carteira]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-carteira.png` });
  await cel.screenshot({ path: `${saida}/celular-carteira-inteira.png`, fullPage: true });
  await cel.click('[data-conta-abrir="conta_2"]'); await cel.waitForTimeout(400);
  await cel.screenshot({ path: `${saida}/celular-conta.png` });
  await cel.click('.folha [data-reajustar]'); await cel.waitForTimeout(300);
  await cel.fill('.folha [name=novoSaldo]', '50000');
  await cel.screenshot({ path: `${saida}/celular-reajuste.png` });
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const aj = (await novasDesde(n0)).find((x) => x[1].includes('/despesas/'))?.[2];
  conferir(aj?.isAjuste && aj.alvoAjuste === 'Conta|conta_2' && aj.contaId === 'conta_2' && aj.ocultoExtrato === true && aj.subcategoria === 'Ajuste Manual', 'reajuste cria lançamento de ajuste da conta');
  conferir((await cel.textContent('[data-conta-abrir="conta_2"] .conta__saldo')).replace(/\s/g, '') === 'R$500,00', 'saldo do Nubank passa a ser 500,00');
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('[data-nova-conta]'); await cel.waitForTimeout(400);
  await cel.click('.folha .banco-op:has(input[value=revolut])');
  await cel.fill('.folha [name=saldoInicial]', '25000');
  await cel.screenshot({ path: `${saida}/celular-nova-conta.png` });
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const nova = (await novasDesde(n0)).find((x) => x[1].includes('/contas/'))?.[2];
  conferir(nova?.id.startsWith('conta_') && nova.banco === 'revolut' && nova.nome === 'Revolut' && nova.saldoInicial === 250 && nova.ordem === 5, 'nova conta Revolut gravada como no app atual');
  conferir((await cel.$$eval('.folha .banco-op input', (l) => l.map((i) => i.value)).catch(() => [])).length === 0, 'folha fechada depois de criar');
  await cel.click('[data-conta-abrir="conta_2"]'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-editar-conta]'); await cel.waitForTimeout(300);
  conferir(JSON.stringify(await cel.$$eval('.folha .banco-op input', (l) => l.map((i) => i.value))) === JSON.stringify(['revolut', 'inter', 'mp', 'itau', 'carteira', 'outros']), 'só Revolut, Inter, Mercado Pago e Itaú (mais Carteira e Outra) para escolher');
  await cel.screenshot({ path: `${saida}/celular-bancos.png` });
  await cel.fill('.folha [name=nome]', 'Nubank antigo');
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const nu = (await ultima('userData/teste/contas/conta_2'))?.[2];
  conferir(nu?.banco === 'nubank' && nu.nome === 'Nubank antigo' && nu.saldoInicial === 1200, 'conta de banco que saiu da lista mantém o banco ao editar');
  await cel.click('[data-conta-abrir="conta_4"]'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-editar-conta]'); await cel.waitForTimeout(300);
  await cel.fill('.folha [name=nome]', 'MP Reserva');
  await cel.click('.folha [type=submit]'); await esperar(cel);
  conferir((await ultima('userData/teste/contas/conta_4'))?.[2].nome === 'MP Reserva', 'editar nome da conta');
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('[data-reordenar=iniciar]'); await cel.waitForTimeout(300);
  await cel.click('[data-mover="conta_2"][data-dir="-1"]'); await cel.waitForTimeout(200);
  await cel.screenshot({ path: `${saida}/celular-ordenar.png` });
  await cel.click('[data-reordenar=salvar]'); await esperar(cel);
  const ordem = (await novasDesde(n0)).filter((x) => x[1].includes('/contas/')).map((x) => [x[2].id, x[2].ordem]);
  conferir(ordem.length === 6 && ordem[0][0] === 'conta_2' && ordem[0][1] === 0 && ordem.every((o) => !String(o).includes('_saldo')), 'reordenar grava ordem de todas as contas');
  conferir(await cel.evaluate(() => !window.__gravacoes.some((x) => x[1].includes('/contas/') && Object.keys(x[2]).some((k) => k.startsWith('_')))), 'nenhum campo interno (_) nas contas');
  await cel.click('[data-conta-abrir="conta_4"]'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-apagar-conta]'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-confirmar-apagar-conta]'); await esperar(cel);
  conferir((await cel.evaluate(() => window.__gravacoes.some((x) => x[0] === 'deleteDoc' && x[1] === 'userData/teste/contas/conta_4'))) && !(await cel.$('[data-conta-abrir="conta_4"]')), 'apagar conta');
  await cel.click('[data-conta-abrir="conta_1"]'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-ver-movs]'); await esperar(cel);
  conferir((await cel.inputValue('[data-conta]')) === 'conta_1', '"Ver movimentos" abre Movimentos filtrado pela conta');
  await cel.selectOption('[data-conta]', '');

  // Fase 6: Planejar (holerite, orçamentos, fixas)
  await cel.click('.barra [data-rota=planejar]'); await esperar(cel);
  await cel.waitForTimeout(400);
  await cel.screenshot({ path: `${saida}/celular-planejar-holerite.png` });
  await cel.screenshot({ path: `${saida}/celular-planejar-holerite-inteiro.png`, fullPage: true });
  conferir(await cel.$('.anel svg .anel__fatia--liquido') !== null, 'anel do holerite aparece');
  const liqAntes = await cel.textContent('.holerite__liquido b');
  await cel.fill('[data-form-hol] [name=ext50]', '10'); await cel.waitForTimeout(300);
  const liqDepois = await cel.textContent('.holerite__liquido b');
  conferir(liqAntes !== liqDepois && (await cel.textContent('.holerite')).includes('Horas extras 50%'), 'horas extras recalculam na hora');
  conferir(await cel.$('.aviso-leve--acao') !== null, 'aviso de projeção não salva');
  await cel.screenshot({ path: `${saida}/celular-planejar-alterado.png` });
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('[data-form-hol] [type=submit]'); await esperar(cel);
  const hol = (await novasDesde(n0)).find((x) => x[1] === 'userData/teste');
  const cfg = hol?.[2].configHolerite;
  conferir(JSON.stringify(hol?.[3]?.mergeFields) === JSON.stringify(['configHolerite', 'saldoBaseMensal']), 'projeção grava só configHolerite e saldoBaseMensal');
  conferir(cfg?.['12/2026'].ext50 === 10 && cfg['12/2026'].bruto === 7800 && cfg['12/2026'].descNome1 === 'Farmácia' && cfg['12/2026'].temFerias === false && cfg['12/2026'].diasTrabalhadosNoMes === 30, 'projeção de dezembro gravada no formato do app atual');
  conferir(cfg?.['11/2026'].salarioLiquido === 4100 && cfg['01/2027'].salarioLiquido === 4250.4, 'outros meses do holerite ficam como estavam');
  conferir(Math.abs(hol?.[2].saldoBaseMensal['12/2026'].salario - cfg?.['12/2026'].salarioLiquido) < 0.001 && hol[2].saldoBaseMensal['12/2026'].vale === cfg['12/2026'].valeAdiantamento, 'saldo base do mês acompanha a projeção');
  conferir(await cel.$('.aviso-leve--acao') === null, 'aviso some depois de salvar');
  await cel.click('[data-aba-planejar=orcamentos]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-planejar-orcamentos.png` });
  await cel.screenshot({ path: `${saida}/celular-planejar-orcamentos-inteiro.png`, fullPage: true });
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.fill('[data-teto="Saúde"]', '20000'); await cel.press('[data-teto="Saúde"]', 'Enter'); await esperar(cel);
  let orc = (await novasDesde(n0)).find((x) => x[1] === 'userData/teste');
  conferir(JSON.stringify(orc?.[3]?.mergeFields) === '["orcamentos"]' && orc[2].orcamentos['Saúde'] === 200 && orc[2].orcamentos._total === 4000 && orc[2].orcamentos.Casa === 1600, 'novo teto grava só orçamentos e mantém os outros');
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('[data-tirar-teto="Lazer"]'); await esperar(cel);
  orc = (await novasDesde(n0)).find((x) => x[1] === 'userData/teste');
  conferir(orc && !('Lazer' in orc[2].orcamentos) && orc[2].orcamentos['Saúde'] === 200, 'tirar teto remove só a categoria');
  await cel.click('[data-aba-planejar=fixas]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-planejar-fixas.png` });
  const pagoAntes = await cel.getAttribute('[data-pagar-fixa="2"]', 'aria-pressed');
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.lista-mov [data-pagar-fixa="2"]'); await esperar(cel);
  const alu = (await novasDesde(n0)).find((x) => x[1] === 'userData/teste/despesas/2')?.[2];
  conferir(alu && !!alu.pagamentos['202612'] === (pagoAntes !== 'true') && alu.pagamentos['202611'] === 'x', 'marcar fixa como paga no mês grava pagamentos[202612]');
  await cel.click('[data-fixa="6"]'); await cel.waitForTimeout(400);
  await cel.screenshot({ path: `${saida}/celular-planejar-fixa.png` });
  await cel.click('.folha [data-reativar-fixa="6"]'); await esperar(cel);
  conferir(!(await ultima('userData/teste/despesas/6'))?.[2].encerradoEm, 'reativar fixa tira o encerramento');
  await cel.click('.folha [data-encerrar-fixa="6"]'); await esperar(cel);
  conferir((await ultima('userData/teste/despesas/6'))?.[2].encerradoEm === 202701, 'encerrar fixa pelo Planejar');
  await cel.click('.folha button[data-fechar]'); await cel.waitForTimeout(400);
  await cel.click('[data-aba-planejar=holerite]'); await esperar(cel);

  // Fase 7: Ajustes (perfil, categorias, checkpoints)
  await cel.click('.avatar-mini'); await esperar(cel);
  await cel.waitForSelector('[data-restaurar]');
  await cel.screenshot({ path: `${saida}/celular-ajustes.png` });
  await cel.screenshot({ path: `${saida}/celular-ajustes-inteiro.png`, fullPage: true });
  await cel.click('[data-editar-perfil]'); await cel.waitForTimeout(400);
  await cel.fill('.folha [name=salario]', '800000');
  await cel.screenshot({ path: `${saida}/celular-ajustes-perfil.png` });
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const perf = (await novasDesde(n0)).find((x) => x[1] === 'userData/teste');
  conferir(JSON.stringify(perf?.[3]?.mergeFields) === '["perfil","configHolerite","saldoBaseMensal"]' && perf[2].perfil.salario === '8000' && perf[2].perfil.nome === 'Mauro Teodoro', 'perfil salvo como o app atual');
  conferir(perf?.[2].configHolerite['01/2027'].bruto === 8000 && perf[2].configHolerite['12/2026'].bruto === 7800, 'salário novo só nas projeções a partir do mês seguinte');
  await cel.click('[data-nova-categoria]'); await cel.waitForTimeout(400);
  await cel.fill('.folha [name=nome]', 'Pets');
  await cel.fill('.folha [name=novaSub]', 'Ração'); await cel.press('.folha [name=novaSub]', 'Enter');
  await cel.fill('.folha [name=novaSub]', 'Veterinário'); await cel.click('.folha [data-add-sub]');
  await cel.screenshot({ path: `${saida}/celular-ajustes-categoria.png` });
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.folha [type=submit]'); await esperar(cel);
  let catsG = (await novasDesde(n0)).filter((x) => x[1].includes('/categorias/'));
  const pets = catsG.find((x) => x[2].nome === 'Pets')?.[2];
  conferir(catsG.length === 10 && pets?.id.startsWith('c_') && JSON.stringify(pets.subcategorias) === '["Ração","Veterinário"]' && pets.icon === 'tag', 'nova categoria grava as padrão (como o app atual) e a nova');
  await cel.click('[data-categoria="c1"]'); await cel.waitForTimeout(400);
  await cel.fill('.folha [name=novaSub]', 'Gás'); await cel.click('.folha [data-add-sub]');
  await cel.click('.folha [data-sub="Internet"] [data-tirar-sub]');
  await cel.click('.folha [type=submit]'); await esperar(cel);
  const c1 = (await ultima('userData/teste/categorias/c1'))?.[2];
  conferir(c1?.nome === 'Moradia' && c1.subcategorias.includes('Gás') && !c1.subcategorias.includes('Internet') && c1.icon === 'home', 'editar subcategorias');
  await cel.click(`[data-categoria="${pets.id}"]`); await cel.waitForTimeout(400);
  await cel.click('.folha [data-apagar-categoria]'); await cel.waitForTimeout(300);
  await cel.click('.folha [data-confirmar=categoria]'); await esperar(cel);
  conferir(await cel.evaluate((id) => window.__gravacoes.some((x) => x[0] === 'deleteDoc' && x[1] === `userData/teste/categorias/${id}`), pets.id), 'apagar categoria');
  // O relógio está parado; avança para os checkpoints terem ids diferentes, como na vida real.
  await cel.clock.setFixedTime(new Date(2026, 11, 12, 10, 5));
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('[data-criar-backup]'); await esperar(cel);
  conferir((await novasDesde(n0)).some((x) => x[1].startsWith('userData/teste/backups/') && x[2].nome === 'Manual'), 'criar checkpoint manual');
  const antesNorte = await cel.evaluate(() => window.__gravacoes.find((x) => x[1].startsWith('userData/teste/backups/') && x[2].nome === 'Antes do Norte')?.[2].id);
  await cel.clock.setFixedTime(new Date(2026, 11, 12, 10, 10));
  await cel.click(`[data-restaurar="${antesNorte}"]`); await cel.waitForTimeout(400);
  await cel.screenshot({ path: `${saida}/celular-ajustes-restaurar.png` });
  n0 = (await cel.evaluate(() => window.__gravacoes.length));
  await cel.click('.folha [data-confirmar=restaurar]');
  await cel.waitForFunction(() => document.body.textContent.includes('Checkpoint restaurado'), null, { timeout: 8000 });
  const rest = await novasDesde(n0);
  conferir(rest[0]?.[1].startsWith('userData/teste/backups/') && rest[0][2].nome === 'Segurança (pré-restauração)', 'backup de segurança antes de restaurar');
  const raizRest = rest.find((x) => x[1] === 'userData/teste');
  conferir(raizRest?.[2].perfil.salario === '7.800,00' && raizRest[2].configHolerite['01/2027'].bruto === undefined && raizRest[2].configHolerite['12/2026'].salarioLiquido === 4250.4, 'restaurar volta perfil e holerite do checkpoint');
  conferir(rest.filter((x) => x[1].includes('/despesas/') && x[0] === 'setDoc').length === 12 && rest.some((x) => x[0] === 'deleteDoc' && x[1].includes('/despesas/')), 'restaurar grava os 12 lançamentos do checkpoint e tira os criados depois');
  conferir(!rest.some((x) => x[1].includes('/contas/')) && !rest.some((x) => x[0] === 'deleteDoc' && x[1].includes('/categorias/')), 'restaurar não mexe nas contas nem apaga categorias');
  await cel.waitForTimeout(1500); await esperar(cel);

  await cel.click('.barra [data-rota=inicio]'); await esperar(cel);
  const gravacoes = await cel.evaluate(() => window.__gravacoes.length);
  await cel.click('[data-tema-alternar]'); await cel.waitForTimeout(1000);
  await cel.screenshot({ path: `${saida}/celular-inicio-escuro.png` });
  await cel.click('.barra [data-rota=movimentos]'); await esperar(cel);
  await cel.screenshot({ path: `${saida}/celular-movimentos-escuro.png` });
  await cel.click('.barra [data-rota=inicio]'); await esperar(cel);
  await cel.click('[data-tema-alternar]'); await cel.waitForTimeout(1000);

  // Computador
  const pc = await pagina({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await pc.goto(url); await esperar(pc);
  await pc.fill('input[name=email]', 'mauro@exemplo.com'); await pc.fill('input[name=senha]', 'certa');
  await pc.click('button[type=submit]'); await esperar(pc);
  await pc.waitForTimeout(600);
  await pc.screenshot({ path: `${saida}/computador-inicio.png` });
  await pc.screenshot({ path: `${saida}/computador-inicio-inteiro.png`, fullPage: true });
  const saldo = await pc.textContent('.hero__valor');
  // Menu em pílula: o indicador desliza até o item ativo
  const posInd = () => pc.evaluate(() => { const i = document.querySelector('.menu .indicador').getBoundingClientRect(); const a = document.querySelector('.menu [data-rota].ativo').getBoundingClientRect(); return Math.abs(i.left - a.left) < 2 && Math.abs(i.width - a.width) < 2; });
  conferir(await posInd(), 'indicador do menu sobre Início');
  // Botão de sol/lua: troca para o escuro (com o círculo) e guarda a escolha
  await pc.click('[data-tema-alternar]'); await pc.waitForTimeout(1000);
  conferir(await pc.evaluate(() => document.documentElement.dataset.tema === 'escuro' && localStorage.getItem('norte:tema') === 'escuro'), 'botão de tema troca para o escuro');
  await pc.screenshot({ path: `${saida}/computador-inicio-escuro.png` });
  await pc.click('.menu [data-rota=movimentos]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-movimentos-escuro.png` });
  await pc.click('.menu [data-rota=carteira]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-carteira-escuro.png` });
  await pc.click('.menu [data-rota=inicio]'); await esperar(pc);
  await pc.click('[data-tema-alternar]'); await pc.waitForTimeout(1000);
  conferir(await pc.evaluate(() => document.documentElement.dataset.tema === 'claro'), 'botão de tema volta para o claro');
  await pc.click('.menu [data-rota=carteira]'); await esperar(pc);
  conferir(await posInd(), 'indicador do menu desliza até Carteira');
  await pc.screenshot({ path: `${saida}/computador-carteira.png` });
  await pc.click('.menu [data-rota=planejar]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-planejar-holerite.png` });
  await pc.screenshot({ path: `${saida}/computador-planejar-holerite-inteiro.png`, fullPage: true });
  await pc.click('[data-aba-planejar=orcamentos]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-planejar-orcamentos.png` });
  await pc.click('[data-aba-planejar=fixas]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-planejar-fixas.png` });
  await pc.click('.menu [data-rota=movimentos]'); await esperar(pc);
  await pc.screenshot({ path: `${saida}/computador-movimentos.png` });
  await pc.click('[data-abrir="3"]'); await pc.waitForTimeout(500);
  await pc.screenshot({ path: `${saida}/computador-detalhe.png` });
  await pc.click('.folha button[data-fechar]'); await pc.waitForTimeout(400);
  await pc.click('.cabeca [data-novo]'); await pc.waitForTimeout(500);
  await pc.screenshot({ path: `${saida}/computador-novo.png` });

  console.log(JSON.stringify({ erroLogin, mesSeguinte, saldo: saldo.replace(/\s+/g, ' '), gravacoesSoLeitura, gravacoes, verificacoes, erros }, null, 2));
  await navegador.close(); servidor.close();
  process.exit(erros.length ? 1 : 0);
})();
