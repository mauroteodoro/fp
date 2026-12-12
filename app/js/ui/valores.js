// Como o Norte mostra dinheiro: inteiro grande, centavos menores e esmaecidos.
// Tudo com a classe .valor é borrado quando o usuário toca no olho.
import { html } from './dom.js';
import { partesMoeda, formatarMoeda } from '../motor/dinheiro.js';

const partesHTML = (n) => {
  const { sinal, inteiro, centavos } = partesMoeda(n);
  return html`${sinal}R$ ${inteiro}<span class="centavos">,${centavos}</span>`;
};

/** Valor de destaque. Com `contar`, sobe de zero até o valor ao aparecer na tela. */
export function valorGrande(n, { contar = false } = {}) {
  return html`<span class="valor num"${contar ? html` data-contar="${n}"` : ''}>${partesHTML(n)}</span>`;
}

/** Anima os valores marcados com data-contar dentro de `raiz` (uma vez por montagem). */
export function animarContagens(raiz) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  raiz.querySelectorAll('[data-contar]').forEach((el) => {
    const alvo = Number(el.dataset.contar) || 0;
    const duracao = 900;
    let inicio = null;
    const passo = (t) => {
      inicio ??= t;
      const p = Math.min(1, (t - inicio) / duracao);
      const suave = 1 - (1 - p) ** 3;
      el.innerHTML = partesHTML(alvo * suave).__html;
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}

export const valor = (n) => html`<span class="valor num">${formatarMoeda(n).replace('-', '−')}</span>`;

const CHAVE = 'norte:ocultar';
export const valoresOcultos = () => localStorage.getItem(CHAVE) === '1';
export function alternarOcultos() {
  const ocultar = !valoresOcultos();
  localStorage.setItem(CHAVE, ocultar ? '1' : '0');
  document.documentElement.classList.toggle('ocultar-valores', ocultar);
  return ocultar;
}
export const aplicarOcultos = () => document.documentElement.classList.toggle('ocultar-valores', valoresOcultos());
