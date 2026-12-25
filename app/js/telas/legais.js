// Termos de Uso e Política de Privacidade: a linha do login, a leitura (numa folha ou
// numa tela de Configurações) e o pedido de aceite a quem já tinha conta. Os textos
// ficam em textos/legais.js.
import { html, montar } from '../ui/dom.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { TERMOS, PRIVACIDADE, VERSAO } from '../textos/legais.js';
import { guardarAceite } from '../dados/aceite.js';
import { nomeMes } from '../motor/datas.js';

const TEXTOS = { termos: TERMOS, privacidade: PRIVACIDADE };
const [ano, mes, dia] = VERSAO.split('-').map((x) => parseInt(x, 10));

const conteudo = (t) => html`
  <div class="sobre legal">
    <p class="suave pequeno">Versão de ${dia} de ${nomeMes(mes - 1).toLowerCase()} de ${ano}.</p>
    <div class="legal__resumo"><h2>Em resumo</h2><ul>${t.resumo.map((x) => html`<li>${x}</li>`)}</ul></div>
    ${t.secoes.map(([titulo, partes], i) => html`<section><h2>${i + 1}. ${titulo}</h2>
      ${partes.map((p) => (Array.isArray(p) ? html`<ul>${p.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p>${p}</p>`))}</section>`)}
  </div>`;

const link = (id, nome) => html`<button type="button" class="legal__link" data-legal="${id}">${nome}</button>`;
/** A linha pequena junto dos botões de criar conta e entrar. */
export const linhaDoAceite = () => html`<p class="login__legal">Ao continuar, você confirma que tem 18 anos ou mais, concorda com os ${link('termos', 'Termos de Uso')} e leu a ${link('privacidade', 'Política de Privacidade')}.</p>`;

/** Abre o texto do botão tocado (`data-legal`), se for um. */
export function abrirLegal(alvo, opcoes) {
  const t = TEXTOS[alvo.closest('[data-legal]')?.dataset.legal];
  if (t) abrirFolha(html`${topoFolha(t.titulo)}${conteudo(t)}`, { rotulo: t.titulo, ...opcoes });
  return !!t;
}

export function montarLegal(alvo, qual) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  montar(raiz, html`<section class="extrato">
    <header class="extrato__topo"><h1 class="extrato__titulo">${TEXTOS[qual].titulo}</h1></header>
    ${conteudo(TEXTOS[qual])}
  </section>`);
}

/** Para quem já tinha conta. Fechar sem concordar não trava o app: volta a perguntar na próxima vez. */
export function pedirAceite(dados) {
  const folha = abrirFolha(html`${topoFolha('Termos do Vard')}
    <p class="folha__titulo">O Vard agora tem Termos de Uso e Política de Privacidade</p>
    <p class="suave legal__pedido">Eles explicam o que o app faz, onde ficam os seus dados e como apagar tudo quando quiser. Ao tocar em Concordo, você confirma que tem 18 anos ou mais, concorda com os Termos e leu a Política.</p>
    <div class="folha__acoes">
      <button type="button" class="botao botao--vidro" data-legal="termos">Ler os Termos de Uso</button>
      <button type="button" class="botao botao--vidro" data-legal="privacidade">Ler a Política de Privacidade</button>
      <button type="button" class="botao botao--branco" data-concordo>Concordo</button>
    </div>`, {
    rotulo: 'Termos do Vard',
    aoClicar: (e) => {
      if (abrirLegal(e.target, { sobre: true })) return;
      if (!e.target.closest('[data-concordo]')) return;
      guardarAceite(dados);
      folha.fechar();
    },
  });
}
