// Configurações (abre pelo círculo da pessoa, no alto): o que é do app e da
// conta. O que é do dinheiro (contas, cartões, metas) fica em "Mais".
import { html, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { logo } from '../ui/marca.js';
import { avatar, nomeDaPessoa } from '../ui/avatar.js';
import { preferenciaTema, escolherTema } from '../ui/tema.js';
import { TONS } from '../motor/assistente.js';
import { tomAtual, escolherTom } from '../ui/tom.js';

const TEMAS = [['claro', 'Claro'], ['escuro', 'Escuro'], ['sistema', 'Do aparelho']];

const linha = (href, ic, nome) => html`<a class="conf__linha" href="${href}">${ic}<span>${nome}</span>${icone('seta', 16)}</a>`;

export function montarConfiguracoes(caixa, dados, { email, sair }) {
  const raiz = document.createElement('div');
  caixa.replaceChildren(raiz);
  montar(raiz, html`
  <section class="inicio conf">
    <header class="extrato__topo"><h1 class="extrato__titulo">Configurações</h1></header>
    <a class="conf__pessoa" href="#/perfil">
      ${avatar(dados, 'avatar--g')}
      <span><b>${nomeDaPessoa(dados) || 'Meu perfil'}</b><small>${email || 'Ver e editar o perfil'}</small></span>
      ${icone('seta', 16)}
    </a>
    <div class="conf__grupo">
      ${linha('#/categorias', icone('etiqueta', 20), 'Categorias')}
      ${linha('#/backup', icone('documento', 20), 'Backup')}
      ${linha('#/sobre', logo(18), 'Sobre o Vard')}
    </div>
    <h2 class="conf__titulo">Aparência</h2>
    <div class="conf__temas" role="radiogroup" aria-label="Aparência">
      ${TEMAS.map(([v, nome]) => html`<button type="button" role="radio" data-tema-pref="${v}" aria-checked="${preferenciaTema() === v}">${nome}</button>`)}
    </div>
    <h2 class="conf__titulo">Jeito do assistente falar</h2>
    <div class="conf__temas conf__temas--2" role="radiogroup" aria-label="Jeito do assistente falar">
      ${Object.entries(TONS).map(([v, nome]) => html`<button type="button" role="radio" data-tom="${v}" aria-checked="${tomAtual() === v}">${nome}</button>`)}
    </div>
    <p class="suave pequeno conf__dica">O Sincerão zoa e fala palavrão.</p>
    <div class="conf__grupo">
      <button type="button" class="conf__linha conf__sair" data-sair>${icone('sair', 20)}<span>Sair da conta</span></button>
    </div>
  </section>`);
  raiz.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tema-pref]');
    if (t) {
      const r = t.getBoundingClientRect();
      escolherTema(t.dataset.temaPref, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      raiz.querySelectorAll('[data-tema-pref]').forEach((b) => b.setAttribute('aria-checked', String(b === t)));
    } else if (e.target.closest('[data-tom]')) {
      const b = e.target.closest('[data-tom]');
      escolherTom(b.dataset.tom);
      raiz.querySelectorAll('[data-tom]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    } else if (e.target.closest('[data-sair]')) sair();
  });
}
