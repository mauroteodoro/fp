// Início do Norte: o cabeçalho e, abaixo dele, o login ou as telas (Painel,
// Extrato, Salário, Metas e Perfil, trocadas pela barra de baixo e pelo endereço #/inicio…),
// conforme a sessão do Firebase (a mesma do app antigo: quem entrou num já
// está dentro no outro). Gravações só por js/dados/gravacao.js (backup antes).
import { aoMudarSessao, sair, dadosDaConta, trocarPelaContaDeEmail } from './firebase.js';
import { carregarDados } from './dados/repositorio.js';
import { montarCabecalho, definirConta, definirNome, definirAvatar, atualizarOlho } from './telas/cabecalho.js';
import { telaLogin } from './telas/login.js';
import { montarExtrato } from './telas/extrato.js';
import { montarInicio, montarContas } from './telas/painel.js';
import { montarSalario } from './telas/salario.js';
import { montarMetas } from './telas/metas.js';
import { montarAnalise } from './telas/analise.js';
import { montarCartoes } from './telas/cartoes.js';
import { debitosAutomaticos } from './motor/cartoes.js';
import { gravarMudancas } from './dados/gravacao.js';
import { ligarReflexo } from './ui/reflexo.js';
import { abrirBusca } from './telas/busca.js';
import { montarCategorias } from './telas/categorias.js';
import { montarBackup } from './telas/backup.js';
import { montarSobre } from './telas/sobre.js';
import { ligarCalculadora } from './ui/calculadora.js';
import { abrirAssistente } from './telas/assistente.js';
import { montarPerfil } from './telas/perfil.js';
import { avatar, fotoDaPessoa } from './ui/avatar.js';
import { icone } from './ui/icones.js';
import { logo } from './ui/marca.js';
import { abrirFolha } from './ui/folha.js';
import { topoFolha } from './ui/campos.js';
import { escolherTema } from './ui/tema.js';
import { aplicarOcultos, alternarOcultos, valoresOcultos } from './ui/valores.js';
import { html, montar, avisar, seguro } from './ui/dom.js';
import { aplicarTema } from './ui/tema.js';
import { ligarBarras } from './ui/barras.js';
import { travarZoom } from './ui/app-nativo.js';
import { paginaPronta } from './ui/abertura.js';

aplicarTema();
aplicarOcultos();
travarZoom();
ligarBarras();
ligarCalculadora();
const app = document.getElementById('app');
montarCabecalho(app);
app.addEventListener('valores-ocultos', () => mostrarTela());
const norte = document.getElementById('norte');

const carregando = () => montar(norte, html`<div class="norte-carregando" role="status"><span class="giro"></span><span class="suave">Carregando seus lançamentos…</span></div>`);

function falha(erro) {
  console.error('Norte: falha ao carregar dados', erro);
  montar(norte, html`<div class="norte-carregando">
    <h2>Não foi possível carregar seus dados</h2>
    <p class="suave">Confira a conexão. Nada foi alterado.</p>
    <button type="button" class="botao botao--branco" onclick="location.reload()">Tentar de novo</button>
  </div>`);
}

const TELAS = { inicio: 'Painel', extrato: 'Extrato', salario: 'Salário', analise: 'Análise', metas: 'Metas', contas: 'Contas', cartoes: 'Cartões', perfil: 'Perfil', categorias: 'Categorias', backup: 'Backup', sobre: 'Sobre' };
/** Na barra, o Painel fica no meio; o resto entra em "Mais". */
const NA_BARRA = [['extrato', 'movimentos'], ['salario', 'dinheiro'], ['inicio', ''], ['analise', 'pizza']];
const telaDoEndereco = () => { const id = location.hash.replace('#/', '').split('/')[0]; return TELAS[id] ? id : 'inicio'; };
let dadosAtuais = null;

/** Na aba atual o ícone fica cheio. */
const CHEIOS = { movimentos: 'movimentosCheio', dinheiro: 'dinheiroCheio' };

/** Barra fixa: cinco abas iguais, com o Painel no meio; "Mais" guarda o resto. */
function barra(atual) {
  const aba = (ic, nome) => html`<span class="barra-telas__ic">${ic}</span><span class="rot">${nome}</span>`;
  const desenho = (ic) => [icone(ic, 22, 'ic--vazio'), icone(CHEIOS[ic] || ic, 22, 'ic--cheio')];
  const item = ([id, ic]) => html`<a href="#/${id}" class="barra-telas__item ${id === 'inicio' ? 'barra-telas__centro' : ''}" ${id === atual ? html`aria-current="page"` : ''}>${aba(id === 'inicio' ? logo(22) : desenho(ic), TELAS[id])}</a>`;
  return html`<nav class="barra-telas" aria-label="Telas">${NA_BARRA.map(item)}
    <button type="button" class="barra-telas__item" data-mais aria-haspopup="dialog" ${atual === 'perfil' || atual === 'metas' || atual === 'cartoes' || atual === 'contas' || atual === 'categorias' || atual === 'backup' || atual === 'sobre' ? html`aria-current="page"` : ''}>${aba(fotoDaPessoa(dadosAtuais) ? avatar(dadosAtuais, 'avatar--barra') : desenho('grade'), 'Mais')}</button></nav>`;
}

/** As outras telas e atalhos, num quadro que cresce junto com o app. */
function abrirMais(botao) {
  const escuro = document.documentElement.dataset.tema === 'escuro';
  const tile = (attr, ic, nome) => html`<button type="button" class="mais__item" ${seguro(attr)}>${ic}<span>${nome}</span></button>`;
  const folha = abrirFolha(html`${topoFolha('Mais')}<div class="mais">
    ${tile('data-ir="perfil"', fotoDaPessoa(dadosAtuais) ? avatar(dadosAtuais, 'avatar--g') : icone('pessoa', 24), 'Perfil')}
    ${tile('data-ir="contas"', icone('dinheiro', 24), 'Contas')}
    ${tile('data-ir="cartoes"', icone('cartao', 24), 'Cartões')}
    ${tile('data-ir="metas"', icone('alvo', 24), 'Metas')}
    ${tile('data-ir="categorias"', icone('etiqueta', 24), 'Categorias')}
    ${tile('data-ir="backup"', icone('documento', 24), 'Backup')}
    ${tile('data-novo-lancamento', icone('mais', 24), 'Lançar')}
    ${tile('data-assistente-mais', icone('conversa', 24), 'Assistente')}
    ${tile('data-ir="sobre"', logo(22), 'Sobre o Vard')}
    ${tile('data-ocultar', icone(valoresOcultos() ? 'olho' : 'olhoFechado', 24), valoresOcultos() ? 'Mostrar valores' : 'Esconder valores')}
    ${tile('data-tema-mais', icone(escuro ? 'sol' : 'lua', 24), escuro ? 'Tema claro' : 'Tema escuro')}
  </div>`, {
    rotulo: 'Mais',
    aoClicar: (e) => {
      const b = e.target.closest('.mais__item');
      if (!b) return;
      folha.fechar();
      if (b.hasAttribute('data-assistente-mais')) conversar();
      else if (b.dataset.ir) location.hash = `#/${b.dataset.ir}`;
      else if (b.hasAttribute('data-novo-lancamento')) {
        if (telaDoEndereco() !== 'extrato') { history.pushState(null, '', '#/extrato'); mostrarTela(); }
        norte.querySelector('[data-novo]')?.click();
      } else if (b.hasAttribute('data-ocultar')) { alternarOcultos(); atualizarOlho(app); mostrarTela(); } else {
        const r = botao.getBoundingClientRect();
        escolherTema(escuro ? 'claro' : 'escuro', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }
    },
  });
}

function mostrarTela() {
  if (!dadosAtuais) return;
  const atual = telaDoEndereco();
  const caixa = document.createElement('div');
  const antiga = norte.querySelector(':scope > .barra-telas');
  if (antiga) { [...norte.children].forEach((el) => { if (el !== antiga) el.remove(); }); antiga.before(caixa); } else norte.replaceChildren(caixa);
  if (atual === 'extrato') montarExtrato(caixa, dadosAtuais);
  else if (atual === 'salario') montarSalario(caixa, dadosAtuais);
  else if (atual === 'metas') montarMetas(caixa, dadosAtuais);
  else if (atual === 'analise') montarAnalise(caixa, dadosAtuais);
  else if (atual === 'cartoes') montarCartoes(caixa, dadosAtuais);
  else if (atual === 'contas') montarContas(caixa, dadosAtuais);
  else if (atual === 'categorias') montarCategorias(caixa, dadosAtuais);
  else if (atual === 'backup') montarBackup(caixa, dadosAtuais);
  else if (atual === 'sobre') montarSobre(caixa);
  else if (atual === 'perfil') {
    const guia = location.hash === '#/perfil/guia';
    if (guia) history.replaceState(null, '', '#/perfil');
    montarPerfil(caixa, dadosAtuais, { abrirGuia: guia, aoMudar: atualizarBarra });
  } else montarInicio(caixa, dadosAtuais, { irParaExtrato: () => { location.hash = '#/extrato'; } });
  if (antiga) marcarAba(antiga, atual);
  else norte.insertAdjacentHTML('beforeend', barra(atual).__html);
  document.body.classList.add('com-barra');
  scrollTo(0, 0);
}
/** Redesenha a tela quando o assistente salva algo, sem fechar a conversa. */
const conversar = () => abrirAssistente(dadosAtuais, { aoMudar: () => { const y = scrollY; mostrarTela(); scrollTo(0, y); } });
/** Move o destaque sem refazer a barra (refazer piscava o vidro e parecia atraso). */
function marcarAba(nav, atual) {
  const id = NA_BARRA.some(([x]) => x === atual) ? atual : 'mais';
  for (const el of nav.querySelectorAll('.barra-telas__item')) {
    const este = el.hasAttribute('data-mais') ? 'mais' : el.getAttribute('href').slice(2);
    if (este === id) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  }
}
/** A saudação e a foto da barra acompanham a troca feita no Perfil. */
function atualizarBarra() {
  definirNome(app, dadosAtuais.perfil?.nome || dadosAtuais.conta?.nome);
  definirAvatar(app, dadosAtuais);
  const item = norte.querySelector('.barra-telas [data-mais] .barra-telas__ic');
  if (item) item.firstElementChild.outerHTML = (fotoDaPessoa(dadosAtuais) ? avatar(dadosAtuais, 'avatar--barra') : icone('grade', 22)).__html;
}
norte.addEventListener('click', (e) => {
  if (e.target.closest('[data-assistente]')) { conversar(); return; }
  const b = e.target.closest('.barra-telas [data-mais]');
  if (b) abrirMais(b);
});
addEventListener('hashchange', mostrarTela);
// o destaque muda no instante do toque, antes de a tela ser montada
norte.addEventListener('click', (e) => {
  const a = e.target.closest('.barra-telas a');
  if (a) marcarAba(a.parentElement, a.getAttribute('href').slice(2));
});
// o Safari do iPhone só mostra o botão afundando se houver um ouvinte de toque
document.addEventListener('touchstart', () => {}, { passive: true });

const semDados = (d) => !d.existe && !d.brutos.despesas.size && !d.brutos.contas.length;

/** Entrou com Google ou Apple e não há nada salvo: talvez os dados estejam no e-mail. */
function perguntarContaAntiga() {
  montar(norte, html`<section class="escolha">
    <h1>Você já usava o Vard?</h1>
    <p class="suave">Esta conta ainda não tem nada salvo. Se seus dados estão num acesso com e-mail e senha, entre com ele uma vez e as duas contas ficam ligadas.</p>
    <button type="button" class="botao botao--branco" data-antiga>Já uso, com e-mail e senha</button>
    <button type="button" class="botao botao--vidro" data-nova>É a minha primeira vez</button></section>`);
  norte.querySelector('[data-nova]').onclick = () => { history.replaceState(null, '', '#/perfil/guia'); mostrarTela(); };
  norte.querySelector('[data-antiga]').onclick = async (e) => {
    e.target.disabled = true;
    try { await trocarPelaContaDeEmail(); } catch (erro) {
      console.warn('Norte: troca de conta', erro?.code);
      avisar('Não deu certo. Saia e entre com o e-mail.', 'erro');
      e.target.disabled = false;
    }
  };
}

/** Faturas com débito automático que venceram saem da conta ao abrir o app. */
async function debitar(dados) {
  try {
    const docs = debitosAutomaticos(dados.lancamentos, dados.brutos.despesas, dados.cartoes);
    if (!docs.length) return;
    await gravarMudancas(dados, { docs });
    avisar('Fatura em débito automático paga.', 'sucesso');
    if (dadosAtuais === dados) mostrarTela();
  } catch (e) {
    console.warn('Norte: débito automático', e);
  }
}

ligarReflexo();
app.addEventListener('click', (e) => {
  if (!e.target.closest('[data-buscar]') || !dadosAtuais) return;
  abrirBusca(dadosAtuais, {
    irParaExtrato: () => {
      if (telaDoEndereco() !== 'extrato') history.pushState(null, '', '#/extrato');
      mostrarTela();
    },
  });
});
carregando();
aoMudarSessao(async (usuario) => {
  definirConta(app, usuario, () => sair());
  if (!usuario) { dadosAtuais = null; definirNome(app, ''); definirAvatar(app, null); document.body.classList.remove('com-barra'); telaLogin(norte); paginaPronta(); return; }
  carregando();
  try {
    const dados = await carregarDados(usuario.uid);
    dados.conta = dadosDaConta(usuario);
    dadosAtuais = dados;
    // sem nome cadastrado, não usa o começo do e-mail como nome
    definirNome(app, dados.perfil?.nome || dados.conta.nome);
    definirAvatar(app, dados);
    if (semDados(dados) && !dados.conta.senha) { perguntarContaAntiga(); paginaPronta(); return; }
    mostrarTela();
    paginaPronta();
    await debitar(dados);
  } catch (e) { falha(e); paginaPronta(); }
});
