// A troca de tela pelo menu, com o movimento do app da PlayStation (medido na gravação do
// Mauro, 01/jan/2027): a tela que sai desliza um pouco para o lado e some em 130 ms, e a
// nova aparece no lugar, sem deslizar. O fundo e o menu ficam parados.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let saindo = null;

/** `lado`: 1 quando a aba nova fica à direita da atual, -1 à esquerda. Chama `trocar` com a tela antiga já apagada. */
export function trocarTela(caixa, lado, trocar, novaCaixa) {
  saindo?.();
  if (!caixa || calmo() || document.hidden) { trocar(); return; }
  let feito = false;
  const some = caixa.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${lado * -9}vw)` }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
  const ir = () => {
    if (feito) return;
    feito = true;
    saindo = null;
    trocar();
    some.cancel();
    novaCaixa()?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
  };
  saindo = ir; // outro toque no meio termina esta troca na hora
  some.finished.then(ir, ir);
  setTimeout(ir, 220);
}
