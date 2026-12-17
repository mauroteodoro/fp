// Início do Norte: escolhe entre login e app conforme a sessão do Firebase.
import { aoMudarSessao } from './firebase.js';
import { carregarDados } from './dados/repositorio.js';
import { telaLogin } from './telas/login.js';
import { montarCasca } from './telas/casca.js';
import { html, montar } from './ui/dom.js';
import { logo } from './ui/marca.js';
import { aplicarOcultos } from './ui/valores.js';
import { aplicarTema } from './ui/tema.js';

const raiz = document.getElementById('app');
aplicarOcultos();
aplicarTema();

function carregando() {
  montar(raiz, html`<div class="abertura">${logo(72)}<div class="abertura__barra"><i></i></div></div>`);
}

function falha(erro) {
  console.error('Norte: falha ao carregar dados', erro);
  montar(raiz, html`<div class="abertura"><div class="vidro vazio">
    <h2>Não foi possível carregar seus dados</h2>
    <p class="suave">Confira a conexão. Nada foi alterado.</p>
    <button class="botao botao--branco" onclick="location.reload()">Tentar de novo</button>
  </div></div>`);
}

carregando();
aoMudarSessao(async (usuario) => {
  if (!usuario) { telaLogin(raiz); return; }
  carregando();
  try {
    const dados = await carregarDados(usuario.uid);
    montarCasca(raiz, dados, usuario);
  } catch (e) { falha(e); }
});
