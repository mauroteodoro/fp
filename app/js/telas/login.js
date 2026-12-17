import { html, montar, $ } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { entrar, recuperarSenha } from '../firebase.js';

const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/user-disabled': 'Esta conta está desativada.',
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
};
const mensagem = (e) => ERROS[e?.code] || 'Não foi possível entrar. Tente de novo.';

export function telaLogin(raiz) {
  montar(raiz, html`
  <main class="login com-padrao">
    <div class="brilho brilho--a"></div><div class="brilho brilho--b"></div>
    <form class="login__caixa vidro" novalidate>
      <div class="login__marca">${logo(64)}<span>Norte</span></div>
      <h1 class="titulo">Entrar</h1>
      <p class="suave">Suas finanças, no rumo certo.</p>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required placeholder="voce@email.com"></label>
      <label class="campo"><span>Senha</span>
        <span class="campo__linha"><input name="senha" type="password" autocomplete="current-password" required placeholder="Sua senha">
        <button type="button" class="campo__acao" data-ver aria-label="Mostrar senha">${icone('olho', 20)}</button></span>
      </label>
      <p class="login__erro" role="alert" hidden></p>
      <button class="botao botao--branco" type="submit">Entrar</button>
      <button class="botao botao--fantasma" type="button" data-esqueci>Esqueci minha senha</button>
    </form>
  </main>`);

  const form = $('form', raiz);
  const erro = $('.login__erro', raiz);
  const mostrarErro = (t) => { erro.textContent = t; erro.hidden = !t; };

  $('[data-ver]', raiz).addEventListener('click', () => {
    const s = form.senha;
    s.type = s.type === 'password' ? 'text' : 'password';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    mostrarErro('');
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    try {
      await entrar(form.email.value.trim(), form.senha.value);
    } catch (err) {
      mostrarErro(mensagem(err));
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  });

  $('[data-esqueci]', raiz).addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!email) { mostrarErro('Digite seu e-mail acima para receber o link.'); form.email.focus(); return; }
    try {
      await recuperarSenha(email);
      mostrarErro('');
      erro.hidden = false;
      erro.classList.add('ok');
      erro.textContent = 'Enviamos um link para redefinir a senha.';
    } catch (err) { mostrarErro(mensagem(err)); }
  });
}
