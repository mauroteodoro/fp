// Calculadora do valor do lançamento (`data-calculadora`): tocar no campo abre um teclado
// próprio (o do celular não sobe); digite o valor, com vírgula, ou faça a conta antes.
// Os outros campos de dinheiro usam a máscara de centavos (ui/campos.js).
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { fecharDeLado } from './lado.js';
import { aoTocar } from './toque.js';
import { formatarNumero, paraNumero } from '../motor/dinheiro.js';
import { nova, tecla, resultado, SINAIS } from '../motor/calculadora.js';

const CAMPO = 'input[data-calculadora]';
/** Número como se escreve numa calculadora: milhar com ponto, sem forçar centavos. */
const simples = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }).replace('-', '−');
/** O que foi digitado, guardando a vírgula e os zeros depois dela. */
const texto = (o) => {
  const [inteiro, casas] = o.d.split(',');
  return `${Number(inteiro || 0).toLocaleString('pt-BR')}${casas === undefined ? '' : `,${casas}`}${o.pct ? '%' : ''}`;
};
const TECLAS = ['limpar', 'apagar', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', ',', '='];
const ROTULO = { limpar: 'C', apagar: 'Apagar', '÷': 'Dividir', '×': 'Multiplicar', '−': 'Menos', '+': 'Mais', '=': 'Igual' };

let aberta = null;

function fechar() {
  if (!aberta) return;
  const { el, campo, aoTeclar } = aberta;
  aberta = null;
  removeEventListener('keydown', aoTeclar, true);
  el.remove();
  campo.blur();
}

export function abrirCalculadora(campo) {
  fechar();
  let partes = nova(paraNumero(campo.value));
  let virgem = !!campo.value; // o valor que já estava é trocado pelo primeiro dígito
  const el = document.createElement('div');
  el.className = 'calc-fundo';
  const escrito = campo.closest('label')?.querySelector('span')?.textContent.trim();
  const rotulo = (escrito && escrito !== 'R$' ? escrito : '') || campo.getAttribute('aria-label') || 'Valor';
  montar(el, html`<div class="calc" role="dialog" aria-modal="true" aria-label="Calculadora">
    <div class="calc__topo"><span>${rotulo}</span><button type="button" class="botao-ic botao-ic--p" data-calc="fechar" aria-label="Fechar calculadora">${icone('fechar', 18)}</button></div>
    <p class="calc__conta" aria-hidden="true"></p>
    <output class="calc__valor" aria-live="polite"></output>
    <div class="calc__teclas">${TECLAS.map((t) => html`<button type="button" data-calc="${t}" class="${SINAIS.includes(t) || t === '=' ? 'calc__sinal' : /^\d/.test(t) ? '' : 'calc__funcao'}" ${ROTULO[t] ? html`aria-label="${ROTULO[t]}"` : ''}>${t === 'limpar' ? 'C' : t === 'apagar' ? '⌫' : t}</button>`)}</div>
    <button type="button" class="botao botao--branco calc__ok" data-calc="ok"><span class="rot">Confirmar</span></button>
  </div>`);

  const desenhar = () => {
    const r = resultado(partes);
    const invalido = r === null || r < 0;
    el.querySelector('.calc__conta').textContent = partes.length > 1 ? partes.map((p) => (typeof p === 'string' ? p : p.d ? texto(p) : '')).join(' ') : '';
    const visor = el.querySelector('.calc__valor');
    // um número só: mostra o que foi digitado; numa conta, o resultado
    visor.textContent = r === null ? 'Não dá para dividir por zero' : partes.length > 1 ? simples(r) : partes[0].d ? texto(partes[0]) : '0';
    visor.classList.toggle('calc__valor--erro', invalido);
    const ok = el.querySelector('[data-calc="ok"]');
    ok.disabled = invalido;
    ok.querySelector('.rot').textContent = invalido ? 'Confirmar' : `Confirmar R$ ${formatarNumero(r)}`;
  };

  const confirmar = () => {
    const r = resultado(partes);
    if (r === null || r < 0) return;
    campo.value = r > 0 ? formatarNumero(r) : '';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    campo.dispatchEvent(new Event('change', { bubbles: true }));
    fechar();
  };

  const apertar = (t) => {
    if (t === 'fechar') return fechar();
    if (t === 'ok') return confirmar();
    if (t === '=') { const r = resultado(partes); if (r !== null && r >= 0) partes = nova(r); virgem = true; return desenhar(); }
    if (virgem && /^[\d,]/.test(t)) partes = nova();
    virgem = false;
    partes = tecla(partes, t);
    desenhar();
  };

  const TECLADO = { '*': '×', x: '×', '/': '÷', '-': '−', '+': '+', Backspace: 'apagar', Delete: 'limpar', '.': ',', ',': ',', '%': '%', '=': '=', Enter: 'ok', Escape: 'fechar' };
  const aoTeclar = (e) => {
    const t = /^\d$/.test(e.key) ? e.key : TECLADO[e.key];
    if (!t) return;
    e.preventDefault(); e.stopPropagation(); // o Esc não fecha a folha de baixo
    apertar(t);
  };

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === el) return fechar();
    const b = e.target.closest('[data-calc]');
    if (b) apertar(b.dataset.calc);
  });
  for (const ev of ['touchmove', 'wheel']) el.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  fecharDeLado(el, el.firstElementChild, fechar);
  addEventListener('keydown', aoTeclar, true);
  document.body.append(el);
  aberta = { el, campo, aoTeclar };
  desenhar();
}

/** Liga a calculadora nos campos que a pedem, de agora e futuros. */
export function ligarCalculadora() {
  const semTeclado = () => document.querySelectorAll(`${CAMPO}:not([inputmode="none"])`).forEach((c) => c.setAttribute('inputmode', 'none'));
  new MutationObserver(semTeclado).observe(document.body, { childList: true, subtree: true });
  semTeclado();
  aoTocar(document, (el) => { const campo = el.closest?.(CAMPO); return campo && !campo.disabled ? campo : null; }, (campo) => abrirCalculadora(campo));
  // se a tela ou a folha do campo sumir, a calculadora vai junto
  new MutationObserver(() => { if (aberta && !aberta.campo.isConnected) fechar(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', fechar);
}
