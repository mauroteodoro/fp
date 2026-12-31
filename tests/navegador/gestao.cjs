// Categorias (criar, sugerir no lançamento) e Backup (checkpoint e downloads).
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320]]) {
    const { pg, ctx } = await t.abrir({ tema, largura, tela: 'categorias' });
    await pg.click('[data-nova]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
    await pg.fill('.folha [name=nome]', 'Jardinagem');
    await pg.fill('.folha [name=novaSub]', 'Mudas'); await pg.press('.folha [name=novaSub]', 'Enter');
    await t.semVazar(pg, '.folha', `categoria ${largura}`);
    await t.print(pg, `categoria-nova-${tema}`);
    await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' });
    t.conferir((await t.textos(pg, '.cat-item b')).includes('Jardinagem'), 'categoria não criada');
    await t.semVazar(pg, '.categorias', `categorias ${largura}`);
    await t.print(pg, `categorias-${tema}`);
    await pg.evaluate(() => { location.hash = '#/extrato'; });
    await pg.click('.barra-telas__novo'); await pg.waitForSelector('.folha [name=descricao]'); await pg.waitForTimeout(500);
    await pg.fill('.folha [name=descricao]', 'gasolina');
    t.conferir((await pg.inputValue('.folha [name=categoria]')) === 'Transporte', 'não sugeriu Transporte');
    await pg.fill('.folha [name=descricao]', 'mudas de alface');
    t.conferir((await pg.inputValue('.folha [name=categoria]')) === 'Jardinagem', 'não sugeriu a categoria nova');
    await t.fecharFolha(pg);
    await pg.evaluate(() => { location.hash = '#/backup'; });
    await pg.waitForSelector('[data-criar]');
    await pg.click('[data-criar]'); await pg.waitForSelector('.bkp-ponto'); await pg.waitForTimeout(400);
    await t.semVazar(pg, '.bkp', `backup ${largura}`);
    await t.print(pg, `backup-${tema}`, true);
    const [d] = await Promise.all([pg.waitForEvent('download').catch(() => null), pg.click('[data-planilha]')]);
    if (largura >= 800) t.conferir(d, 'não baixou');
    await pg.click('.bkp-ponto'); await pg.waitForSelector('.folha [data-voltar]');
    await pg.click('.folha [data-voltar]');
    t.conferir(/de novo/.test(await t.texto(pg, '.folha [data-voltar]')), 'voltou sem confirmar');
    await t.fecharFolha(pg);
    await ctx.close();
  }

  // quem já tinha categorias: as novas aparecem, nada se perde, e o que ela tirar não volta
  const antigas = t.falso.replace("'userData/teste/categorias': [],", `'userData/teste/categorias': [
    { id: 'c1', nome: 'Moradia', icon: 'home', subcategorias: ['Aluguel', 'Móveis e reforma'] }, { id: 'c2', nome: 'Saúde', icon: 'heart', subcategorias: ['Minha clínica'] }, { id: 'c_9', nome: 'Barco', icon: 'tag', subcategorias: [] }],`);
  const { pg } = await t.abrir({ tela: 'categorias', dados: antigas });
  const guardadas = () => pg.evaluate(() => window.__dados['userData/teste/categorias']);
  t.conferir(/Móveis e reforma.*Seguro residencial/.test(await t.texto(pg, '[data-categoria=c1]')) && await pg.locator('[data-categoria=c21]').count() === 1, 'não completou as categorias');
  t.conferir(!await pg.evaluate(() => window.__gravacoes.length), 'gravou só de abrir');
  await pg.click('[data-categoria=c21]'); await pg.waitForSelector('.folha form'); await pg.waitForTimeout(400);
  await pg.click('.folha [data-sub="Utensílios"] [data-tirar]');
  await pg.click('.folha [type=submit]'); await pg.waitForSelector('.folha', { state: 'detached' }); await pg.waitForTimeout(600);
  const lista = await guardadas(), casa = lista.find((c) => c.nome === 'Casa');
  t.conferir(casa && !casa.subcategorias.includes('Utensílios') && casa.subcategorias.includes('Móveis/Decoração') && lista.length === 4 && lista.find((c) => c.id === 'c2').subcategorias[0] === 'Minha clínica', `guardadas: ${JSON.stringify(lista)}`);
  t.conferir(!/Utensílios/.test(await t.texto(pg, '[data-categoria=c21]')), 'o que ela tirou voltou');

  // "Móveis" e "Decoração" ao lado de "Móveis/Decoração": fica só uma, na tela e no formulário
  const repetidas = t.falso.replace("'userData/teste/categorias': [],", `'userData/teste/categorias': [
    { id: 'c21', nome: 'Casa', icon: 'home', padroes: 1, subcategorias: ['Móveis/Decoração', 'Eletrodomésticos', 'Móveis', 'Decoração'] }],`);
  const r = await t.abrir({ tela: 'categorias', dados: repetidas });
  const subs = await r.pg.locator('[data-categoria=c21] small').allTextContents();
  t.conferir(subs.map((x) => x.replace(/^Limite de [^·]+· /, '').trim()).join('|') === 'Móveis/Decoração, Eletrodomésticos', `repetidas: ${subs}`);
  if (process.argv[2]) await r.pg.screenshot({ path: `${process.argv[2]}/casa.png` });
  await t.terminar();
})();
