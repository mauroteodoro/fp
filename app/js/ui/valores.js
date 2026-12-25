// Como o Norte mostra dinheiro: inteiro grande, centavos menores e esmaecidos.
// Tudo com a classe .valor é borrado quando o usuário toca no olho.
import { html } from './dom.js';
import { escolheu } from './escolha.js';
import { partesMoeda, formatarMoeda } from '../motor/dinheiro.js';

const partesHTML = (n) => {
  const { sinal, inteiro, centavos } = partesMoeda(n);
  return html`${sinal}R$ ${inteiro}<span class="centavos">,${centavos}</span>`;
};

/** Valor de destaque. Com `contar`, sobe de zero até o valor ao aparecer na tela. */
export function valorGrande(n, { contar = false } = {}) {
  return html`<span class="valor num"${contar ? html` data-contar="${n}"` : ''}>${partesHTML(n)}</span>`;
}

// Último valor mostrado em cada destaque, para a próxima contagem partir dele
// (trocar de mês faz o saldo "andar" do valor antigo até o novo, sem voltar a zero).
const ultimos = new Map();

/** Anima os valores marcados com data-contar dentro de `raiz`. */
export function animarContagens(raiz) {
  raiz.querySelectorAll('[data-contar]').forEach((el, i) => {
    const alvo = Number(el.dataset.contar) || 0;
    const chave = `${location.hash}|${i}`;
    const de = ultimos.has(chave) ? ultimos.get(chave) : 0;
    ultimos.set(chave, alvo);
    if (de === alvo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Mudança pequena anda rápido; da primeira vez (de zero) leva um pouco mais.
    const duracao = de === 0 ? 900 : 600;
    let inicio = null;
    el.innerHTML = partesHTML(de).__html;
    const passo = (t) => {
      if (!el.isConnected) return;
      inicio ??= t;
      const p = Math.min(1, (t - inicio) / duracao);
      const suave = 1 - (1 - p) ** 4; // desacelera no fim, como objeto real freando
      el.innerHTML = partesHTML(de + (alvo - de) * suave).__html;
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
  escolheu('ocultar');
  return ocultar;
}
export const aplicarOcultos = () => document.documentElement.classList.toggle('ocultar-valores', valoresOcultos());
