// Configurações (abre pelo círculo da pessoa, no alto): o que é do app e da
// conta. O que é do dinheiro (contas, cartões, metas) fica em "Mais".
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { logo } from '../ui/marca.js';
import { avatar, nomeDaPessoa } from '../ui/avatar.js';
import { preferenciaTema, escolherTema } from '../ui/tema.js';
import { nomeMesCurto } from '../motor/datas.js';
import { TONS } from '../motor/assistente.js';
import { tomAtual, escolherTom } from '../ui/tom.js';
import { estadoDoAtalho, consultarAtalho } from './chegadas.js';
import { procurarVersao, recarregar, temAtualizacao } from '../ui/atualizacao.js';

const TEMAS = [['claro', 'Claro'], ['escuro', 'Escuro'], ['sistema', 'Do aparelho']];

const linha = (href, ic, nome, lado = '') => html`<a class="conf__linha" href="${href}">${ic}<span>${nome}</span>${lado}${icone('seta', 16)}</a>`;

const ATALHO = { conectado: 'Conectado', falta: 'Falta conectar', desligado: 'Desligado' };

/** "24 dez, 01:18", no horário do aparelho. */
const dataDaVersao = (t) => {
  const d = new Date(t);
  return `${d.getDate()} ${nomeMesCurto(d.getMonth())}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};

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
      ${linha('#/notificacoes', icone('sino', 20), 'Notificações do banco', html`<small class="conf__lado" data-atalho="${estadoDoAtalho(dados)}">${ATALHO[estadoDoAtalho(dados)]}</small>`)}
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
    ${temAtualizacao() ? html`<div class="conf__versao"><span data-versao role="status">Vard</span><button type="button" data-procurar>Procurar atualização</button></div>` : ''}
  </section>`);
  consultarAtalho(dados).then(() => {
    const lado = raiz.querySelector('[data-atalho]');
    lado.dataset.atalho = estadoDoAtalho(dados);
    lado.textContent = ATALHO[lado.dataset.atalho];
  });
  const versao = raiz.querySelector('[data-versao]');
  const dizer = (r) => { if (r.publicada) versao.textContent = `Versão de ${dataDaVersao(r.publicada)}`; };
  if (versao) procurarVersao().then(dizer);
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
    } else if (e.target.closest('[data-procurar]')) {
      const b = e.target.closest('[data-procurar]');
      b.disabled = true;
      procurarVersao().then((r) => {
        b.disabled = false;
        if (r.nova) { recarregar(); return; }
        dizer(r);
        avisar(r.falhou ? 'Sem conexão para conferir agora.' : 'Você já está na versão mais nova.', r.falhou ? 'erro' : 'sucesso');
      });
    } else if (e.target.closest('[data-sair]')) sair();
  });
}
