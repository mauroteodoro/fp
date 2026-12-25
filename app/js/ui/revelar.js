// As partes de baixo da tela surgem quando a rolagem chega nelas: um assunto de cada vez.
import { poucoMovimento } from './movimento.js';

/** Chamar uma vez, com a tela já montada. O que já está à vista não se mexe. */
export function revelar(raiz, seletor) {
  if (poucoMovimento() || !('IntersectionObserver' in window)) return;
  requestAnimationFrame(() => {
    const abaixo = [...raiz.querySelectorAll(seletor)].filter((el) => el.getBoundingClientRect().top > innerHeight);
    if (!abaixo.length) return;
    const olheiro = new IntersectionObserver((vistos) => vistos.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      olheiro.unobserve(target);
      target.classList.add('revela--sim');
      setTimeout(() => target.classList.remove('revela', 'revela--sim'), 700);
    }), { rootMargin: '0px 0px -8% 0px' });
    abaixo.forEach((el) => { el.classList.add('revela'); olheiro.observe(el); });
  });
}
