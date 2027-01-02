// Assistente: responde no aparelho, só grava depois do Confirmar e, com a IA
// ligada (servidor falso), usa as ferramentas e não manda nome nem e-mail.
const { preparar } = require('./comum.cjs');

// o servidor (servidor/app.js) de mentira: na 1ª volta pede uma ferramenta, na 2ª responde
const pedidos = [];
const IA_FALSA = (ctx) => ctx.route('**/ia', async (r) => {
  const corpo = r.request().postDataJSON();
  pedidos.push({ corpo, conta: r.request().headers().authorization });
  const ultima = corpo.conversa.at(-1), pergunta = corpo.conversa.findLast((m) => m.role === 'user').content;
  if (/acabou/.test(pergunta)) return r.fulfill({ status: 429, json: { erro: 'parte', cota: { resta: 0, geral: 40 } } });
  if (/enrolar/.test(pergunta)) return r.fulfill({ json: { texto: '', pedidos: [{ id: 'c', nome: 'perguntar_ao_app', args: '{"pergunta":"como fica março"}' }] } });
  if (/desembolso/.test(pergunta) && corpo.mexer === false) return r.fulfill({ json: { texto: '', pedidos: [], mexer: true } });
  if (/padaria|desembolso/.test(pergunta)) return r.fulfill({ json: { texto: '', pedidos: [{ id: 'b', nome: 'preparar_lancamento', args: '{"natureza":"Despesa","descricao":"Pão","valor":12}' }] } });
  if (ultima.role === 'user') return r.fulfill({ json: { texto: '', pedidos: [{ id: 'a', nome: 'consultar_periodo', args: '{"de":"2026-12-01","ate":"2026-12-31"}' }] } });
  return r.fulfill({ json: { texto: 'Resposta da **IA**', pedidos: [], cota: { resta: 57, geral: 90 } } });
});

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { pg, ctx } = await t.abrir({ tema, largura });
    const enviar = async (q) => { await pg.fill('.as-caixa textarea', q); await pg.press('.as-caixa textarea', 'Enter'); await pg.waitForTimeout(250); };
    const gravadas = () => pg.evaluate(() => window.__gravacoes.length);
    // o tom é escolhido uma vez, em Configurações; a conversa não tem seletor
    await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('[data-tom="sincerao"]');
    await pg.click('[data-tom="sincerao"]');
    await t.semVazar(pg, '.conf', `configurações ${largura}`);
    await t.print(pg, `configuracoes-${tema}-${largura}`, true);
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-mais]');
    await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); await pg.waitForSelector('.as-caixa');
    t.conferir(await pg.locator('.as [name=tom]').count() === 0, 'seletor de tom ainda na conversa');
    await enviar('quanto gastei este mês?');
    t.conferir(/você gastou R\$/.test(await t.texto(pg, '.as-falas')), `sem total (${largura})`);
    await enviar('gastei 25,90 no mercado ontem');
    t.conferir((await gravadas()) === 0, 'gravou antes de confirmar');
    await t.confirmarCartao(pg);
    t.conferir((await gravadas()) > 0, 'não gravou depois de confirmar');
    t.conferir(/Salvo no extrato/.test(await t.texto(pg, '.as-falas')), 'sem aviso de salvo');
    await t.semVazar(pg, '.as', `assistente ${largura}`);
    await t.print(pg, `assistente-${tema}-${largura}`);
    await t.fecharFolha(pg);
    await ctx.close();
  }
  // o caso do Mauro (25/dez): período com fim, correção depois de lançar, mudar, apagar, transferir e o histórico
  {
    const { pg: p2, ctx } = await t.abrir({ largura: 390 });
    const dizer = async (q) => { await p2.fill('.as-caixa textarea', q); await p2.press('.as-caixa textarea', 'Enter'); await p2.waitForTimeout(300); };
    const falas = () => t.texto(p2, '.as-falas'), ultima = () => t.texto(p2, '.as-fala:last-child');
    const taxa = () => p2.evaluate(() => window.__gravacoes.map((g) => JSON.stringify(g)).filter((g) => /Taxa/i.test(g)).at(-1) || '');
    await p2.click('[data-mais]'); await p2.click('[data-assistente-mais]'); await p2.waitForSelector('.as-caixa');
    await dizer('Lança um gasto de 500 reais, taxa de obra, casa 289T, desde o dia 20 de março de 2027 até o dia 20 de outubro de 2027, categoria Moradia');
    t.conferir(/Taxa de obra - Casa 289T/.test(await ultima()) && /20\/10\/2027, 8 vezes/.test(await ultima()), `período: ${await ultima()}`);
    t.conferir(await p2.locator('[data-campo=subcategoria]').inputValue() === '' && /Compra do imóvel/.test(await t.texto(p2, '.as-sub')), 'a subcategoria é só sugestão');
    // a conta sai do uso, dita como sugestão; conta a pagar não traz forma
    t.conferir(await p2.locator('[data-por=forma][aria-pressed=true]').count() === 0 && await p2.locator('[data-por=conta][aria-pressed=true]').count() === 1 && /conta\? sugestão/.test(await ultima()), `conta pelo uso: ${await ultima()}`);
    await t.print(p2, 'periodo');
    await dizer('o valor é 600');
    t.conferir(/Trocado pelo de baixo/.test(await falas()) && /600,00/.test(await ultima()) && await p2.locator('[data-confirmar]').count() === 1, 'correção antes de confirmar');
    await t.confirmarCartao(p2);
    t.conferir(/202711/.test(await taxa()), `sem fim gravado: ${await taxa()}`);
    await dizer('o lançamento não está correto, de março era até setembro apenas e não era uma conta fixa eterna');
    t.conferir(/outubro de 2027/.test(await ultima()) && /setembro de 2027/.test(await ultima()), `perdeu o assunto: ${await ultima()}`);
    await t.semVazar(p2, '.as', 'mudança'); await t.print(p2, 'mudanca');
    await t.confirmarCartao(p2);
    t.conferir(/202710/.test(await taxa()), 'a correção não foi gravada');
    await dizer('transfere 300 do Itaú para o Nubank');
    t.conferir(await p2.locator('[data-confirmar]').count() === 1 && /De\s*Itaú/.test(await ultima()), `transferência: ${await ultima()}`);
    await p2.click('[data-cancelar]');
    await dizer('apaga o aluguel');
    t.conferir(await p2.locator('[data-escopo] option').count() === 3, 'apagar uma fixa pergunta quais meses');
    await t.semVazar(p2, '.as', 'apagar'); await t.print(p2, 'apagar');
    const antes = await p2.evaluate(() => window.__gravacoes.length);
    await p2.click('[data-cancelar]'); await p2.waitForTimeout(200);
    t.conferir(await p2.evaluate(() => window.__gravacoes.length) === antes, 'cancelar não pode gravar');
    await dizer('apaga a padaria'); await t.confirmarCartao(p2);
    t.conferir(/Apagado do extrato/.test(await falas()), 'não apagou');
    // nova conversa, e a de antes volta com o mesmo assunto
    await p2.click('[data-nova-conversa]');
    t.conferir(await p2.locator('[data-nova-conversa]').isHidden(), 'conversa vazia oferece nova conversa');
    t.conferir(!/Taxa de obra/.test(await falas()), 'nova conversa veio com a antiga');
    await p2.click('[data-historico]'); await p2.waitForSelector('.as-historico');
    t.conferir(await p2.locator('[data-abrir-conversa]').count() === 1, 'conversa não ficou guardada');
    await t.semVazar(p2, '.as-historico', 'histórico'); await t.print(p2, 'historico');
    await p2.click('[data-abrir-conversa]'); await p2.waitForSelector('.as-caixa');
    t.conferir(/Taxa de obra/.test(await falas()), 'a conversa antiga não abriu');
    await dizer('quanto gastei este mês?');
    t.conferir(/você gastou R\$/.test(await ultima()), 'não continua a conversa antiga');
    await p2.click('[data-historico]'); await p2.click('[data-folha-voltar]'); await p2.waitForSelector('.as-caixa');
    await p2.click('[data-historico]'); await p2.click('[data-apagar-conversa]');
    t.conferir(/Nenhuma conversa guardada/.test(await t.texto(p2, '.as-historico')), 'não apagou a conversa');
    await ctx.close();
  }
  // falar do jeito de cada um: o pedido fica de fora; se o nome ainda parecer conversa, a IA arruma só o texto
  {
    const revisadas = [];
    const { pg: pf, ctx } = await t.abrir({ rotas: async (c) => { await IA_FALSA(c); await c.route('**/lancar', (r) => { revisadas.push(r.request().postDataJSON().texto); return r.fulfill({ json: { descricao: 'Negócio da feira', observacao: '', categoria: '', subcategoria: '' } }); }); } });
    await pf.click('[data-mais]'); await pf.click('[data-assistente-mais]'); await pf.waitForSelector('.as-caixa');
    const dizer = async (q) => { await pf.fill('.as-caixa textarea', q); await pf.press('.as-caixa textarea', 'Enter'); await pf.waitForTimeout(500); };
    const cartao = async () => (await pf.locator('.as-conf').last().innerText()).replace(/\s+/g, ' ');
    const inteira = 'Ó, coloca para mim, fazendo o favor, o lançamento de um gasto a partir de dia 20 de março de 2027 e vai até outubro de 2027, também no dia 20. A forma de pagamento será no Pix. E é no valor de R$ 1.000. A conta é do Itaú. A descrição é taxa de obra casa 289T. E coloque na observação que é uma estimativa no valor de R$ 2.000 que será dividido entre mim e a Isa.';
    await dizer(inteira);
    const c = await cartao();
    t.conferir(/Descrição Taxa de obra - Casa 289T Valor R\$ 1\.000,00 todo mês/.test(c) && /20\/10\/2027, 8 vezes/.test(c) && /Observação É uma estimativa no valor de R\$ 2\.000 que será dividido entre mim e a Isa/.test(c), `fala natural: ${c}`);
    t.conferir(!revisadas.length, 'gastou IA sem precisar');
    await t.semVazar(pf, '.as', 'fala natural'); await t.print(pf, 'fala-natural');
    await dizer(inteira);
    t.conferir(await pf.locator('[data-confirmar]').count() === 1, 'dito de novo, ficaram dois cartões abertos');
    await pf.click('[data-cancelar]');
    await dizer('lança 50 reais daquele negócio que eu peguei lá na feira');
    t.conferir(revisadas.length === 1 && /Descrição Negócio da feira/.test(await cartao()), `a IA não arrumou o nome: ${await cartao()}`);
    await ctx.close();
  }
  // no computador: nada encosta no menu nem na borda, e todo botão diz o que faz
  for (const [largura, tema, fino] of [[1440, 'claro', true], [1024, 'escuro', false]]) {
    const { pg: pc, ctx } = await t.abrir({ largura, altura: 900, tema });
    if (fino) { await pc.click('.lado__recolher'); await pc.waitForTimeout(500); }
    const onde = `${largura} ${fino ? 'recolhido' : 'aberto'}`;
    const caixa = (s) => pc.locator(s).first().boundingBox();
    const nome = (s) => pc.locator(s).first().evaluate((x) => { const e = getComputedStyle(x, '::after'); return e.visibility === 'visible' ? e.content : ''; });
    const dica = async (s, texto) => { await pc.hover(s); await pc.waitForTimeout(500); t.conferir((await nome(s)).includes(texto), `${onde}: ${texto} sem nome ao passar o mouse`); };
    const margens = async (vazio) => {
      const menu = await caixa('.lado__recolher'), volta = await caixa('[data-folha-voltar]'), x = await caixa('.as-historico [data-fechar]');
      t.conferir(volta.x >= menu.x + menu.width + 8, `${onde}: a seta de voltar bate na do menu`);
      t.conferir(largura - x.x - x.width >= 20, `${onde}: o X encosta na borda`);
      const meio = await caixa(vazio ? '.as-vazio' : '.as-historico ul');
      t.conferir(meio.x >= menu.x + menu.width + 20 && meio.width <= 640, `${onde}: a lista não está na coluna`);
    };
    await pc.locator('[data-assistente]:visible').first().click(); await pc.waitForSelector('.as-caixa');
    t.conferir(await pc.locator('[data-nova-conversa]').isHidden(), `${onde}: conversa vazia oferece nova conversa`);
    t.conferir(await pc.locator('[data-historico]').innerText() === 'Conversas', `${onde}: o histórico não diz o nome`);
    await dica('.as [data-fechar]', 'Fechar'); await dica('.as-mic', 'Falar'); await dica('.as-enviar', 'Enviar');
    await pc.click('[data-historico]'); await pc.waitForSelector('.as-vazio'); await pc.waitForTimeout(500);
    await margens(true); await dica('[data-folha-voltar]', 'Voltar'); await t.print(pc, `pc-vazio-${largura}`);
    await pc.click('[data-folha-voltar]');
    await pc.fill('.as-caixa textarea', 'quanto gastei este mês?'); await pc.press('.as-caixa textarea', 'Enter');
    await pc.waitForSelector('[data-nova-conversa]:visible'); await t.print(pc, `pc-conversa-${largura}`);
    await pc.click('[data-historico]'); await pc.waitForSelector('.as-conversa'); await pc.waitForTimeout(500);
    await margens(false); await dica('[data-apagar-conversa]', 'Apagar esta conversa');
    t.conferir((await caixa('.as-nova')).width < 260, `${onde}: Nova conversa grande demais`);
    await t.print(pc, `pc-lista-${largura}`);
    await pc.click('.as-nova'); await pc.waitForSelector('.as-caixa');
    await pc.click('[data-historico]'); await pc.waitForSelector('.as-conversa');
    t.conferir(await pc.locator('.as-nova').count() === 0, `${onde}: conversa vazia oferece outra no histórico`);
    await ctx.close();
  }
  const { pg } = await t.abrir({ rotas: IA_FALSA, ignorar: /status of 429/ });
  await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); await pg.waitForSelector('.as-caixa');
  const enviar = async (q) => { await pg.fill('.as-caixa textarea', q); await pg.press('.as-caixa textarea', 'Enter'); await pg.waitForTimeout(700); };
  t.conferir(await pg.locator('.as .interruptor').count() === 0, 'a conversa não pede para habilitar nada');
  t.conferir(/a IA responde/.test(await t.texto(pg, '.as')), 'não diz o que vai para a IA antes da primeira pergunta');
  await enviar('quanto posso gastar?');
  await enviar('quanto sobra do vale de janeiro?');
  t.conferir(/do vale de janeiro/.test(await t.texto(pg, '.as-falas')), 'não projetou o vale');
  t.conferir(!pedidos.length, 'o que o app sabe não pode gastar a IA');
  await t.semVazar(pg, '.as', 'IA ligada');
  t.conferir(/restam 82%/.test(await t.texto(pg, '.as-resta')), 'não diz quanto da IA resta');
  await enviar('o que você acha dos meus gastos?');
  t.conferir(/restam 57%/.test(await t.texto(pg, '.as-resta')), 'o medidor não andou com a resposta');
  t.conferir(/Resposta da IA/.test(await t.texto(pg, '.as-falas')), 'IA não respondeu');
  const [primeiro, segundo] = pedidos;
  t.conferir(primeiro.conta === 'Bearer token-falso', 'sem o crachá da pessoa');
  t.conferir(/Pode gastar agora[^\n]*R\$/.test(primeiro.corpo.contexto) && /Metas: Viagem/.test(primeiro.corpo.contexto), `contexto: ${primeiro.corpo.contexto}`);
  t.conferir(JSON.parse(segundo.corpo.conversa.at(-1).content).gasto_ate_hoje > 0, 'ferramenta sem números');
  t.conferir(!/mauro|exemplo\.com/i.test(JSON.stringify(pedidos.map((p) => p.corpo))), 'nome ou e-mail foi para a IA');
  await t.print(pg, 'ia-resposta');
  t.conferir(/Quanto sobra de cada dinheiro[^\n]*Vale recebe/.test(primeiro.corpo.contexto), 'sem a projeção do vale no resumo');
  await enviar('então anota aí o que eu falei da padaria, acha que dá?');
  t.conferir(await pg.locator('[data-confirmar]').count() === 1, 'lançamento da IA pede confirmação');
  t.conferir(!primeiro.corpo.app && !/Categorias: /.test(primeiro.corpo.contexto), 'foi texto demais para a IA');
  // o que a IA ensina, o app passa a responder sozinho, com o mês que a pessoa disser
  let antes = pedidos.length;
  await enviar('vou me enrolar em março?');
  t.conferir(pedidos.length === antes + 1 && /Em março de 2027/.test(await t.texto(pg, '.as-fala:last-child')), 'a conta do app não foi para a tela na primeira volta');
  await enviar('vou me enrolar em janeiro?');
  t.conferir(pedidos.length === antes + 1 && /Em janeiro de 2027/.test(await t.texto(pg, '.as-fala:last-child')), 'não aprendeu a pergunta');
  await pg.click('[data-nao-era]'); await pg.waitForTimeout(700);
  t.conferir(pedidos.length > antes + 1, '"Não era isso" não chamou a IA');
  await enviar('vou me enrolar em março?'); // esqueceu a errada e aprende de novo
  // conversa simples, repetida: o app responde sozinho, sempre com outra frase e sem "Não era isso"
  const naIA = pedidos.length, ditas = [];
  for (const q of ['Oi, tudo bem?', 'Como você está?', 'Como você está?']) { await enviar(q); ditas.push(await t.texto(pg, '.as-fala:last-child')); }
  t.conferir(pedidos.length === naIA && new Set(ditas).size === 3 && !/Resumo|R\$|não entendi|Não era isso/.test(ditas.join()), `conversa simples: ${ditas.join(' | ')}`);
  // sem valor, o assistente pergunta e prepara, sem mandar a pessoa ao "+"
  antes = pedidos.length;
  await enviar('vou ter uma nova despesa de academia a partir de março'); await enviar('150');
  t.conferir(pedidos.length === antes && await pg.locator('[data-confirmar]').count() === 2 && /01\/03\/2027/.test(await t.texto(pg, '.as-fala:last-child')), 'não preparou a despesa futura');
  await t.print(pg, 'despesa-futura');
  if (process.env.VER) console.log(primeiro.corpo.contexto);
  // a pergunta vai enxuta; se era um lançamento, a IA avisa e vai de novo, completa
  antes = pedidos.length;
  await pg.click('[data-nova-conversa]'); await enviar('houve desembolso na feira cedo');
  t.conferir(pedidos.length === antes + 2 && pedidos.at(-2).corpo.mexer === false && pedidos.at(-1).corpo.mexer === true && /Pão/.test(await t.texto(pg, '.as-fala:last-child')), `pedido completo: ${pedidos.slice(antes).map((p) => p.corpo.mexer)}`);
  // a mesma pergunta em outra conversa, com os mesmos números: não gasta de novo
  await pg.click('[data-nova-conversa]'); await enviar('vale a pena parcelar minha vida?');
  antes = pedidos.length;
  await pg.click('[data-nova-conversa]'); await enviar('Vale a pena parcelar minha vida');
  t.conferir(pedidos.length === antes && /Resposta da IA/.test(await t.texto(pg, '.as-fala:last-child')), `repetida: ${pedidos.length - antes} pedidos`);
  await enviar('acabou a cota? por que meu dinheiro some?');
  t.conferir(/Sua parte da IA de hoje acabou e volta às 21h/.test(await t.texto(pg, '#avisos')) && /volta às 21h/.test(await t.texto(pg, '.as-resta')), 'não diz quando a IA volta');
  t.conferir(/O que mais pesa/.test(await t.texto(pg, '.as-falas')), 'sem a IA, o app responde sozinho');
  // desligada em Configurações, nada sai do aparelho
  await t.fecharFolha(pg);
  await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('.conf__ia:has([data-ia])');
  t.conferir(/já aprendeu 1 pergunta/.test(await t.texto(pg, '[data-aprendidas]')), 'não mostra o que aprendeu');
  t.conferir(/Restam 82%/.test(await t.texto(pg, '[data-cota]')) && /igual à das outras pessoas/.test(await t.texto(pg, '[data-cota]')), 'Ajustes sem o medidor da IA');
  t.conferir(await pg.locator('.conf__cota-barra i').evaluate((x) => x.offsetHeight > 4 && x.offsetWidth / x.parentElement.offsetWidth > 0.8), 'a barra do medidor não aparece');
  await t.semVazar(pg, '.conf', 'configurações com a IA'); await t.print(pg, 'configuracoes-ia', true);
  await pg.click('[data-esquecer]'); await pg.click('.conf__ia:has([data-ia])');
  t.conferir(await pg.locator('[data-cota]').isHidden(), 'medidor à vista com a IA desligada');
  await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-mais]');
  await pg.click('[data-mais]'); await pg.click('[data-assistente-mais]'); await pg.waitForSelector('.as-caixa');
  antes = pedidos.length;
  await enviar('o que você acha dos meus gastos com lazer?');
  t.conferir(pedidos.length === antes, 'desligada, a IA não pode receber nada');
  await t.terminar();
})();
