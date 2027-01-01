// Como o Norte mostra dinheiro: inteiro grande, centavos menores e esmaecidos.
// Tudo com a classe .valor é borrado quando o usuário toca no olho.
import { html } from './dom.js';
import { escolheu } from './escolha.js';
import { partesMoeda, formatarMoeda } from '../motor/dinheiro.js';

const partesHTML = (n) => {
  const { sinal, inteiro, centavos } = partesMoeda(n);
  return html`${sinal}R$ ${inteiro}<span class="centavos">,${centavos}</span>`;
};

/** Valor de destaque. Aparece já pronto: um número na tela nunca passa por um valor que não é o dele. */
export function valorGrande(n) {
  return html`<span class="valor num num--solto">${partesHTML(n)}</span>`;
}

export const valor = (n) => html`<span class="valor num">${formatarMoeda(n).replace('-', '−')}</span>`;

const CHAVE = 'norte:ocultar';
export const valoresOcultos = () => localStorage.getItem(CHAVE) === '1';
export function alternarOcultos() {
  const ocultar = !valoresOcultos();
  localStorage.setItem(CHAVE, ocultar ? '1' : '0');
  document.documentElement.classList.toggle('ocultar-valores', ocultar);
  escolheu('ocultar');
  return ocultar;
}
export const aplicarOcultos = () => document.documentElement.classList.toggle('ocultar-valores', valoresOcultos());
