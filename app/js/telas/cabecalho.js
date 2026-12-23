// Cabeçalho do app, nas medidas do app da XP (pedido do Mauro, 23/dez): o
// círculo da pessoa e o nome à esquerda; busca, olho (esconder valores) e a
// pílula de tema à direita. Tocar no círculo abre o menu (Perfil, versão do app,
// sair). Abaixo, #norte recebe o conteúdo (ver main.js); na versão antiga,
// #norte fica escondido e o app clássico ocupa a tela.
import { html, montar } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { avatar, nomeDaPessoa, fotoDaPessoa } from '../ui/avatar.js';
import { valoresOcultos, alternarOcultos } from '../ui/valores.js';
import { botaoTema, ligarBotaoTema } from '../ui/botao-tema.js';
import { VERSOES, versaoAtual, salvarVersao } from '../ui/versao.js';
import { deveTocarAbertura, tocarAbertura } from '../ui/abertura.js';

const CHAVE_NOME = 'norte:nome';
const nomeGuardado = () => { try { return localStorage.getItem(CHAVE_NOME) || ''; } catch { return ''; } };
const primeiroNome = (completo) => {
  const p = String(completo || '').trim().split(/\s+/)[0] || '';
  return p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1);
};

/** O primeiro nome ao lado do círculo; sem nome (saiu da conta), o nome do app. */
export function definirNome(raiz, completo) {
  const nome = primeiroNome(completo);
  try { nome ? localStorage.setItem(CHAVE_NOME, nome) : localStorage.removeItem(CHAVE_NOME); } catch { /* sem armazenamento */ }
  raiz.querySelector('[data-saudacao]').textContent = nome || 'Vard';
}

/** A foto (ou as iniciais) no círculo do alto. */
export function definirAvatar(raiz, dados) {
  // sem ninguém conectado, um boneco no lugar das iniciais
  const alvo = raiz.querySelector('[data-avatar]');
  montar(alvo, nomeDaPessoa(dados) || fotoDaPessoa(dados) ? avatar(dados, 'avatar--topo') : html`<span class="avatar avatar--topo">${icone('pessoa', 18)}</span>`);
}

const rotuloOlho = () => (valoresOcultos() ? 'Mostrar valores' : 'Esconder valores');
const desenhoOlho = () => icone(valoresOcultos() ? 'olhoFechado' : 'olho', 18);

/** O olho do alto acompanha o estado (que também muda em "Mais" e nas telas). */
export function atualizarOlho(raiz) {
  const b = raiz.querySelector('[data-olho-topo]');
  montar(b, desenhoOlho());
  b.setAttribute('aria-label', rotuloOlho());
  b.title = rotuloOlho();
}

export function montarCabecalho(raiz) {
  montar(raiz, html`
  <header class="cabecalho">
    <div class="cabecalho__marca">
      <div class="ajustes-rapidos">
        <button type="button" class="botao-ajustes conta-botao" aria-label="Sua conta e configurações" title="Sua conta" aria-haspopup="true" aria-expanded="false" aria-controls="menu-ajustes"><span data-avatar></span>${logo(20)}</button>
        <div class="menu-ajustes" id="menu-ajustes" role="menu" hidden>
          <a class="menu-ajustes__opcao" role="menuitem" href="#/perfil" data-perfil><span><b>Meu perfil</b></span>${icone('pessoa', 18)}</a>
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
      <a class="cabecalho__nome" href="#/perfil" data-saudacao>${nomeGuardado() || 'Vard'}</a>
    </div>
    <div class="cabecalho__acoes">
      <button type="button" class="botao-redondo botao-busca" data-buscar aria-label="Buscar lançamentos" title="Buscar">${icone('busca', 18)}</button>
      <button type="button" class="botao-redondo" data-olho-topo aria-label="${rotuloOlho()}" title="${rotuloOlho()}">${desenhoOlho()}</button>
      ${botaoTema()}
    </div>
  </header>
  <main id="tela" tabindex="-1"><div class="norte" id="norte"></div></main>`);
  ligarBotaoTema(raiz);
  ligarAjustes(raiz);
  mostrarVersao(raiz, versaoAtual());
  definirAvatar(raiz, { perfil: { nome: nomeGuardado() } });
  raiz.querySelector('[data-olho-topo]').addEventListener('click', () => {
    alternarOcultos();
    atualizarOlho(raiz);
    raiz.dispatchEvent(new CustomEvent('valores-ocultos'));
  });
  if (deveTocarAbertura()) {
    // o V da abertura pousa no círculo e depois dá lugar à pessoa
    const conta = raiz.querySelector('.conta-botao');
    conta.classList.add('com-v');
    tocarAbertura(conta.querySelector('.logo'), [raiz.querySelector('.cabecalho__nome'), raiz.querySelector('.cabecalho__acoes')])
      .then(() => setTimeout(() => conta.classList.remove('com-v'), 450));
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
    if (e.target.closest('[data-perfil]')) { abrir(false); return; }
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
