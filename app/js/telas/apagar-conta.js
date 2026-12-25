// Apagar a conta, em Ajustes: dois avisos, o PIN (de quem tem) e, por
// último, entrar de novo. Só então dados/apagar-conta.js apaga tudo.
import { html, montar, avisar } from '../ui/dom.js';
import { abrirFolha, fecharFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { confirmarComPin } from '../ui/bloqueio.js';
import { confirmarAcesso } from '../firebase.js';
import { apagarConta } from '../dados/apagar-conta.js';
import { SIMBOLO, NOME_PROVEDOR, mensagemDeLogin } from './login.js';

const quantos = (n, um, varios) => (n ? `${n} ${n === 1 ? um : varios}` : '');

/** "12 lançamentos, 8 contas, 1 cartão, 1 meta": só o que existe. */
const oQueTem = (d) => [
  quantos(d.lancamentos.length, 'lançamento', 'lançamentos'), quantos(d.brutos.contas.length, 'conta', 'contas'),
  quantos(d.cartoes.length, 'cartão', 'cartões'), quantos(d.metas.length, 'meta', 'metas'),
  'salário', 'perfil', 'comprovantes', 'conquistas',
].filter(Boolean).join(', ');

const primeiroAviso = (d) => html`${topoFolha('Apagar a conta')}
  <p class="folha__titulo">Isso apaga tudo</p>
  <p class="suave">Somem para sempre: ${oQueTem(d)} e os checkpoints do Backup. Nos seus bancos nada muda.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-fechar>Manter minha conta</button>
    <button type="button" class="botao botao--vidro" data-copia>Baixar uma cópia antes</button>
    <button type="button" class="botao botao--fantasma botao--perigo" data-passo="certeza">Continuar</button>
  </div>`;

const segundoAviso = () => html`${topoFolha('Apagar a conta')}
  <p class="folha__titulo">Tem certeza?</p>
  <p class="suave">Não dá para desfazer. Depois de apagar, ninguém consegue recuperar o seu histórico.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-fechar>Manter minha conta</button>
    <button type="button" class="botao botao--fantasma botao--perigo" data-passo="confirmar">Sim, quero apagar</button>
  </div>`;

const ultimoPasso = (jeito, email) => html`${topoFolha('Apagar a conta')}
  <form class="form-lanc" data-apagar novalidate>
    <p class="folha__titulo">Última confirmação</p>
    <p class="suave">${jeito === 'senha' ? 'Digite a senha' : `Entre de novo com o ${NOME_PROVEDOR[jeito]}`} da conta ${email}. Assim que confirmar, tudo é apagado.</p>
    ${jeito === 'senha' ? html`<label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" placeholder="Sua senha"></label>` : ''}
    <p class="login__erro" role="alert" hidden></p>
    <div class="folha__acoes">
      <button type="submit" class="botao botao--perigo-cheio">${jeito === 'senha' ? '' : html`<span class="apagar__marca">${SIMBOLO[jeito]}</span>`}<span class="rot">${jeito === 'senha' ? 'Apagar tudo' : 'Confirmar e apagar tudo'}</span></button>
      <button type="button" class="botao botao--fantasma" data-fechar>Manter minha conta</button>
    </div>
  </form>`;

export function abrirApagarConta(dados, { aoFechar } = {}) {
  const c = dados.conta || {};
  const jeito = c.usado || c.conectadas?.[0] || 'senha';
  const folha = abrirFolha(primeiroAviso(dados), {
    rotulo: 'Apagar a conta',
    aoFechar,
    aoClicar: async (e) => {
      if (e.target.closest('[data-copia]')) { folha.fechar(); location.hash = '#/backup'; return; }
      const b = e.target.closest('[data-passo]');
      if (!b) return;
      if (b.dataset.passo === 'certeza') { folha.avancar(segundoAviso()); return; }
      b.disabled = true;
      const certo = await confirmarComPin('Para apagar a conta');
      b.disabled = false;
      if (certo) folha.avancar(ultimoPasso(jeito, c.email));
      else avisar('Nada foi apagado.');
    },
  });
  folha.corpo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const erro = form.querySelector('.login__erro');
    const botao = form.querySelector('[type=submit]');
    const dizer = (t) => { erro.textContent = t; erro.hidden = !t; };
    const senha = form.senha?.value;
    if (jeito === 'senha' && !senha) { dizer('Digite sua senha.'); return; }
    dizer('');
    botao.disabled = true;
    try { await confirmarAcesso(jeito, senha); } catch (err) {
      console.warn('Varde: confirmar para apagar', err?.code);
      dizer(jeito === 'senha' && ['auth/invalid-credential', 'auth/wrong-password'].includes(err?.code) ? 'Senha incorreta.' : mensagemDeLogin(err, jeito));
      botao.disabled = false;
      return;
    }
    // fechou a janela enquanto confirmava: desistiu
    if (!form.isConnected || folha.el.classList.contains('saindo')) return;
    apagar(dados);
  });
}

/** Tela cheia, sem saída, enquanto apaga: nada embaixo pode gravar. */
async function apagar(dados) {
  fecharFolha(true);
  const el = document.createElement('div');
  el.className = 'apagar';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Apagar a conta');
  const parados = [...document.body.children].filter((x) => !x.inert && !x.matches('script'));
  parados.forEach((x) => { x.inert = true; });
  document.body.append(el);
  const tentar = async () => {
    montar(el, html`<span class="giro"></span><h2>Apagando sua conta</h2><p role="status" data-quanto>Não feche o app.</p>`);
    try {
      await apagarConta(dados, (n, total) => { if (total) el.querySelector('[data-quanto]').textContent = `Não feche o app. ${Math.round((n / total) * 100)}%`; });
      montar(el, html`<h2>Conta apagada</h2><p>Não sobrou nenhum lançamento seu no Varde. Se quiser voltar, é só entrar: começa do zero.</p><button type="button" class="botao botao--branco" data-fim>Ir para o início</button>`);
      el.querySelector('[data-fim]').onclick = () => location.replace(location.pathname);
    } catch (erro) {
      console.error('Varde: apagar a conta', erro);
      montar(el, html`<h2>Não terminou de apagar</h2><p>Parte dos dados pode ter saído, mas a conta ainda existe. Confira a conexão e tente de novo.</p><button type="button" class="botao botao--branco" data-de-novo>Tentar de novo</button><button type="button" class="botao botao--fantasma" data-parar>Agora não</button>`);
      el.querySelector('[data-de-novo]').onclick = tentar;
      // recarrega: o que está na memória já não é o que está guardado
      el.querySelector('[data-parar]').onclick = () => location.reload();
    }
  };
  await tentar();
}
