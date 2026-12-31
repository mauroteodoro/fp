// Tela ainda sem nada: um desenho, o que aparece aqui e o que fazer para começar.
import { html } from './dom.js';
import { icone } from './icones.js';

/** `acao`: { rotulo, atributo } para o botão (opcional). */
export const vazio = ({ ic, titulo, texto, acao }) => html`<div class="vazio">
  <span class="vazio__arte" aria-hidden="true"><i></i><i></i><b>${icone(ic, 30)}</b></span>
  <h2>${titulo}</h2><p>${texto}</p>
  ${acao ? html`<button type="button" class="botao botao--branco" ${acao.atributo}><span class="rot">${acao.rotulo}</span></button>` : ''}</div>`;
