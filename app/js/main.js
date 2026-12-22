// Início do Norte: o cabeçalho e, abaixo dele, o login ou as telas (Início,
// Extrato, Salário, Metas e Perfil, trocadas pela barra de baixo e pelo endereço #/inicio…),
// conforme a sessão do Firebase (a mesma do app antigo: quem entrou num já
// está dentro no outro). Gravações só por js/dados/gravacao.js (backup antes).
import { aoMudarSessao, sair, dadosDaConta, trocarPelaContaDeEmail } from './firebase.js';
import { carregarDados } from './dados/repositorio.js';
import { montarCabecalho, definirConta } from './telas/cabecalho.js';
import { telaLogin } from './telas/login.js';
import { montarExtrato } from './telas/extrato.js';
import { montarInicio } from './telas/painel.js';
import { montarSalario } from './telas/salario.js';
import { montarMetas } from './telas/metas.js';
import { montarPerfil } from './telas/perfil.js';
import { avatar, fotoDaPessoa } from './ui/avatar.js';
import { icone } from './ui/icones.js';
import { html, montar, avisar } from './ui/dom.js';
import { aplicarTema } from './ui/tema.js';
import { aplicarOcultos } from './ui/valores.js';
import { ligarBarras, recolherBarra } from './ui/barras.js';
import { travarZoom } from './ui/app-nativo.js';

aplicarTema();
aplicarOcultos();
travarZoom();
ligarBarras();
const app = document.getElementById('app');
montarCabecalho(app);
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

const TELAS = { inicio: 'Início', extrato: 'Extrato', salario: 'Salário', metas: 'Metas', perfil: 'Perfil' };
const ICONES = { inicio: 'inicio', extrato: 'movimentos', salario: 'dinheiro', metas: 'alvo', perfil: 'pessoa' };
const telaDoEndereco = () => { const id = location.hash.replace('#/', '').split('/')[0]; return TELAS[id] ? id : 'inicio'; };
let dadosAtuais = null;

/** Barra de telas: embaixo no celular, no alto no computador. */
function barra(atual) {
  return html`<nav class="barra-telas" aria-label="Telas">${Object.entries(TELAS).map(([id, nome]) => html`
    <a href="#/${id}" class="barra-telas__item" ${id === atual ? html`aria-current="page"` : ''}>${id === 'perfil' && fotoDaPessoa(dadosAtuais) ? avatar(dadosAtuais, 'avatar--barra') : icone(ICONES[id], 22)}<span class="rot">${nome}</span></a>`)}</nav>
    <button type="button" class="barra-telas__alca" aria-label="Mostrar menu"><i></i></button>`;
}

function mostrarTela() {
  if (!dadosAtuais) return;
  const atual = telaDoEndereco();
  const caixa = document.createElement('div');
  norte.replaceChildren(caixa);
  if (atual === 'extrato') montarExtrato(caixa, dadosAtuais);
  else if (atual === 'salario') montarSalario(caixa, dadosAtuais);
  else if (atual === 'metas') montarMetas(caixa, dadosAtuais);
  else if (atual === 'perfil') {
    const guia = location.hash === '#/perfil/guia';
    if (guia) history.replaceState(null, '', '#/perfil');
    montarPerfil(caixa, dadosAtuais, { abrirGuia: guia, aoMudar: atualizarBarra });
  } else montarInicio(caixa, dadosAtuais, { irParaExtrato: () => { location.hash = '#/extrato'; } });
  norte.insertAdjacentHTML('beforeend', barra(atual).__html);
  document.body.classList.add('com-barra');
  recolherBarra(false);
  scrollTo(0, 0);
}
/** A foto da barra acompanha a troca feita no Perfil. */
function atualizarBarra() {
  const item = norte.querySelector('.barra-telas [href="#/perfil"]');
  if (item) item.firstElementChild.outerHTML = (fotoDaPessoa(dadosAtuais) ? avatar(dadosAtuais, 'avatar--barra') : icone(ICONES.perfil, 22)).__html;
}
addEventListener('hashchange', mostrarTela);

const semDados = (d) => !d.existe && !d.brutos.despesas.size && !d.brutos.contas.length;

/** Entrou com Google ou Apple e não há nada salvo: talvez os dados estejam no e-mail. */
function perguntarContaAntiga() {
  montar(norte, html`<section class="escolha">
    <h1>Você já usava o norte?</h1>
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

carregando();
aoMudarSessao(async (usuario) => {
  definirConta(app, usuario, () => sair());
  if (!usuario) { dadosAtuais = null; document.body.classList.remove('com-barra'); telaLogin(norte); return; }
  carregando();
  try {
    const dados = await carregarDados(usuario.uid);
    dados.conta = dadosDaConta(usuario);
    dadosAtuais = dados;
    if (semDados(dados) && !dados.conta.senha) { perguntarContaAntiga(); return; }
    mostrarTela();
  } catch (e) { falha(e); }
});
