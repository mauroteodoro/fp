// Norte recomeçado do zero (dez/2026): por enquanto a interface é só o cabeçalho,
// com a logo, "Finanças pessoais" e o interruptor de tema. As telas antigas
// (inicio.js, movimentos.js, carteira.js, planejar.js, ajustes.js, login.js,
// casca.js) e o motor de dados (js/motor, js/dados) continuam no repositório,
// fora da interface, para serem reaproveitados quando cada parte voltar.
import { html, montar } from '../ui/dom.js';
import { logotipo } from '../ui/marca.js';
import { interruptorTema, ligarInterruptorTema } from '../ui/interruptor-tema.js';
import { deveTocarAbertura, tocarAbertura } from '../ui/abertura.js';

export function montarCabecalho(raiz) {
  montar(raiz, html`
  <header class="cabecalho">
    <a class="cabecalho__marca" href="./" aria-label="Norte · Finanças pessoais">${logotipo(26)}<span>Finanças pessoais</span></a>
    ${interruptorTema()}
  </header>
  <main id="tela" tabindex="-1"></main>`);
  ligarInterruptorTema(raiz);
  if (deveTocarAbertura()) {
    tocarAbertura(raiz.querySelector('.cabecalho .logotipo'), [raiz.querySelector('.cabecalho__marca span'), raiz.querySelector('.interruptor')]);
  }
}
