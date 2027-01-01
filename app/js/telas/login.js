// A porta do app, igual na primeira vez e depois de sair: criar a conta (Google ou
// e-mail e senha) e, para quem já tem, entrar. Ver js/firebase.js.
import { conteudoSobre } from './sobre.js';
import { linhaDoAceite, caixaDoAceite, abrirLegal } from './legais.js';
import { RESPONSAVEL } from '../textos/legais.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { html, montar, avisar, seguro, $ } from '../ui/dom.js';
import { conjunto } from '../ui/marca.js';
import { icone } from '../ui/icones.js';
import { entrar, entrarCom, criarConta, recuperarSenha, conexaoPendente } from '../firebase.js';

export const NOME_PROVEDOR = { google: 'Google' };
export const SIMBOLO = {
  google: seguro('<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>'),
};

const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/user-disabled': `Esta conta está congelada. Seus dados continuam guardados. Para voltar a usar, escreva para ${RESPONSAVEL.email}.`,
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Confira a internet e tente de novo.',
  'auth/popup-blocked': 'O navegador bloqueou a janela de login. Libere janelas para este site e tente de novo.',
  'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase.',
  'auth/credential-already-in-use': 'Essa conta já está ligada a outro acesso do Vard.',
  'auth/weak-password': 'Essa senha é fraca. Use uma mais longa.',
  'auth/password-does-not-meet-requirements': 'Essa senha é fraca. Misture letras, números e símbolos.',
  // sem dizer se o e-mail tem conta: a mesma frase serve a quem tem e a quem não tem
  'auth/email-already-in-use': 'Não deu para criar a conta com esses dados. Se você já tem conta, entre ou toque em "Esqueci minha senha".',
  'vard/tocar-de-novo': 'Quase lá. Toque em Conectar mais uma vez.',
  'auth/provider-already-linked': 'Essa conta já está conectada.',
  'auth/user-mismatch': 'Essa é outra conta. Escolha a mesma que está aberta no Vard.',
  'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de fazer isso.',
};
/** Mensagem para a pessoa; '' quando ela só fechou a janela. */
export function mensagemDeLogin(e, provedor) {
  if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(e?.code)) return '';
  if (e?.code === 'auth/operation-not-allowed' || e?.code === 'auth/configuration-not-found') return `O login com ${NOME_PROVEDOR[provedor] || 'e-mail'} ainda não está disponível. Use outra opção.`;
  return ERROS[e?.code] || 'Não foi possível entrar. Tente de novo.';
}

const SENHA_MINIMA = 8;

// A cada erro de senha seguido, a espera na tela dobra (2, 4, 8… até 5 minutos). É só
// um freio para quem usa a tela: quem segura robô é o próprio Firebase (too-many-requests).
const ERROU = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/too-many-requests'];
let erros = 0, liberaEm = 0;
const errou = () => { erros += 1; if (erros >= 3) liberaEm = Date.now() + Math.min(300, 2 ** (erros - 2)) * 1000; };
const faltaEsperar = () => Math.max(0, Math.ceil((liberaEm - Date.now()) / 1000));
let pedidoDeSenha = 0; // o link de senha nova: um por minuto

/** Cada jeito da mesma tela. A senha nova pede `new-password` para o celular sugerir uma forte. */
const MODOS = {
  inicio: { titulo: 'Crie sua conta', recado: 'Suas finanças, no rumo certo.' },
  criar: { titulo: 'Crie sua conta', recado: 'Leva menos de um minuto.', botao: 'Criar conta', andando: 'Criando…' },
  entrar: { titulo: 'Entrar', recado: 'Bom ter você de volta.', botao: 'Entrar', andando: 'Entrando…' },
};

const campos = (modo) => html`
  <form id="login-email" class="login__email" novalidate>
    ${modo === 'criar' ? html`<label class="campo"><span>Nome</span><input name="nome" autocomplete="name" autocapitalize="words" maxlength="80" placeholder="Seu nome"></label>` : ''}
    <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" autocapitalize="off" required placeholder="voce@email.com"></label>
    <label class="campo"><span>Senha</span>
      <span class="campo__linha"><input name="senha" type="password" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}" required placeholder="${modo === 'criar' ? `${SENHA_MINIMA} caracteres ou mais` : 'Sua senha'}">
      <button type="button" class="campo__acao" data-ver aria-label="Mostrar senha">${icone('olho', 20)}</button></span>
    </label>
    <p class="login__erro" role="alert" hidden></p>
    <button class="botao botao--branco" type="submit">${MODOS[modo].botao}</button>
    ${modo === 'entrar' ? html`<button class="botao botao--fantasma" type="button" data-esqueci>Esqueci minha senha</button>` : ''}
  </form>`;

/** `esperando`: a conta Google que vai ser ligada assim que a pessoa entrar com a senha. */
const conteudo = (modo, esperando, aceito) => html`
  <h1 class="titulo">${MODOS[modo].titulo}</h1>
  <p class="suave" data-recado>${esperando ? `Este e-mail já entra no Vard com senha. Digite a senha uma vez e a conta ${NOME_PROVEDOR[esperando]} fica conectada.` : MODOS[modo].recado}</p>
  ${modo === 'entrar' ? '' : caixaDoAceite(aceito)}
  ${esperando ? '' : html`<div class="login__provs">
    ${Object.entries(NOME_PROVEDOR).map(([id, nome]) => html`<button type="button" class="botao login__prov login__prov--${id}" data-prov="${id}">${SIMBOLO[id]}<span class="rot">Entrar com o ${nome}</span></button>`)}
  </div>
  <p class="login__ou" aria-hidden="true"><span>ou</span></p>`}
  ${modo === 'inicio' ? html`<button type="button" class="botao botao--branco" data-criar><span class="rot">Criar conta com e-mail</span></button>
    <p class="login__erro" role="alert" hidden></p>` : campos(modo)}
  ${modo === 'entrar' ? linhaDoAceite() : ''}
  <p class="login__troca">${modo === 'entrar'
    ? html`Ainda não tem conta? <button type="button" data-criar>Criar conta</button>`
    : html`Já tem conta? <button type="button" data-email>Entrar</button>`}</p>`;

/** Devolve a função que troca o jeito da tela ('criar', 'entrar'). `aoApresentar` abre a apresentação de quem chega. */
export function telaLogin(raiz, { aoApresentar } = {}) {
  montar(raiz, html`
  <main class="login">
    <div class="brilho brilho--a"></div><div class="brilho brilho--b"></div>
    <div class="login__caixa vidro">
      <div class="login__marca">${conjunto(232)}</div>
      <div class="login__modo" data-modo></div>
      <button type="button" class="login__sobre" data-sobre>Conheça o Vard</button>
    </div>
  </main>`);
  const area = $('[data-modo]', raiz);
  let modo, aceito = false;
  /** Criar conta só com a caixa marcada (quem já tem conta entra pela outra tela). */
  const semAceitar = () => {
    const caixa = $('[name=aceito]', area);
    if (!caixa || caixa.checked) return false;
    mostrarErro('Para criar a conta, marque que aceita os Termos e a Política.');
    caixa.focus();
    return true;
  };

  const mostrarErro = (t, ok = false) => { const p = $('.login__erro', area); p.textContent = t; p.hidden = !t; p.classList.toggle('ok', ok); };
  /** Troca o jeito da tela sem perder o que já foi digitado. */
  function mudar(novo, focar = true) {
    const antes = $('form', area);
    const email = antes?.email.value || '';
    modo = novo;
    aceito ||= !!$('[name=aceito]', area)?.checked;
    montar(area, conteudo(modo, conexaoPendente(), aceito));
    const form = $('form', area);
    if (!form) return;
    form.email.value = email;
    if (focar) (form.nome || (email ? form.senha : form.email)).focus();
  }
  mudar(conexaoPendente() ? 'entrar' : 'inicio', false);

  async function comProvedor(b) {
    mostrarErro('');
    if (semAceitar()) return;
    const botoes = area.querySelectorAll('button');
    botoes.forEach((x) => { x.disabled = true; });
    try { await entrarCom(b.dataset.prov); } catch (err) {
      if (err.code === 'auth/account-exists-with-different-credential' && conexaoPendente()) {
        mudar('entrar');
        if (err.email) { const f = $('form', area); f.email.value = err.email; f.senha.focus(); }
      } else { console.warn('Norte: login', err?.code); mostrarErro(mensagemDeLogin(err, b.dataset.prov)); }
    } finally { botoes.forEach((x) => { x.disabled = false; }); }
  }

  async function esqueci(form) {
    const email = form.email.value.trim();
    if (!email) { mostrarErro('Digite seu e-mail acima para receber o link.'); form.email.focus(); return; }
    if (Date.now() - pedidoDeSenha < 60000) { mostrarErro('Já pedimos há pouco. Espere um minuto antes de pedir outro link.'); return; }
    try {
      pedidoDeSenha = Date.now();
      await recuperarSenha(email);
      mostrarErro('Se esse e-mail tiver conta, o link para criar outra senha chega em instantes. Veja também o spam.', true);
    } catch (err) { mostrarErro(mensagemDeLogin(err)); }
  }

  // o olho da senha não tira o cursor do campo: com ele no botão, o Enter só mostrava e escondia a senha
  area.addEventListener('mousedown', (e) => { if (e.target.closest('[data-ver]')) e.preventDefault(); });
  // Enter vale mesmo sem o cursor num campo (o navegador preencheu a senha, ou a pessoa clicou fora)
  document.addEventListener('keydown', function enter(e) {
    if (!area.isConnected) { document.removeEventListener('keydown', enter); return; }
    const form = $('form', area);
    if (e.key !== 'Enter' || e.defaultPrevented || e.target !== document.body || !form || form.querySelector('[type=submit]').disabled || document.querySelector('.entrada, .folha-fundo, .bloqueio')) return;
    e.preventDefault();
    form.requestSubmit();
  });

  raiz.querySelector('.login').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || abrirLegal(b)) return;
    if (b.hasAttribute('data-sobre') && aoApresentar) aoApresentar();
    else if (b.hasAttribute('data-sobre')) abrirFolha(html`${topoFolha('Sobre o Vard')}${conteudoSobre()}`, { rotulo: 'Sobre o Vard' });
    else if (b.dataset.prov) comProvedor(b);
    else if (b.hasAttribute('data-criar')) mudar('criar');
    else if (b.hasAttribute('data-email')) mudar('entrar');
    else if (b.hasAttribute('data-esqueci')) esqueci(b.form);
    else if (b.hasAttribute('data-ver')) { const s = b.form.senha; s.type = s.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', s.type === 'password' ? 'Mostrar senha' : 'Esconder senha'); }
  });

  /** O que falta preencher: [campo, mensagem], ou null. */
  function falta(form) {
    if (form.nome && !form.nome.value.trim()) return ['nome', 'Digite seu nome.'];
    if (!form.email.value.trim() || !form.email.checkValidity()) return ['email', form.email.value.trim() ? ERROS['auth/invalid-email'] : 'Digite seu e-mail.'];
    if (!form.senha.value) return ['senha', modo === 'criar' ? 'Crie uma senha.' : 'Digite sua senha.'];
    if (modo === 'criar' && form.senha.value.length < SENHA_MINIMA) return ['senha', `A senha precisa de ${SENHA_MINIMA} caracteres ou mais.`];
    return null;
  }

  area.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    mostrarErro('');
    const f = falta(form);
    if (f) { mostrarErro(f[1]); form[f[0]].focus(); return; }
    if (semAceitar()) return;
    const espera = modo === 'entrar' ? faltaEsperar() : 0;
    if (espera) { mostrarErro(`Muitas tentativas. Espere ${espera} segundos e tente de novo.`); return; }
    const botao = form.querySelector('[type=submit]');
    const este = modo;
    const outros = [...area.querySelectorAll('button')];
    outros.forEach((x) => { x.disabled = true; });
    botao.textContent = MODOS[este].andando;
    const email = form.email.value.trim();
    try {
      if (este === 'criar') {
        const enviou = await criarConta(form.nome.value.trim(), email, form.senha.value);
        avisar(enviou ? 'Conta criada. Mandamos um e-mail para você confirmar o endereço.' : 'Conta criada.', 'sucesso');
        return;
      }
      const { conectou } = await entrar(email, form.senha.value);
      erros = 0;
      if (conectou) avisar(`Conta ${NOME_PROVEDOR[conectou]} conectada. Da próxima vez, é só tocar nela.`, 'sucesso');
      else if (conectou === false) avisar('Você entrou, mas a conta não foi conectada. Tente pelo Perfil.', 'erro');
    } catch (err) {
      console.info('Vard: login', err?.code);
      if (este === 'entrar' && ERROU.includes(err?.code)) errou();
      outros.forEach((x) => { x.disabled = false; });
      botao.textContent = MODOS[este].botao;
      if (err?.code === 'auth/email-already-in-use') mudar('entrar');
      mostrarErro(este === 'criar' && ['auth/operation-not-allowed', 'auth/admin-restricted-operation'].includes(err?.code)
        ? 'Criar conta com e-mail ainda não está disponível. Use o Google.' : mensagemDeLogin(err));
    }
  });
  return mudar;
}
