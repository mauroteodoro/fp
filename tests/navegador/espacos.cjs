// Espaço entre os cartões: em todas as telas, um cartão nunca encosta no de baixo.
// O espaço único é --vao (tokens.css). Firebase falso; data fixa: 21/12/2026.
// Uso: node tests/navegador/espacos.cjs <pasta-de-saida>   (LISTA=1 mostra as medidas)
const { preparar } = require('./comum.cjs');

const TELAS = ['inicio', 'extrato', 'salario', 'analise', 'calendario', 'investimentos', 'metas', 'contas', 'cartoes', 'conquistas', 'perfil', 'ritmo', 'ajustes', 'categorias', 'backup', 'comunidade', 'sobre', 'notificacoes'];

/** Pares de cartões vizinhos, na vertical ou lado a lado, com menos que --vao entre eles. */
const apertados = () => {
  const vao = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vao'));
  const fundo = (e) => { const c = getComputedStyle(e).backgroundColor; return c !== 'transparent' && !/, 0\)$/.test(c); };
  const cartoes = [];
  const visitar = (e) => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (e.matches('.conf__temas')) return; // na tela de 320 os três botões ficam a 8px de propósito
    if (s.position === 'fixed' || s.position === 'absolute' || s.display === 'none') return;
    if (fundo(e) && parseFloat(s.borderRadius) >= 14 && r.width >= 100 && r.height >= 40) cartoes.push({ r, nome: `${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]}` });
    else [...e.children].forEach(visitar);
  };
  visitar(document.querySelector('main') || document.body);
  const ruins = [];
  cartoes.forEach((a, i) => cartoes.slice(i + 1).forEach((b) => {
    const emX = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const emY = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    const espaco = emX > 1 ? Math.max(b.r.top - a.r.bottom, a.r.top - b.r.bottom) : emY > 1 ? Math.max(b.r.left - a.r.right, a.r.left - b.r.right) : Infinity;
    if (espaco < vao - 0.5) ruins.push(`${a.nome} e ${b.nome}: ${espaco.toFixed(1)}px`);
  }));
  return { total: cartoes.length, ruins: [...new Set(ruins)] };
};

(async () => {
  const { abrir, conferir, semVazar, print, terminar } = await preparar(process.argv[2]);
  for (const [tema, largura] of [['claro', 390], ['escuro', 320], ['claro', 1366]]) {
    const { ctx, pg } = await abrir({ tema, largura });
    const medir = async (onde) => {
      await pg.waitForTimeout(500);
      const { total, ruins } = await pg.evaluate(apertados);
      if (process.env.LISTA) console.log(`${tema}-${largura} ${onde}: ${total} cartões`, ruins);
      conferir(!ruins.length, `${tema}-${largura} ${onde}: ${ruins.join('; ')}`);
    };
    for (const tela of TELAS) {
      await pg.evaluate((id) => { location.hash = `#/${id}`; }, tela);
      await medir(tela);
      if (tela !== 'analise') continue;
      await print(pg, `${tema}-${largura}-analise-mes`, true);
      await pg.click('[data-modo=ano]');
      await medir('analise, ano');
      await pg.waitForTimeout(1200);
      await semVazar(pg, '.analise', `${tema}-${largura} analise, ano`);
      await print(pg, `${tema}-${largura}-analise-ano`, true);
    }
    await ctx.close();
  }
  await terminar();
})();
