// Eventos do Calendário: marcar pelo dia, reserva no "pode gastar", aviso antes de gastar,
// fechar com o real. Uso: node tests/navegador/eventos.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

const feito = (id, data, real, previsto) => ({ id, titulo: 'Churrasco', tipo: 'churrasco', data, estimativa: null, fechado: { em: '01/12/2026', previsto, n: 1, estimado: false, informado: real } });
const historico = [feito('h1', '2026-09-12', 80, 90), feito('h2', '2026-10-10', 90, 80), feito('h3', '2026-11-14', 110, 85), feito('h4', '2026-12-06', 130, 90)];
/** Os números do aceite: 200 na conta, nada entra, churrasco costuma custar 100. */
const aceite = (falso, { eventos = historico, lancamentos = [] } = {}) => falso.replace('window.__dados = DADOS;', `
  DADOS['userData/teste'] = { termos: DADOS['userData/teste'].termos, perfil: { nome: 'Mauro Teodoro', regime: 'PJ' }, eventos: ${JSON.stringify(eventos)} };
  DADOS['userData/teste/contas'] = [{ id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 200, ordem: 0 }];
  DADOS['userData/teste/despesas'] = ${JSON.stringify(lancamentos)};
  window.__dados = DADOS;`);

(async () => {
  const t = await preparar(process.argv[2]);
  const { abrir, conferir, texto, semVazar, print, terminar, falso, fecharFolha } = t;
  const limpo = async (pg, sel) => (await texto(pg, sel)).replace(/\u00a0/g, ' ');
  const quando = new Date(2027, 0, 5, 10, 0);
  await Promise.all([['claro', 390, 844], ['escuro', 360, 740], ['claro', 1280, 800], ['escuro', 1280, 800], ['claro', 320, 640]].map(async ([tema, largura, altura]) => {
    const n = `${tema}-${largura}`;
    const { pg } = await abrir({ tema, largura, altura, tela: 'calendario', dados: aceite(falso), quando });
    await pg.waitForSelector('.cal-fita');
    conferir(await pg.locator('.cal-eventos').count() === 0, `${n}: sem evento, nada a mais na tela`);
    await pg.$eval('.cal-dia[data-dia="16"]', (b) => b.click()); await pg.waitForTimeout(500);
    await pg.click('[data-marcar]'); await pg.waitForSelector('[data-form-folha=evento]'); await pg.waitForTimeout(350);
    conferir(await pg.locator('[name=tipo]:checked').count() === 0, `${n}: nenhum tipo vem escolhido`);
    await pg.locator('.ev-tipos label', { hasText: 'Churrasco' }).click();
    const previa = await limpo(pg, '[data-efeito]');
    conferir(/R\$ 100,00.*aseado em 4 churrascos.*R\$ 80,00 a R\$ 130,00.*Pode gastar: R\$ 100,00/.test(previa), `${n}: prévia: ${previa}`);
    await semVazar(pg, '.folha', `${n} marcar`); await print(pg, `${n}-1-marcar`);
    await pg.click('[data-form-folha=evento] [type=submit]'); await pg.waitForSelector('.cal-linha[data-evento]'); await pg.waitForTimeout(3600);
    conferir(/1 evento marcado ?R\$ 100,00/.test(await limpo(pg, '.cal-eventos')), `${n}: resumo ${await limpo(pg, '.cal-eventos')}`);
    await semVazar(pg, '.cal-agenda', `${n} calendário`); await print(pg, `${n}-2-dia`);
    await pg.click('.cal-linha[data-evento]'); await pg.waitForSelector('.ev-teto'); await pg.waitForTimeout(350);
    conferir(/Até 16\/01 você pode gastar no máximo ?R\$ 100,00/.test(await limpo(pg, '.ev-teto')), `${n}: teto ${await limpo(pg, '.ev-teto')}`);
    await semVazar(pg, '.folha', `${n} evento`); await print(pg, `${n}-3-evento`);
    await pg.$eval('[name=se]', (i) => { i.value = '130,00'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    conferir(/Faltam R\$ 30,00 em 16\/01, e quem aperta é este evento/.test(await limpo(pg, '[data-se-diz]')), `${n}: se gastar: ${await limpo(pg, '[data-se-diz]')}`);
    await pg.$eval('[data-se]', (e) => e.scrollIntoView({ block: 'center' })); await print(pg, `${n}-4-se-gastar`);
    await fecharFolha(pg);
    await pg.click('[data-eventos]'); await pg.waitForSelector('[data-ver-evento]'); await pg.waitForTimeout(300);
    conferir(/Cabe\. São R\$ 100,00/.test(await limpo(pg, '.folha')), `${n}: todos juntos ${await limpo(pg, '.folha')}`);
    await semVazar(pg, '.folha', `${n} todos`); await print(pg, `${n}-5-todos`); await fecharFolha(pg);

    // gasto que come a reserva: avisa antes; ligado ao evento, não avisa
    await pg.click('[data-lancar]'); await pg.waitForSelector('.folha [name=descricao]');
    await pg.$eval('.folha form', (f) => { f.elements.descricao.value = 'Tênis'; f.elements.valor.value = '130,00'; f.elements.categoria.selectedIndex = 1; f.elements.contaId.value = 'conta_1'; f.elements.dataLancamento.value = '2027-01-05'; f.elements.vencimento.value = '2027-01-05'; });
    conferir(await pg.$eval('.folha [name=eventoId]', (s) => s.value) === '', `${n}: o evento não vem escolhido`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('[data-corrigir]'); await pg.waitForTimeout(300);
    conferir(/Aperta um evento.*faltam R\$ 30,00 para Churrasco, em 16\/01/.test(await limpo(pg, '.folha')), `${n}: aviso ${await limpo(pg, '.folha')}`);
    await print(pg, `${n}-6-aviso`);
    await pg.click('[data-corrigir]'); await pg.selectOption('.folha [name=eventoId]', { label: 'Churrasco, 16/01' }); await t.comoPagou(pg);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
    conferir(await pg.evaluate(() => window.__dados['userData/teste/despesas'].some((d) => d.descricao === 'Tênis' && d.eventoId)) || await pg.evaluate(() => JSON.stringify(window.__gravacoes).includes('eventoId')), `${n}: a etiqueta foi gravada`);
    // a Carteira diz o mesmo número da tela do evento
    await pg.click('.cal-linha[data-evento]'); await pg.waitForSelector('.ev-teto');
    const teto = (await limpo(pg, '.ev-teto b')); await fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('.ini-gastar, [data-gastar]').catch(() => {}); await pg.waitForTimeout(500);
    conferir((await limpo(pg, 'main, #norte, body')).includes(teto), `${n}: a Carteira não mostra ${teto}`);
  }));

  // passou do dia: fica pendente, fecha com o real e vira histórico
  const aberto = { id: 'ch', titulo: 'Churrasco da Ana', tipo: 'churrasco', data: '2027-01-03', estimativa: null, marcado: { valor: 100, n: 4 }, fechado: null };
  const gasto = { id: 5, transacaoId: 5, descricao: 'Mercado', natureza: 'Despesa', categoria: 'Alimentação', contaId: 'conta_1', valor: '61.88', pago: true, vencimento: '03/01/2027', dataLancamento: '03/01/2027', eventoId: 'ch', itens: [{ nome: 'Cerveja Pilsen 350ml', qtd: 12, un: 'un', preco: 3.49, valor: 41.88 }, { nome: 'Carvão 5 kg', valor: 20 }] };
  const { pg } = await abrir({ tema: 'escuro', largura: 390, tela: 'calendario', dados: aceite(falso, { eventos: [...historico, aberto], lancamentos: [gasto] }), quando });
  await pg.waitForSelector('.cal-linha[data-evento=ch]');
  await pg.click('.cal-linha[data-evento=ch]'); await pg.click('[data-fechar-evento]'); await pg.waitForSelector('[data-form-folha=fechar-evento]');
  await pg.click('[data-form-folha=fechar-evento] [type=submit]'); await pg.waitForSelector('[data-reabrir]'); await pg.waitForTimeout(3600);
  const fim = await limpo(pg, '.folha');
  conferir(/Fechado.*R\$ 38,12 a menos que o previsto.*Cerveja Pilsen 350ml.*12 un.*Carvão/.test(fim), `fechado: ${fim}`);
  await print(pg, 'fechado');
  await terminar();
})();
