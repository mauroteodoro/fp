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
import { iaLigada, ligarIA } from '../dados/ia.js';
import { quantasAprendidas, esquecerTudo } from '../dados/memoria.js';
import { procurarVersao, recarregar, temAtualizacao } from '../ui/atualizacao.js';

const TEMAS = [['claro', 'Claro'], ['escuro', 'Escuro'], ['sistema', 'Do aparelho']];

const linha = (href, ic, nome, lado = '') => html`<a class="conf__linha" href="${href}">${ic}<span>${nome}</span>${lado}${icone('seta', 16)}</a>`;

const ATALHO = { conectado: 'Conectado', falta: 'Falta conectar', desligado: 'Desligado' };

/** "24 dez, 01:18", no horário do aparelho. */
const dataDaVersao = (t) => {
  const d = new Date(t);
  return `${d.getDate()} ${nomeMesCurto(d.getMonth())}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};

/** Quantas perguntas o app já aprendeu com a IA, neste aparelho. */
const aprendidas = () => {
  const n = quantasAprendidas();
  return n ? html`<p class="conf__aprendeu"><span>Com a IA, o app já aprendeu ${n} ${n === 1 ? 'pergunta sua e responde' : 'perguntas suas e responde'} sozinho. Fica só neste aparelho.</span><button type="button" data-esquecer>Esquecer</button></p>` : '';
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
    <p class="suave pequeno conf__dica">O Sincerão é sério e direto: mostra a realidade sem suavizar.</p>
    <label class="interruptor conf__ia"><span><b>IA no assistente</b><small>Entra sozinha quando o app não sabe responder. Vão a pergunta e um resumo das suas contas para a Cloudflare, sem seu nome nem e-mail. Ela não guarda nem treina com isso.</small></span><input type="checkbox" data-ia ${iaLigada() ? 'checked' : ''}><i></i></label>
    <div data-aprendidas>${aprendidas()}</div>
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
  raiz.addEventListener('change', (e) => { if (e.target.hasAttribute('data-ia')) ligarIA(e.target.checked); });
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-esquecer]')) { esquecerTudo(); montar(raiz.querySelector('[data-aprendidas]'), aprendidas()); avisar('Pronto, esqueci.', 'sucesso'); return; }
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
