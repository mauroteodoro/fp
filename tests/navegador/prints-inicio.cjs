// Prints e conferência do Início do Norte (saldos, cofrinhos, pode gastar e
// mês a mês), com o Firebase falso (nada toca nos dados reais). Data fixa: 21/12/2026.
// Uso: node tests/navegador/prints-inicio.cjs <pasta-de-saida>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);
const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');

(async () => {
  const navegador = await chromium.launch();
  const erros = [];
  const conferir = (ok, msg) => { if (!ok) erros.push(msg); };
  const url = `http://localhost:${servidor.address().port}/app/`;

  async function abrir(tema, vp) {
    const ctx = await navegador.newContext({ viewport: vp, deviceScaleFactor: 2, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    await require('./taxas-falsas.cjs').taxasFalsas(ctx);
    await ctx.addInitScript((t) => { localStorage.setItem('norte:tema', t); localStorage.setItem('norte:entrada', '1'); sessionStorage.setItem('norte:abertura-vista', '1'); }, tema);
    const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
    await pg.clock.install({ time: new Date(2026, 11, 21, 10, 0) });
    await pg.clock.resume();
    pg.on('pageerror', (e) => erros.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
    await pg.goto(url); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
    await pg.click('[data-email]'); await pg.fill('input[name=email]', 'mauro@exemplo.com');
    await pg.fill('input[name=senha]', 'certa');
    await pg.click('.login [type=submit]');
    await pg.waitForSelector('.inicio'); await pg.mouse.move(0, 0); await pg.waitForTimeout(400);
    return { ctx, pg };
  }
  /** Abre os próximos meses e, dentro, o mês `i` (0 = este mês, só em "Ver todos"). */
  const abrirMes = async (pg, i) => {
    await pg.click('[data-meses]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(350);
    if (!(await pg.$(`[data-mes-proj="${i}"]`))) { await pg.click('.folha [data-todos-meses]'); await pg.waitForTimeout(150); }
    await pg.click(`[data-mes-proj="${i}"]`); await pg.waitForTimeout(450);
  };
  const texto = (pg, sel) => pg.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
  const textos = (pg, sel) => pg.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));

  for (const tema of ['claro', 'escuro']) {
    const { ctx, pg } = await abrir(tema, { width: 390, height: 844 });
    await pg.screenshot({ path: `${saida}/celular-${tema}-inicio.png` });
    await pg.screenshot({ path: `${saida}/celular-${tema}-inicio-inteiro.png`, fullPage: true });
    if (tema === 'claro') {
      console.log('hoje:', await texto(pg, '.ini-hoje'));
      console.log('gastar:', await texto(pg, '.ini-gastar'));
      console.log('bancos:', (await textos(pg, '.ini-tile')).join(' | '));
      // Um quadro por banco; o Itaú abre a conta e os dois cofrinhos dele.
      conferir((await textos(pg, '.ini-tile:not(.ini-tile--novo)')).length === 6 && /Itaú.*16\.100,70/.test(await texto(pg, '[data-banco="itau"]')), 'bancos errados');
      // Dezembro: salário, vale e 13º, nessa ordem.
      conferir((await textos(pg, '.ini-saldo__topo b')).join() === 'Salário,Vale,13º', 'saldos do mês: ' + await textos(pg, '.ini-saldo__topo b'));
      await pg.click('[data-saldos="1"]');
      conferir((await textos(pg, '.ini-saldo__topo b')).join() === 'Salário,Vale' && /janeiro 2027/.test(await texto(pg, '#ini-saldos-titulo')), 'janeiro deveria ter só salário e vale');
      await pg.click('[data-saldos="-1"]');
      await pg.click('[data-meses]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(350);
      conferir((await textos(pg, '.ini-mes')).length === 3, 'deveria mostrar os 3 próximos meses');
      await pg.click('.folha [data-todos-meses]'); await pg.waitForTimeout(200);
      conferir((await textos(pg, '.ini-mes')).length === 12, 'ver todos não mostrou os 12 meses');
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);

      await pg.click('[data-gastar]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
      conferir(/Metas, já fora da conta/.test(await texto(pg, '.folha')), 'pode gastar não diz o que foi descontado');
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);

      // Metas em tela própria: a viagem (cofrinho Reserva) e a reserva pessoal de 400.
      await pg.evaluate(() => { location.hash = '#/metas'; }); await pg.waitForSelector('.metas'); await pg.waitForTimeout(250);
      const metas = await texto(pg, '.metas');
      conferir(/Viagem de fim de ano/.test(metas) && /R\$ 400,00/.test(metas), 'metas/reserva não aparecem');
      await pg.click('[data-meta="meta_1"]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
      console.log('meta:', await texto(pg, '.folha'));
      await pg.screenshot({ path: `${saida}/celular-${tema}-meta.png` });
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);

      // Nova meta sem conta, com valor já separado: sai do livre.
      await pg.click('[data-nova-meta]'); await pg.waitForSelector('[data-form-meta]'); await pg.waitForTimeout(450);
      await pg.fill('.folha [name=nome]', 'Notebook novo');
      await pg.fill('.folha [name=valor]', '300000');
      await pg.fill('.folha [name=mes]', '2027-06');
      conferir(await pg.getAttribute('.folha [name=nome]', 'placeholder') === 'Ex.: Viagem', 'exemplo da meta não é genérico');
      // Itaú tem 9.300,70 e já separou 1.000 para a Viagem: pode separar 8.300,70.
      conferir(/pode separar R\$ 8\.300,70/.test(await texto(pg, '.ini-separar li:has([data-separar="conta_1"])')), 'livre para separar do Itaú errado');
      await pg.fill('.folha [data-separar="conta_3"]', '99999'); // Inter só tem 905,50
      conferir(await pg.inputValue('.folha [data-separar="conta_3"]') === '905,50', 'campo não parou no saldo do Inter: ' + await pg.inputValue('.folha [data-separar="conta_3"]'));
      conferir(/Inter só tem R\$\s?905,50 livre/.test(await texto(pg, '#sep-conta_3')), 'sem aviso de limite no Inter');
      await pg.screenshot({ path: `${saida}/celular-${tema}-meta-limite.png` });
      await pg.fill('.folha [data-separar="conta_3"]', '50000');
      await pg.fill('.folha [data-separar="conta_5"]', '10000');
      conferir(/Já tem R\$ 600,00 · falta R\$ 2\.400,00/.test(await texto(pg, '[data-total-separado]')), 'total separado não atualiza: ' + await texto(pg, '[data-total-separado]'));
      await pg.screenshot({ path: `${saida}/celular-${tema}-nova-meta.png` });
      await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(300);
      const gm = await pg.evaluate(() => window.__gravacoes.filter((g) => g[3]?.mergeFields?.includes('metas')).map((g) => g[2].metas).pop());
      conferir(gm && gm.length === 2 && gm[1].nome === 'Notebook novo' && gm[1].valor === 3000 && JSON.stringify(gm[1].separacoes) === '[{"contaId":"conta_3","valor":500},{"contaId":"conta_5","valor":100}]' && gm[1].mes === '2027-06', 'meta gravada errada: ' + JSON.stringify(gm));
      conferir(/Notebook novo/.test(await texto(pg, '.metas')), 'meta nova não apareceu');

      // Reserva pessoal: muda para 350.
      await pg.click('[data-reserva]'); await pg.waitForSelector('[data-form-reserva]'); await pg.waitForTimeout(450);
      await pg.screenshot({ path: `${saida}/celular-${tema}-reserva.png` });
      await pg.fill('.folha [name=valor]', '35000');
      await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(300);
      const gr = await pg.evaluate(() => window.__gravacoes.filter((g) => g[3]?.mergeFields?.includes('reservaPessoal')).map((g) => g[2].reservaPessoal).pop());
      conferir(gr && gr.valor === 350, 'reserva gravada errada: ' + JSON.stringify(gr));
      await pg.screenshot({ path: `${saida}/celular-${tema}-com-metas.png`, fullPage: true });

      await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio'); await pg.waitForTimeout(250);
      conferir(/Livre.*Guardado/.test(await texto(pg, '.ini-hoje')), 'separado para metas não aparece');
      await pg.click('[data-partes]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
      conferir(/Livre.*Guardado.*Viagem.*Total nas contas/.test(await texto(pg, '.folha')), 'livre e guardado sem detalhe');
      await pg.screenshot({ path: `${saida}/celular-${tema}-hoje-partes.png` });
      await pg.click('.folha [data-fechar]'); await pg.waitForTimeout(400);

      // Detalhe de janeiro: explica a sobra que veio de dezembro.
      await abrirMes(pg, 1);
      const det = await texto(pg, '.folha');
      console.log('janeiro:', det);
      conferir(/Veio de dezembro/.test(det) && /Salário/.test(det) && /Fatura do cartão/.test(det) && /Reserva pessoal/.test(det) && /estimativa/.test(det), 'detalhe de janeiro incompleto');
      await pg.screenshot({ path: `${saida}/celular-${tema}-mes-janeiro.png` });
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);

      // Dezembro: a reserva aparece como estimativa, fora de "Ainda sai (contas)".
      await abrirMes(pg, 0);
      const dez = await texto(pg, '.folha');
      console.log('dezembro:', dez);
      conferir(/Reserva pessoal estimativa/.test(dez) && /11 dias restantes/.test(dez) && /já descontad/.test(dez) && /não é uma conta/.test(dez), 'reserva de dezembro não está clara');
      conferir(!/Reserva pessoal/.test(await texto(pg, '.folha .ini-itens:last-of-type').catch(() => '')), 'reserva apareceu na lista de saídas');
      await pg.screenshot({ path: `${saida}/celular-${tema}-mes-dezembro.png` });
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(350);

      // Novo cofrinho no Itaú: grava a conta com cofrinho: true e o banco certo.
      conferir(!(await pg.$('.inicio [data-novo-cofre]')), 'ainda tem "+ cofrinho" solto no Início');
      await pg.click('[data-banco="itau"]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
      await pg.screenshot({ path: `${saida}/celular-${tema}-banco.png` });
      await pg.click('.folha [data-novo-cofre]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(300);
      await pg.screenshot({ path: `${saida}/celular-${tema}-novo-cofrinho.png` });
      await pg.click('.folha [type=submit]'); await pg.waitForTimeout(200);
      conferir(await pg.$('.folha form'), 'cofrinho sem nome foi aceito');
      await pg.fill('.folha [name=nome]', 'Carro');
      await pg.fill('.folha [name=saldo]', '35000');
      await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(300);
      const grav = await pg.evaluate(() => window.__gravacoes.filter((g) => g[1].includes('/contas/')).map((g) => g[2]));
      const novo = grav.find((c) => c.nome === 'Carro');
      conferir(novo && novo.cofrinho === true && novo.banco === 'itau' && novo.saldoInicial === 350, 'cofrinho gravado errado: ' + JSON.stringify(novo));
      await pg.click('[data-banco="itau"]'); await pg.waitForSelector('.folha .ini-conta--dentro'); await pg.waitForTimeout(400);
      conferir(/Carro/.test(await texto(pg, '.folha')), 'cofrinho novo não apareceu no Itaú');

      // Atualizar o saldo da Reserva (espelho do banco): vira ajuste oculto do extrato.
      await pg.click('.ini-conta--dentro:has-text("Reserva")'); await pg.waitForSelector('[data-atualizar]'); await pg.waitForTimeout(300);
      await pg.screenshot({ path: `${saida}/celular-${tema}-cofrinho.png` });
      await pg.click('[data-atualizar]'); await pg.waitForSelector('[data-form-atualizar]'); await pg.waitForTimeout(300);
      await pg.fill('.folha [name=novoSaldo]', '520000');
      await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(300);
      const aj = await pg.evaluate(() => window.__gravacoes.filter((g) => g[1].includes('/despesas/')).map((g) => g[2]).pop());
      conferir(aj && aj.isAjuste && aj.ocultoExtrato && aj.contaId === 'conta_6' && aj.valor === '200.00' && aj.tipo === 'Receita', 'ajuste errado: ' + JSON.stringify(aj));
      conferir(/16\.650,70/.test(await texto(pg, '[data-banco="itau"]')), 'saldo do Itaú não mudou: ' + await texto(pg, '[data-banco="itau"]'));
      await pg.screenshot({ path: `${saida}/celular-${tema}-depois.png`, fullPage: true });

      // Ver no extrato a partir do mês.
      await abrirMes(pg, 2);
      await pg.click('[data-ver-extrato]'); await pg.waitForSelector('.extrato'); await pg.waitForTimeout(300);
      conferir(/Fevereiro/.test(await texto(pg, '.ext-mes__nome, .seletor-mes__nome')), 'não abriu fevereiro no extrato');
      await pg.screenshot({ path: `${saida}/celular-${tema}-extrato-com-barra.png` });
    } else {
      await abrirMes(pg, 1);
      await pg.screenshot({ path: `${saida}/celular-${tema}-mes-janeiro.png` });
    }
    await ctx.close();
  }
  // Telas estreitas: nada pode passar da largura (metas, barra, bancos), com valores grandes.
  for (const largura of [320, 360, 390]) {
    const { ctx, pg } = await abrir('claro', { width: largura, height: 800 });
    const vaza = await pg.evaluate(() => {
      const larg = document.documentElement.clientWidth;
      const fora = [];
      if (document.documentElement.scrollWidth > larg) fora.push('página ' + document.documentElement.scrollWidth);
      document.querySelectorAll('.inicio *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > larg + 0.5 || r.left < -0.5)) fora.push(el.className || el.tagName);
      });
      document.querySelectorAll('.ini-tile b, .ini-saldo__valor, .ini-fatura__valor, .ini-gastar__valor').forEach((el) => { if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') fora.push('valor cortado: ' + el.textContent); });
      return fora.slice(0, 5);
    });
    conferir(!vaza.length, `vazou em ${largura}px: ${vaza.join(', ')}`);
    await pg.screenshot({ path: `${saida}/celular-${largura}-inicio.png`, fullPage: true });
    await ctx.close();
  }

  // Computador
  const { ctx, pg } = await abrir('claro', { width: 1536, height: 864 });
  await pg.screenshot({ path: `${saida}/computador-claro-inicio.png` });
  await ctx.close();

  await navegador.close();
  servidor.close();
  if (erros.length) { console.error('PROBLEMAS:\n- ' + erros.join('\n- ')); process.exit(1); }
  console.log('ok');
})();
