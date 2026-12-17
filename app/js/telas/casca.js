// Casca do app: cabeçalho com o menu em pílula (computador), barra inferior
// (celular) e o roteador por hash (#/inicio, #/movimentos…).
import { html, montar, $, $$, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { logo } from '../ui/marca.js';
import { alternarOcultos, valoresOcultos, animarContagens } from '../ui/valores.js';
import { mudarMes, voltarParaHoje, filtrosMov, estado, focoMov } from '../ui/estado.js';
import { entrarTela } from '../ui/movimento.js';
import { telaInicio } from './inicio.js';
import { telaMovimentos, ligarMovimentos } from './movimentos.js';
import { abrirLancamento } from './lancamento.js';
import { telaCarteira, ligarCarteira } from './carteira.js';
import { telaPlanejar, ligarPlanejar } from './planejar.js';
import { telaEmBreve } from './em-breve.js';
import { telaAjustes, ligarAjustes } from './ajustes.js';
import { sair } from '../firebase.js';
import { escolherTema, temaAtual } from '../ui/tema.js';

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

function iniciais(dados, usuario) {
  const partes = (dados.perfil.nome || usuario?.displayName || usuario?.email || '').trim().split(/\s+/).filter(Boolean);
  const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] || '?').slice(0, 2);
  return letras.toUpperCase();
}

/** Desliza a pílula do menu até o item ativo (como no vídeo de referência). */
function moverIndicador(nav, animar = true) {
  if (!nav || !nav.getClientRects().length) return; // escondido nesta largura
  const ind = nav.querySelector('.indicador');
  const ativo = nav.querySelector('[data-rota].ativo');
  if (!ind) return;
  if (!ativo) { ind.style.opacity = '0'; return; }
  if (!animar) ind.classList.add('sem-transicao');
  // Mede o item já no tamanho final (o padding do item ativo também anima).
  const itens = [...nav.querySelectorAll('[data-rota], .barra__mais')];
  itens.forEach((el) => { el.style.transition = 'none'; });
  const largura = ativo.offsetWidth; const esquerda = ativo.offsetLeft;
  itens.forEach((el) => { el.style.transition = ''; });
  ind.style.opacity = '1';
  ind.style.width = `${largura}px`;
  ind.style.transform = `translateX(${esquerda}px)`;
  if (!animar) { void ind.offsetWidth; ind.classList.remove('sem-transicao'); }
}

export function montarCasca(raiz, dados, usuario) {
  const navItem = (r, cls, tam) => html`<a class="${cls}" href="#/${r.id}" data-rota="${r.id}" title="${r.titulo}">${icone(r.id, tam)}<span class="rot">${r.titulo}</span></a>`;
  montar(raiz, html`
  <div class="casca">
    <header class="cabeca">
      <a class="cabeca__marca" href="#/inicio" aria-label="Norte, início">${logo(38)}<span><b>Norte</b><small>Finanças pessoais</small></span></a>
      <nav class="menu" aria-label="Navegação"><i class="indicador" aria-hidden="true"></i>${ROTAS.map((r) => navItem(r, 'menu__item', 18))}</nav>
      <div class="topo__acoes">
        <button type="button" class="botao-ic" data-olho aria-label="Ocultar valores" title="Ocultar valores">${icone(valoresOcultos() ? 'olhoFechado' : 'olho', 18)}</button>
        <button type="button" class="botao-ic botao-tema" data-tema-alternar aria-label="Alternar tema claro e escuro" title="Tema claro ou escuro">${icone('lua', 18)}${icone('sol', 18)}</button>
        <button type="button" class="botao-ic botao-ic--tinta" data-em-breve="Avisos" aria-label="Avisos" title="Avisos">${icone('sino', 18)}</button>
        <a class="avatar-mini" href="#/ajustes" data-rota="ajustes" aria-label="Ajustes" title="Ajustes">${iniciais(dados, usuario)}</a>
        <button type="button" class="botao botao--branco botao--p so-computador" data-novo="saida">${icone('mais', 17)}<span class="rot">Novo lançamento</span></button>
      </div>
    </header>
    <div class="conteudo">
      <div class="topo"><h1 class="ola">Olá, ${primeiroNome(dados, usuario)}!</h1></div>
      <main id="tela" tabindex="-1"></main>
    </div>
    <nav class="barra" aria-label="Navegação">
      <i class="indicador" aria-hidden="true"></i>
      ${navItem(ROTAS[0], 'barra__item', 21)}${navItem(ROTAS[1], 'barra__item', 21)}
      <button type="button" class="barra__mais" data-novo="saida" aria-label="Novo lançamento">${icone('mais', 22)}</button>
      ${navItem(ROTAS[2], 'barra__item', 21)}${navItem(ROTAS[3], 'barra__item', 21)}
    </nav>
  </div>`);

  const menus = [$('.menu', raiz), $('.barra', raiz)];
  const reposicionar = (animar) => menus.forEach((m) => moverIndicador(m, animar));
  window.addEventListener('resize', () => reposicionar(false));
  document.fonts?.ready.then(() => reposicionar(false));
  let rotaAnterior = null;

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
    entrarTela(tela, id);
    $('.avatar-mini', raiz).textContent = iniciais(dados, usuario);
    $('.topo', raiz).hidden = id !== 'inicio'; // nas outras telas o título é o da própria tela
    $$('[data-rota]', raiz).forEach((a) => a.classList.toggle('ativo', a.dataset.rota === id));
    reposicionar(rotaAnterior !== null);
    rotaAnterior = id;
    animarContagens(tela);
    if (id === 'movimentos') ligarMovimentos(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (id === 'carteira') ligarCarteira(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (id === 'ajustes') ligarAjustes(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (id === 'planejar') ligarPlanejar(tela, dados, () => render({ rolar: false }), ligacao.signal);
    if (rolar) window.scrollTo({ top: 0 });
  }

  raiz.addEventListener('click', async (e) => {
    const alvo = e.target.closest('[data-em-breve],[data-olho],[data-sair],[data-mes],[data-filtro-mov],[data-novo],[data-tema-alternar],[data-ir-mov]');
    if (!alvo) return;
    if (alvo.hasAttribute('data-tema-alternar')) {
      const r = alvo.getBoundingClientRect();
      escolherTema(temaAtual() === 'claro' ? 'escuro' : 'claro', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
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
      montar(alvo, icone(oculto ? 'olhoFechado' : 'olho', 18));
      alvo.setAttribute('aria-label', oculto ? 'Mostrar valores' : 'Ocultar valores');
    }
    if (alvo.hasAttribute('data-sair')) await sair();
  });

  window.onhashchange = () => render();
  render();
}
