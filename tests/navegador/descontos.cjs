// Descontos de todo mês: o destaque ao terminar a configuração inicial (só CLT), lançar um que começou em meses que já passaram e ver a conta daqueles meses.
// Firebase falso. Uso: node tests/navegador/descontos.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

const NOMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const mesDe = (n) => { const h = new Date(), d = new Date(h.getFullYear(), h.getMonth() + n, 1); return { iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, nome: `${NOMES[d.getMonth()]} de ${d.getFullYear()}` }; };

(async () => {
  const t = await preparar(process.argv[2], { barras: true });
  await Promise.all([['claro', 1536, 893], ['escuro', 1366, 650], ['escuro', 390, 844], ['claro', 320, 568]].map(async ([tema, largura, altura]) => {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await t.abrir({ tema, largura, altura, entrar: false, popup: 'nova' });
    await pg.click('[data-prov=google]'); await t.passarApresentacao(pg);
    await pg.waitForSelector('[data-form-folha=regime]');
    await pg.click('.folha .per-regime:has([value=CLT])'); await pg.click('.folha [type=submit]');
    await pg.waitForSelector('[data-form-folha=salario]'); await pg.fill('.folha [name=salario]', '350000');
    for (const id of ['contrato', 'pagamento', 'vale', 'adicionais', 'dependentes', 'tom', 'pin']) { if (id === 'adicionais') await pg.click('.folha .per-regime:has([name=temVale][value=Sim])'); await pg.click('.folha [type=submit]'); await pg.waitForSelector(`[data-form-folha=${id}]`); await pg.waitForTimeout(350); }
    await pg.click('.folha [data-fechar]');

    // ---------- O destaque: o resto escurece, o bloco fica à vista e tudo volta sozinho ----------
    await pg.waitForSelector('.per-luz'); const comeco = Date.now(); await pg.waitForTimeout(900);
    const luz = await pg.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('.per-luz'), b = r('[data-descontos]');
      return { opaca: getComputedStyle(document.querySelector('.per-luz')).opacity, emVolta: a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom, aVista: b.top >= 0 && b.bottom <= innerHeight, dentro: a.left >= 0 && a.right <= innerWidth };
    });
    t.conferir(luz.opaca === '1' && luz.emVolta && luz.aVista && luz.dentro, `${n}: destaque fora do lugar ${JSON.stringify(luz)}`);
    await pg.screenshot({ path: `${process.argv[2] || 'prints'}/${n}-0-destaque.png` });
    await pg.waitForSelector('.per-luz', { state: 'detached', timeout: 4000 });
    t.conferir(Date.now() - comeco < 4500, `${n}: o destaque demorou a sair`);

    // ---------- Um desconto que começou três meses atrás ----------
    await pg.click('[data-desconto=""]'); await pg.waitForSelector('[data-form-folha=desconto]');
    await pg.fill('.folha [name=valor]', '20000');
    t.conferir(await pg.$eval('.folha [name=desde]', (e) => e.value) === mesDe(0).iso, `${n}: não começou no mês de agora`);
    await pg.waitForTimeout(400); await pg.click('.folha [name=desde]'); await pg.waitForSelector('.opc'); await pg.waitForTimeout(350);
    const lista = await pg.$eval('.opc__miolo', (m) => {
      const c = m.getBoundingClientRect(), v = (b) => { const r = b.getBoundingClientRect(); return r.top >= c.top - 1 && r.bottom <= c.bottom + 1; };
      const op = [...m.querySelectorAll('[data-op]')], i = op.findIndex((b) => b.getAttribute('aria-checked') === 'true');
      return { total: op.length, marcada: i, aVista: v(op[i]), antesAVista: v(op[i - 1]), rola: m.scrollTop };
    });
    t.conferir(lista.marcada === 24 && lista.aVista && lista.antesAVista && lista.rola > 0, `${n}: a lista não abriu no mês de agora ${JSON.stringify(lista)}`);
    await t.print(pg, `${n}-1-meses`);
    await pg.click(`.opc [data-op]:has-text("${mesDe(-3).nome}")`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
    t.conferir((await t.texto(pg, '.perfil')).includes('Convênio médico'), `${n}: o desconto não apareceu no Perfil`);

    // no Simulador, vale naquele mês e no de agora, e não no mês antes dele
    await pg.evaluate(() => { location.hash = '#/salario'; }); await pg.waitForSelector('.salario'); await pg.waitForTimeout(400);
    for (const [volta, tem] of [[0, true], [-3, true], [-4, false]]) {
      while (true) {
        const alvo = mesDe(volta).nome.split(' de ');
        const agora = await t.texto(pg, '.salario');
        if (agora.toLowerCase().includes(alvo[0].toLowerCase()) && await pg.evaluate(() => window.__idas || 0) === -volta) break;
        await pg.click('.salario [data-mes="-1"]'); await pg.evaluate(() => { window.__idas = (window.__idas || 0) + 1; }); await pg.waitForTimeout(250);
      }
      await pg.waitForTimeout(300);
      const tela = await pg.$eval('.salario', (e) => e.textContent);
      t.conferir(/Convênio médico/.test(tela) === tem, `${n}: convênio ${tem ? 'faltou' : 'sobrou'} em ${mesDe(volta).nome}`);
      if (volta === -3) await t.print(pg, `${n}-2-simulador`, true);
    }
    await ctx.close();
  }));

  // ---------- PJ não tem descontos: nada escurece ----------
  {
    const { ctx, pg } = await t.abrir({ largura: 390, altura: 844, entrar: false, popup: 'nova' });
    await pg.click('[data-prov=google]'); await t.passarApresentacao(pg);
    await pg.waitForSelector('[data-form-folha=regime]'); await pg.click('.folha .per-regime:has([value=PJ])');
    for (const id of ['ganhos', 'tom', 'pin']) { await pg.click('.folha [type=submit]'); await pg.waitForSelector(`[data-form-folha=${id}]`); await pg.waitForTimeout(350); }
    await pg.click('.folha [data-fechar]'); await pg.waitForTimeout(700);
    t.conferir(!await pg.$('.per-luz'), 'PJ: apareceu o destaque dos descontos');
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
