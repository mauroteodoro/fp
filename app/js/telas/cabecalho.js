// Cabeçalho do Norte: símbolo, "Olá, [nome]!", o botão de tema e o de
// ajustes (que alterna entre o Norte e a versão antiga do app e tem "Sair").
// Abaixo dele, #norte recebe o conteúdo do Norte (login ou extrato, ver main.js);
// na versão antiga, #norte fica escondido e o app clássico ocupa a tela.
import { html, montar } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { botaoTema, ligarBotaoTema } from '../ui/botao-tema.js';
import { VERSOES, versaoAtual, salvarVersao } from '../ui/versao.js';
import { deveTocarAbertura, tocarAbertura } from '../ui/abertura.js';

const CHAVE_NOME = 'norte:nome';
const nomeGuardado = () => { try { return localStorage.getItem(CHAVE_NOME) || ''; } catch { return ''; } };
const saudacao = (nome) => (nome ? `Olá, ${nome}!` : 'Finanças pessoais');

/** "Olá, [primeiro nome]!" no topo; sem nome (saiu da conta), o nome do app. */
export function definirNome(raiz, completo) {
  const primeiro = String(completo || '').trim().split(/\s+/)[0] || '';
  const nome = primeiro.charAt(0).toLocaleUpperCase('pt-BR') + primeiro.slice(1);
  try { nome ? localStorage.setItem(CHAVE_NOME, nome) : localStorage.removeItem(CHAVE_NOME); } catch { /* sem armazenamento */ }
  raiz.querySelector('[data-saudacao]').textContent = saudacao(nome);
}

export function montarCabecalho(raiz) {
  montar(raiz, html`
  <header class="cabecalho">
    <a class="cabecalho__marca" href="#/inicio" aria-label="norte · Painel">${logo(30)}<span data-saudacao>${saudacao(nomeGuardado())}</span></a>
    <div class="cabecalho__acoes">
      <button type="button" class="botao-redondo botao-busca" data-buscar aria-label="Buscar lançamentos" title="Buscar">${icone('busca', 20)}</button>
      ${botaoTema()}
      <div class="ajustes-rapidos">
        <button type="button" class="botao-redondo botao-ajustes" aria-label="Configurações" title="Configurações" aria-haspopup="true" aria-expanded="false" aria-controls="menu-ajustes">${icone('ajustes', 20)}</button>
        <div class="menu-ajustes" id="menu-ajustes" role="menu" hidden>
          <p class="menu-ajustes__titulo">Versão do app</p>
          ${Object.entries(VERSOES).map(([v, nome]) => html`
            <button type="button" class="menu-ajustes__opcao" role="menuitemradio" data-versao="${v}" aria-checked="false">
              <span><b>${nome}</b><small>${v === 'norte' ? 'O app novo' : 'O app de finanças de antes, com tudo o que você já lançou'}</small></span>
              <i aria-hidden="true"></i>
            </button>`)}
          <button type="button" class="menu-ajustes__opcao menu-ajustes__sair" role="menuitem" data-sair hidden>
            <span><b>Sair da conta</b><small data-sair-email></small></span>${icone('sair', 18)}
          </button>
        </div>
      </div>
    </div>
  </header>
  <main id="tela" tabindex="-1"><div class="norte" id="norte"></div></main>`);
  ligarBotaoTema(raiz);
  ligarAjustes(raiz);
  mostrarVersao(raiz, versaoAtual());
  if (deveTocarAbertura()) {
    tocarAbertura(raiz.querySelector('.cabecalho .logo'), [raiz.querySelector('.cabecalho__marca span'), raiz.querySelector('.cabecalho__acoes')]);
  }
}

/** Mostra "Sair da conta" no menu quando há alguém conectado. `aoSair` desconecta. */
export function definirConta(raiz, usuario, aoSair) {
  const b = raiz.querySelector('[data-sair]');
  b.hidden = !usuario;
  b.querySelector('[data-sair-email]').textContent = usuario?.email || '';
  b.onclick = usuario ? () => { raiz.querySelector('.menu-ajustes').hidden = true; aoSair(); } : null;
}

/** Mostra a versão escolhida: o Norte ou o app clássico embutido. */
function mostrarVersao(raiz, v) {
  document.documentElement.dataset.versao = v;
  raiz.querySelectorAll('[data-versao]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.versao === v)));
  const tela = raiz.querySelector('#tela');
  raiz.querySelector('#norte').hidden = v === 'classico';
  const atual = tela.querySelector('.classico');
  if (v === 'classico' && !atual) {
    const quadro = document.createElement('iframe');
    quadro.className = 'classico';
    quadro.title = 'Versão antiga do app de finanças';
    quadro.src = '../classico/';
    tela.append(quadro);
  } else if (v !== 'classico' && atual) {
    atual.remove();
  }
}

function ligarAjustes(raiz) {
  const botao = raiz.querySelector('.botao-ajustes');
  const menu = raiz.querySelector('.menu-ajustes');
  const abrir = (sim) => {
    menu.hidden = !sim;
    botao.setAttribute('aria-expanded', String(sim));
    if (sim) menu.querySelector('[aria-checked="true"]')?.focus();
  };
  botao.addEventListener('click', () => abrir(menu.hidden));
  menu.addEventListener('click', (e) => {
    const op = e.target.closest('[data-versao]');
    if (!op) return;
    salvarVersao(op.dataset.versao);
    mostrarVersao(raiz, op.dataset.versao);
    abrir(false);
    botao.focus();
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('.ajustes-rapidos')) abrir(false); });
  addEventListener('blur', () => abrir(false)); // tocar dentro da versão antiga (iframe) fecha o menu
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { abrir(false); botao.focus(); } });
}
