// O leque de cartões, quadro a quadro: ao sair do monte, trocar e voltar, nenhum
// cartão pode mudar de ordem com outro enquanto os dois se encostam (é o que faz
// um parecer atravessar o outro). FILME=1 grava os quadros.
// Uso: node tests/navegador/leque.cjs <pasta-de-saida> (TEMA=claro|escuro LARGURA=390)
const { preparar } = require('./comum.cjs');

const CARTOES = [['conta_2', 'ultravioleta', '4410', 'Viagens'], ['conta_1', '', '1234', ''], ['conta_4', '', '7788', ''], ['conta_3', 'platinum', '9012', 'Ana'], ['conta_5', '', '5566', ''], ['conta_2', '', '3321', '']]
  .map(([contaId, estilo, final, apelido], i) => ({ id: `k${i}`, tipo: 'credito', contaId, estilo, final, apelido, nome: '', bandeira: 'visa', cor: 'grafite', fechamento: 15, vencimento: 22, limite: 8000 }));

(async () => {
  const saida = process.argv[2];
  const t = await preparar(saida);
  const tema = process.env.TEMA || 'claro', largura = Number(process.env.LARGURA) || 390;
  const { pg } = await t.abrir({ tema, largura, tela: 'cartoes', dados: t.falso.replace('reservaPessoal: { valor: 400 },', `reservaPessoal: { valor: 400 }, cartoes: ${JSON.stringify(CARTOES)},`) });
  await pg.waitForTimeout(1500);
  await t.print(pg, `${tema}-${largura}-leque`);

  /** Clica no cartão `i` (ou no deitado) e devolve o que se cruzou no caminho. */
  const mover = (i) => pg.evaluate(async (alvo) => {
    const els = [...document.querySelectorAll('.lq-c')];
    const foto = () => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, z: +e.style.zIndex }; });
    const toca = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
    const ruins = [];
    let antes = foto(), quadros = 0;
    els[alvo].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
    const ini = performance.now();
    while (performance.now() - ini < 1500) {
      await new Promise(requestAnimationFrame);
      const agora = foto();
      quadros += 1;
      for (let a = 0; a < els.length; a++) for (let b = a + 1; b < els.length; b++) {
        if (Math.sign(antes[a].z - antes[b].z) !== Math.sign(agora[a].z - agora[b].z) && toca(antes[a], antes[b]) && toca(agora[a], agora[b])) ruins.push(`${a}x${b} em ${Math.round(performance.now() - ini)} ms`);
      }
      antes = agora;
    }
    return { ruins, quadros, fim: antes };
  }, i);
  for (const [nome, i] of [['tirar o do meio', 2], ['trocar por um à direita', 4], ['trocar pelo primeiro', 0], ['devolver', 0], ['tirar o último', 5], ['devolver o último', 5]]) {
    if (process.env.FILME) {
      const quadros = (async () => { for (let k = 0; k < 14; k++) { await pg.screenshot({ path: `${saida}/filme-${nome.replace(/ /g, '-')}-${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 60 }); } })();
      await Promise.all([mover(i), quadros]);
      continue;
    }
    const r = await mover(i);
    t.conferir(!r.ruins.length, `${nome}: atravessou (${r.ruins.join(', ')})`);
    t.conferir(r.quadros > 20, `${nome}: poucos quadros (${r.quadros})`);
    const deitados = r.fim.filter((q) => q.r - q.l > q.b - q.t).length;
    t.conferir(deitados === (nome.startsWith('devolver') ? 0 : 1), `${nome}: ${deitados} deitados`);
    await t.print(pg, `${tema}-${largura}-${nome.replace(/ /g, '-')}`);
  }
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
