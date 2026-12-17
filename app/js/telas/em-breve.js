import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';

const PLANO = {
  movimentos: { fase: 2, texto: 'Linha do tempo por dia, busca, filtros e deslizar para pagar.' },
  carteira: { fase: 5, texto: 'Suas contas com logo, saldo atual e previsto, transferências e ajustes.' },
  planejar: { fase: 6, texto: 'O novo holerite com o anel do mês, orçamentos e despesas fixas.' },
};

export function telaEmBreve(rota, titulo) {
  const p = PLANO[rota];
  return html`
  <section class="tela">
    <h1 class="titulo">${titulo}</h1>
    <div class="vidro vazio">
      <span class="vazio__icone">${icone(rota, 26)}</span>
      <h2>Chega na fase ${p.fase}</h2>
      <p class="suave">${p.texto}</p>
      <a class="botao botao--vidro" href="../classico/">${icone('externo', 18)}<span class="rot">Abrir no app clássico</span></a>
    </div>
  </section>`;
}
