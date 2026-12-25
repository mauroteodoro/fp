// O endereço antigo (GitHub Pages) só diz para onde o Varde foi. Quem ainda tem o
// ícone dele no iPhone vê esta tela; os dados são os mesmos no endereço novo.
import { html, montar } from '../ui/dom.js';
import { desligarNumero } from '../dados/numero.js';

export const ENDERECO_NOVO = 'https://app.vard-app.workers.dev/';
export const enderecoAntigo = () => location.hostname === 'mauroteodoro.github.io';

export function telaMudou(alvo) {
  desligarNumero(); // senão o ícone antigo continua recebendo o número
  montar(alvo, html`<div class="norte-carregando mudou">
    <h2>O Varde mudou de endereço</h2>
    <p class="suave">Seus dados continuam lá. Entre com a mesma conta e adicione o ícone novo à Tela de Início. Depois, pode apagar este.</p>
    <a class="botao botao--branco" href="${ENDERECO_NOVO}" target="_blank" rel="noopener">Abrir o Varde novo</a>
    <p class="suave pequeno">${ENDERECO_NOVO.replace(/^https:\/\/|\/$/g, '')}</p>
  </div>`);
}
