// Início do Norte: o cabeçalho e, abaixo dele, o login ou as telas (Início,
// Extrato e Salário, trocadas pela barra de baixo e pelo endereço #/inicio…),
// conforme a sessão do Firebase (a mesma do app antigo: quem entrou num já
// está dentro no outro). Gravações só por js/dados/gravacao.js (backup antes).
import { aoMudarSessao, sair } from './firebase.js';
import { carregarDados } from './dados/repositorio.js';
import { montarCabecalho, definirConta } from './telas/cabecalho.js';
import { telaLogin } from './telas/login.js';
import { montarExtrato } from './telas/extrato.js';
import { montarInicio } from './telas/painel.js';
import { montarSalario } from './telas/salario.js';
import { icone } from './ui/icones.js';
import { html, montar } from './ui/dom.js';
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

const TELAS = { inicio: 'Início', extrato: 'Extrato', salario: 'Salário' };
const ICONES = { inicio: 'inicio', extrato: 'movimentos', salario: 'dinheiro' };
const telaDoEndereco = () => { const id = location.hash.replace('#/', ''); return TELAS[id] ? id : 'inicio'; };
let dadosAtuais = null;

/** Barra de telas: embaixo no celular, no alto no computador. */
function barra(atual) {
  return html`<nav class="barra-telas" aria-label="Telas">${Object.entries(TELAS).map(([id, nome]) => html`
    <a href="#/${id}" class="barra-telas__item" ${id === atual ? html`aria-current="page"` : ''}>${icone(ICONES[id], 22)}<span class="rot">${nome}</span></a>`)}</nav>
    <button type="button" class="barra-telas__alca" aria-label="Mostrar menu"><i></i></button>`;
}

function mostrarTela() {
  if (!dadosAtuais) return;
  const atual = telaDoEndereco();
  const caixa = document.createElement('div');
  norte.replaceChildren(caixa);
  if (atual === 'extrato') montarExtrato(caixa, dadosAtuais);
  else if (atual === 'salario') montarSalario(caixa, dadosAtuais);
  else montarInicio(caixa, dadosAtuais, { irParaExtrato: () => { location.hash = '#/extrato'; } });
  norte.insertAdjacentHTML('beforeend', barra(atual).__html);
  document.body.classList.add('com-barra');
  recolherBarra(false);
  scrollTo(0, 0);
}
addEventListener('hashchange', mostrarTela);

carregando();
aoMudarSessao(async (usuario) => {
  definirConta(app, usuario, () => sair());
  if (!usuario) { dadosAtuais = null; document.body.classList.remove('com-barra'); telaLogin(norte); return; }
  carregando();
  try {
    dadosAtuais = await carregarDados(usuario.uid);
    mostrarTela();
  } catch (e) { falha(e); }
});
