// Pôr o Varde na tela inicial do celular. O mesmo passo a passo aparece na
// apresentação (telas/entrada.js), no lembrete da Carteira e nas Configurações.
// No Android que deixa, é um toque; nos outros, os passos do navegador em uso.
import { html, seguro, montar, avisar } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { faltaInstalar, instalaComToque, aoPoderInstalar, instalar, navegador, ehIOS } from '../ui/aparelho.js';

const desenho = (d) => seguro(`<svg class="ic" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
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
const PASSOS = {
  'safari-27': [[LINHAS, 'Toque no menu ao lado do endereço', 'São três linhas, à esquerda. Depois, em Compartilhar.'], ...NO_IPHONE],
  'safari-26': [[DEITADOS, 'Toque nos três pontos do endereço', 'Ficam à direita. Depois, em Compartilhar.'], ...NO_IPHONE],
  safari: [[COMPARTILHAR, 'Toque em Compartilhar', 'É o quadrado com a seta, na barra do Safari.'], ...NO_IPHONE],
  'chrome-ios': [[COMPARTILHAR, 'Toque em Compartilhar', 'É o quadrado com a seta, ao lado do endereço.'], ...NO_IPHONE],
  'firefox-ios': [[LINHAS, 'Abra o menu e toque em Compartilhar', 'O menu fica na barra do Firefox.'], ...NO_IPHONE],
  chrome: [[EM_PE, 'Toque nos três pontos', 'Ficam no alto, à direita.'], [SOMAR, 'Toque em Instalar e criar atalho', 'Em alguns celulares: Adicionar à tela inicial.'], [PRONTO, 'Toque em Instalar', 'O Varde aparece junto dos seus apps.']],
  samsung: [[LINHAS, 'Toque no menu', 'São três linhas, embaixo, à direita.'], [SOMAR, 'Toque em Adicionar página a', 'Depois, em Tela inicial.'], [PRONTO, 'Confirme em Adicionar', 'O Varde aparece junto dos seus apps.']],
  firefox: [[EM_PE, 'Toque nos três pontos', 'Ficam ao lado do endereço.'], [SOMAR, 'Toque em Instalar', 'Em alguns celulares: Adicionar à tela inicial.'], [PRONTO, 'Confirme', 'O Varde aparece junto dos seus apps.']],
};
const DENTRO = () => [
  [ehIOS() ? DEITADOS : EM_PE, 'Toque nos três pontos', 'Este link abriu dentro de outro app, que não instala.'],
  [FORA, `Escolha abrir no ${ehIOS() ? 'Safari' : 'Chrome'}`, 'O nome pode ser “Abrir no navegador”.'],
];

export const passosDeInstalar = () => { const n = navegador(); return n === 'dentro' ? DENTRO() : PASSOS[n]; };
/** A lista numerada, com o desenho do botão que a pessoa vai procurar. */
export const listaDeInstalar = () => html`<ol class="inst__passos">${passosDeInstalar().map(([ic, t, d]) => html`<li><span class="inst__ic">${ic}</span><span><b>${t}</b><small>${d}</small></span></li>`)}</ol>`;

/** A pergunta do Android, com o que dizer em cada caso. Devolve true se instalou. */
export async function instalarComAviso() {
  try {
    if (await instalar()) { avisar('Pronto. Abra o Varde pelo ícone na tela inicial.', 'sucesso'); return true; }
  } catch (e) { console.warn('Varde: instalar', e?.name); avisar('Não deu para instalar agora. Use o menu do navegador.', 'erro'); }
  return false;
}

export function abrirInstalar({ aoInstalar } = {}) {
  const conteudo = () => html`${topoFolha('Varde na tela inicial')}
    <div class="inst"><span class="inst__app" aria-hidden="true">${logo(30)}</span><p class="suave">Abre com um toque, em tela cheia, como os outros apps. Não passa por loja e não ocupa quase nada.</p></div>
    ${instalaComToque() ? html`<div class="folha__acoes"><button type="button" class="botao botao--branco" data-instalar-ja><span class="rot">Instalar o Varde</span></button></div>` : listaDeInstalar()}`;
  const folha = abrirFolha(conteudo, {
    rotulo: 'Varde na tela inicial',
    aoFechar: () => parar(),
    aoClicar: async (e) => {
      if (!e.target.closest('[data-instalar-ja]')) return;
      if (await instalarComAviso()) { aoInstalar?.(); folha.fechar(); } else folha.refazer();
    },
  });
  const parar = aoPoderInstalar(() => folha.refazer());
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
  return html`<div class="pesq-convite inst-convite"><p><b>Deixe o Varde na tela inicial</b><small>Abre com um toque, em tela cheia, como os outros apps.</small></p>
    <div><button type="button" class="botao botao--branco botao--p" data-instalar><span class="rot">Ver como</span></button>
      <button type="button" class="botao botao--fantasma botao--p" data-instalar-nao><span class="rot">Agora não</span></button></div></div>`;
}
