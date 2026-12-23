// Entrar: Google, Apple e, por último, e-mail (que abre os campos). Ver js/firebase.js.
import { conteudoSobre } from './sobre.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { html, montar, avisar, seguro, $ } from '../ui/dom.js';
import { logotipo } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { entrar, entrarCom, recuperarSenha, conexaoPendente } from '../firebase.js';

export const NOME_PROVEDOR = { google: 'Google', apple: 'Apple' };
export const SIMBOLO = {
  google: seguro('<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>'),
  apple: seguro('<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 12.54c-.03-2.77 2.26-4.1 2.36-4.16-1.29-1.88-3.29-2.14-4-2.17-1.7-.17-3.32 1-4.18 1-.87 0-2.19-.98-3.6-.95-1.85.03-3.56 1.08-4.51 2.73-1.93 3.34-.49 8.28 1.38 10.99.92 1.33 2.01 2.81 3.44 2.76 1.38-.06 1.9-.89 3.57-.89 1.66 0 2.14.89 3.6.86 1.49-.03 2.43-1.35 3.33-2.69 1.05-1.54 1.48-3.03 1.51-3.11-.03-.01-2.89-1.11-2.92-4.4zM14.3 4.41c.76-.92 1.27-2.2 1.13-3.47-1.09.04-2.42.73-3.2 1.64-.7.81-1.32 2.11-1.15 3.36 1.22.09 2.46-.62 3.22-1.53z"/></svg>'),
};

const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/user-disabled': 'Esta conta está desativada.',
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
  'auth/popup-blocked': 'O navegador bloqueou a janela de login. Libere janelas para este site e tente de novo.',
  'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase.',
  'auth/credential-already-in-use': 'Essa conta já está ligada a outro acesso do Vard.',
  'auth/provider-already-linked': 'Essa conta já está conectada.',
  'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de fazer isso.',
};
/** Mensagem para a pessoa; '' quando ela só fechou a janela. */
export function mensagemDeLogin(e, provedor) {
  if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(e?.code)) return '';
  if (e?.code === 'auth/operation-not-allowed' || e?.code === 'auth/configuration-not-found') return `O login com ${NOME_PROVEDOR[provedor] || 'e-mail'} ainda não está disponível. Use outra opção.`;
  return ERROS[e?.code] || 'Não foi possível entrar. Tente de novo.';
}

export function telaLogin(raiz) {
  const esperando = conexaoPendente();
  montar(raiz, html`
  <main class="login">
    <div class="brilho brilho--a"></div><div class="brilho brilho--b"></div>
    <div class="login__caixa vidro">
      <div class="login__marca">${logotipo(46)}</div>
      <h1 class="titulo">Entrar</h1>
      <p class="suave" data-recado>${esperando ? `Entre com o e-mail e a senha de sempre. Sua conta ${NOME_PROVEDOR[esperando]} fica conectada a ela.` : 'Suas finanças, no rumo certo.'}</p>
      <div class="login__provs" ${esperando ? 'hidden' : ''}>
        ${Object.entries(NOME_PROVEDOR).map(([id, nome]) => html`<button type="button" class="botao login__prov login__prov--${id}" data-prov="${id}">${SIMBOLO[id]}<span class="rot">Continuar com ${nome}</span></button>`)}
        <button type="button" class="botao login__prov login__prov--email" data-email aria-expanded="false" aria-controls="login-email">${icone('carta', 20)}<span class="rot">Continuar com e-mail</span></button>
      </div>
      <form id="login-email" class="login__email" novalidate ${esperando ? '' : 'hidden'}>
        <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required placeholder="voce@email.com"></label>
        <label class="campo"><span>Senha</span>
          <span class="campo__linha"><input name="senha" type="password" autocomplete="current-password" required placeholder="Sua senha">
          <button type="button" class="campo__acao" data-ver aria-label="Mostrar senha">${icone('olho', 20)}</button></span>
        </label>
        <button class="botao botao--branco" type="submit">Entrar</button>
        <button class="botao botao--fantasma" type="button" data-esqueci>Esqueci minha senha</button>
      </form>
      <p class="login__erro" role="alert" hidden></p>
      <button type="button" class="login__sobre" data-sobre>O que é o Vard?</button>
    </div>
  </main>`);

  $('[data-sobre]', raiz).addEventListener('click', () => abrirFolha(html`${topoFolha('Sobre o Vard')}${conteudoSobre()}`, { rotulo: 'Sobre o Vard' }));
  const form = $('form', raiz);
  const erro = $('.login__erro', raiz);
  const provs = $('.login__provs', raiz);
  const mostrarErro = (t) => { erro.textContent = t; erro.hidden = !t; erro.classList.remove('ok'); };
  const abrirEmail = () => { form.hidden = false; $('[data-email]', raiz).hidden = true; $('[data-email]', raiz).setAttribute('aria-expanded', 'true'); form.email.focus(); };

  $('[data-email]', raiz).addEventListener('click', abrirEmail);
  provs.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-prov]');
    if (!b) return;
    mostrarErro('');
    const botoes = provs.querySelectorAll('button');
    botoes.forEach((x) => { x.disabled = true; });
    try { await entrarCom(b.dataset.prov); } catch (err) {
      if (err.code === 'auth/account-exists-with-different-credential') {
        $('[data-recado]', raiz).textContent = `Este e-mail já entra no Vard com senha. Digite a senha uma vez e a conta ${NOME_PROVEDOR[b.dataset.prov]} fica conectada.`;
        abrirEmail();
        if (err.email) { form.email.value = err.email; form.senha.focus(); }
      } else { console.warn('Norte: login', err?.code); mostrarErro(mensagemDeLogin(err, b.dataset.prov)); }
    } finally { botoes.forEach((x) => { x.disabled = false; }); }
  });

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
      const { conectou } = await entrar(form.email.value.trim(), form.senha.value);
      if (conectou) avisar(`Conta ${NOME_PROVEDOR[conectou]} conectada. Da próxima vez, é só tocar nela.`, 'sucesso');
      else if (conectou === false) avisar('Você entrou, mas a conta não foi conectada. Tente pelo Perfil.', 'erro');
    } catch (err) {
      mostrarErro(mensagemDeLogin(err));
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  });

  $('[data-esqueci]', raiz).addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!email) { mostrarErro('Digite seu e-mail acima para receber o link.'); form.email.focus(); return; }
    try {
      await recuperarSenha(email);
      mostrarErro('Enviamos um link para redefinir a senha.');
      erro.classList.add('ok');
    } catch (err) { mostrarErro(mensagemDeLogin(err)); }
  });
}
