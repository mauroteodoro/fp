// Regras da empresa (Perfil) e o que elas mudam no simulador: percentuais, comissão,
// salário por hora, falta e a média nas férias. Uso: node tests/navegador/regras.cjs <pasta>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, texto, semVazar, print } = t;
  const ultima = (pg, campo) => pg.evaluate((c) => window.__gravacoes.filter((g) => g[3]?.mergeFields?.includes(c)).map((g) => g[2][c]).pop(), campo);
  const abrirFolha = async (pg, sel) => { await pg.click(sel); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400); };
  const salvar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(200); };
  const ir = async (pg, tela) => { await pg.evaluate((x) => { location.hash = `#/${x}`; }, tela); await pg.waitForSelector(`.${tela}`); await pg.waitForTimeout(250); };
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { ctx, pg } = await t.abrir({ tela: 'salario', tema, largura });
    const foto = (n, inteira) => print(pg, `regras-${tema}-${n}`, inteira);
    conferir(/estimativa/.test(await texto(pg, '.salario')), 'sem o aviso de estimativa');
    await pg.click('.salario [data-regras]'); await pg.waitForSelector('[data-form-folha=regras]'); await pg.waitForTimeout(450);
    await foto('1-padrao'); await semVazar(pg, '.folha', 'regras');
    await pg.selectOption('.folha [name=pct50]', '60'); await pg.selectOption('.folha [name=pct3]', '75');
    await pg.click('.folha .interruptor:has([name=comissao])'); await pg.fill('.folha [name=comissaoMes]', '80000');
    await pg.waitForTimeout(300); await semVazar(pg, '.folha', 'regras com comissão'); await foto('2-comissao'); await salvar(pg);
    const n = await ultima(pg, 'perfilNorte');
    conferir(n.regras.pct50 === 60 && n.regras.pct3 === 75 && n.regras.comissaoMes === 800 && n.regras.recebe === 'mes', 'regras gravadas: ' + JSON.stringify(n.regras));
    conferir(/Comissão, Extra 60%, 100%, 75%/.test(await texto(pg, '[data-folha=regras]')), 'resumo: ' + await texto(pg, '[data-folha=regras]'));
    await semVazar(pg, '.perfil', 'perfil'); await foto('3-perfil', true);

    await ir(pg, 'salario'); await pg.click('[data-mes="1"]'); await pg.waitForTimeout(200);
    conferir(/800,00/.test(await texto(pg, '[data-linha=comissao]')), 'comissão não entrou no mês');
    await abrirFolha(pg, '.sal-por [data-editar=horas]'); await foto('4-horas'); await semVazar(pg, '.folha', 'horas');
    await pg.fill('.folha [name=ext50]', '10'); await pg.fill('.folha [name=ext3]', '2'); await salvar(pg);
    conferir(/Horas extras 60%/.test(await texto(pg, '[data-linha=ext50]')) && await pg.$('[data-linha=ext3]'), 'percentuais no recibo');
    await t.abrirDobras(pg);
    await pg.click('[data-linha=ext50]'); await pg.waitForSelector('.folha .conta'); await pg.waitForTimeout(450); await foto('5-conta'); await semVazar(pg, '.folha', 'conta'); await t.fecharFolha(pg);
    await abrirFolha(pg, '.sal-por [data-editar=faltas]'); await pg.fill('.folha [name=faltas]', '1'); await foto('6-falta'); await semVazar(pg, '.folha', 'falta'); await salvar(pg);
    conferir(await pg.$('[data-linha=faltas]'), 'falta não entrou');
    await foto('7-mes', true); await semVazar(pg, '.salario', 'mês');

    // Férias em março: o aviso oferece a média, e ela só entra quando a pessoa pede.
    await pg.click('[data-mes="1"]'); await pg.click('[data-mes="1"]'); await pg.waitForTimeout(200);
    await abrirFolha(pg, '.sal-por [data-editar=ferias]'); await pg.click('.folha .interruptor:has([name=ferias])'); await salvar(pg);
    conferir(await pg.$('.sal-aviso [data-editar=ferias]'), 'férias sem o aviso da média');
    const antes = await texto(pg, '[data-linha=feriasMedia]');
    await abrirFolha(pg, '.sal-aviso [data-editar=ferias]'); await pg.click('[data-usar-media]'); await pg.waitForTimeout(200);
    conferir(Number((await pg.inputValue('[name=media50]')).replace(',', '.')) > 0 && /contam? como zero/.test(await texto(pg, '.folha')), 'média das férias');
    await pg.$eval('[data-usar-media]', (e) => e.scrollIntoView({ block: 'center' })); await foto('8-media'); await semVazar(pg, '.folha', 'férias'); await salvar(pg);
    conferir(await texto(pg, '[data-linha=feriasMedia]') !== antes && !(await pg.$('.sal-aviso [data-editar=ferias]')), 'a média não entrou');

    // Por hora: o Perfil e o mês pedem o valor da hora.
    await ir(pg, 'perfil'); await abrirFolha(pg, '[data-folha=regras]'); await pg.click('.folha .segmento__op:has-text("Por hora")'); await salvar(pg);
    conferir(/por hora/.test(await texto(pg, '[data-folha=salario]')), 'salário por hora no Perfil');
    await abrirFolha(pg, '[data-folha=salario]'); await foto('9-hora'); await pg.fill('.folha [name=valorHora]', '2000'); await salvar(pg);
    conferir(/20,00 por hora/.test(await texto(pg, '[data-folha=salario]')), 'valor da hora: ' + await texto(pg, '[data-folha=salario]'));
    await ctx.close();
  }
  await t.terminar();
})();
