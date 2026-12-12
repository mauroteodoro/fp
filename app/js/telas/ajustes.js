import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';

export function telaAjustes(dados, usuario) {
  const p = dados.perfil;
  const linhas = [
    ['Nome', p.nome || '—'],
    ['E-mail', usuario?.email || p.email || '—'],
    ['Regime', p.regime],
    ['Vale (adiantamento)', p.temVale],
    ['Cidade (feriados)', p.cidade],
  ];
  return html`
  <section class="tela">
    <h1 class="titulo">Ajustes</h1>
    <div class="vidro lista-simples">
      ${linhas.map(([k, v]) => html`<div class="linha"><span class="suave">${k}</span><span>${v}</span></div>`)}
    </div>
    <p class="suave pequeno">Perfil, categorias, backups e tema ficam editáveis aqui na fase 7.</p>
    <button type="button" class="botao botao--vidro" data-sair>${icone('sair', 18)} Sair</button>
  </section>`;
}
