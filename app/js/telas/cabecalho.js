// Norte recomeçado do zero (dez/2026): por enquanto a interface é o cabeçalho,
// com o símbolo, "Finanças pessoais", o botão de tema e o de ajustes (que alterna
// entre o Norte e a versão antiga do app). As telas antigas (inicio.js,
// movimentos.js, carteira.js, planejar.js, ajustes.js, login.js, casca.js) e o
// motor de dados (js/motor, js/dados) continuam no repositório, fora da interface.
import { html, montar } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { botaoTema, ligarBotaoTema } from '../ui/botao-tema.js';
import { VERSOES, versaoAtual, salvarVersao } from '../ui/versao.js';
import { deveTocarAbertura, tocarAbertura } from '../ui/abertura.js';

export function montarCabecalho(raiz) {
  montar(raiz, html`
  <header class="cabecalho">
    <a class="cabecalho__marca" href="./" aria-label="Norte · Finanças pessoais">${logo(30)}<span>Finanças pessoais</span></a>
    <div class="cabecalho__acoes">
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
        </div>
      </div>
    </div>
  </header>
  <main id="tela" tabindex="-1"></main>`);
  ligarBotaoTema(raiz);
  ligarAjustes(raiz);
  mostrarVersao(raiz, versaoAtual());
  if (deveTocarAbertura()) {
    tocarAbertura(raiz.querySelector('.cabecalho .logo'), [raiz.querySelector('.cabecalho__marca span'), raiz.querySelector('.cabecalho__acoes')]);
  }
}

/** Mostra a versão escolhida: o Norte (por enquanto só o cabeçalho) ou o app clássico embutido. */
function mostrarVersao(raiz, v) {
  document.documentElement.dataset.versao = v;
  raiz.querySelectorAll('.menu-ajustes__opcao').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.versao === v)));
  const tela = raiz.querySelector('#tela');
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
