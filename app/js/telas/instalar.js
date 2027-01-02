// Pôr o Vard na tela inicial do celular. O mesmo passo a passo aparece na
// apresentação (telas/entrada.js), no lembrete da Carteira e nos Ajustes.
// No Android que deixa, é um toque; nos outros, os passos do navegador em uso.
import { html, seguro, montar, avisar } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { abrirFolha } from '../ui/folha.js';
import { icone } from '../ui/icones.js';
import { topoFolha } from '../ui/campos.js';
import * as safari from './iphone-safari.js';
import { tocarFilme } from './filme.js';
import { faltaInstalar, instalado, instalaComToque, aoPoderInstalar, instalar, navegador, ehIOS } from '../ui/aparelho.js';

const desenho = (d) => seguro(`<svg class="ic ic--traco" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
const COMPARTILHAR = desenho('<path d="M8 9H6.500A1.500 1.500 0 0 0 5 10.500v9A1.500 1.500 0 0 0 6.500 21h11a1.500 1.500 0 0 0 1.500-1.500v-9A1.500 1.500 0 0 0 17.500 9H16M12 14.500V3M8.500 6.500 12 3l3.500 3.500"/>');
const DEITADOS = desenho('<path stroke-width="2.600" d="M5.500 12h.01M12 12h.01M18.500 12h.01"/>');
const EM_PE = desenho('<path stroke-width="2.600" d="M12 5.500v.01M12 12v.01M12 18.500v.01"/>');
const LINHAS = desenho('<path d="M4.500 7h15M4.500 12h15M4.500 17h15"/>');
const SOMAR = desenho('<rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M12 8v8M8 12h8"/>');
const PRONTO = desenho('<path d="M20 6 9 17l-5-5"/>');
const FORA = desenho('<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>');

const NO_IPHONE = [
  [SOMAR, 'Toque em Adicionar à Tela de Início', 'Não apareceu? Toque em Ver mais ou role a lista.'],
  [PRONTO, 'Toque em Adicionar', 'Se aparecer “Abrir como app web”, deixe ligado.'],
];
/** O Safari do iOS 27, tela por tela, como nos prints do iPhone (25/12/2026). */
const FILME = [
  { cena: safari.barraDoSafari, diz: 'Toque nas linhas ao lado do endereço', cabe: [1000, 2532], tempo: 2600 },
  { cena: safari.menuDoSafari, diz: 'Toque em Compartilhar', cabe: [780, 2532], tempo: 2200, sobe: true },
  { cena: safari.compartilhar, diz: 'Toque em Ver Mais', cabe: [780, 2532], tempo: 2400 },
  { cena: safari.verMais, diz: 'Toque em Adicionar à Tela de Início', cabe: [1080, 2532], tempo: 2400 },
  { cena: safari.adicionar, diz: 'Toque em Adicionar', cabe: [0, 1120], tempo: 2600 },
  { cena: safari.naTelaInicial, diz: 'Pronto. Abra o Vard pelo ícone', cabe: [0, 1500], tempo: 3000, sobe: true },
];
const emFilme = (n = navegador()) => n === 'safari-27';
const PASSOS = {
  'safari-26': [[DEITADOS, 'Toque nos três pontos do endereço', 'Ficam à direita. Depois, em Compartilhar.'], ...NO_IPHONE],
  safari: [[COMPARTILHAR, 'Toque em Compartilhar', 'É o quadrado com a seta, na barra do Safari.'], ...NO_IPHONE],
  'chrome-ios': [[COMPARTILHAR, 'Toque em Compartilhar', 'É o quadrado com a seta, ao lado do endereço.'], ...NO_IPHONE],
  'firefox-ios': [[LINHAS, 'Abra o menu e toque em Compartilhar', 'O menu fica na barra do Firefox.'], ...NO_IPHONE],
  chrome: [[EM_PE, 'Toque nos três pontos', 'Ficam no alto, à direita.'], [SOMAR, 'Toque em Instalar e criar atalho', 'Em alguns celulares: Adicionar à tela inicial.'], [PRONTO, 'Toque em Instalar', 'O Vard aparece junto dos seus apps.']],
  samsung: [[LINHAS, 'Toque no menu', 'São três linhas, embaixo, à direita.'], [SOMAR, 'Toque em Adicionar página a', 'Depois, em Tela inicial.'], [PRONTO, 'Confirme em Adicionar', 'O Vard aparece junto dos seus apps.']],
  firefox: [[EM_PE, 'Toque nos três pontos', 'Ficam ao lado do endereço.'], [SOMAR, 'Toque em Instalar', 'Em alguns celulares: Adicionar à tela inicial.'], [PRONTO, 'Confirme', 'O Vard aparece junto dos seus apps.']],
};
const DENTRO = () => [
  [ehIOS() ? DEITADOS : EM_PE, 'Toque nos três pontos', 'Este link abriu dentro de outro app, que não instala.'],
  [FORA, `Escolha abrir no ${ehIOS() ? 'Safari' : 'Chrome'}`, 'O nome pode ser “Abrir no navegador”.'],
];

const passosDeInstalar = (n) => (n === 'dentro' ? DENTRO() : PASSOS[n]);
/** Como fazer neste navegador: o filme, no Safari do iOS 27, ou a lista com o desenho de cada botão. */
export const comoInstalar = (n = navegador()) => (emFilme(n) ? html`<div class="inst__filme"><div class="filme"></div><ol>${FILME.map((c, i) => html`<li><button type="button" data-cena="${i}"><i>${i < FILME.length - 1 ? i + 1 : icone('pagar', 13)}</i><span>${c.diz}</span></button></li>`)}</ol></div>`
  : html`<ol class="inst__passos">${passosDeInstalar(n).map(([ic, t, d]) => html`<li><span class="inst__ic">${ic}</span><span><b>${t}</b><small>${d}</small></span></li>`)}</ol>`);
/** Põe o filme para tocar dentro de `area`, se houver um. Tocar num passo vai até ele. Devolve como parar. */
export function tocarInstalar(area) {
  const caixa = area?.querySelector('.inst__filme .filme');
  if (!caixa) return () => {};
  const botoes = [...area.querySelectorAll('[data-cena]')];
  const filme = tocarFilme(caixa, FILME.map((c, i) => ({ hora: i < 3 ? '04:29' : '04:30', ...c })), () => {}, { toque: true, aoPassar: (n) => botoes.forEach((b, i) => (i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))) });
  area.querySelector('.inst__filme').filme = filme;
  botoes.forEach((b, i) => b.addEventListener('click', () => filme.tocarDe(i)));
  return () => filme.parar();
}

/** A pergunta do Android, com o que dizer em cada caso. Devolve true se instalou. */
export async function instalarComAviso() {
  try {
    if (await instalar()) { avisar('Pronto. Abra o Vard pelo ícone na tela inicial.', 'sucesso'); return true; }
  } catch (e) { console.warn('Vard: instalar', e?.name); avisar('Não deu para instalar agora. Use o menu do navegador.', 'erro'); }
  return false;
}

export function abrirInstalar({ aoInstalar } = {}) {
  const conteudo = () => html`${topoFolha('Vard na tela inicial')}
    ${emFilme() ? '' : html`<div class="inst"><span class="inst__app" aria-hidden="true">${logo(30)}</span><p class="suave">Abre com um toque, em tela cheia, como os outros apps. Não passa por loja e não ocupa quase nada.</p></div>`}
    ${instalaComToque() ? html`<div class="folha__acoes"><button type="button" class="botao botao--branco" data-instalar-ja><span class="rot">Instalar o Vard</span></button></div>` : comoInstalar()}`;
  let pararFilme = () => {};
  const refazer = () => { pararFilme(); folha.refazer(); pararFilme = tocarInstalar(folha.el); };
  const folha = abrirFolha(conteudo, {
    rotulo: 'Vard na tela inicial',
    aoFechar: () => { parar(); pararFilme(); },
    aoClicar: async (e) => {
      if (!e.target.closest('[data-instalar-ja]')) return;
      if (await instalarComAviso()) { aoInstalar?.(); folha.fechar(); } else refazer();
    },
  });
  const parar = aoPoderInstalar(refazer);
  pararFilme = tocarInstalar(folha.el);
}

// ---------- O lembrete da Carteira ----------

const LEMBRETE = 'norte:instalar'; // { vezes, em } de quando a pessoa disse "Agora não"
const SEMANA = 7 * 24 * 60 * 60 * 1000;
const lido = () => { try { return JSON.parse(localStorage.getItem(LEMBRETE)) || { vezes: 0, em: 0 }; } catch { return { vezes: 0, em: 0 }; } };
export const dispensarInstalar = (sempre = false) => { try { localStorage.setItem(LEMBRETE, JSON.stringify({ vezes: sempre ? 9 : lido().vezes + 1, em: Date.now() })); } catch { /* sem armazenamento */ } };

/** Só no navegador do celular, depois da configuração inicial; "Agora não" vale uma semana, e na terceira vez ele não volta. */
export function conviteInstalar(dados) {
  const { vezes, em } = lido();
  if (!faltaInstalar() || !dados.perfil.norte?.guia || vezes >= 3 || Date.now() - em < SEMANA) return '';
  return html`<div class="pesq-convite inst-convite"><p><b>Deixe o Vard na tela inicial</b><small>Abre com um toque, em tela cheia, como os outros apps.</small></p>
    <div><button type="button" class="botao botao--branco botao--p" data-instalar><span class="rot">Ver como</span></button>
      <button type="button" class="botao botao--fantasma botao--p" data-instalar-nao><span class="rot">Agora não</span></button></div>
    <button type="button" class="sal-link inst-convite__nunca" data-instalar-nunca>Não mostrar de novo</button></div>`;
}

// ---------- O ícone mudou ----------
// O iPhone guarda o ícone do dia em que a pessoa o pôs na tela inicial e não troca mais. O endereço
// de abertura do manifesto leva o número do ícone (./?icone=14), então o app sabe qual ela tem.
// Ao trocar a arte do ícone, subir ICONE aqui e nos dois manifestos.

export const ICONE = 14;
const ICONE_VISTO = 'norte:icone';
const iconeDaPessoa = () => Number(new URLSearchParams(location.search).get('icone')) || 0;
export const dispensarIcone = () => { try { localStorage.setItem(ICONE_VISTO, String(ICONE)); } catch { /* sem armazenamento */ } };

/** Uma vez por ícone novo, e só para quem abre pelo ícone antigo no iPhone. */
export function conviteIcone() {
  if (!ehIOS() || !instalado() || iconeDaPessoa() >= ICONE) return '';
  try { if (Number(localStorage.getItem(ICONE_VISTO)) >= ICONE) return ''; } catch { return ''; }
  return html`<div class="pesq-convite inst-convite"><span class="inst__app" aria-hidden="true">${logo(28)}</span><p><b>O ícone do Vard mudou</b><small>O iPhone não troca o ícone sozinho. Leva um minuto.</small></p>
    <div><button type="button" class="botao botao--branco botao--p" data-icone-como><span class="rot">Ver como</span></button>
      <button type="button" class="botao botao--fantasma botao--p" data-icone-nao><span class="rot">Deixar assim</span></button></div></div>`;
}

// ---------- Abrir no navegador ----------
// De dentro do app posto na tela inicial, um link comum abre no próprio app. O Safari do iPhone
// atende o endereço com "x-safari-" na frente (iOS 15, 17 e seguintes; no 16, não).

/** Só para quem está no app da tela inicial do iPhone: no navegador, já se está nele. */
export const podeAbrirNoNavegador = () => ehIOS() && instalado();
const endereco = () => location.origin + location.pathname;
export const enderecoDoSafari = () => `x-safari-${endereco()}`;

/** O toque já seguiu o link. Se em um segundo e pouco o Vard continua na frente, oferece o endereço para copiar. */
export function conferirSeAbriu() {
  const comeco = Date.now();
  setTimeout(() => {
    if (document.hidden || !document.hasFocus() || Date.now() - comeco > 1900) return; // saiu: deu certo
    abrirFolha(html`${topoFolha('Abrir no Safari')}
      <p class="suave">Este iPhone não deixou abrir direto. Copie o endereço e cole no Safari.</p>
      <p class="inst__endereco">${endereco().replace('https://', '')}</p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-copiar-endereco><span class="rot">Copiar o endereço</span></button></div>`, {
      rotulo: 'Abrir no Safari',
      aoClicar: async (e, f) => {
        if (!e.target.closest('[data-copiar-endereco]')) return;
        try { await navigator.clipboard.writeText(endereco()); avisar('Copiado. Agora cole no Safari.', 'sucesso'); f.fechar(); } catch { avisar('Não deu para copiar. Digite o endereço no Safari.', 'erro'); }
      },
    });
  }, 1400);
}

export function abrirIconeNovo() {
  const passo = (t, d, n) => html`<li><span class="inst__ic">${n}</span><span><b>${t}</b><small>${d}</small></span></li>`;
  abrirFolha(html`${topoFolha('Trocar o ícone')}
    <div class="inst"><span class="inst__app" aria-hidden="true">${logo(30)}</span><p class="suave">Seus dados ficam na sua conta e continuam lá.</p></div>
    ${podeAbrirNoNavegador() ? html`<div class="folha__acoes"><a class="botao botao--branco" href="${enderecoDoSafari()}" data-no-navegador><span class="rot">Abrir no Safari</span></a></div>` : ''}
    <ol class="inst__passos">${passo('Abra o Vard no Safari', podeAbrirNoNavegador() ? 'Use o botão acima.' : location.host, 1)}${passo('Adicione à Tela de Início', 'Em Compartilhar, toque em Adicionar à Tela de Início.', 2)}${passo('Entre com a mesma conta', 'O PIN, o Face ID e as notificações podem ser pedidos de novo.', 3)}${passo('Apague o ícone antigo', 'Só depois de abrir o novo e ver suas contas lá.', 4)}</ol>`, { rotulo: 'Trocar o ícone' });
}
