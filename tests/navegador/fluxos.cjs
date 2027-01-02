// Percorre o que as telas gravam: login (Google e e-mail), passo a passo
// do Perfil, valores do mês, férias, saldos do Início e lançamento por saldo.
// Firebase falso; data fixa: 21/12/2026.
// Uso: node tests/navegador/fluxos.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, textos, semVazar, fecharFolha, print } = t;
  const ultima = (pg, campo) => pg.evaluate((c) => window.__gravacoes.filter((g) => g[3]?.mergeFields?.includes(c)).map((g) => g[2][c]).pop(), campo);
  const abrirFolha = async (pg, sel) => { await pg.click(sel); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400); };
  const salvar = async (pg) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(200); };
  const ir = async (pg, tela) => { await pg.evaluate((x) => { location.hash = `#/${x}`; }, tela); await pg.waitForSelector(`.${tela.split("/")[0]}`); await pg.waitForTimeout(250); };

  // ---------- Login ----------
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { ctx, pg } = await abrir({ tema, largura, entrar: false });
    conferir((await textos(pg, '.login__modo button')).join('|') === 'Termos de Uso|Política de Privacidade|Entrar com o Google|Criar conta com e-mail|Entrar', 'login: ' + await textos(pg, '.login__modo button'));
    await semVazar(pg, '.login__caixa', `login ${largura}`);
    await print(pg, `login-${tema}`);
    await ctx.close();
  }
  { // Google numa conta que já tem dados: entra e usa a foto.
    const { ctx, pg } = await abrir({ entrar: false });
    await pg.click('[data-prov=google]'); await pg.waitForSelector('.inicio');
    conferir(await pg.$('.cabecalho .avatar img'), 'foto do Google não aparece no alto');
    await ir(pg, 'perfil'); await print(pg, 'perfil-com-foto', true);
    // ver a foto grande: abre por cima da janela, e fechar volta para ela
    await pg.click('[data-pessoa]'); await pg.waitForSelector('[data-form-folha=pessoa]'); await pg.waitForTimeout(350); await print(pg, 'perfil-voce');
    for (const abre of ['.per-foto__acoes [data-ver-foto]', '.per-foto__ver']) {
      await pg.click(abre); await pg.waitForSelector('.visor--foto img'); await pg.waitForTimeout(400);
      const lado = await pg.$eval('.visor--foto img', (i) => { const r = i.getBoundingClientRect(); return i.naturalWidth && r.left >= 0 && r.right <= innerWidth && Math.abs(r.width - r.height) < 1 ? r.width : 0; });
      conferir(lado >= 280, `foto grande com ${lado}px`);
      if (abre.includes('acoes')) { await print(pg, 'perfil-foto-grande'); await pg.keyboard.press('Escape'); } else await pg.click('.visor__fechar');
      await pg.waitForSelector('.visor', { state: 'detached' });
      conferir(await pg.$('[data-form-folha=pessoa]'), 'fechar a foto fechou também a janela');
    }
    await ctx.close();
  }
  { // Google desligado no Firebase: aviso claro.
    const { ctx, pg } = await abrir({ entrar: false, popup: 'desligado' });
    await pg.click('[data-prov=google]'); await pg.waitForSelector('.login__erro:not([hidden])');
    console.log('desligado:', await texto(pg, '.login__erro'));
    await ctx.close();
  }
  { // E-mail que já tem senha: pede a senha uma vez e conecta.
    const { ctx, pg } = await abrir({ entrar: false, popup: 'existe' });
    await pg.click('[data-prov=google]'); await pg.waitForSelector('#login-email');
    await pg.fill('input[name=senha]', 'certa'); await pg.click('.login [type=submit]'); await pg.waitForSelector('.inicio');
    conferir(await pg.evaluate(() => window.__conectou) === 'google.com', 'não conectou o Google à conta de e-mail');
    await ctx.close();
  }
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) { // Já tem conta: entra, sem criar nada por engano.
    const { ctx, pg } = await abrir({ tema, largura, altura: largura === 320 ? 568 : 844, entrar: false });
    await pg.click('[data-email]'); await pg.waitForSelector('#login-email');
    await semVazar(pg, '.login__caixa', `entrar ${largura}`); await print(pg, `login-entrar-${tema}`);
    await pg.fill('input[name=email]', 'outro@exemplo.com'); await pg.fill('input[name=senha]', 'errada'); await pg.click('.login [type=submit]');
    await pg.waitForSelector('.login__erro:not([hidden])');
    conferir(await pg.$('.login') && !(await pg.evaluate(() => window.__gravacoes.length)), 'e-mail errado criou alguma coisa');
    await pg.click('[data-esqueci]'); await pg.waitForSelector('.login__erro.ok');

    // Criar com e-mail e senha: o que falta, e-mail que já existe e, por fim, a conta.
    const erro = () => texto(pg, '.login__erro');
    await pg.click('[data-criar]'); await pg.waitForSelector('[name=nome]');
    conferir(await pg.inputValue('[name=email]') === 'outro@exemplo.com' && await pg.getAttribute('[name=senha]', 'autocomplete') === 'new-password', 'criar perdeu o e-mail digitado');
    await semVazar(pg, '.login__caixa', `criar ${largura}`); await print(pg, `login-criar-${tema}`, true);
    await pg.click('.login [type=submit]'); conferir(/nome/.test(await erro()), 'criou sem nome');
    await pg.fill('[name=nome]', 'Ana Souza'); await pg.fill('[name=senha]', '1234567'); await pg.click('.login [type=submit]'); conferir(/8 caracteres/.test(await erro()), 'aceitou senha curta');
    await pg.fill('[name=senha]', 'segredo-longo'); await pg.fill('[name=email]', 'ana'); await pg.click('.login [type=submit]'); conferir(/não parece válido/.test(await erro()), 'aceitou e-mail inválido');
    await pg.fill('[name=email]', 'mauro@exemplo.com'); await pg.click('.login [type=submit]'); await pg.waitForSelector('[data-esqueci]');
    conferir(/já tem conta/.test(await erro()) && await pg.inputValue('[name=email]') === 'mauro@exemplo.com', 'e-mail repetido: ' + await erro());
    await print(pg, `login-repetido-${tema}`);
    await pg.click('[data-criar]'); await pg.fill('[name=nome]', 'Ana Souza'); await pg.fill('[name=email]', 'ana@exemplo.com'); await pg.fill('[name=senha]', 'segredo-longo');
    await pg.click('.login [type=submit]'); await t.passarApresentacao(pg); await pg.waitForSelector('.folha [name=regime]', { state: 'attached' }); await pg.waitForTimeout(500);
    conferir(/Ana/.test(await texto(pg, '.cabecalho')), 'cabeçalho sem o nome: ' + await texto(pg, '.cabecalho'));
    conferir(await pg.evaluate(() => window.__confirmacoes.join()) === 'ana@exemplo.com', 'não mandou a confirmação');
    await fecharFolha(pg); await pg.waitForSelector('[data-confirmar-email]'); await semVazar(pg, '.perfil', `perfil novo ${largura}`);
    await pg.locator('[data-confirmar-email]').scrollIntoViewIfNeeded(); await pg.waitForTimeout(3700); await print(pg, `perfil-confirmar-${tema}`);
    await pg.click('[data-confirmar-email]'); await pg.waitForFunction(() => window.__confirmacoes.length === 2);
    // Confirmou fora do app e voltou: com o Perfil aberto ou vindo de outra tela, o lembrete some.
    if (tema === 'claro') await pg.evaluate(() => { window.__confirmouEmail = true; document.dispatchEvent(new Event('visibilitychange')); });
    else { await pg.evaluate(() => { window.__confirmouEmail = true; location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio'); await ir(pg, 'perfil'); }
    await pg.waitForSelector('[data-confirmar-email]', { state: 'detached' });
    // Saiu: volta à mesma tela da primeira vez.
    await pg.click('[data-sair-conta]'); await pg.waitForSelector('.login');
    conferir(await texto(pg, '.login h1') === 'Crie sua conta', 'depois de sair não voltou à mesma tela');
    await ctx.close();
  }
  // Conectar o Google no Perfil quando ele já tem um acesso: vazio, sai do caminho; com dados, fica como está.
  for (const popup of ['ocupada', 'ocupada-com-dados']) for (const onde of popup === 'ocupada' ? ['nada'] : ['raiz', 'despesas', 'anexos']) {
    const { ctx, pg } = await abrir({ popup, tela: 'perfil' });
    await pg.evaluate((o) => { if (o === 'raiz') window.__dados['userData/novo'] = { perfil: {} }; else if (o !== 'nada') window.__dados[`userData/novo/${o}`] = [{ id: 1 }]; }, onde);
    await pg.click('[data-conectar=google]'); await pg.waitForFunction(() => document.querySelector('#avisos')?.textContent.trim());
    const fim = await pg.evaluate(() => ({ apagou: window.__apagouAcesso, conectou: window.__conectou, aviso: document.querySelector('#avisos').textContent }));
    conferir(popup === 'ocupada' ? fim.apagou === 'novo' && fim.conectou === 'google.com' && /conectada/.test(fim.aviso) : !fim.apagou && !fim.conectou && /outro acesso/.test(fim.aviso), `conectar (${onde}): ${JSON.stringify(fim)}`);
    conferir(await pg.$('.perfil'), 'a conta aberta saiu ao conectar');
    await ctx.close();
  }

  /** Folha Adicionais: a periculosidade desliga a insalubridade sem tirar nada do lugar. */
  async function conferirAdicionais(pg, onde) {
    const estado = () => pg.evaluate(() => {
      const l = document.querySelector('.folha [name=insalubridade]');
      return { posicoes: [...document.querySelectorAll('.folha .interruptor, .folha .campo, .folha [type=submit]')].map((e) => e.getBoundingClientRect().top), valor: l.value, desligada: l.disabled, visivel: l.checkVisibility(), dica: l.closest('.campo').querySelector('small').textContent };
    });
    const parados = (a, b) => a.posicoes.every((y, i) => Math.abs(y - b.posicoes[i]) <= 1); // 1 px: arredondamento da animação de entrada
    const tocar = async () => { await pg.click('.folha .interruptor:has([name=periculosidade])'); await pg.waitForTimeout(350); return estado(); };
    await pg.selectOption('.folha [name=insalubridade]', '20'); await pg.waitForTimeout(350);
    const antes = await estado(); await print(pg, `adicionais-${onde}-sem`);
    const com = await tocar(); await print(pg, `adicionais-${onde}-com`);
    conferir(com.visivel && com.desligada && com.valor === '0' && /Não acumula/.test(com.dica), `${onde}: insalubridade com periculosidade: ${JSON.stringify(com)}`);
    conferir(parados(com, antes), `${onde}: os campos mudaram de lugar: ${antes.posicoes} → ${com.posicoes}`);
    const depois = await tocar();
    conferir(parados(depois, antes) && depois.valor === '20' && !depois.desligada && depois.dica === antes.dica, `${onde}: a insalubridade não voltou: ${JSON.stringify(depois)}`);
    await tocar();
  }

  // ---------- Primeira visita ao Perfil: só o convite em destaque ----------
  {
    const { ctx, pg } = await abrir({ tela: 'perfil' });
    await pg.evaluate(() => { sessionStorage.removeItem('norte:foco-guia'); location.hash = '#/inicio'; });
    await pg.waitForTimeout(200);
    await ir(pg, 'perfil');
    if (await pg.$('.per-guia')) {
      await pg.click('.per-foco [data-comecar]'); await pg.waitForSelector('.folha-fundo--passos [data-form-folha=regime]');
      conferir(!(await pg.$('.per-foco')), 'destaque ficou por cima do passo a passo');
    }
    await ctx.close();
  }

  // ---------- Primeira vez: passo a passo ----------
  {
    const { ctx, pg } = await abrir({ entrar: false, popup: 'nova' });
    await pg.click('[data-prov=google]'); await t.passarApresentacao(pg); await pg.waitForSelector('.folha form');
    conferir(!/já usava/i.test(await texto(pg, '#norte')), 'a pergunta voltou'); await pg.waitForTimeout(400);
    await print(pg, 'guia-1');
    // conta nova: a primeira pergunta é como a pessoa trabalha, sem nada marcado
    conferir(await pg.$('[data-form-folha=regime]') && !(await pg.$('.folha [name=regime]:checked')), 'o regime não veio primeiro, ou veio marcado');
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(400);
    conferir(await pg.$('[data-form-folha=regime]'), 'passou sem regime');
    await pg.click('.folha .per-regime:has([value=CLT])'); await pg.click('.folha [type=submit]'); await pg.waitForSelector('[data-form-folha=salario]'); await pg.waitForTimeout(400);
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(200);
    conferir(await pg.$('[data-form-folha=salario]'), 'passou sem salário');
    // o valor se digita no campo, sem calculadora
    await pg.click('.folha [name=salario]'); await pg.waitForTimeout(150);
    conferir(!(await pg.$('.calc')) && await pg.getAttribute('.folha [name=salario]', 'inputmode') === 'numeric', 'a calculadora abriu na configuração inicial');
    await pg.keyboard.type('400000');
    conferir(await pg.inputValue('.folha [name=salario]') === '4.000,00', 'salário digitado: ' + await pg.inputValue('.folha [name=salario]'));
    const continuar = async (id) => { await pg.click('.folha [type=submit]'); await pg.waitForSelector(`[data-form-folha=${id}]`); await pg.waitForTimeout(150); };
    await continuar('contrato'); await continuar('pagamento'); await continuar('vale');
    conferir(!(await pg.$('.folha [name=temVale]:checked')), 'o vale veio marcado antes da escolha');
    await pg.click('.folha [type=submit]'); await pg.waitForTimeout(200);
    conferir(await pg.$('[data-form-folha=vale]'), 'passou sem dizer se tem vale');
    await pg.click('.folha .per-regime:has([name=temVale][value=Sim])'); await print(pg, 'guia-4');
    await continuar('adicionais'); await conferirAdicionais(pg, 'guia'); await continuar('dependentes'); await continuar('tom'); await continuar('pin');
    // o PIN é o último passo: cancelar volta para ele, fechar deixa o lembrete no Perfil
    await pg.waitForTimeout(300); await print(pg, 'guia-pin'); await semVazar(pg, '.folha', 'passo do PIN');
    await pg.click('.folha [type=submit]'); await pg.click('.bloqueio [data-lado]'); await pg.waitForSelector('.bloqueio', { state: 'detached' });
    conferir(await pg.isEnabled('[data-form-folha=pin] [type=submit]'), 'cancelar o PIN travou o passo');
    await fecharFolha(pg);
    conferir(/Falta só criar o seu PIN/.test(await texto(pg, '.per-guia')), 'fechou sem PIN e o Perfil não lembra');
    await pg.click('[data-criar-pin]'); await pg.waitForSelector('.bloqueio');
    for (const d of '25802580') { await pg.click(`.bloqueio [data-n="${d}"]`); await pg.waitForTimeout(250); }
    await pg.waitForSelector('.bloqueio', { state: 'detached' });
    conferir(await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem('norte:pin')); return p.soConfirma && !!p.resumo; }), 'o PIN da configuração não devia abrir o app');
    const pn = await ultima(pg, 'perfilNorte');
    conferir(pn.guia === true && pn.pctVale === 40, 'guia gravou errado: ' + JSON.stringify(pn));
    conferir(pn.adicionais.periculosidade === true && pn.adicionais.insalubridade === 0, 'adicionais gravados: ' + JSON.stringify(pn.adicionais));
    conferir(!(await pg.$('.per-guia')), 'convite do guia ficou na tela');
    await ir(pg, 'analise/mes'); await pg.waitForSelector('.ini-saldos');
    conferir((await textos(pg, '.ini-saldo__topo b')).slice(0, 2).join() === 'Salário,Vale', 'saldos de quem começou: ' + await textos(pg, '.ini-saldo__topo b'));
    await print(pg, 'inicio-novo', true); await semVazar(pg, '.analise', 'análise nova');
    await ctx.close();
  }

  // ---------- Conta vazia com a sessão já aberta: não repete o passo a passo ----------
  {
    const { ctx, pg } = await abrir({ entrar: false, dados: t.falso.replace("criar('teste', ['password']);\n\n// firebase-app", "criar('novo', ['google.com']);\n\n// firebase-app"), popup: 'nova' });
    await pg.click('[data-prov=google]'); await t.passarApresentacao(pg); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
    await fecharFolha(pg); await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.inicio'); await print(pg, 'inicio-vazio');
    await pg.reload(); await pg.waitForSelector('.inicio'); await pg.waitForTimeout(600);
    conferir(!(await pg.$('.per-passos')), 'o passo a passo abriu de novo ao recarregar');
    await ctx.close();
  }

  // ---------- Adicionais pelo Perfil, nos dois temas e em tela estreita ----------
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { ctx, pg } = await abrir({ tela: 'perfil', tema, largura });
    await abrirFolha(pg, '[data-folha=adicionais]'); await conferirAdicionais(pg, `perfil-${tema}`); await salvar(pg);
    conferir(/Periculosidade/.test(await texto(pg, '[data-folha=adicionais]')) && !/Insalubridade/.test(await texto(pg, '[data-folha=adicionais]')), 'resumo dos adicionais');
    // Reaberta com a periculosidade já gravada, a lista está lá, desligada.
    await abrirFolha(pg, '[data-folha=adicionais]');
    conferir(await pg.$eval('.folha [name=insalubridade]', (l) => l.disabled && l.checkVisibility()), 'insalubridade sumiu ao reabrir');
    await ctx.close();
  }

  // ---------- Perfil → meses ----------
  {
    const { ctx, pg } = await abrir({ tela: 'perfil' });
    await abrirFolha(pg, '[data-folha=salario]');
    await pg.fill('.folha [name=salario]', '900000'); await pg.selectOption('.folha [name=desde]', '2027-06'); await salvar(pg);
    const n = await ultima(pg, 'perfilNorte');
    conferir(JSON.stringify(n.reajustes).includes('"2027-06"'), 'reajuste não gravou: ' + JSON.stringify(n.reajustes));
    conferir(/7\.800,00/.test(await texto(pg, '[data-folha=salario]')), 'reajuste futuro mudou o salário de hoje');
    // Encerrar o fretado a partir de fevereiro, sem perder o passado.
    await abrirFolha(pg, '.per-linha:has-text("Fretado")');
    await pg.selectOption('.folha [name=desde]', '2027-02'); await pg.click('[data-encerrar]'); await pg.waitForSelector('.folha', { state: 'detached' });
    conferir(/Termina em fevereiro de 2027/.test(await texto(pg, '.per-linha:has-text("Fretado")')), 'fretado sem o fim');
    // Fretado acima do limite não passa.
    await abrirFolha(pg, '.per-linha:has-text("Fretado")'); await pg.fill('.folha [name=pct]', '9'); await pg.click('.folha [type=submit]'); await pg.waitForTimeout(150);
    conferir(await pg.$('.folha'), 'fretado de 9% foi aceito'); await fecharFolha(pg);

    await ir(pg, 'salario');
    for (let i = 0; i < 6; i++) await pg.click('[data-mes="1"]');
    conferir(/9\.000,00/.test(await texto(pg, '[data-linha=salario]')) && !(await pg.$('[data-linha=fretado]')), 'junho não usou o reajuste ou manteve o fretado');
    // Trocar um valor só em junho.
    await abrirFolha(pg, '[data-cai=salario]'); await pg.click('[data-trocar]'); await pg.waitForSelector('[data-form-folha=trocar]');
    await pg.fill('.folha [name=valor]', '333333'); await salvar(pg);
    conferir(/3\.333,33/.test(await texto(pg, '[data-cai=salario]')) && /Valor editado/.test(await texto(pg, '[data-cai=salario]')), 'valor de junho não ficou');
    await print(pg, 'junho-editado', true);
    await ir(pg, 'extrato'); await pg.click('[data-aba=entradas]');
    conferir(/3\.333,33/.test(await texto(pg, '[data-receber=salario]')), 'extrato de junho não usa o valor editado');
    await print(pg, 'extrato-junho', true);
    await ctx.close();
  }

  // ---------- Férias e bônus: saldos extras no Início ----------
  {
    const { ctx, pg } = await abrir({ tela: 'salario' });
    for (let i = 0; i < 5; i++) await pg.click('[data-mes="1"]'); // maio
    await abrirFolha(pg, '.sal-por [data-editar=ferias]'); await pg.click('.folha .interruptor:has([name=ferias])');
    await pg.fill('.folha [name=feriasInicio]', '2027-05-17'); await pg.waitForTimeout(100);
    conferir(await pg.inputValue('.folha [name=feriasVolta]') === '2027-06-16', 'volta das férias errada: ' + await pg.inputValue('.folha [name=feriasVolta]'));
    await pg.fill('.folha [name=feriasVolta]', '2027-06-18'); await pg.waitForTimeout(100);
    conferir(/2 dias além/.test(await texto(pg, '[data-nota-volta]')), 'banco de horas sem aviso');
    await print(pg, 'folha-ferias'); await salvar(pg);
    await print(pg, 'maio-ferias', true);
    await abrirFolha(pg, '.sal-por [data-editar=bonus]'); await pg.fill('.folha [name=bonusVal]', '200000');
    await pg.click('.folha .segmento__op:has-text("Em outro dia")'); await pg.fill('.folha [name=bonusDia]', '25'); await salvar(pg);
    conferir(await pg.$('[data-cai=bonus]') && await pg.$('[data-cai=ferias]'), 'maio sem férias ou bônus');
    // Mais 30 dias no mesmo ano: bloqueado com aviso.
    for (let i = 0; i < 3; i++) await pg.click('[data-mes="1"]');
    await abrirFolha(pg, '.sal-por [data-editar=ferias]'); await pg.click('.folha .interruptor:has([name=ferias])'); await pg.click('.folha [type=submit]'); await pg.waitForTimeout(250);
    conferir(await pg.$('.folha'), 'deixou marcar mais de 30 dias de férias'); console.log('férias demais:', await texto(pg, '#avisos'));
    await fecharFolha(pg);

    await ir(pg, 'analise/mes');
    for (let i = 0; i < 5; i++) await pg.click('.analise [data-passo="1"]');
    const nomes = await textos(pg, '.ini-saldo__topo b');
    console.log('maio:', await textos(pg, '.ini-saldo'));
    conferir(nomes.includes('Férias') && nomes.includes('Bônus') && nomes.includes('Salário'), 'saldos de maio: ' + nomes);
    await pg.evaluate(() => document.querySelector('#ini-saldos-titulo').scrollIntoView({ block: 'center' })); await pg.waitForTimeout(500);
    await print(pg, 'inicio-maio');

    // Gasto que sai das férias.
    await ir(pg, 'extrato'); await pg.click('.barra-telas__novo'); await pg.waitForSelector('.form-lanc');
    await pg.fill('.folha [name=descricao]', 'Passagem'); await pg.fill('.folha [name=valor]', '800,00');
    await pg.selectOption('.folha [name=categoria]', { index: 1 });
    for (const n of ['dataLancamento', 'vencimento']) await pg.fill(`.folha [name=${n}]`, '2027-05-20');
    await pg.waitForTimeout(150);
    const ops = await textos(pg, '.folha [name=origemManual] option');
    conferir(ops.some((o) => /Férias/.test(o)) && ops.some((o) => /Bônus/.test(o)), 'Sai de sem férias/bônus: ' + ops);
    await pg.selectOption('.folha [name=origemManual]', 'Férias'); await t.comoPagou(pg); await print(pg, 'lancar-das-ferias');
    await salvar(pg);
    await ir(pg, 'analise/mes'); for (let i = 0; i < 5; i++) await pg.click('.analise [data-passo="1"]');
    await abrirFolha(pg, '[data-saldo=ferias]');
    conferir(/800,00/.test(await texto(pg, '.folha .ini-conta-mes')), 'gasto não saiu das férias: ' + await texto(pg, '.folha .ini-conta-mes')); await print(pg, 'saldo-ferias'); await fecharFolha(pg);
    await ctx.close();
  }

  // ---------- "Vale já caiu na conta?" ----------
  {
    const { ctx, pg } = await abrir();
    const total = await texto(pg, '.ini-hoje .ini-total b');
    await abrirFolha(pg, '.ini-pergunta'); await pg.click('[data-lancar]'); await pg.waitForSelector('[data-form-folha=receber]');
    await print(pg, 'recebi'); await salvar(pg);
    const doc = await pg.evaluate(() => window.__gravacoes.filter((g) => g[1].includes('/despesas/')).map((g) => g[2]).pop());
    conferir(doc?.recebimento === 'vale' && doc.pago && Number(doc.valor) === 3120, 'vale lançado errado: ' + JSON.stringify(doc));
    conferir(await texto(pg, '.ini-hoje .ini-total b') !== total, 'saldo não somou o vale');
    await abrirFolha(pg, '.ini-pergunta'); await pg.click('[data-incluso]'); await pg.waitForSelector('.folha', { state: 'detached' });
    conferir((await ultima(pg, 'recebimentos'))['12/2026'], 'não marcou o recebido');
    conferir(!(await pg.$('.ini-pergunta[data-recebeu]')), 'pergunta não sumiu');
    // No extrato, o vale lançado não pode aparecer duas vezes.
    await ir(pg, 'extrato'); await pg.click('[data-aba=entradas]');
    conferir((await textos(pg, '.ext-linha__texto b')).filter((x) => x === 'Vale').length === 1, 'vale em dobro no extrato');
    // Mês que vem: a projeção de cada dinheiro, e editar só o previsto do mês.
    await pg.click('.ext-mes [data-mes="1"]'); await pg.waitForSelector('[data-projecao=vale]', { state: 'attached' });
    const antes = await texto(pg, '[data-projecao=vale]');
    await print(pg, 'extrato-projecao');
    await abrirFolha(pg, '[data-receber=vale]');
    conferir(!(await pg.$('[data-lancar]')), 'não dá para efetivar o que é do mês que vem');
    await print(pg, 'recebimento');
    await pg.click('[data-mudar]'); await pg.waitForSelector('[data-form-folha=mudar]');
    await pg.fill('[name=valor]', '150000'); await pg.fill('[name=data]', '2027-01-15');
    await print(pg, 'editar-previsto'); await salvar(pg);
    const novo = await pg.evaluate(() => window.__gravacoes.filter((g) => g[1].includes('/despesas/')).map((g) => g[2]).pop());
    conferir(novo?.recebimento === 'vale' && !novo.pago && novo.vencimento === '15/01/2027', 'previsto editado errado: ' + JSON.stringify(novo));
    conferir((await textos(pg, '.ext-linha__texto b')).filter((x) => x === 'Vale').length === 1, 'vale editado em dobro');
    conferir(await texto(pg, '[data-projecao=vale]') !== antes, 'projeção não acompanhou o valor');
    await abrirFolha(pg, '[data-ver-resumo]'); await pg.click('.folha [data-projecao=salario]'); await pg.waitForTimeout(400); await print(pg, 'projecao-salario'); await fecharFolha(pg);
    await ir(pg, 'salario'); await print(pg, 'salario-projecao');
    await ctx.close();
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
