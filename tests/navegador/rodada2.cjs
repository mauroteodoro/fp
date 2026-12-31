// Rodada 2 (31/12): aceite da versão nova, quadro da Carteira, contas do "pode gastar"
// e da reserva, e o "Mais" por grupos no celular e no computador.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir, texto, semVazar, print, fecharFolha } = t;
  const velho = t.falso.replace("versao: '9999-12-31'", "versao: '2026-12-26'");
  for (const [tema, largura, altura] of [['claro', 390, 844], ['escuro', 320, 568], ['escuro', 1280, 800]]) {
    const n = `${tema}-${largura}`;
    const { pg } = await t.abrir({ tema, largura, altura, tela: 'inicio', dados: velho, entrar: false });
    await pg.click('[data-email]'); await pg.fill('[name=email]', 'mauro@exemplo.com'); await pg.fill('[name=senha]', 'certa'); await pg.click('.login [type=submit]');
    await pg.waitForSelector('[data-concordo]'); await pg.waitForTimeout(500);
    conferir(/26 de dezembro/.test(await texto(pg, '.folha')), `${n}: não pediu o aceite da versão nova`);
    await print(pg, `${n}-1-aceite`);
    await pg.click('[data-concordo]'); await pg.waitForTimeout(600);
    if (await pg.locator('[data-folego]').count()) {
      await pg.click('[data-folego]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
      await print(pg, `${n}-2-reserva`); await fecharFolha(pg);
    }
    if (await pg.locator('[data-gastar]').count()) {
      await pg.locator('[data-gastar]').first().click(); await pg.waitForSelector('.folha'); await pg.waitForTimeout(450);
      conferir(/De onde vem esse número/.test(await texto(pg, '.folha')), `${n}: pode gastar sem a base`);
      await semVazar(pg, '.folha', `${n} pode gastar`);
      await print(pg, `${n}-3-gastar`); await fecharFolha(pg);
    } else conferir(false, `${n}: sem "pode gastar"`);
    await pg.click('.barra-telas [data-mais]'); await pg.waitForSelector('.mais'); await pg.waitForTimeout(700);
    conferir(await pg.isVisible('.mais__item[data-ir="comunidade"]'), `${n}: Comunidade fora do Mais`);
    conferir(await pg.isVisible('[data-assistente-mais]') === largura < 1024, `${n}: Assistente no Mais`);
    conferir(await pg.isVisible('.mais__item[data-ir="analise"]') === largura < 1024, `${n}: Análise repetida no computador`);
    await semVazar(pg, '.mais__item', `${n} mais`);
    await print(pg, `${n}-4-mais`);
    await pg.close();
  }
  await t.terminar();
})();
