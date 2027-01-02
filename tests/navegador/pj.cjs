// Conta nova de quem é PJ, do começo ao fim: passo a passo, Carteira, Ganhos,
// lançar um recebimento, contrato fixo, profissão e a volta para CLT.
// Firebase falso; data fixa: 21/12/2026. Uso: node tests/navegador/pj.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, textos, semVazar, print } = t;
  const espera = (pg) => pg.waitForTimeout(450);
  const ultima = (pg, campo) => pg.evaluate((c) => window.__gravacoes.filter((g) => g[3]?.mergeFields?.includes(c)).map((g) => g[2][c]).pop(), campo);
  const enviar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await espera(pg); };
  const passo = async (pg, id) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector(`[data-form-folha=${id}]`); await espera(pg); };
  const ir = async (pg, tela, sel) => { await pg.evaluate((x) => { location.hash = `#/${x}`; }, tela); await pg.waitForSelector(sel); await espera(pg); };
  const marcar = (pg, v) => pg.click(`.folha .per-regime:has([value=${v}])`);

  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura, entrar: false, popup: 'nova' });
    await pg.click('[data-prov=google]'); await t.passarApresentacao(pg); await pg.waitForSelector('[data-form-folha=regime]'); await espera(pg);
    await print(pg, `${n}-1-regime`); await semVazar(pg, '.folha', `${n} regime`);
    await marcar(pg, 'PJ');
    await passo(pg, 'ganhos');
    const folha = await texto(pg, '.folha');
    conferir(!/Cidade|horas extras|Salário bruto|dia útil anterior/.test(folha) && !(await pg.isVisible('.folha [name=diaSalario]')), `${n}: pergunta de CLT no PJ: ${folha}`);
    conferir((await pg.$$('.per-passos i')).length === 4, `${n}: passos do PJ`);
    await print(pg, `${n}-2-ganhos`); await semVazar(pg, '.folha', `${n} ganhos`);
    await marcar(pg, 'fixo'); await print(pg, `${n}-2-ganhos-fixo`);
    await pg.click('.folha [name=salario]'); conferir(!(await pg.$('.calc')), `${n}: calculadora no valor do PJ`);
    await pg.click('.folha [type=submit]'); await espera(pg);
    conferir(await pg.$('[data-form-folha=ganhos]'), `${n}: passou sem o valor do contrato`);
    await marcar(pg, 'variado');
    await passo(pg, 'tom'); // sem média: é opcional
    await passo(pg, 'pin');
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.bloqueio'); for (const d of '25802580') { await pg.click(`.bloqueio [data-n="${d}"]`); await pg.waitForTimeout(250); } await pg.waitForSelector('.folha', { state: 'detached' }); await espera(pg);
    const pn = await ultima(pg, 'perfilNorte');
    conferir(pn.guia === true && pn.recebePJ === 'variado' && !pn.mediaPJ && (await ultima(pg, 'perfil')).regime === 'PJ', `${n}: gravou errado: ${JSON.stringify(pn)}`);
    conferir(await texto(pg, '.barra-telas a[href="#/salario"]') === 'Simulador', `${n}: nome da aba`);
    conferir((await textos(pg, '[data-folha] > span')).join() === 'Como trabalha,Como recebe,Profissão', `${n}: linhas do Perfil: ${await textos(pg, '[data-folha] > span')}`);
    await print(pg, `${n}-3-perfil`, true);

    await ir(pg, 'inicio', '.inicio');
    conferir(/Fechou um negócio/.test(await texto(pg, '.inicio')) && !/salário|vale\b|13º/i.test(await texto(pg, '.inicio')), `${n}: Carteira do PJ novo: ${await texto(pg, '.inicio')}`);
    await print(pg, `${n}-4-carteira`, true); await semVazar(pg, '.inicio', `${n} carteira`);

    await ir(pg, 'salario', '.salario');
    await print(pg, `${n}-5-ganhos-vazio`, true);
    for (const [nome, v, dia, pago] of [['Cliente Ana', '180,00', '2026-12-10', true], ['Pacote do Theo', '350,00', '2026-12-29', false]]) {
      await pg.click('.salario [data-entrada]'); await pg.waitForSelector('.folha [name=descricao]'); await espera(pg);
      conferir(!(await pg.isVisible('.folha :has(> [name=compoeResumo])')) || !/Conta no resumo/.test(await texto(pg, '.folha')), `${n}: ainda pergunta do resumo`);
      await pg.fill('.folha [name=descricao]', nome); await pg.fill('.folha [name=valor]', v);
      await pg.evaluate(([d]) => { const s = document.querySelector('.folha [name=categoria]'); if (s && !s.value) s.value = [...s.options].find((o) => o.value && !o.disabled).value; for (const x of ['dataLancamento', 'vencimento']) { const c = document.querySelector(`.folha [name=${x}]`); c.value = d; c.dispatchEvent(new Event('change', { bubbles: true })); } }, [dia]);
      if (pago) await pg.click('.folha .interruptor:has([name=pago])');
      await t.comoPagou(pg);
      await enviar(pg);
    }
    const ganhos = await texto(pg, '.salario');
    conferir(/530,00/.test(ganhos) && /A receber 1/.test(ganhos) && /Já recebido 1/.test(ganhos), `${n}: Ganhos: ${ganhos}`);
    await print(pg, `${n}-6-ganhos`, true); await semVazar(pg, '.salario', `${n} ganhos cheio`);
    await pg.click('.salario [data-abrir]'); await pg.waitForSelector('.folha'); await espera(pg);
    conferir(/Pacote do Theo/.test(await texto(pg, '.folha')), `${n}: detalhe do recebimento`);
    await t.fecharFolha(pg);

    // média: só nos meses seguintes
    await ir(pg, 'perfil', '.perfil'); await pg.click('[data-folha=ganhos]'); await espera(pg);
    await pg.fill('.folha [name=mediaPJ]', '300000'); await enviar(pg);
    conferir(/média de R\$ 3\.000,00/.test(await texto(pg, '[data-folha=ganhos]')), `${n}: média no Perfil`);
    await pg.click('[data-folha=profissao]'); await espera(pg); await pg.fill('.folha [name=profissao]', 'Fotografia'); await print(pg, `${n}-7-profissao`); await enviar(pg);
    await ir(pg, 'salario', '.salario'); await pg.click('[data-aba=ano]'); await espera(pg);
    conferir(/dezembro.*530,00/i.test(await texto(pg, '.ini-meses')), `${n}: ano: ${await texto(pg, '.ini-meses')}`);
    await pg.click('[data-mes="1"]'); await espera(pg);
    conferir(/Pela sua média/.test(await texto(pg, '.ini-meses')), `${n}: ano seguinte sem a média`);
    await print(pg, `${n}-8-ano`, true); await pg.click('[data-aba=mes]');
    await ir(pg, 'inicio', '.inicio'); await print(pg, `${n}-9-carteira-cheia`, true); await semVazar(pg, '.inicio', `${n} carteira cheia`);
    await pg.evaluate(() => { location.hash = '#/analise/mes'; }); await pg.waitForSelector('.ini-saldos');
    conferir(/Faturamento/.test(await texto(pg, '.ini-saldos')), `${n}: cartão do mês: ${await texto(pg, '.ini-saldos')}`);

    // contrato fixo
    await ir(pg, 'perfil', '.perfil'); await pg.click('[data-folha=ganhos]'); await espera(pg);
    await marcar(pg, 'fixo'); await pg.fill('.folha [name=salario]', '450000'); await pg.selectOption('.folha [name=diaSalario]', '10'); await enviar(pg);
    conferir(/4\.500,00, dia 10/.test(await texto(pg, '[data-folha=ganhos]')), `${n}: contrato fixo: ${await texto(pg, '[data-folha=ganhos]')}`);
    await ir(pg, 'salario', '.salario'); await print(pg, `${n}-10-fixo`, true);
    conferir(await texto(pg, '.salario h1') === 'Simulador' && /4\.500,00/.test(await texto(pg, '.salario')) && !/INSS|13º/.test(await texto(pg, '.salario')), `${n}: contrato fixo em Ganhos`);

    // e de volta para CLT
    await ir(pg, 'perfil', '.perfil'); await pg.click('[data-folha=regime]'); await espera(pg); await marcar(pg, 'CLT');
    await pg.selectOption('.folha [name=desdeRegime]', 'sempre'); await enviar(pg); // marcou errado: sem histórico (a troca de verdade está em troca-regime.cjs)
    conferir((await textos(pg, '[data-folha] > span')).includes('Vale'), `${n}: não voltou para CLT`);
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
