// Assistente: responde no aparelho, só grava depois do Confirmar e, com a IA
// ligada (servidor falso), usa as ferramentas e não manda nome nem e-mail.
const { preparar } = require('./comum.cjs');

// o servidor (servidor/app.js) de mentira: na 1ª volta pede uma ferramenta, na 2ª responde
const pedidos = [];
const IA_FALSA = (ctx) => ctx.route('**/ia', async (r) => {
  const corpo = r.request().postDataJSON();
  pedidos.push({ corpo, conta: r.request().headers().authorization });
  const ultima = corpo.conversa.at(-1), pergunta = corpo.conversa.findLast((m) => m.role === 'user').content;
  if (/acabou/.test(pergunta)) return r.fulfill({ status: 429, json: { erro: 'cota' } });
  if (/enrolar/.test(pergunta)) return r.fulfill({ json: { texto: '', pedidos: [{ id: 'c', nome: 'perguntar_ao_app', args: '{"pergunta":"como fica março"}' }] } });
  if (/padaria/.test(pergunta)) return r.fulfill({ json: { texto: '', pedidos: [{ id: 'b', nome: 'preparar_lancamento', args: '{"natureza":"Despesa","descricao":"Pão","valor":12}' }] } });
  if (ultima.role === 'user') return r.fulfill({ json: { texto: '', pedidos: [{ id: 'a', nome: 'consultar_periodo', args: '{"de":"2026-12-01","ate":"2026-12-31"}' }] } });
  return r.fulfill({ json: { texto: 'Resposta da **IA**', pedidos: [] } });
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
    await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-assistente]');
    await pg.click('[data-assistente]'); await pg.waitForSelector('.as-caixa');
    t.conferir(await pg.locator('.as [name=tom]').count() === 0, 'seletor de tom ainda na conversa');
    await enviar('quanto gastei este mês?');
    t.conferir(/você gastou R\$/.test(await t.texto(pg, '.as-falas')), `sem total (${largura})`);
    await enviar('gastei 25,90 no mercado ontem');
    t.conferir((await gravadas()) === 0, 'gravou antes de confirmar');
    await pg.click('[data-confirmar]'); await pg.waitForTimeout(700);
    t.conferir((await gravadas()) > 0, 'não gravou depois de confirmar');
    t.conferir(/Salvo no extrato/.test(await t.texto(pg, '.as-falas')), 'sem aviso de salvo');
    await t.semVazar(pg, '.as', `assistente ${largura}`);
    await t.print(pg, `assistente-${tema}-${largura}`);
    await t.fecharFolha(pg);
    await ctx.close();
  }
  const { pg } = await t.abrir({ rotas: IA_FALSA, ignorar: /status of 429/ });
  await pg.click('[data-assistente]'); await pg.waitForSelector('.as-caixa');
  const enviar = async (q) => { await pg.fill('.as-caixa textarea', q); await pg.press('.as-caixa textarea', 'Enter'); await pg.waitForTimeout(700); };
  t.conferir(await pg.locator('.as .interruptor').count() === 0, 'a conversa não pede para habilitar nada');
  t.conferir(/a IA responde/.test(await t.texto(pg, '.as')), 'não diz o que vai para a IA antes da primeira pergunta');
  await enviar('quanto posso gastar?');
  await enviar('quanto sobra do vale de janeiro?');
  t.conferir(/do vale de janeiro/.test(await t.texto(pg, '.as-falas')), 'não projetou o vale');
  t.conferir(!pedidos.length, 'o que o app sabe não pode gastar a IA');
  await t.semVazar(pg, '.as', 'IA ligada');
  await enviar('o que você acha dos meus gastos?');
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
  await enviar('acabou a cota? por que meu dinheiro some?');
  t.conferir(/volta às 21h/.test(await t.texto(pg, '#avisos')), 'não diz quando a IA volta');
  t.conferir(/O que mais pesa/.test(await t.texto(pg, '.as-falas')), 'sem a IA, o app responde sozinho');
  // desligada em Configurações, nada sai do aparelho
  await t.fecharFolha(pg);
  await pg.evaluate(() => { location.hash = '#/ajustes'; }); await pg.waitForSelector('.conf__ia:has([data-ia])');
  t.conferir(/já aprendeu 1 pergunta/.test(await t.texto(pg, '[data-aprendidas]')), 'não mostra o que aprendeu');
  await t.semVazar(pg, '.conf', 'configurações com a IA'); await t.print(pg, 'configuracoes-ia', true);
  await pg.click('[data-esquecer]'); await pg.click('.conf__ia:has([data-ia])');
  await pg.evaluate(() => { location.hash = '#/inicio'; }); await pg.waitForSelector('[data-assistente]');
  await pg.click('[data-assistente]'); await pg.waitForSelector('.as-caixa');
  antes = pedidos.length;
  await enviar('o que você acha dos meus gastos com lazer?');
  t.conferir(pedidos.length === antes, 'desligada, a IA não pode receber nada');
  await t.terminar();
})();
