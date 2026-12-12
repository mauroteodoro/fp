// Início (Fase 0): prova de que a leitura funciona. Mostra o saldo somado das
// contas e cada conta, calculados pelo motor novo. A tela completa vem na Fase 1.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valorGrande, valor } from '../ui/valores.js';
import { saldoDaConta, saldoTotal } from '../motor/saldos.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';

function seloConta(conta) {
  const id = conta.banco || (conta.id === 'c_padrao' ? 'carteira' : 'outros');
  const src = logoDoBanco(id);
  return src
    ? html`<span class="selo"><img src="${src}" alt="" loading="lazy"></span>`
    : html`<span class="selo selo--icone">${icone(BANCOS[id]?.icone || 'carteira', 17)}</span>`;
}

export function telaInicio(dados) {
  const total = saldoTotal(dados.contas, dados.lancamentos);
  const contas = dados.contas.map((c) => ({ ...c, saldo: saldoDaConta(c, dados.lancamentos) }));
  return html`
  <section class="tela tela--inicio">
    <div class="hero">
      <div class="hero__topo"><span>Disponível em ${contas.length} ${contas.length === 1 ? 'conta' : 'contas'}</span></div>
      <div class="hero__valor">${valorGrande(total)}</div>
      <div class="hero__sub">${dados.lancamentos.length} lançamentos carregados</div>
      <div class="atalhos">
        ${[['mais', 'Lançar'], ['transferir', 'Transferir'], ['pagar', 'Pagar'], ['camera', 'Comprovante']].map(([i, t]) => html`
          <button type="button" class="atalho" data-em-breve="${t}"><span>${icone(i, 21)}</span>${t}</button>`)}
      </div>
    </div>

    <div class="secao"><h2>Carteira</h2><a href="#/carteira">Ver contas</a></div>
    <div class="grade-contas">
      ${contas.map((c) => html`
        <div class="vidro conta">
          ${seloConta(c)}
          <small>${c.nome}</small>
          <b>${valor(c.saldo)}</b>
        </div>`)}
    </div>

    <div class="vidro nota">
      ${icone('ferramenta', 20)}
      <p><b>Norte em construção.</b> Esta versão só lê seus dados, sem alterar nada. Para lançar e editar, continue usando o <a href="../">app atual</a> por enquanto.</p>
    </div>
  </section>`;
}
