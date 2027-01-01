// Termos de Uso e Política de Privacidade: a linha do login, a leitura (numa folha ou
// numa tela dos Ajustes) e o pedido de aceite a quem já tinha conta. Os textos
// ficam em textos/legais.js.
import { html, montar } from '../ui/dom.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { faltaInternet } from '../ui/rede.js';
import { abrirApagarConta } from './apagar-conta.js';
import { TERMOS, PRIVACIDADE, VERSAO, MUDANCAS, mudancasAAceitar } from '../textos/legais.js';
import { guardarAceite, versaoAceita, deixarParaDepois } from '../dados/aceite.js';
import { nomeMes } from '../motor/datas.js';

const TEXTOS = { termos: TERMOS, privacidade: PRIVACIDADE };
/** "25 de dezembro de 2026"; a segunda mudança do mesmo dia diz que é a segunda. */
const dataDa = (versao) => { const [ano, mes, dia, vez] = versao.split('-').map(Number); return `${dia} de ${nomeMes(mes - 1).toLowerCase()} de ${ano}${vez > 1 ? ` (${vez}ª do dia)` : ''}`; };
const numeroDa = (m) => TEXTOS[m.texto].secoes.findIndex(([titulo]) => titulo === m.secao) + 1;

/** O histórico daquele texto, fechado até a pessoa tocar. */
const oQueMudou = (t) => {
  const dele = MUDANCAS.filter((m) => TEXTOS[m.texto] === t);
  return dele.length ? html`<details class="legal__historico"><summary>O que mudou</summary><ul>${dele.map((m) => html`<li>${dataDa(m.versao)}, parte ${numeroDa(m)}: ${m.oQue} ${m.porque}</li>`)}</ul></details>` : '';
};

const conteudo = (t) => html`
  <div class="sobre legal">
    <p class="suave pequeno">Versão de ${dataDa(VERSAO)}.</p>
    ${oQueMudou(t)}
    <div class="legal__resumo"><h2>Em resumo</h2><ul>${t.resumo.map((x) => html`<li>${x}</li>`)}</ul></div>
    ${t.secoes.map(([titulo, partes], i) => html`<section><h2>${i + 1}. ${titulo}</h2>
      ${partes.map((p) => (Array.isArray(p) ? html`<ul>${p.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p>${p}</p>`))}</section>`)}
  </div>`;

const link = (id, nome) => html`<button type="button" class="legal__link" data-legal="${id}">${nome}</button>`;
/** A linha pequena junto dos botões de criar conta e entrar. */
export const linhaDoAceite = () => html`<p class="login__legal">Ao continuar, você confirma que tem 18 anos ou mais, concorda com os ${link('termos', 'Termos de Uso')} e leu a ${link('privacidade', 'Política de Privacidade')}.</p>`;

/** No cadastro: a caixa que a pessoa marca; a data, a hora e a versão ficam guardadas na conta (dados/aceite.js). */
export const caixaDoAceite = (marcada) => html`<div class="login__aceite"><input type="checkbox" id="aceito" name="aceito" ${marcada ? 'checked' : ''}><p><label for="aceito">Tenho 18 anos ou mais e aceito os</label> ${link('termos', 'Termos de Uso')} e a ${link('privacidade', 'Política de Privacidade')}.</p></div>`;

/** Abre o texto do botão tocado (`data-legal`), se for um; com `data-secao`, já naquela parte. */
export function abrirLegal(alvo, opcoes) {
  const { legal, secao } = alvo.closest('[data-legal]')?.dataset || {};
  const t = TEXTOS[legal];
  if (t) {
    const folha = abrirFolha(html`${topoFolha(t.titulo)}${conteudo(t)}`, { rotulo: t.titulo, ...opcoes });
    const i = t.secoes.findIndex(([titulo]) => titulo === secao);
    if (i >= 0) folha.corpo.querySelectorAll('.legal section')[i].scrollIntoView({ block: 'start' });
  }
  return !!t;
}

export function montarLegal(alvo, qual, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  montar(raiz, html`<section class="extrato">
    <header class="extrato__topo"><h1 class="extrato__titulo">${TEXTOS[qual].titulo}</h1></header>
    ${qual === 'privacidade' && dados ? html`<div class="folha__acoes legal__seus">
      <a class="botao botao--vidro" href="#/backup">Baixar meus dados</a>
      <button type="button" class="botao botao--vidro" data-excluir>Excluir minha conta</button></div>` : ''}
    ${conteudo(TEXTOS[qual])}
  </section>`);
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-excluir]') && !faltaInternet('Apagar a conta precisa de internet.')) abrirApagarConta(dados, {});
  });
}

/** Uma mudança: o que é, por que, e o botão que abre o texto naquela parte. */
const mudanca = (m) => html`<li><p><b>${m.oQue}</b></p><p class="suave">${m.porque}</p>
  <button type="button" class="legal__link" data-legal="${m.texto}" data-secao="${m.secao}">${TEXTOS[m.texto].titulo}, parte ${numeroDa(m)}</button></li>`;

/**
 * Para quem já tinha conta: a primeira vez, ou só o que mudou desde o último aceite.
 * "Depois" ou fechar não trava o app: a mesma versão volta a ser perguntada daí a uma semana.
 */
export function pedirAceite(dados) {
  const antes = versaoAceita(dados);
  const mudancas = antes ? mudancasAAceitar(antes) : [];
  let concordou = false;
  const folha = abrirFolha(html`${topoFolha('Termos do Vard')}
    ${antes ? html`<p class="folha__titulo">${mudancas.length === 1 ? 'Uma parte dos termos mudou' : 'Algumas partes dos termos mudaram'}</p>
    <p class="suave legal__pedido">Você concordou com a versão de ${dataDa(antes)}. A de agora é a de ${dataDa(VERSAO)}. Veja o que mudou:</p>
    <ul class="legal__mudancas">${mudancas.map(mudanca)}</ul>`
    : html`<p class="folha__titulo">O Vard agora tem Termos de Uso e Política de Privacidade</p>
    <p class="suave legal__pedido">Eles explicam o que o app faz, onde ficam os seus dados e como apagar tudo quando quiser. Ao tocar em Concordo, você confirma que tem 18 anos ou mais, concorda com os Termos e leu a Política.</p>`}
    <div class="folha__acoes">
      ${antes ? '' : html`<button type="button" class="botao botao--vidro" data-legal="termos">Ler os Termos de Uso</button>
      <button type="button" class="botao botao--vidro" data-legal="privacidade">Ler a Política de Privacidade</button>`}
      <button type="button" class="botao botao--branco" data-concordo>Concordo</button>
      <button type="button" class="botao botao--vidro" data-depois>Depois</button>
      <p class="suave pequeno">Concordando, esta versão não é perguntada de novo. Em Depois, o app funciona igual e pergunta daqui a uma semana.</p>
    </div>`, {
    rotulo: 'Termos do Vard',
    aoClicar: (e) => {
      if (abrirLegal(e.target, { sobre: true })) return;
      if (e.target.closest('[data-depois]')) { folha.fechar(); return; }
      if (!e.target.closest('[data-concordo]')) return;
      concordou = true;
      guardarAceite(dados);
      folha.fechar();
    },
    aoFechar: () => { if (!concordou) deixarParaDepois(dados.uid); },
  });
}
