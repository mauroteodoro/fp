// Início do Norte: o cabeçalho e, abaixo dele, o login ou o extrato do mês,
// conforme a sessão do Firebase (a mesma do app antigo: quem entrou num já
// está dentro no outro). Gravações só por js/dados/gravacao.js (backup antes).
import { aoMudarSessao, sair } from './firebase.js';
import { carregarDados } from './dados/repositorio.js';
import { montarCabecalho, definirConta } from './telas/cabecalho.js';
import { telaLogin } from './telas/login.js';
import { montarExtrato } from './telas/extrato.js';
import { html, montar } from './ui/dom.js';
import { aplicarTema } from './ui/tema.js';
import { aplicarOcultos } from './ui/valores.js';

aplicarTema();
aplicarOcultos();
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

carregando();
aoMudarSessao(async (usuario) => {
  definirConta(app, usuario, () => sair());
  if (!usuario) { telaLogin(norte); return; }
  carregando();
  try {
    montarExtrato(norte, await carregarDados(usuario.uid));
  } catch (e) { falha(e); }
});
