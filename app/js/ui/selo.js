// Logo do banco num quadradinho (ou um ícone, para contas sem banco).
import { html } from './dom.js';
import { icone } from './icones.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { bancoDaConta } from '../motor/contas.js';

export const bancoValido = (c) => (BANCOS[bancoDaConta(c)] ? bancoDaConta(c) : 'outros');

export function selo(bancoId) {
  const id = BANCOS[bancoId] ? bancoId : 'outros';
  const src = logoDoBanco(id);
  return src
    ? html`<span class="selo"><img src="${src}" alt="" decoding="sync"></span>`
    : html`<span class="selo selo--icone">${icone(BANCOS[id]?.icone || 'carteira', 18)}</span>`;
}
