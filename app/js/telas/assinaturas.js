// Radar de assinaturas: o que cobra todo mês, quanto dá no ano, quando vem a
// próxima e se ficou mais caro. Regras em motor/assinaturas.js.
import { html, montar } from '../ui/dom.js';
import { valor, valorGrande } from '../ui/valores.js';
import { assinaturas } from '../motor/assinaturas.js';
import { nomeMesCurto } from '../motor/datas.js';

export function telaAssinaturas(dados, hoje = new Date()) {
  const a = assinaturas(dados.lancamentos, hoje);
  return html`<section class="extrato assinaturas">
    <header class="extrato__topo"><h1 class="extrato__titulo">Assinaturas</h1></header>
    ${a.itens.length ? html`
      <div class="assin__total"><span class="suave">Por mês</span><div class="folha__valor">${valorGrande(a.porMes)}</div><span class="suave">${valor(a.porAno)} por ano</span></div>
      <ul class="ana-itens assin__lista">${a.itens.map((x) => html`<li><span><b>${x.nome}</b>
        <small>${x.proxima ? `próxima em ${x.proxima.getDate()} ${nomeMesCurto(x.proxima.getMonth())} · ` : ''}${valor(x.ano)} por ano</small>
        ${x.aumento ? html`<small class="sai">Subiu: era ${valor(x.aumento.de)}</small>` : ''}</span><span>${valor(x.mes)}</span></li>`)}</ul>
      <p class="suave pequeno">Entram aqui as contas fixas de serviços conhecidos e as da categoria Assinaturas. Cancelou alguma? Abra no Extrato e encerre ou apague.</p>`
    : html`<p class="suave">Nenhuma assinatura encontrada. Lance como "Fixa mensal" o que cobra todo mês, como streaming e aplicativos.</p>`}
  </section>`;
}

export function montarAssinaturas(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  montar(raiz, telaAssinaturas(dados));
}
