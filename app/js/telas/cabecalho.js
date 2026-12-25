// Cabeçalho do app, nas medidas do app da XP (pedido do Mauro, 23/dez): o
// círculo da pessoa e o nome à esquerda; busca, olho (esconder valores) e a
// pílula de tema à direita. O círculo e o nome abrem as Configurações. Abaixo,
// #norte recebe o conteúdo (ver main.js).
import { html, montar } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { avatar, nomeDaPessoa, fotoDaPessoa } from '../ui/avatar.js';
import { valoresOcultos, alternarOcultos } from '../ui/valores.js';
import { botaoTema, ligarBotaoTema } from '../ui/botao-tema.js';
import { deveTocarAbertura, tocarAbertura } from '../ui/abertura.js';

const CHAVE_NOME = 'norte:nome';
const nomeGuardado = () => { try { return localStorage.getItem(CHAVE_NOME) || ''; } catch { return ''; } };
const primeiroNome = (completo) => {
  const p = String(completo || '').trim().split(/\s+/)[0] || '';
  return p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1);
};

const saudacao = (nome) => (nome ? `Olá, ${nome}!` : 'Varde');

/** "Olá, [primeiro nome]!" ao lado do círculo; sem nome (saiu da conta), o nome do app. */
export function definirNome(raiz, completo) {
  const nome = primeiroNome(completo);
  try { nome ? localStorage.setItem(CHAVE_NOME, nome) : localStorage.removeItem(CHAVE_NOME); } catch { /* sem armazenamento */ }
  raiz.querySelector('[data-saudacao]').textContent = saudacao(nome);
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
      <a class="botao-ajustes conta-botao" href="#/ajustes" aria-label="Configurações" title="Configurações"><span data-avatar></span>${logo(20)}</a>
      <div class="cabecalho__quem">
        <a class="cabecalho__nome" href="#/ajustes" data-saudacao>${saudacao(nomeGuardado())}</a>
        <button type="button" class="cabecalho__rede" data-rede hidden></button>
      </div>
    </div>
    <div class="cabecalho__acoes">
      <button type="button" class="botao-redondo botao-busca" data-buscar aria-label="Buscar lançamentos" title="Buscar">${icone('busca', 18)}</button>
      <button type="button" class="botao-redondo" data-olho-topo aria-label="${rotuloOlho()}" title="${rotuloOlho()}">${desenhoOlho()}</button>
      ${botaoTema()}
    </div>
  </header>
  <main id="tela" tabindex="-1"><div class="norte" id="norte"></div></main>`);
  ligarBotaoTema(raiz);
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
    tocarAbertura(conta.querySelector('.logo'), [raiz.querySelector('.cabecalho__quem'), raiz.querySelector('.cabecalho__acoes')])
      .then(() => setTimeout(() => conta.classList.remove('com-v'), 60));
  }
}
