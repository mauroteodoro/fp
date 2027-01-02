// Quem é CLT vira PJ e depois volta à CLT, na mesma conta: a folha da troca, o
// Simulador passando de um regime para o outro, o histórico no Perfil e desfazer.
// Firebase falso; data fixa: 21/12/2026. Uso: node tests/navegador/troca-regime.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print } = t;
  const espera = (pg) => pg.waitForTimeout(450);
  const ir = async (pg, tela, sel) => { await pg.evaluate((x) => { location.hash = `#/${x}`; }, tela); await pg.waitForSelector(sel); await espera(pg); };
  const marcar = (pg, v) => pg.click(`.folha .per-regime:has([value=${v}])`);
  const enviar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await espera(pg); };
  const passo = async (pg, id) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector(`[data-form-folha=${id}]`); await espera(pg); };
  const mes = (pg) => texto(pg, '.ext-mes__nome');
  const setas = async (pg, n) => { for (let i = 0; i < Math.abs(n); i++) await pg.click(`.salario [data-mes="${n < 0 ? -1 : 1}"]`); await espera(pg); };
  const abrirRegime = async (pg) => { await ir(pg, 'perfil', '.perfil'); await pg.click('[data-folha=regime]'); await espera(pg); };

  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const n = `${tema}-${largura}`;
    const { ctx, pg } = await abrir({ tema, largura });
    await ir(pg, 'salario', '.salario');
    // num período encerrado só mudam a linha que diz qual é e o convite para ajustar as regras
    const contas = async () => (await texto(pg, '.salario')).replace('CLT até dezembro de 2026', '').replace(/É uma estimativa.*?(?=Recibo em PDF)/, '').replace(/\s+/g, ' ');
    const dezembro = await contas();
    conferir(!(await pg.$('.sal-fase')), `${n}: fase à vista sem ninguém ter trocado`);

    // CLT para PJ em janeiro
    await abrirRegime(pg);
    conferir(!(await pg.isVisible('[data-se-troca]')), `${n}: pergunta o mês antes de mudar`);
    await marcar(pg, 'PJ'); await espera(pg);
    conferir(/Até dezembro de 2026 fica tudo como está/.test(await texto(pg, '[data-nota-troca]')), `${n}: nota da troca`);
    await print(pg, `${n}-1-troca`); await semVazar(pg, '.folha', `${n} troca`);
    await passo(pg, 'ganhos');
    conferir(!(await pg.$('.per-passos')), `${n}: trilha de um passo só`);
    await print(pg, `${n}-2-ganhos`);
    await pg.fill('.folha [name=mediaPJ]', '600000'); await enviar(pg);
    const perfil = await texto(pg, '.perfil');
    conferir(/Histórico de trabalho/.test(perfil) && /PJ ou autônomo ?Começa em janeiro de 2027/.test(perfil) && /CLT ?Até dezembro de 2026/.test(perfil), `${n}: histórico: ${perfil}`);
    await print(pg, `${n}-3-perfil`, true); await semVazar(pg, '.perfil', `${n} perfil`);

    await ir(pg, 'salario', '.salario');
    conferir(await contas() === dezembro, `${n}: dezembro mudou`);
    await print(pg, `${n}-4-dezembro-clt`, true); await semVazar(pg, '.salario', `${n} dezembro`);
    await pg.click('.salario [data-editar=descontos]'); await espera(pg);
    conferir(!(await pg.$('.folha [name=escopo]')), `${n}: "daqui em diante" num período encerrado`);
    await t.fecharFolha(pg);
    await setas(pg, 1);
    const jan = await texto(pg, '.salario');
    conferir(/^Janeiro/.test(await mes(pg)) && /PJ ou autônomo desde janeiro de 2027/.test(jan) && /Seus ganhos/.test(jan) && !/13º|INSS|Vale\b/.test(jan), `${n}: janeiro: ${jan}`);
    await print(pg, `${n}-5-janeiro-pj`, true); await semVazar(pg, '.salario', `${n} janeiro`);
    await setas(pg, -1);
    conferir(/INSS/.test(await texto(pg, '.salario')), `${n}: não voltou ao holerite`);
    await pg.click('[data-aba=decimo]'); await espera(pg); conferir(/13º líquido de 2026/.test(await texto(pg, '.salario')), `${n}: 13º de 2026`);
    await setas(pg, 1); conferir(!/13º/.test(await texto(pg, '.salario')), `${n}: 13º de 2027 no PJ`);
    await pg.click('[data-aba=ano]'); await espera(pg);
    conferir(/Pela sua média/.test(await texto(pg, '.ini-meses')), `${n}: ano de 2027`);
    await pg.click('[data-ir-mes="2"]'); await espera(pg); conferir(/Seus ganhos em março/.test(await texto(pg, '.salario')), `${n}: do ano para março`);

    // a Carteira segue o mês
    await ir(pg, 'analise/mes', '.ini-saldos'); conferir(/Salário/.test(await texto(pg, '.ini-saldos')), `${n}: sobra de dezembro`);
    await pg.click('.analise [data-passo="1"]'); await espera(pg); conferir(/Fechou um negócio/.test(await texto(pg, '.analise')), `${n}: sobra de janeiro`);
    await print(pg, `${n}-6-carteira-janeiro`);

    // PJ para CLT em abril
    await abrirRegime(pg); await marcar(pg, 'CLT');
    conferir(!(await pg.$('[name=desdeRegime] option[value=sempre]')) && await pg.$eval('[name=desdeRegime]', (e) => e.options[0].value) === '2027-02', `${n}: meses da segunda troca`);
    await pg.selectOption('.folha [name=desdeRegime]', '2027-04'); await espera(pg); await print(pg, `${n}-7-de-volta`);
    await passo(pg, 'salario'); await pg.fill('.folha [name=salario]', '350000');
    await passo(pg, 'contrato'); conferir(await pg.inputValue('.folha [name=admissao]') === '2027-03-01', `${n}: admissão`);
    for (const id of ['pagamento', 'vale', 'adicionais', 'dependentes']) { if (id === 'adicionais' && await pg.$('.folha [type=radio][name=temVale]')) await pg.click('.folha .per-regime:has([name=temVale][value=Sim])'); await passo(pg, id); }
    await enviar(pg);
    await print(pg, `${n}-8-perfil-tres`, true);
    conferir((await pg.$$('[data-fase]')).length === 2 && (await t.textos(pg, '[data-fase] > b')).join() === 'Em breve,Agora' && /3\.500,00/.test(await texto(pg, '[data-folha=salario]')), `${n}: três fases`);
    await ir(pg, 'salario', '.salario'); await pg.click('[data-mes=hoje]'); await espera(pg);
    conferir(await contas() === dezembro, `${n}: dezembro mudou na segunda troca`);
    await pg.click('[data-aba=ano]'); await espera(pg); await setas(pg, 1);
    const ano = await texto(pg, '.ini-meses');
    conferir(/PJ · Pela sua média/.test(ano) && /CLT · Padrão do Perfil/.test(ano) && /CLT · Com 13º/.test(ano), `${n}: ano misto: ${ano}`);
    await print(pg, `${n}-9-ano-misto`, true); await semVazar(pg, '.salario', `${n} ano`);
    await pg.click('[data-aba=mes]'); await pg.click('[data-mes=hoje]');

    // o primeiro período, só para ver, e desfazer o último
    await ir(pg, 'perfil', '.perfil'); await pg.click('[data-fase="0"]'); await pg.waitForSelector('.folha'); await espera(pg);
    conferir(/7\.800,00/.test(await texto(pg, '.folha')) && !(await pg.$('[data-desfazer]')), `${n}: folha do 1º período: ${await texto(pg, '.folha')}`);
    await print(pg, `${n}-10-periodo`); await semVazar(pg, '.folha', `${n} período`);
    await pg.click('[data-ver-fase]'); await pg.waitForSelector('.salario'); await espera(pg); conferir(/^Dezembro/.test(await mes(pg)), `${n}: ver no Simulador`);
    for (const resta of [1, 0]) {
      await ir(pg, 'perfil', '.perfil'); await pg.click(`[data-fase="${resta}"]`); await espera(pg);
      await pg.click('[data-desfazer]'); await espera(pg); if (resta) await print(pg, `${n}-11-desfazer`);
      await pg.click('[data-confirmar-desfazer]'); await pg.waitForSelector('.folha', { state: 'detached' }); await espera(pg);
      conferir((await pg.$$('[data-fase]')).length === resta, `${n}: desfazer ${resta}`);
    }
    const [antes, depois] = await pg.evaluate(() => { const g = (c) => window.__gravacoes.filter((x) => x[3]?.mergeFields?.includes(c)).map((x) => x[2][c]); return [Object.keys(g('configHolerite').at(-1)).sort().join(), g('perfil').at(-1)]; });
    conferir(antes === '01/2027,02/2027,03/2027,11/2026,12/2026' && depois.regime === 'CLT' && /^7\.?800/.test(depois.salario), `${n}: não voltou como era: ${antes} ${JSON.stringify(depois)}`);
    await ir(pg, 'salario', '.salario'); conferir(await contas() === dezembro, `${n}: depois de desfazer`);
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
