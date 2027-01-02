// Potes: o dinheiro cai, a tampa fecha, tocar faz cair de novo, e quem pediu menos movimento já vê o pote cheio.
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  const dados = t.falso.replace('reservaPessoal: { valor: 400 },', 'reservaPessoal: { valor: 400 }, perfilNorte: { potes: { essenciais: 75, lazer: 1, reserva: 4, independencia: 20 } },');
  // quanto de cada pedaço da tela do pote tem cor de dinheiro ou está escuro
  const ver = (pg, i) => pg.evaluate((n) => {
    const c = document.querySelectorAll('.pote canvas')[n], x = c.getContext('2d');
    const media = (a, b, l, h) => { const d = x.getImageData(a, b, l, h).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] + d[k + 1] + d[k + 2]; return s / (d.length / 4) / 3; };
    return { tampa: media(200, 160, 440, 40), dentro: media(200, 560, 440, 200) };
  }, i);
  const espera = (pg, i, quer, ms = 45000) => pg.waitForFunction(([n, q]) => {
    const c = document.querySelectorAll('.pote canvas')[n], d = c?.getContext('2d').getImageData(200, 165, 440, 30).data; if (!d) return false;
    let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] + d[k + 1] + d[k + 2]; s /= d.length / 4 * 3;
    return d[3] && (s < 110) === q;
  }, [i, quer], { timeout: ms, polling: 200 }).then(() => true, () => false);

  await Promise.all([['claro', 390, 844, false], ['claro', 360, 640, true], ['claro', 1280, 800, true]].map(async ([tema, largura, altura, menos]) => {
    const n = `${tema}-${largura}`;
    const { pg } = await t.abrir({ tema, largura, altura, tela: 'inicio', dados });
    const erros = []; pg.on('pageerror', (e) => erros.push(e.message)); pg.on('console', (m) => { if (/Vard: pote/.test(m.text())) erros.push(m.text()); });
    if (menos) await pg.emulateMedia({ reducedMotion: 'reduce' });
    await pg.evaluate(() => { location.hash = '#/potes'; });
    await pg.waitForSelector('.potes');
    conferir(await espera(pg, 0, true), `${n}: a tampa não fechou`);
    const vazio = await ver(pg, 0);
    conferir(vazio.dentro > 60, `${n}: não há dinheiro no pote (${JSON.stringify(vazio)})`);
    if (!menos) {
      await pg.waitForTimeout(2500);
      await pg.click('.pote__palco');
      conferir(await espera(pg, 0, false, 8000), `${n}: tocar não abriu o pote de novo`);
      conferir(await espera(pg, 0, true), `${n}: a tampa não fechou na segunda vez`);
    }
    if (largura > 1000) for (const i of [1, 2, 3]) conferir(await espera(pg, i, true), `${n}: o pote ${i} não fechou`);
    await pg.waitForTimeout(600);
    await t.semVazar(pg, '.potes', `${n} potes`);
    await t.print(pg, n);
    if (largura === 360) { // trocar o tema com a tela aberta troca o pote, sem cair de novo
      const antes = await pg.evaluate(() => document.querySelector('.pote canvas').getContext('2d').getImageData(20, 300, 1, 1).data[0]);
      await pg.evaluate(() => { document.documentElement.dataset.tema = 'escuro'; });
      conferir(antes > 150 && await pg.waitForFunction(() => document.querySelector('.pote canvas').getContext('2d').getImageData(20, 300, 1, 1).data[0] < 120, null, { timeout: 20000 }).then(() => true, () => false), `${n}: o pote não acompanhou o tema`);
    }
    conferir(erros.length === 0, `${n}: ${erros.join(' | ')}`);
    await pg.close();
  }));
  await t.terminar();
})();
