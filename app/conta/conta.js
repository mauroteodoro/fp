// A página dos links que o Firebase manda por e-mail: confirmar o endereço e criar senha
// nova. O link traz o que fazer (`mode`) e um código que vale uma vez (`oobCode`). Fala
// direto com a API do Firebase, sem a biblioteca, para abrir rápido.
import { PROJETO } from '../js/dados/projeto.js';
import { html, montar, $ } from '../js/ui/dom.js';
import { logotipo } from '../js/ui/marca.js';
import { icone } from '../js/ui/icones.js';

const SENHA_MINIMA = 8;
const link = new URLSearchParams(location.search);
const modo = link.get('mode');
const codigo = link.get('oobCode');
const area = $('[data-area]');
montar($('[data-marca]'), logotipo(46));

async function pedir(acao, corpo) {
  let r;
  try {
    r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${acao}?key=${PROJETO.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oobCode: codigo, ...corpo }) });
  } catch { throw new Error('SEM_REDE'); }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(String(dados.error?.message || r.status).split(' ')[0]);
  return dados;
}
/** De quem é o link e se ele ainda vale, sem gastar o código. */
const conferir = () => pedir('resetPassword', {});

const NAO_VALE = ['INVALID_OOB_CODE', 'EXPIRED_OOB_CODE', 'MISSING_OOB_CODE', 'USER_NOT_FOUND', 'EMAIL_NOT_FOUND'];
const PASSAGEIROS = {
  SEM_REDE: 'Sem conexão. Confira a internet e tente de novo.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Muitas tentativas. Espere um pouco e tente de novo.',
  USER_DISABLED: 'Esta conta está congelada. Para voltar a usar, fale com quem cuida do Vard.',
  WEAK_PASSWORD: 'Essa senha é fraca. Use uma mais longa.',
  PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'Essa senha é fraca. Misture letras, números e símbolos.',
};
const recadoDo = (e) => PASSAGEIROS[e.message] || 'Não deu certo agora. Tente de novo.';

/** Fim do caminho. Não manda abrir o app por um botão: no iPhone ele abriria no navegador, e não pelo ícone. */
function fim(titulo, texto, certo) {
  document.title = `${titulo} | Vard`;
  montar(area, html`${certo ? html`<span class="conta-ok">${icone('pagar', 26)}</span>` : ''}
    <h1 class="titulo" tabindex="-1">${titulo}</h1>
    <p class="suave">${texto}</p>
    <p class="login__troca">Usa pelo navegador? <a href="../">Abrir o Vard</a></p>`);
  $('h1', area).focus({ preventScroll: true });
}
const mostrarErro = (t) => { const p = $('.login__erro', area); p.textContent = t; p.hidden = !t; };

const naoVale = () => (modo === 'resetPassword'
  ? fim('Este link não vale mais', 'Ele já foi usado ou é antigo. No Vard, toque em Entrar e em “Esqueci minha senha” para receber outro.')
  : fim('Este link não vale mais', 'Ele já foi usado ou é antigo. Se você já confirmou, está tudo certo: é só voltar para o Vard. Se não, toque em Reenviar no seu Perfil.'));

/** Confere o link e chama `seguir(email)`. Sem rede, deixa tentar de novo. */
async function comLink(seguir) {
  montar(area, html`<p class="suave" role="status">Abrindo…</p>`);
  try { seguir((await conferir()).email || ''); } catch (e) {
    if (NAO_VALE.includes(e.message)) { naoVale(); return; }
    montar(area, html`<h1 class="titulo">Não abriu</h1><p class="suave">${recadoDo(e)}</p><button type="button" class="botao botao--branco">Tentar de novo</button>`);
    $('button', area).onclick = () => comLink(seguir);
  }
}

// Pede um toque: há serviços de e-mail que abrem os links sozinhos, e isso gastaria o código.
const TOQUE = {
  verifyEmail: { titulo: 'Confirme seu e-mail', texto: 'É só um toque para proteger a sua conta', botao: 'Confirmar meu e-mail', andando: 'Confirmando…', pronto: ['E-mail confirmado', 'Pode fechar esta página e voltar para o Vard. O aviso some sozinho, sem entrar de novo.'] },
  verifyAndChangeEmail: { titulo: 'Confirme o e-mail novo', texto: 'Ele passa a ser o da sua conta', botao: 'Confirmar o e-mail novo', andando: 'Confirmando…', pronto: ['E-mail trocado', 'Pode fechar esta página. Da próxima vez, entre no Vard com o e-mail novo.'] },
  recoverEmail: { titulo: 'Voltar ao e-mail anterior', texto: 'O e-mail da sua conta foi trocado. Se não foi você, volte ao anterior', botao: 'Voltar ao anterior', andando: 'Voltando…', pronto: ['E-mail recuperado', 'Sua conta voltou ao e-mail anterior. Por segurança, crie também uma senha nova em “Esqueci minha senha”.'] },
};
function telaDeToque(email) {
  const t = TOQUE[modo];
  montar(area, html`<h1 class="titulo">${t.titulo}</h1>
    <p class="suave">${t.texto}${email ? html`: <b>${email}</b>` : ''}.</p>
    <p class="login__erro" role="alert" hidden></p>
    <button type="button" class="botao botao--branco">${t.botao}</button>`);
  const b = $('button', area);
  b.onclick = async () => {
    mostrarErro('');
    b.disabled = true; b.textContent = t.andando;
    try { await pedir('update', {}); fim(...t.pronto, true); } catch (e) {
      if (NAO_VALE.includes(e.message)) { naoVale(); return; }
      mostrarErro(recadoDo(e));
      b.disabled = false; b.textContent = t.botao;
    }
  };
}

function telaDeSenha(email) {
  montar(area, html`<h1 class="titulo">Crie uma senha nova</h1>
    <p class="suave">Para entrar com <b>${email}</b>.</p>
    <form class="login__email" novalidate>
      <input type="email" name="email" autocomplete="username" value="${email}" hidden>
      <label class="campo"><span>Senha nova</span>
        <span class="campo__linha"><input name="senha" type="password" autocomplete="new-password" placeholder="${SENHA_MINIMA} caracteres ou mais">
        <button type="button" class="campo__acao" data-ver aria-label="Mostrar senha">${icone('olho', 20)}</button></span></label>
      <p class="login__erro" role="alert" hidden></p>
      <button type="submit" class="botao botao--branco">Salvar senha</button>
    </form>`);
  const form = $('form', area), { senha } = form;
  $('[data-ver]', form).onmousedown = (e) => e.preventDefault(); // o cursor fica na senha: o Enter salva
  $('[data-ver]', form).onclick = (e) => {
    senha.type = senha.type === 'password' ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-label', senha.type === 'password' ? 'Mostrar senha' : 'Esconder senha');
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (senha.value.length < SENHA_MINIMA) { mostrarErro(`A senha precisa de ${SENHA_MINIMA} caracteres ou mais.`); senha.focus(); return; }
    mostrarErro('');
    const b = $('[type=submit]', form);
    b.disabled = true; b.textContent = 'Salvando…';
    try {
      await pedir('resetPassword', { newPassword: senha.value });
      fim('Senha nova salva', 'Pode fechar esta página, voltar para o Vard e entrar com ela.', true);
    } catch (erro) {
      if (NAO_VALE.includes(erro.message)) { naoVale(); return; }
      mostrarErro(recadoDo(erro));
      b.disabled = false; b.textContent = 'Salvar senha';
    }
  };
}

if (!codigo || (modo !== 'resetPassword' && !TOQUE[modo])) fim('Link incompleto', 'Abra de novo pelo e-mail que mandamos, tocando no link inteiro.');
else comLink(modo === 'resetPassword' ? telaDeSenha : telaDeToque);
