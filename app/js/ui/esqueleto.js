// O lugar do que ainda vem, na forma do que vem: nada de bloco vazio nem rodinha sozinha.
import { html } from './dom.js';

/** Cartão com um título, um número e `linhas` linhas. */
export const esqueleto = (rotulo = 'Carregando', linhas = 3) => html`<div class="esq" role="status" aria-label="${rotulo}">
  <div class="esq__cartao"><i style="width:38%"></i><i class="esq__numero"></i><i style="width:62%"></i></div>
  ${linhas ? html`<div class="esq__cartao">${Array.from({ length: linhas }, (_, i) => html`<div class="esq__linha"><i style="width:${46 - (i % 3) * 8}%"></i><i style="width:18%"></i></div>`)}</div>` : ''}
</div>`;
