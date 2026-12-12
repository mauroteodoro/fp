// Seletor de mês (‹ Dezembro 2026 ›) usado pelas telas que olham um mês.
import { html } from './dom.js';
import { icone } from './icones.js';
import { estado } from './estado.js';
import { nomeMes } from '../motor/datas.js';

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function seletorMes(hoje = new Date()) {
  const ehMesAtual = estado.ano === hoje.getFullYear() && estado.mes === hoje.getMonth();
  return html`
  <div class="seletor-mes" role="group" aria-label="Mês exibido">
    <button type="button" class="botao-ic botao-ic--p" data-mes="-1" aria-label="Mês anterior">${icone('voltar', 18)}</button>
    <span class="seletor-mes__nome">${maiuscula(nomeMes(estado.mes))} <span class="suave">${estado.ano}</span></span>
    <button type="button" class="botao-ic botao-ic--p" data-mes="1" aria-label="Próximo mês">${icone('seta', 18)}</button>
    ${ehMesAtual ? '' : html`<button type="button" class="pilula pilula--vidro" data-mes="hoje">Hoje</button>`}
  </div>`;
}
