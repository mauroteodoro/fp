// Casca do app: menu lateral (computador), barra inferior (celular),
// cabeçalho e o roteador por hash (#/inicio, #/movimentos…).
import { html, montar, $, $$, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { logo } from '../ui/marca.js';
import { alternarOcultos, valoresOcultos, animarContagens } from '../ui/valores.js';
import { mudarMes, voltarParaHoje, filtrosMov, estado, focoMov } from '../ui/estado.js';
import { telaInicio } from './inicio.js';
import { telaMovimentos, ligarMovimentos } from './movimentos.js';
import { abrirLancamento } from './lancamento.js';
import { telaCarteira, ligarCarteira } from './carteira.js';
import { telaPlanejar, ligarPlanejar } from './planejar.js';
import { telaEmBreve } from './em-breve.js';
import { telaAjustes, ligarAjustes } from './ajustes.js';
import { sair } from '../firebase.js';

export const ROTAS = [
  { id: 'inicio', titulo: 'Início' },
  { id: 'movimentos', titulo: 'Movimentos' },
  { id: 'carteira', titulo: 'Carteira' },
  { id: 'planejar', titulo: 'Planejar' },
];

const rotaAtual = () => {
  const id = location.hash.replace(/^#\/?/, '') || 'inicio';
  return ROTAS.some((r) => r.id === id) || id === 'ajustes' ? id : 'inicio';
};

function primeiroNome(dados, usuario) {
  const nome = (dados.perfil.nome || usuario?.displayName || '').trim().split(/\s+/)[0];
  return nome || 'você';
}

const CHAVE_MENU = 'norte:menu-recolhido';
const menuRecolhido = () => localStorage.getItem(CHAVE_MENU) === '1';

export function montarCasca(raiz, dados, usuario) {
  const navItem = (r, cls) => html`<a class="${cls}" href="#/${r.id}" data-rota="${r.id}" title="${r.titulo}">${icone(r.id, 22)}<span class="rot">${r.titulo}</span></a>`;
  montar(raiz, html`
  <div class="casca ${menuRecolhido() ? 'menu-recolhido' : ''}">
    <div class="brilho brilho--a"></div><div class="brilho brilho--b"></div>
    <aside class="lateral">
      <div class="lateral__marca">${logo(38)}<span>Norte</span></div>
      <nav>${ROTAS.map((r) => navItem(r, 'lateral__item'))}</nav>
      <a class="lateral__item lateral__fim" href="#/ajustes" data-rota="ajustes" title="Ajustes">${icone('ajustes', 22)}<span class="rot">Ajustes</span></a>
      <button type="button" class="lateral__item lateral__recolher" data-recolher aria-label="${menuRecolhido() ? 'Expandir menu' : 'Recolher menu'}" aria-expanded="${!menuRecolhido()}" title="${menuRecolhido() ? 'Expandir menu' : 'Recolher menu'}">${icone('recolher', 22)}<span class="rot">Recolher menu</span></button>
    </aside>
    <div class="conteudo">
      <header class="topo">
        <div class="ola">Olá, ${primeiroNome(dados, usuario)}!</div>
        <div class="topo__acoes">
          <button type="button" class="botao-ic" data-olho aria-label="Ocultar valores">${icone(valoresOcultos() ? 'olhoFechado' : 'olho', 20)}</button>
          <button type="button" class="botao-ic" data-em-breve="Avisos" aria-label="Avisos">${icone('sino', 20)}</button>
          <a class="botao-ic so-celular" href="#/ajustes" aria-label="Ajustes">${icone('ajustes', 20)}</a>
          <button type="button" class="botao botao--branco so-computador" data-novo="saida">${icone('mais', 18)}<span class="rot">Novo lançamento</span></button>
        </div>
      </header>
      <main id="tela" tabindex="-1"></main>
    </div>
    <nav class="barra" aria-label="Navegação">
      ${navItem(ROTAS[0], 'barra__item')}${navItem(ROTAS[1], 'barra__item')}
      <button type="button" class="barra__mais" data-novo="saida" aria-label="Novo lançamento">${icone('mais', 24)}</button>
      ${navItem(ROTAS[2], 'barra__item')}${navItem(ROTAS[3], 'barra__item')}
    </nav>
  </div>`);

  const tela = $('#tela', raiz);
  let ligacao = null;
  function render({ rolar = true } = {}) {
    const id = rotaAtual();
    ligacao?.abort();
    ligacao = new AbortController();
    const conteudo = id === 'inicio' ? telaInicio(dados)
      : id === 'movimentos' ? telaMovimentos(dados)
      : id === 'carteira' ? telaCarteira(dados)
      : id === 'planejar' ? telaPlanejar(dados)
      : id === 'ajustes' ? telaAjustes(dados, usuario)
      : telaEmBreve(id, ROTAS.find((r) => r.id === id).titulo);
    montar(tela, conteudo);
    // A saudação acompanha o perfil: editar o nome em Ajustes já muda aqui.
    $('.ola', raiz).textContent = `Olá, ${primeiroNome(dados, usuario)}!`;
    tela.classList.remove('entrando'); void tela.offsetWidth; tela.classList.add('entrando');
    $$('[data-rota]', raiz).forEach((a) => a.classList.toggle('ativo', a.dataset.rota === id));
    animarContagens(tela);
    if (id === 'movimentos') ligarMovimentos(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (id === 'carteira') ligarCarteira(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (id === 'ajustes') ligarAjustes(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (id === 'planejar') ligarPlanejar(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (rolar) window.scrollTo({ top: 0 });
  }

  raiz.addEventListener('click', async (e) => {
    const alvo = e.target.closest('[data-em-breve],[data-olho],[data-sair],[data-mes],[data-filtro-mov],[data-novo],[data-recolher],[data-ir-mov]');
    if (!alvo) return;
    if (alvo.hasAttribute('data-recolher')) {
      const recolher = !menuRecolhido();
      localStorage.setItem(CHAVE_MENU, recolher ? '1' : '0');
      raiz.querySelector('.casca').classList.toggle('menu-recolhido', recolher);
      const rotulo = recolher ? 'Expandir menu' : 'Recolher menu';
      alvo.setAttribute('aria-label', rotulo); alvo.title = rotulo; alvo.setAttribute('aria-expanded', String(!recolher));
      return;
    }
    if (alvo.dataset.novo) { abrirLancamento(dados, { modo: alvo.dataset.novo, escolherArquivo: alvo.hasAttribute('data-com-arquivo'), aoSalvar: () => render({ rolar: false }) }); return; }
    if (alvo.dataset.irMov) {
      // Próximos 7 dias → o mesmo lançamento em Movimentos, sem filtros que o escondam.
      Object.assign(estado, { ano: Number(alvo.dataset.ano), mes: Number(alvo.dataset.mesMov) });
      Object.assign(filtrosMov, { busca: '', conta: '', status: 'todos' });
      focoMov.id = alvo.dataset.irMov;
      if (rotaAtual() === 'movimentos') { e.preventDefault(); render(); }
      return;
    }
    if (alvo.dataset.filtroMov) { Object.assign(filtrosMov, { busca: '', conta: '', status: alvo.dataset.filtroMov }); return; }
    if (alvo.dataset.mes) {
      if (alvo.dataset.mes === 'hoje') voltarParaHoje(); else mudarMes(Number(alvo.dataset.mes));
      render({ rolar: false });
      return;
    }
    if (alvo.dataset.emBreve) avisar(`${alvo.dataset.emBreve} ainda não chegaram ao Norte. Os vencimentos aparecem no Início, em Próximos 7 dias.`);
    if (alvo.hasAttribute('data-olho')) {
      const oculto = alternarOcultos();
      montar(alvo, icone(oculto ? 'olhoFechado' : 'olho', 20));
      alvo.setAttribute('aria-label', oculto ? 'Mostrar valores' : 'Ocultar valores');
    }
    if (alvo.hasAttribute('data-sair')) await sair();
  });

  window.onhashchange = () => render();
  render();
}
