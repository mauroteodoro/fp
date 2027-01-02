// Rodada 4, 1.1: o "pode gastar" lido na tela em quatro lugares (Carteira, Análise, conversa
// nova e conversa antiga reaberta) tem de ser o mesmo, com a mesma data. Data: 31/12/2026.
// Uso: node tests/navegador/consistencia.cjs <pasta-de-saida>
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const conta = (id, descricao, valor, vencimento, natureza = 'Despesa') => `{ id: ${id}, descricao: '${descricao}', valor: '${valor}', natureza: '${natureza}', compoeResumo: true, categoria: 'Compras', contaId: 'conta_1', pago: false, vencimento: '${vencimento}' },`;
  const dados = t.falso.replace(/const DADOS = \{[^]*?\n\};/, `const DADOS = { 'userData/teste': { termos: { versao: '9999-12-31' }, perfil: { nome: 'Mauro Teodoro', regime: 'CLT', temVale: 'Não', cidade: 'Iperó - SP' }, configHolerite: {}, metas: [] },
    'userData/teste/contas': [{ id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 1674.79, ordem: 0 }],
    'userData/teste/despesas': [${conta(1, 'Fatura Itaú', '400.00', '10/01/2027')}${conta(2, 'Fatura PJ', '500.00', '17/01/2027')}${conta(3, 'Pagamento', '2000.00', '31/01/2027', 'Receita')}], 'userData/teste/categorias': [] };`);
  t.conferir(dados !== t.falso, 'os dados falsos mudaram');
  const quando = new Date(2026, 11, 31, 20, 0);
  await Promise.all([['claro', 390, 844], ['escuro', 390, 844], ['claro', 1280, 860], ['escuro', 1280, 860]].map(async ([tema, largura, altura]) => {
    const { ctx, pg } = await t.abrir({ tema, largura, altura, dados, quando });
    const nome = (x) => `${x}-${largura}-${tema}`;
    const tem = (onde, s, ...quais) => { for (const q of ['R$ 774,79', ...quais]) t.conferir(s.replace(/\u00a0/g, ' ').includes(q), `${onde} ${largura}: sem ${q} em "${s}"`); };
    tem('Carteira', await t.texto(pg, '[data-gastar]'), '31 de janeiro de 2027');
    await t.print(pg, nome('1-carteira'));
    await pg.click('[data-gastar]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(400);
    tem('Detalhe', await t.texto(pg, '.folha'), 'R$ 1.674,79', 'R$ 900,00', '31/01', '17/01', 'Livre é', 'Pode gastar é');
    await t.semVazar(pg, '.folha', 'detalhe'); await t.print(pg, nome('1-carteira-detalhe'));
    await pg.click('[data-ir-frente]'); await pg.waitForSelector('.ana-gastar'); await pg.waitForTimeout(400);
    tem('À frente', await t.texto(pg, '.ana-gastar'), 'R$ 24,99', '31/01', 'R$ 1.674,79', 'R$ 900,00');
    await t.semVazar(pg, '.analise', 'à frente'); await t.print(pg, nome('2-a-frente'));
    await pg.click('.ana-modo [data-modo=mes]'); await pg.waitForSelector('.ana-gastar-linha');
    tem('Análise', await t.texto(pg, '.ana-gastar-linha'), 'R$ 24,99', '31/01');
    await t.semVazar(pg, '.analise', 'análise'); await t.print(pg, nome('2-analise'));
    // uma conversa de antes, com o número que o app dizia então
    await pg.evaluate(() => localStorage.setItem('norte:conversas:teste', JSON.stringify([{ id: 'antiga', em: Date.now() - 9 * 36e5, titulo: 'quanto posso gastar?', falas: [{ de: 'voce', texto: 'quanto posso gastar?' }, { de: 'ele', texto: 'Dá para gastar até R$ 1.674,79, o mesmo número da Carteira. Dá R$ 54,03 por dia até 31/01.' }, { de: 'voce', texto: 'e meu saldo?' }, { de: 'ele', texto: 'Seu saldo é R$ 2.310,00.' }] }])));
    if (largura < 1024) { await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); } else await pg.click('.barra-telas [data-assistente]');
    await pg.waitForSelector('.as-caixa');
    await pg.fill('[name=pergunta]', 'quanto posso gastar?'); await pg.click('.as-enviar'); await pg.waitForTimeout(700);
    tem('Conversa nova', await t.texto(pg, '.as-fala:last-child'), 'R$ 24,99', '31/01', 'Abrir Carteira');
    await t.print(pg, nome('3-conversa-nova'));
    await pg.click('[data-historico]'); await pg.click('[data-abrir-conversa=antiga]'); await pg.waitForSelector('.as-velha'); await pg.waitForTimeout(400);
    tem('Conversa antiga', await t.texto(pg, '.as-agora'), 'R$ 24,99', '31/01');
    t.conferir(await pg.locator('.as-velha').count() === 2, 'as duas respostas velhas marcadas');
    await t.semVazar(pg, '.as', 'conversa antiga'); await t.print(pg, nome('4-conversa-antiga'));
    await ctx.close();
  }));
  await t.terminar();
})();
