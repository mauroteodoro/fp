// Desenha as telas do app Atalhos do iPhone (iOS 27) como elas são. Tudo está nas
// medidas dos prints reais, 1170 × 2532 px, e a tela inteira é reduzida para caber
// (guia-atalhos.js). Os traços e os ícones coloridos saíram dos próprios prints
// (app/guia/); as cores de cada tema estão em estilo/iphone.css.
import { html, seguro } from '../ui/dom.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { SERVIDOR } from '../dados/servidor.js';

// onde cada desenho está na folha: [x, y, largura, altura]
const TRACOS = { sinoia: [4, 4, 116, 128], mictec: [124, 4, 60, 90], onda: [188, 4, 95, 90], camadas: [287, 4, 82, 89], globo: [373, 4, 84, 84], pausa: [461, 4, 81, 82], compartilhar: [546, 4, 66, 80], flor: [4, 136, 82, 80], msg: [90, 136, 89, 79], desfazer: [183, 136, 72, 76], refazer: [259, 136, 72, 76], voltar: [335, 136, 55, 75], mais: [394, 136, 74, 74], info: [472, 136, 72, 72], rodar: [548, 136, 66, 72], abaixo: [4, 220, 70, 72], exercicio: [78, 220, 54, 68], setacirculo: [136, 220, 66, 66], prancheta: [206, 220, 48, 66], comunicar: [258, 220, 70, 66], entrada: [332, 220, 58, 64], apagarv: [394, 220, 74, 64], mic: [472, 220, 46, 63], scripts: [522, 220, 47, 62], enviar: [573, 220, 52, 62], emoji: [4, 296, 60, 62], busca: [68, 296, 58, 60], sino: [130, 296, 56, 60], captura: [190, 296, 58, 60], shift: [252, 296, 64, 60], olho: [320, 296, 90, 60], limpar: [414, 296, 58, 58], enter: [476, 296, 63, 58], carteira: [543, 296, 68, 56], pasta: [4, 362, 68, 56], duplicar: [76, 362, 68, 56], menos: [148, 362, 56, 56], maiscirculo: [208, 362, 56, 56], apagar: [268, 362, 66, 56], retorno: [338, 362, 106, 56], fechar: [448, 362, 54, 54], moldura: [506, 362, 53, 54], frente: [563, 362, 36, 54], certo: [4, 422, 56, 54], relogio: [64, 422, 52, 52], controles: [120, 422, 49, 52], maisazul: [173, 422, 52, 52], telainicio: [229, 422, 53, 52], mover: [286, 422, 63, 51], carregador: [353, 422, 78, 48], renomear: [435, 422, 50, 48], maischip: [489, 422, 47, 48], entradinha: [540, 422, 42, 48], setas: [586, 422, 38, 48], marca: [4, 480, 47, 46], bateria: [55, 480, 78, 42], sinal: [137, 480, 61, 42], wifi: [202, 480, 58, 42], letrai: [264, 480, 29, 40], sininho: [297, 480, 39, 39], marcado: [340, 480, 40, 38], tri: [384, 480, 36, 37], xis: [424, 480, 33, 33], baixo: [461, 480, 34, 28] };
const ICONES = { app_ajustes: [4, 4, 144, 144], app_loja: [152, 4, 144, 144], app_mensagens: [300, 4, 78, 78], app_abrir: [382, 4, 78, 78], app_musica: [4, 152, 78, 78], app_atalho: [86, 152, 72, 72], app_vard: [162, 152, 72, 72], app_texto: [238, 152, 69, 69], app_url: [311, 152, 69, 69], app_priv: [384, 152, 60, 60], b_rico: [4, 234, 54, 54], b_revolut: [62, 234, 54, 54], b_carteira: [120, 234, 54, 54], b_paypal: [178, 234, 54, 54], b_mp: [236, 234, 54, 54], b_itau: [294, 234, 54, 54], b_pagbank: [352, 234, 54, 54], b_caixa: [410, 234, 54, 54], b_xp: [4, 292, 54, 54] };

export const LARGURA = 1170, ALTURA = 2532;
const lugar = (x, y, w, h) => `left:${x}px;top:${y}px${w ? `;width:${w}px` : ''}${h ? `;height:${h}px` : ''}`;

/** Um traço preto do iOS, pintado com `cor` (variável de iphone.css). */
export const tr = (nome, cor = 'texto', estilo = '') => {
  const [x, y, w, h] = TRACOS[nome];
  return html`<i class="ip-tr" style="width:${w}px;height:${h}px;--p:-${x}px -${y}px;background-color:var(--ip-${cor});${estilo}"></i>`;
};
/** Um ícone colorido (app ou ação), com `t` px de lado. */
const ic = (nome, t, estilo = '') => {
  const [x, y, w] = ICONES[nome];
  return html`<i class="ip-ic" style="width:${w}px;height:${w}px;background-position:-${x}px -${y}px;zoom:${t / w};${estilo}"></i>`;
};
/** O ícone do app Atalhos, para a pessoa reconhecer no botão. */
export const iconeDoAtalhos = (t) => html`<img class="ip-appatalhos" src="guia/atalhos.svg" width="${t}" height="${t}" alt="">`;
export const em = (x, y, conteudo) => html`<span class="ip-em" style="${lugar(x, y)}">${conteudo}</span>`;
/** Texto de uma linha: `y` é o meio da letra maiúscula, como medido no print. */
export const tx = (texto, x, y, { t = 51, p = 400, cor = 'texto', meio = false, fim = false } = {}) => html`<span class="ip-tx" style="${fim ? `right:${LARGURA - x}px` : `left:${x}px`};top:${y - 50}px;font-size:${t}px;font-weight:${p};color:var(--ip-${cor})${meio ? ';transform:translateX(-50%)' : ''}">${texto}</span>`;
export const cx = (x, y, w, h, r, fundo, classe = '', dentro = '') => html`<div class="ip-cx ${classe}" style="${lugar(x, y, w, h)};border-radius:${r}px;background:var(--ip-${fundo})">${dentro}</div>`;
/** O "i" de informações, no meio do círculo. */
const info = (x, y) => cx(x, y, 66, 66, 99, 'info', 'ip-info', tr('letrai'));
/** O anel laranja: onde a pessoa toca. */
export const anel = (x, y, w, h, r = 999) => html`<div class="ip-anel" style="${lugar(x - 14, y - 14, w + 28, h + 28)};border-radius:${r + 14}px"></div>`;
const toque = (conteudo, classe = '') => html`<span class="ip-toque ${classe}">${conteudo}</span>`;

export const tela = (conteudo, classe = '') => html`<div class="ip-tela ${classe}">${conteudo}</div>`;
const icones = html`${em(855, 56, tr('sinal'))}${em(931, 56, tr('wifi'))}<span class="ip-bateria">29</span>`;
export const estado = html`<b class="ip-hora">04:29</b>${icones}`;
const vidro = (x, y, t, nome, dx, dy) => html`${cx(x, y, t, t, 999, 'vidro', 'ip-vidro')}${em(x + dx, y + dy, tr(nome))}`;
const voltar = (x = 60) => vidro(x, 141, 132, 'voltar', 35, 29);

// ---------- Biblioteca ----------

/** O triângulo de tocar: o centro dele (não o da caixa em volta) fica no meio do círculo. */
const TOCAR = seguro('<svg class="ip-tocar" viewBox="-50 -50 100 100"><path d="M-11.5-20V20L23 0Z"/></svg>');
const quadro = (x, y, cor, traco, linhas) => html`<div class="ip-quadro" style="${lugar(x, y, 522, 336)};background:radial-gradient(120% 90% at 50% 0,rgba(255,255,255,.16),transparent 70%),linear-gradient(var(--ip-${cor}1),var(--ip-${cor}2))">
  <span>${tr(traco, 'branco', 'opacity:.92')}</span><b>${TOCAR}</b><p>${linhas}</p></div>`;
export const biblioteca = () => tela(html`
  ${voltar(48)}${cx(779, 141, 343, 132, 999, 'vidro', 'ip-vidro')}${tx('Selecionar', 951, 208, { meio: true, p: 500 })}
  ${tx('Todos os Atalhos', 48, 376, { t: 102, p: 700 })}
  ${cx(48, 463, 1074, 127, 999, 'campo')}${em(86, 496, tr('busca'))}${tx('Buscar', 168, 527, { cor: 'fraco' })}${em(1020, 492, tr('mic'))}
  ${em(60, 716, tr('pasta', 'azul'))}${tx('Primeiros Atalhos', 157, 744, { t: 60, p: 600 })}${em(1064, 718, tr('maisazul', 'azul'))}
  ${quadro(48, 825, 'laranja', 'pausa', 'Fazer uma Pausa')}${quadro(600, 825, 'verdeq', 'msg', seguro('Mensagem com<br>Última Imagem'))}
  ${quadro(48, 1194, 'azulq', 'onda', 'Atalho do Shazam')}${quadro(600, 1194, 'violeta', 'camadas', seguro('O que é<br>um atalho?'))}
  ${vidro(485, 2228, 202, 'mais', 64, 64)}${anel(485, 2228, 202, 202)}${estado}`, 'ip-lisa');

const itemDoMenu = (y, traco, nome) => html`${em(318, y - 32, tr(traco))}${tx(nome, 420, y)}`;
/** O plano B: apagar o atalho que deu errado. `momento` é 'segurar' ou 'apagar'. */
export const apagarAtalho = (momento) => tela(html`
  ${voltar(48)}${cx(779, 141, 343, 132, 999, 'vidro', 'ip-vidro')}${tx('Selecionar', 951, 208, { meio: true, p: 500 })}
  ${tx('Todos os Atalhos', 48, 376, { t: 102, p: 700 })}
  ${cx(48, 463, 1074, 127, 999, 'campo')}${em(86, 496, tr('busca'))}${tx('Buscar', 168, 527, { cor: 'fraco' })}${em(1020, 492, tr('mic'))}
  ${quadro(48, 700, 'laranja', 'sinoia', 'Varde')}${momento === 'segurar' ? html`${quadro(600, 700, 'verdeq', 'msg', seguro('Mensagem com<br>Última Imagem'))}${quadro(48, 1069, 'azulq', 'onda', 'Atalho do Shazam')}${anel(48, 700, 522, 336, 74)}` : ''}
  ${momento === 'apagar' ? html`${cx(230, 1076, 750, 620, 110, 'menu', 'ip-vidro ip-menu')}${itemDoMenu(1160, 'renomear', 'Renomear')}${itemDoMenu(1286, 'duplicar', 'Duplicar')}${itemDoMenu(1412, 'enviar', 'Compartilhar')}
    ${cx(302, 1492, 606, 3, 0, 'fio')}${em(318, 1556, seguro('<svg class="ip-svg" width="64" height="64" viewBox="0 0 24 24" style="color:var(--ip-vermelho)"><path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l1 14h10l1-14M10 10v7M14 10v7"/></svg>'))}${tx('Apagar', 420, 1590, { cor: 'vermelho' })}${anel(290, 1534, 630, 112, 40)}` : ''}${estado}`, 'ip-lisa');

// ---------- Descrever para a IA ----------

export const letras = (minusculas) => {
  const linha = (l, x, y) => [...(minusculas ? l.toLowerCase() : l)].map((c, i) => html`${cx(x + i * 115, y, 94, 129, 26, 'tecla')}${tx(c, x + i * 115 + 47, y + (minusculas ? 60 : 64), { t: minusculas ? 72 : 66, meio: true })}`);
  return html`${linha('QWERTYUIOP', 21, 1704)}${linha('ASDFGHJKL', 78, 1866)}${linha('ZXCVBNM', 193, 2028)}
    ${cx(21, 2028, 129, 129, 26, 'tecla')}${minusculas ? em(46, 2056, seguro('<svg class="ip-svg" width="78" height="72" viewBox="0 0 26 24"><path d="M13 3 4 12.4h4.6V20h8.8v-7.6H22Z"/></svg>')) : em(52, 2064, tr('shift'))}${cx(1021, 2028, 128, 129, 26, 'tecla')}${em(1053, 2066, tr('apagar'))}
    ${cx(21, 2190, 123, 129, 26, 'tecla')}${tx('123', 82, 2254, { t: 48, meio: true })}${cx(164, 2190, 124, 129, 26, 'tecla')}${em(196, 2220, tr('emoji'))}${em(85, 2370, tr('globo', 'texto'))}`;
};
const teclado = (minusculas = false) => html`${cx(0, 1548, 1170, 1100, 78, 'teclado')}
  ${[minusculas ? 'Se' : 'Eu', 'Não', 'O'].map((t, i) => tx(t, 195 + i * 390, 1623, { meio: true, cor: 'fraco' }))}${cx(388, 1590, 3, 66, 0, 'fio')}${cx(778, 1590, 3, 66, 0, 'fio')}
  ${letras(minusculas)}${cx(308, 2190, 553, 129, 26, 'tecla')}${cx(882, 2190, 267, 129, 26, 'tecla')}${em(985, 2222, tr('enter'))}${em(1012, 2364, tr('mictec', 'texto'))}`;
/** O teclado de endereços, com a barra de variáveis em cima. */
const tecladoUrl = (alvo) => html`${cx(0, 1632, 1170, 1000, 78, 'teclado')}${letras(true)}
  ${[['.', 307, 173], ['/', 501, 173], ['.com', 691, 170]].map(([t, x, w]) => html`${cx(x, 2190, w, 129, 26, 'tecla')}${tx(t, x + w / 2, 2252, { t: t.length > 1 ? 48 : 60, meio: true })}`)}
  ${cx(882, 2190, 267, 129, 26, 'azul')}${em(988, 2228, tr('certo', 'branco'))}
  ${cx(49, 1438, 895, 144, 999, 'vidro', 'ip-vidro')}${tx('Selecionar Variável', 98, 1510, { p: 500 })}${cx(585, 1474, 3, 72, 0, 'fio')}${em(627, 1481, ic('app_texto', 58))}${tx('Texto', 706, 1510, { p: 500 })}
  ${vidro(978, 1438, 145, 'fechar', 46, 46)}${alvo === 'apagar' ? anel(1021, 2028, 128, 129, 26) : ''}${alvo === 'certo' ? anel(882, 2190, 267, 129, 26) : ''}`;
/** O menu que aparece ao tocar num campo vazio. */
const menuColar = (y) => html`<div class="ip-cx ip-colar ip-vidro" style="${lugar(48, y, 1034, 129)}"><b class="ip-toque">Colar</b><i></i><span>Preenchimento Automático</span><i></i>${seguro('<svg class="ip-svg" width="48" height="48" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M2.7 13.5c3-2.6 6-3.4 9.3-3.4s6.3.8 9.3 3.4"/></svg>')}</div>`;

const topoIA = (nome, editar) => html`${voltar()}${tx(nome, 546, 210, { meio: true, p: 600 })}${cx(693, 182, 52, 52, 99, 'seta')}${em(702, 196, tr('baixo', 'fraco'))}
  ${cx(876, 141, 234, 132, 999, 'vidro', 'ip-vidro')}${tx('Editar', 993, 210, { meio: true, p: 500, cor: editar ? 'texto' : 'morto' })}${estado}`;
const luz = (h) => html`<div class="ip-luz" style="top:${396 + h - 120}px"></div><div class="ip-cx ip-pergunta" style="${lugar(95, 396, 981, h)}"></div>`;
const campoIA = (texto) => html`${cx(95, 2289, 981, 149, 999, 'vidro', 'ip-vidro')}${tx(texto, 146, 2363, { cor: 'fraco' })}`;

/** Descrever para a IA: `quando` é '' (vazio), 'colar' (com o menu) ou 'escrito'. */
export const descrever = (quando = '', pedido = '') => tela(html`${topoIA('Novo Atalho', true)}${luz(724)}
  ${tx('O que você quer que o', 585, 687, { t: 66, p: 600, meio: true, cor: 'tintaia' })}${tx('atalho faça?', 585, 770, { t: 66, p: 600, meio: true, cor: 'tintaia' })}
  ${tx('“Dite minha ideia e salve-a na área de', 585, 863, { t: 45, p: 500, cor: 'fraco', meio: true })}${tx('transferência”', 585, 922, { t: 45, p: 500, cor: 'fraco', meio: true })}
  ${quando === 'escrito' ? html`<div class="ip-cx ip-vidro ip-escrito" style="${lugar(43, 640, 1094, 872)}"><div><p>${pedido}</p></div><span class="ip-toque">${seguro('<svg class="ip-svg" width="78" height="78" viewBox="0 0 26 26"><circle cx="13" cy="13" r="11.5"/><path d="M13 19V7.5M8.3 12 13 7.3 17.7 12"/></svg>')}</span></div>`
    : html`${cx(36, 1361, 923, 150, 999, 'vidro', 'ip-vidro')}${cx(82, 1404, 6, 64, 3, 'azul', 'ip-cursor')}${tx('Descrever um atalho', 88, 1437, { cor: 'fraco' })}${vidro(983, 1361, 151, 'fechar', 49, 49)}`}
  ${quando === 'colar' ? menuColar(1229) : ''}${teclado(quando === 'escrito')}${quando ? '' : anel(36, 1361, 923, 150)}`);
/** A IA trabalhando: o cartão com luz e uma frase que muda. */
export const esperar = (frase) => tela(html`${topoIA('Novo Atalho', false)}${luz(724)}<div class="ip-cx ip-reflexo" style="${lugar(95, 396, 981, 724)}"></div>
  <span class="ip-frasia">${frase}</span>${campoIA('Descrever um atalho')}`);

/** O que a IA montou: o cartão com o resumo. */
export const montado = (tocar = true) => tela(html`
  ${voltar()}${tx('Varde', 477, 210, { p: 600 })}${cx(639, 182, 52, 52, 99, 'seta')}${em(648, 196, tr('baixo', 'fraco'))}
  ${cx(737, 141, 373, 132, 999, 'vidro', 'ip-vidro')}${em(774, 171, tr('desfazer'))}${tx('Editar', 941, 210, { p: 500 })}
  <div class="ip-brilho"></div>${cx(96, 400, 978, 936, 220, 'cartaoia', 'ip-cartaoia')}
  ${em(224, 536, tr('sinoia', 'branco'))}${cx(792, 519, 162, 162, 999, 'tocaia', '', TOCAR)}
  ${[['Quando uma notificação', 218, 796], ['for recebida:', 218, 871], ['Formatar texto da', 278, 991], ['notificação', 278, 1066], ['Obter conteúdo de URL', 278, 1186]].map(([t, x, y]) => tx(t, x, y, { t: 57, p: 500, cor: 'branco' }))}
  ${cx(216, 978, 24, 24, 99, 'ponto')}${cx(216, 1173, 24, 24, 99, 'ponto')}
  ${em(326, 1398, tr('comunicar', 'apagado'))}${tx('Comunicar Problema', 418, 1432, { t: 45, p: 500, cor: 'apagado' })}
  ${campoIA('Descreva uma alteração')}${tocar ? anel(912, 152, 192, 110) : ''}${estado}`);

// ---------- Editor ----------

const cabecalho = (nome, icone) => html`<div class="ip-topo"></div>${voltar()}
  <span class="ip-nome">${icone ? ic(icone, 72) : html`<i class="ip-vard">${tr('sinoia', 'branco')}</i>`}<b>${nome}</b><i>${tr('baixo', 'fraco')}</i></span>${vidro(978, 141, 132, 'flor', 25, 25)}${estado}`;
const cabNovo = cabecalho('Novo Atalho', 'app_atalho');
const cabVard = cabecalho('Varde');
const barra = (rodar = false, parar = false) => html`${cx(60, 2097, 1050, 375, 150, 'barra', 'ip-vidro')}${cx(495, 2116, 180, 12, 9, 'alca')}
  ${cx(120, 2151, 930, 132, 999, 'busca')}${em(158, 2186, tr('busca'))}${tx('Buscar', 240, 2220, { cor: 'fraco' })}${em(953, 2185, tr('mic'))}
  ${em(156, 2326, tr('desfazer'))}${em(352, 2326, tr('refazer', 'morto'))}${em(550, 2330, tr('info'))}${em(750, 2322, tr('compartilhar'))}${parar ? cx(952, 2338, 56, 56, 8, 'texto') : em(950, 2330, tr('rodar'))}${rodar ? anel(926, 2310, 114, 114) : ''}`;
/** O conteúdo que rola, a partir de `y` da tela. */
const editor = (y, blocos, { cab = cabNovo, rodape = barra() } = {}) => tela(html`<div class="ip-rolo" style="top:${y}px">${blocos}</div>${cab}${rodape}`);

const ficha = (conteudo, classe = '') => html`<span class="ip-ficha ${classe}">${conteudo}</span>`;
const fecharBloco = html`<span class="ip-x">${tr('xis', 'branco')}</span>`;
/** O X que apaga a ação inteira: quem ia só trocar o endereço tocou nele (25/12/2026). */
const naoToque = html`<span class="ip-x ip-x--nao">${tr('xis', 'branco')}</span>`;

const NOME_NO_IPHONE = { caixa: 'CAIXA', xp: 'Investimentos' };
/** Como o app do banco se chama no iPhone. */
export const nomeDoApp = (id) => NOME_NO_IPHONE[id] || BANCOS[id].nome;
const marcaDoApp = (id) => (ICONES[`b_${id}`] ? ic(`b_${id}`, 54) : html`<i class="ip-logo"><img src="${logoDoBanco(id)}" alt=""></i>`);
const app = (id) => ficha(html`${marcaDoApp(id)}${{ carteira: 'Carteira', rico: 'RICO' }[id] || nomeDoApp(id)}`);
/** Quando um app cai na linha de baixo, o iPhone emenda as duas pontas: o fundo dele
 *  começa no fim da linha de cima e vem da borda na de baixo. Chamar com a tela já no lugar. */
export function emendarApps(raiz) {
  raiz.querySelectorAll('.ip-frase').forEach((frase) => {
    const caixa = frase.getBoundingClientRect(), px = 1074 / caixa.width;
    [...frase.querySelectorAll(':scope > .ip-ficha')].reduce((antes, f) => {
      const a = antes?.getBoundingClientRect(), b = f.getBoundingClientRect();
      let inicio = 0;
      if (a) { // depois da vírgula ou do "ou" que ficou na linha de cima
        const meio = document.createRange();
        meio.setStartAfter(antes); meio.setEndBefore(f);
        const fim = Math.max(a.right, ...[...meio.getClientRects()].filter((r) => r.top < a.bottom - 2).map((r) => r.right));
        inicio = (fim - caixa.left) * px + 20;
      }
      if (a && b.top > a.bottom - 2 && inicio < 960 && f.firstElementChild && !f.classList.contains('ip-ficha--mais')) {
        const ponta = document.createElement('i');
        ponta.className = 'ip-ponta'; ponta.style.left = `${inicio}px`; ponta.style.top = `${(a.top - caixa.top) * px}px`;
        frase.append(ponta); f.classList.add('ip-ficha--emenda');
      }
      return f;
    }, null);
  });
}
const listaDeApps = (ids) => ids.map((id, i) => html`${i ? (i === ids.length - 1 ? ' ou ' : ', ') : ''}${app(id)}`);

/** A automação: `ids` são os bancos; `alvo` diz onde vai o anel (app, seta ou lista); `so` é o fim dela, com o resto já rolado. */
const automacao = (ids, { alvo = '', so = false } = {}) => (so ? html`<div class="ip-bloco"><p class="ip-frase">${ficha(tr('maischip', 'azul'), 'ip-ficha--mais')} ${tr('setacirculo', 'azul', 'vertical-align:-16px')}</p></div>` : html`<div class="ip-bloco"><p class="ip-frase">${fecharBloco}<i class="ip-marca">${tr('sino', 'vermelho')}</i>Quando eu receber uma notificação do app ${ids.length
  ? html`${listaDeApps(ids)}${alvo === 'mais' ? toque(ficha(tr('maischip', 'azul'), 'ip-ficha--mais')) : ficha(tr('maischip', 'azul'), 'ip-ficha--mais')} ${alvo === 'seta' ? toque(tr('setacirculo', 'azul')) : tr('setacirculo', 'azul', 'vertical-align:-16px')}`
  : toque(ficha('App', 'ip-ficha--vazia'))}</p></div>`);

const variavel = (nome, traco = 'sininho') => html`<span class="ip-var">${tr(traco, 'azul')}${nome}</span>`;
const linhaDoTexto = (t, primeira = 'App') => html`${variavel(primeira, t)} | ${variavel('Título', t)} | ${variavel('Corpo', t)}`;
const blocoTexto = (dentro, classe = '') => html`<div class="ip-bloco ip-bloco--texto ${classe}"><p class="ip-frase">${fecharBloco}<i class="ip-marca">${ic('app_texto', 69)}</i>Texto</p><hr class="ip-grosso"><div class="ip-texto">${dentro}</div></div>`;
/** O Texto que a IA monta: ela deixa a entrada inteira no lugar de App, e funciona. */
const textoDaIA = () => blocoTexto(linhaDoTexto('entradinha', 'Entrada do Atalho'));
const fio = html`<i class="ip-fio"></i>`;
const envio = (url, linhas = '', seta = 'setacirculo') => html`<div class="ip-bloco"><p class="ip-frase">${fecharBloco}<i class="ip-marca">${ic('app_url', 69)}</i>Obter conteúdo de ${url} ${seta ? tr(seta, 'azul', 'vertical-align:-16px') : ''}</p>${linhas}</div>`;
const opcao = (nome, valor, alvo) => html`<hr class="${nome === 'Método' ? 'ip-grosso' : ''}"><div class="ip-linha"><span>${nome}</span>${alvo ? html`<b class="ip-toque ip-toque--valor">${valor}</b>` : valor ? html`<b>${valor}</b>` : tr('frente', 'frente')}</div>`;
const corpoJson = html`<hr><div class="ip-linha ip-campo"><i class="ip-tira"></i><span>fields</span><b>1 item</b><i class="ip-pega"></i></div>`;
const EXEMPLO = 'https://example.com';
const CASA = SERVIDOR ? new URL(SERVIDOR).host : 'firestore.googleapis.com';
export const URL_CURTA = `https://${CASA.split('.')[0]}…`;

export const rodarAMao = () => editor(380, envio(ficha(URL_CURTA), html`${opcao('Método', 'POST')}${opcao('Cabeçalhos')}${opcao('Pedir Corpo', 'Arquivo')}`, 'abaixo'), { cab: cabVard, rodape: barra(true) });

// ---------- O atalho que a IA montou, no editor ----------

const receber = html`<i class="ip-fio ip-fio--topo"></i><div class="ip-bloco ip-receber"><p class="ip-frase"><i class="ip-marca">${tr('entrada', 'azul')}</i>Receber ${ficha('Apps e mais 18')} de<br>${ficha('Lugar Nenhum', 'ip-ficha--vazia')}</p><p class="ip-senao">Se não houver entrada:</p><p class="ip-frase">${ficha('Continuar')}</p></div>`;
/** O endereço quebrado em linhas, como o iPhone faz: a primeira fica ao lado da frase. */
const enderecoEm = (linhas, { estilo = '', cursor = false, alvo = false, evite = false } = {}) => html`<div class="ip-bloco ip-url ${estilo}"><p class="ip-frase">${evite ? naoToque : fecharBloco}<i class="ip-marca">${ic('app_url', 69)}</i>Obter conteúdo de ${linhas.length ? html`<span class="ip-url__um">${linhas[0]}</span>` : ''}</p>
  ${linhas.slice(1).map((l, i) => html`<p class="ip-url__linha ${i === linhas.length - 2 ? 'ip-url__fim' : ''}"><span class="${alvo ? 'ip-toque' : ''}">${l}${cursor && i === linhas.length - 2 ? html`<i class="ip-cursor"></i>` : ''}</span>${i === linhas.length - 2 ? tr('setacirculo', 'azul') : ''}</p>`)}
  ${linhas.length ? '' : html`<p class="ip-url__linha ip-url__fim ip-url__vazio"><span class="${alvo ? 'ip-toque' : ''}"><i class="ip-cursor"></i>URL</span>${tr('setacirculo', 'azul')}</p>`}</div>`;
const DE_EXEMPLO = ['https://', 'example.com'];
/** Um endereço inventado, no formato do de verdade, que é secreto. */
const DO_VARD = ['https://', ...(SERVIDOR ? [`${CASA}/`] : [`${CASA}/v1/`, 'projects/financas-pessoais-vard/', 'databases/(default)/documents/', 'caixa/']), 'Xk4TqLf9ZbR2iNc7VhJl8Pdtf3a/', 'exemplo2k7m4x9p3w'];
const atalho = (ids, url, alvo = '') => editor(350, html`${receber}${automacao(ids, { alvo })}${textoDaIA()}${fio}${url}`, { cab: cabVard });

/** O editor aberto, com os bancos que a IA achou. */
export const verBancos = (ids) => atalho(ids, enderecoEm(DO_VARD), 'mais');
/** O fim do editor, com o teclado aberto. */
const comTeclado = (url, alvo, menu = '', y = 330) => tela(html`<div class="ip-rolo" style="top:${y}px">${automacao([], { so: true })}${textoDaIA()}${fio}${url}</div>${menu}${cabVard}${tecladoUrl(alvo)}`);
export const acharEndereco = (ids) => atalho(ids, enderecoEm(DE_EXEMPLO, { alvo: true }));
export const apagarEndereco = (texto) => comTeclado(texto ? enderecoEm(texto.length > 8 ? ['https://', texto.slice(8)] : ['', texto], { estilo: 'ip-url--escrevendo', cursor: true, evite: true }) : enderecoEm([], { estilo: 'ip-url--escrevendo', evite: true }), 'apagar', '', 415);
export const colarEndereco = (menu) => comTeclado(enderecoEm([], { estilo: 'ip-url--escrevendo', alvo: !menu }), '', menu ? menuColar(1092) : '', 205);
export const enderecoColado = () => comTeclado(enderecoEm(DO_VARD, { estilo: 'ip-url--escrevendo' }), 'certo');
const pronto = (estilo, rodape, fim = '', y = 330) => tela(html`<div class="ip-rolo" style="top:${y}px">${automacao([], { so: true })}${textoDaIA()}${fio}${enderecoEm(DO_VARD, { estilo })}${fim}</div>${cabVard}${rodape}`);
export const enderecoTrocado = () => pronto('', barra());
export const rodar = () => pronto('', barra(true));
/** O iPhone pergunta, na primeira vez, se o atalho pode falar com o endereço. */
export const permitir = () => tela(html`<div class="ip-rolo" style="top:1102px">${enderecoEm(DO_VARD, { estilo: 'ip-url--rodando' })}</div>${barra(false, true)}
  <div class="ip-aviso">${cx(24, 135, 1122, 864, 150, 'aviso', 'ip-vidro')}${em(90, 189, ic('app_priv', 60))}${tx('Privacidade', 176, 220, { t: 45, p: 600, cor: 'fraco' })}
  ${['Permitir que “Varde” se conecte a', `“${CASA}”?`].map((t, i) => tx(t, 585, 330 + i * 75, { t: 60, p: 600, meio: true }))}
  ${['Isso pode permitir que “Varde”', 'compartilhe conteúdo com', `“${CASA}” e`, 'potencialmente outros sites.'].map((t, i) => tx(t, 585, 487 + i * 75, { t: 57, meio: true }))}
  ${cx(69, 792, 498, 162, 999, 'nao')}${tx('Não Permitir', 318, 874, { p: 500, meio: true })}${cx(603, 792, 498, 162, 999, 'azul')}${tx('Permitir', 852, 874, { p: 600, meio: true, cor: 'branco' })}
  ${anel(603, 792, 498, 162)}</div>${estado}`);
/** Depois de rodar, a resposta aparece embaixo do endereço. */
export const respondeu = () => pronto('', barra(), html`${fio}<div class="ip-bloco ip-resposta">{
  "fields" : {
    "texto" : {
      "stringValue" : " |  | "
    }
  },
  "createTime" :
"2026-03-13T07:31:08.804868Z",
  "name" : "projects\\/</div>`, -158);

// ---------- A notificação do banco e o Varde ----------

const reais = (texto, x, y, t, estilo = {}) => tx(texto, x, y, { t, p: 500, ...estilo });
/** A Carteira do Varde quando o banco avisa. `momento`: 'aviso' (o movimento para conferir),
 *  'conferir' (a janela aberta) ou 'lancado' (o Pix já no saldo). Sem nome, só a saudação. */
export const chegouNoVard = (nome, foto, banco, momento = 'aviso') => {
  const aviso = momento !== 'lancado', y = aviso ? 0 : -270; // lançado: o aviso some e a Carteira sobe
  return tela(html`${cx(48, 168, 120, 120, 999, 'vlinha')}${foto ? html`<img class="ip-foto" src="${foto}" alt="" referrerpolicy="no-referrer">` : tx(nome.charAt(0), 108, 229, { p: 500, meio: true })}${tx(nome ? `Olá, ${nome}!` : 'Olá!', 217, 229, { t: 52, p: 500 })}
  ${aviso ? html`${cx(48, 378, 1074, 210, 74, 'texto', 'ip-chegou')}${cx(90, 423, 120, 120, 999, 'pagina')}${em(121, 452, seguro('<svg class="ip-svg" width="60" height="60" viewBox="0 0 24 24"><path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 19.5a2.2 2.2 0 0 0 4 0"/></svg>'))}<b class="ip-conta">1</b>
  ${tx('1 movimento do banco', 254, 455, { t: 48, p: 500, cor: 'pagina' })}${tx('Toque para conferir e lançar', 252, 520, { t: 40, cor: 'vsub' })}${em(1034, 462, seguro('<svg class="ip-svg ip-svg--claro" width="42" height="42" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>'))}` : ''}
  ${tx('Carteira', 48, 690 + y, { t: 104, p: 600 })}${cx(48, 798 + y, 1074, 410, 74, 'vlinha')}${tx('Você tem hoje', 108, 882 + y, { t: 42, cor: 'fraco' })}
  ${reais(aviso ? 'R$ 1.250,00' : 'R$ 1.539,00', 108, 990 + y, 120, { p: 600 })}${aviso ? tx('Livre para gastar', 108, 1130 + y, { t: 42, cor: 'fraco' }) : html`${cx(108, 1088 + y, 372, 78, 999, 'vverde', 'ip-entrou')}${reais('+ R$ 289,00', 294, 1130 + y, 42, { cor: 'vganho', meio: true })}`}
  ${cx(48, 1244 + y, 519, 366, 74, 'vlinha')}${em(96, 1294 + y, html`<span class="ip-vbanco">${marcaDoApp(banco)}</span>`)}${tx(nomeDoApp(banco), 96, 1450 + y, { t: 42, cor: 'fraco' })}${reais(aviso ? 'R$ 850,00' : 'R$ 1.139,00', 96, 1530 + y, 54)}
  ${[[603, 1244], [48, 1646], [603, 1646]].map(([a, b]) => html`${cx(a, b + y, 519, 366, 74, 'vlinha')}${cx(a + 48, b + y + 50, 98, 98, 999, 'vfio')}${cx(a + 48, b + y + 180, 170, 34, 12, 'vfio')}${cx(a + 48, b + y + 254, 290, 46, 14, 'vfio')}`)}
  ${momento === 'aviso' ? anel(48, 378, 1074, 210, 74) : ''}${estado}
  ${momento === 'conferir' ? html`<div class="ip-veu"></div><div class="ip-folha">${cx(0, 640, 1170, 2000, 90, 'vlinha')}${tx('Chegou do banco', 72, 770, { t: 66, p: 500 })}${cx(1000, 710, 114, 114, 999, 'pagina')}${em(1036, 746, tr('xis', 'texto', 'zoom:1.27'))}
    ${em(72, 912, html`<span class="ip-vbanco">${marcaDoApp(banco)}</span>`)}${tx('Isabella', 210, 936, { t: 48, p: 500 })}${tx(`Renda extra · ${nomeDoApp(banco)} · hoje, 04:29`, 210, 1000, { t: 39, cor: 'fraco' })}${reais('+R$ 289,00', 1098, 964, 48, { cor: 'vganho', fim: true })}
    ${tx('“Você recebeu R$ 289,00 de Isabella.”', 72, 1100, { t: 42, cor: 'fraco' })}
    ${cx(72, 1180, 330, 129, 999, 'texto')}${tx('Lançar', 237, 1246, { t: 45, p: 500, cor: 'pagina', meio: true })}${cx(426, 1180, 330, 129, 999, 'vfio')}${tx('Editar', 591, 1246, { t: 45, p: 500, meio: true })}${tx('Ignorar', 932, 1246, { t: 45, cor: 'fraco', meio: true })}${anel(72, 1180, 330, 129)}</div>` : ''}
  ${momento === 'lancado' ? html`<div class="ip-lancado">${cx(330, 1470, 510, 132, 999, 'texto')}${em(396, 1508, seguro('<svg class="ip-svg ip-svg--claro" width="56" height="56" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>'))}${tx('Pix lançado', 480, 1537, { t: 48, p: 500, cor: 'pagina' })}</div>` : ''}`, 'ip-vard-app');
};

const botaoRedondo = (x, desenho) => html`<div class="ip-cx ip-redondo" style="${lugar(x, 2208, 174, 174)}">${seguro(`<svg width="100" height="100" viewBox="0 0 100 100" fill-rule="evenodd">${desenho}</svg>`)}</div>`;
/** A tela bloqueada com o aviso de um banco. Como no iPhone, sem a hora pequena no alto. */
export const avisoDoBanco = (id) => tela(html`${tx('Sex. 13 de mar.', 585, 310, { t: 66, p: 600, meio: true, cor: 'branco' })}${tx('04:29', 585, 500, { t: 280, p: 600, meio: true, cor: 'branco' })}
  <div class="ip-banner"><i class="ip-banner__ic">${marcaDoApp(id)}</i><b>Pix recebido</b><small>agora</small><p>Você recebeu R$ 289,00 de Isabella.</p></div>
  ${cx(885, 117, 165, 7, 4, 'traco')}${botaoRedondo(138, '<path d="M29 20h42v9H29zM29 33h42c0 9-8 12-8 20v32q0 7-7 7H44q-7 0-7-7V53c0-8-8-11-8-20Zm21 23a6.5 6.5 0 0 0-6.5 6.500v9a6.5 6.5 0 0 0 13 0v-9A6.5 6.5 0 0 0 50 56Zm0 9.500a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z"/>')}
  ${botaoRedondo(858, '<path d="M17 28h13l5-6q2-2 5-2h20q3 0 5 2l5 6h13q9 0 9 9v36q0 9-9 9H17q-9 0-9-9V37q0-9 9-9Zm33 7a19 19 0 1 0 0 38 19 19 0 0 0 0-38Zm0 7a12 12 0 1 1 0 24 12 12 0 0 1 0-24Zm29-6a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z"/>')}${cx(377, 2493, 417, 15, 8, 'branco')}${icones}`, 'ip-bloqueio');

// ---------- O caminho à mão ----------

const linhaAcao = (y, icone, nome) => html`${cx(60, y, 1050, 156, 999, 'linha')}${em(108, y + 39, icone)}${tx(nome, 214, y + 80, { p: 600 })}${info(998, y + 45)}`;
const painel = (busca, marca = '') => html`${cx(0, 141, 1170, 2500, 170, 'painel', 'ip-vidro')}${cx(495, 160, 180, 12, 9, 'alca')}${cx(60, 195, marca ? 888 : 1050, 132, 999, 'busca')}${em(98, 231, tr('busca'))}${marca || tx(busca || 'Buscar', 180, 264, { cor: busca ? 'texto' : 'fraco' })}`;
export const acoes = () => tela(html`${painel()}${em(1013, 229, tr('mic'))}
  ${cx(60, 367, 408, 126, 999, 'linha')}${em(98, 404, tr('relogio', 'azul'))}${tx('Automação', 168, 431, { cor: 'azul', p: 500 })}
  ${cx(505, 367, 304, 126, 999, 'linha')}${em(543, 400, tr('scripts', 'azul'))}${tx('Scripts', 609, 431, { cor: 'azul', p: 500 })}
  ${cx(846, 367, 420, 126, 999, 'linha')}${em(885, 404, tr('controles', 'azul'))}${tx('Controles', 955, 431, { cor: 'azul', p: 500 })}
  ${linhaAcao(538, ic('app_mensagens', 78), 'Enviar Mensagem')}${linhaAcao(736, ic('app_abrir', 78), 'Abrir App')}${linhaAcao(934, ic('app_musica', 78), 'Reproduzir Música')}
  ${em(72, 1168, ic('app_ajustes', 144))}${tx('Ajustes', 264, 1240, { p: 600 })}${cx(264, 1346, 846, 3, 0, 'fio')}${em(72, 1384, ic('app_loja', 144))}${tx('App Store', 264, 1456, { p: 600 })}
  ${anel(60, 367, 408, 126)}${estado}`, 'ip-atras');
const gatilho = (y, h, traco, cor, x, dy, nome, linhas) => html`${cx(60, y, 1050, h, 66, 'linha')}${em(x, y + dy, tr(traco, cor))}${tx(nome, 218, y + 63, { p: 600 })}${linhas.map((t, i) => tx(t, 218, y + 122 + i * 55, { t: 40, cor: 'sub' }))}${info(976, y + h / 2 - 33)}`;
export const gatilhos = () => tela(html`${painel('', html`${cx(184, 225, 349, 73, 12, 'marca')}${em(196, 240, tr('marca', 'marcatxt'))}${tx('Automação', 254, 262, { cor: 'marcatxt', p: 500 })}`)}${vidro(978, 195, 132, 'fechar', 39, 39)}
  ${tx('Apps', 78, 460, { t: 66, p: 700 })}
  ${gatilho(538, 228, 'carteira', 'azul', 114, 80, 'Carteira', ['“Quando eu aproximar um Cartão ou', 'Tíquete do app Carteira”'])}
  ${gatilho(806, 183, 'captura', 'azul', 118, 60, 'Captura de Tela', ['“Quando uma captura de tela for salva”'])}
  ${gatilho(1031, 237, 'sino', 'vermelho', 118, 88, 'Notificação', ['“Quando eu receber uma notificação do', 'app News”'])}
  ${tx('Potência', 78, 1368, { t: 66, p: 700 })}
  ${gatilho(1430, 237, 'bateria', 'texto', 108, 98, 'Nível da Bateria', ['“Quando o nível da bateria', 'ultrapassar 50%”'])}
  ${gatilho(1709, 237, 'carregador', 'texto', 108, 95, 'Carregador', ['“Quando este dispositivo se conectar à', 'alimentação”'])}
  ${anel(60, 1031, 1050, 237, 66)}${estado}`, 'ip-atras');
export const escolherBancos = () => editor(351, automacao([]));
/** Procurar uma ação pelo nome. */
export const procurar = (busca, icone, nome, outra) => tela(html`${painel(busca)}${linhaAcao(379, ic(icone, 78), nome)}${outra ? linhaAcao(577, ic(outra[0], 78), outra[1]) : ''}${anel(60, 379, 1050, 156)}${estado}`, 'ip-atras');
export const porVariaveis = (ids) => editor(-350, html`${automacao(ids)}${blocoTexto(toque(linhaDoTexto()), 'ip-solto')}`, { rodape: html`${cx(48, 1356, 895, 144, 999, 'vidro', 'ip-vidro')}${em(98, 1396, tr('prancheta'))}${tx('Selecionar Variável', 180, 1428, { p: 500 })}${vidro(977, 1356, 145, 'fechar', 46, 46)}${teclado()}` });
export const porJson = () => editor(380, blocoTexto(html`<span class="ip-toque ip-toque--linha">{"fields":{"texto":{"stringValue":"${linhaDoTexto()}"}}}</span>`));
export const limparEndereco = () => editor(380, html`${blocoTexto(html`{"fields":{"texto":{"stringValue":"${linhaDoTexto()}"}}}`)}${fio}${envio(toque(ficha(html`${ic('app_texto', 53)}Texto`)))}`);
export const escolherPost = () => editor(380, envio(ficha(URL_CURTA), html`${opcao('Método', 'POST', true)}${opcao('Cabeçalhos')}${opcao('Pedir Corpo', 'JSON')}<hr><div class="ip-linha ip-campo ip-apagado"><i class="ip-poe"></i><span>Adicionar novo campo</span></div>`, 'abaixo'));
export const escolherArquivo = () => editor(380, envio(ficha(URL_CURTA), html`${opcao('Método', 'POST')}${opcao('Cabeçalhos')}${opcao('Pedir Corpo', 'Arquivo', true)}${opcao('Arquivo', html`${ic('app_texto', 53, 'vertical-align:-9px;margin-right:14px')}Texto`)}`, 'abaixo'));
const item = (y, traco, x, nome) => html`${em(x, y - 24, tr(traco))}${tx(nome, 403, y, {})}`;
export const renomear = () => tela(html`${cabNovo}${barra()}${cx(210, 176, 750, 1002, 110, 'menu', 'ip-vidro ip-menu')}
  ${item(270, 'renomear', 305, 'Renomear')}${item(396, 'moldura', 304, 'Escolha Ícone')}${item(522, 'duplicar', 296, 'Duplicar')}${item(648, 'mover', 299, 'Mover')}
  ${cx(282, 740, 606, 3, 0, 'fio')}${em(304, 841, tr('telainicio'))}${tx('Adicionar à Tela', 403, 836)}${tx('de Início', 403, 896)}${cx(282, 989, 606, 3, 0, 'fio')}${item(1086, 'enviar', 304, 'Compartilhar')}
  ${anel(270, 214, 630, 112, 40)}`);
