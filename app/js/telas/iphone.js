// Desenha as telas do app Atalhos do iPhone (iOS 27) como elas são. Tudo está nas
// medidas dos prints reais, 1170 × 2532 px, e a tela inteira é reduzida para caber
// (guia-atalhos.js). Os traços e os ícones coloridos saíram dos próprios prints
// (app/guia/); as cores de cada tema estão em estilo/iphone.css.
import { html, seguro } from '../ui/dom.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';

// onde cada desenho está na folha: [x, y, largura, altura]
const TRACOS = { sinoia: [4, 4, 120, 130], mictec: [128, 4, 60, 90], onda: [192, 4, 95, 90], camadas: [291, 4, 82, 89], globo: [377, 4, 84, 84], pausa: [465, 4, 81, 82], compartilhar: [550, 4, 66, 80], flor: [4, 138, 82, 80], msg: [90, 138, 89, 79], desfazer: [183, 138, 72, 76], refazer: [259, 138, 72, 76], voltar: [335, 138, 55, 75], mais: [394, 138, 74, 74], info: [472, 138, 72, 72], rodar: [548, 138, 66, 72], abaixo: [4, 222, 70, 72], exercicio: [78, 222, 54, 68], setacirculo: [136, 222, 66, 66], prancheta: [206, 222, 48, 66], comunicar: [258, 222, 70, 66], entrada: [332, 222, 58, 64], apagarv: [394, 222, 74, 64], mic: [472, 222, 46, 63], scripts: [522, 222, 47, 62], enviar: [573, 222, 52, 62], emoji: [4, 298, 60, 62], busca: [68, 298, 58, 60], sino: [130, 298, 56, 60], captura: [190, 298, 58, 60], shift: [252, 298, 64, 60], olho: [320, 298, 90, 60], limpar: [414, 298, 58, 58], enter: [476, 298, 63, 58], carteira: [543, 298, 68, 56], pasta: [4, 364, 68, 56], duplicar: [76, 364, 68, 56], menos: [148, 364, 56, 56], maiscirculo: [208, 364, 56, 56], apagar: [268, 364, 66, 56], retorno: [338, 364, 106, 56], fechar: [448, 364, 54, 54], moldura: [506, 364, 53, 54], frente: [563, 364, 36, 54], certo: [4, 424, 56, 54], relogio: [64, 424, 52, 52], controles: [120, 424, 49, 52], maisazul: [173, 424, 52, 52], telainicio: [229, 424, 53, 52], mover: [286, 424, 63, 51], carregador: [353, 424, 78, 48], renomear: [435, 424, 50, 48], maischip: [489, 424, 47, 48], entradinha: [540, 424, 42, 48], setas: [586, 424, 38, 48], marca: [4, 482, 47, 46], bateria: [55, 482, 78, 42], sinal: [137, 482, 61, 42], wifi: [202, 482, 58, 42], letrai: [264, 482, 29, 40], sininho: [297, 482, 39, 39], marcado: [340, 482, 40, 38], tri: [384, 482, 36, 37], xis: [424, 482, 33, 33], baixo: [461, 482, 34, 28] };
const ICONES = { app_ajustes: [4, 4, 144, 144], app_loja: [152, 4, 144, 144], g_carteira: [300, 4, 120, 120], g_trabalho: [4, 152, 120, 120], app_mensagens: [128, 152, 78, 78], app_abrir: [210, 152, 78, 78], app_musica: [292, 152, 78, 78], app_atalho: [374, 152, 72, 72], app_vard: [4, 276, 72, 72], app_texto: [80, 276, 69, 69], app_url: [153, 276, 69, 69], b_revolut: [226, 276, 54, 54], b_carteira: [284, 276, 54, 54], b_paypal: [342, 276, 54, 54], b_mp: [400, 276, 54, 54], b_itau: [4, 352, 54, 54], b_pagbank: [62, 352, 54, 54], b_caixa: [120, 352, 54, 54], b_xp: [178, 352, 54, 54] };

export const LARGURA = 1170, ALTURA = 2532;
const lugar = (x, y, w, h) => `left:${x}px;top:${y}px${w ? `;width:${w}px` : ''}${h ? `;height:${h}px` : ''}`;

/** Um traço preto do iOS, pintado com `cor` (variável de iphone.css). */
const tr = (nome, cor = 'texto', estilo = '') => {
  const [x, y, w, h] = TRACOS[nome];
  return html`<i class="ip-tr" style="width:${w}px;height:${h}px;--p:-${x}px -${y}px;background-color:var(--ip-${cor});${estilo}"></i>`;
};
/** Um ícone colorido (app ou ação), com `t` px de lado. */
const ic = (nome, t, estilo = '') => {
  const [x, y, w] = ICONES[nome];
  return html`<i class="ip-ic" style="width:${w}px;height:${w}px;background-position:-${x}px -${y}px;zoom:${t / w};${estilo}"></i>`;
};
const em = (x, y, conteudo) => html`<span class="ip-em" style="${lugar(x, y)}">${conteudo}</span>`;
/** Texto de uma linha: `y` é o meio da letra maiúscula, como medido no print. */
const tx = (texto, x, y, { t = 51, p = 400, cor = 'texto', meio = false, fim = false } = {}) => html`<span class="ip-tx" style="${fim ? `right:${LARGURA - x}px` : `left:${x}px`};top:${y - 50}px;font-size:${t}px;font-weight:${p};color:var(--ip-${cor})${meio ? ';transform:translateX(-50%)' : ''}">${texto}</span>`;
const cx = (x, y, w, h, r, fundo, classe = '', dentro = '') => html`<div class="ip-cx ${classe}" style="${lugar(x, y, w, h)};border-radius:${r}px;background:var(--ip-${fundo})">${dentro}</div>`;
/** O anel laranja: onde a pessoa toca. */
const anel = (x, y, w, h, r = 999) => html`<div class="ip-anel" style="${lugar(x - 14, y - 14, w + 28, h + 28)};border-radius:${r + 14}px"></div>`;
const toque = (conteudo, classe = '') => html`<span class="ip-toque ${classe}">${conteudo}</span>`;

const tela = (conteudo, classe = '') => html`<div class="ip-tela ${classe}">${conteudo}</div>`;
const estado = html`${tx('9:41', 164, 78, { t: 51, p: 600, meio: true })}${em(855, 56, tr('sinal'))}${em(931, 56, tr('wifi'))}<span class="ip-bateria"><i></i></span>`;
const vidro = (x, y, t, nome, dx, dy) => html`${cx(x, y, t, t, 999, 'vidro', 'ip-vidro')}${em(x + dx, y + dy, tr(nome))}`;
const voltar = (x = 60) => vidro(x, 141, 132, 'voltar', 35, 29);

// ---------- Biblioteca ----------

const quadro = (x, y, cor, traco, linhas) => html`<div class="ip-quadro" style="${lugar(x, y, 522, 336)};background:radial-gradient(120% 90% at 50% 0,rgba(255,255,255,.16),transparent 70%),linear-gradient(var(--ip-${cor}1),var(--ip-${cor}2))">
  <span>${tr(traco, 'branco', 'opacity:.92')}</span><b>${tr('tri', 'branco')}</b><p>${linhas}</p></div>`;
export const biblioteca = () => tela(html`
  ${voltar(48)}${cx(779, 141, 343, 132, 999, 'vidro', 'ip-vidro')}${tx('Selecionar', 951, 208, { meio: true, p: 500 })}
  ${tx('Todos os Atalhos', 48, 376, { t: 102, p: 700 })}
  ${quadro(48, 471, 'roxo', 'camadas', 'Nível da Bateria')}
  ${em(60, 890, tr('pasta', 'azul'))}${tx('Primeiros Atalhos', 157, 918, { t: 60, p: 600 })}${em(1064, 892, tr('maisazul', 'azul'))}
  ${quadro(48, 999, 'laranja', 'pausa', 'Fazer uma Pausa')}${quadro(600, 999, 'verdeq', 'msg', seguro('Mensagem com<br>Última Imagem'))}
  ${quadro(48, 1368, 'azulq', 'onda', 'Atalho do Shazam')}${quadro(600, 1368, 'violeta', 'camadas', seguro('O que é<br>um atalho?'))}
  ${vidro(485, 2228, 202, 'mais', 64, 64)}${anel(485, 2228, 202, 202)}${estado}`, 'ip-lisa');

// ---------- Descrever para a IA ----------

const teclado = () => {
  const linha = (letras, x, y) => [...letras].map((l, i) => html`${cx(x + i * 115, y, 94, 129, 26, 'tecla')}${tx(l, x + i * 115 + 47, y + 64, { t: 66, meio: true })}`);
  return html`${cx(0, 1548, 1170, 1100, 78, 'teclado')}
    ${['Eu', 'Não', 'O'].map((t, i) => tx(t, 195 + i * 390, 1623, { meio: true, cor: 'fraco' }))}${cx(388, 1590, 3, 66, 0, 'fio')}${cx(778, 1590, 3, 66, 0, 'fio')}
    ${linha('QWERTYUIOP', 21, 1704)}${linha('ASDFGHJKL', 78, 1866)}${linha('ZXCVBNM', 193, 2028)}
    ${cx(21, 2028, 129, 129, 26, 'tecla')}${em(52, 2064, tr('shift'))}${cx(1021, 2028, 128, 129, 26, 'tecla')}${em(1053, 2066, tr('apagar'))}
    ${cx(21, 2190, 123, 129, 26, 'tecla')}${tx('123', 82, 2254, { t: 48, meio: true })}${cx(164, 2190, 124, 129, 26, 'tecla')}${em(196, 2220, tr('emoji'))}
    ${cx(308, 2190, 553, 129, 26, 'tecla')}${cx(882, 2190, 267, 129, 26, 'tecla')}${em(985, 2222, tr('enter'))}${em(85, 2370, tr('globo', 'texto'))}${em(1012, 2364, tr('mictec', 'texto'))}`;
};
export const descrever = () => tela(html`
  ${voltar()}${tx('Novo Atalho', 546, 210, { meio: true, p: 600 })}${cx(693, 182, 52, 52, 99, 'seta')}${em(702, 196, tr('baixo', 'fraco'))}
  ${cx(876, 141, 234, 132, 999, 'vidro', 'ip-vidro')}${tx('Editar', 993, 210, { meio: true, p: 500 })}
  <div class="ip-cx ip-pergunta" style="${lugar(93, 396, 984, 726)}"></div>
  ${tx('O que você quer que o', 585, 689, { t: 66, p: 600, meio: true })}${tx('atalho faça?', 585, 772, { t: 66, p: 600, meio: true })}
  ${tx('“Compare documentos no', 585, 865, { t: 48, p: 500, cor: 'fraco', meio: true })}${tx('app Arquivos”', 585, 924, { t: 48, p: 500, cor: 'fraco', meio: true })}
  ${cx(36, 1361, 923, 150, 999, 'vidro', 'ip-vidro')}${cx(82, 1404, 6, 64, 3, 'azul')}${tx('Descrever um atalho', 88, 1437, { cor: 'fraco' })}
  ${vidro(983, 1361, 151, 'fechar', 49, 49)}${teclado()}${anel(36, 1361, 923, 150)}${estado}`);

/** A pergunta que a IA faz quando há dois apps de nome parecido. */
export const perguntar = () => tela(html`
  ${voltar()}${tx('Novo Atalho', 546, 210, { meio: true, p: 600 })}${cx(712, 182, 52, 52, 99, 'seta')}${em(721, 196, tr('baixo', 'fraco'))}
  ${cx(876, 141, 234, 132, 999, 'vidro', 'ip-vidro')}${tx('Editar', 993, 210, { meio: true, p: 500, cor: 'morto' })}
  ${cx(95, 398, 980, 1060, 170, 'vidro', 'ip-vidro')}${tx('Qual app Carteira você deseja', 168, 508, { t: 57 })}${tx('selecionar?', 168, 576, { t: 57 })}
  ${cx(144, 645, 882, 578, 90, 'linha')}${em(192, 681, ic('g_carteira', 120))}${tx('Carteira', 348, 743)}${em(192, 874, ic('g_trabalho', 120))}${tx('Carteira de Trabalh…', 348, 936)}
  ${cx(348, 837, 678, 3, 0, 'fio')}${cx(348, 1030, 678, 3, 0, 'fio')}<i class="ip-bola" style="left:907px;top:709px"></i><i class="ip-bola" style="left:907px;top:902px"></i>
  ${em(222, 1096, tr('busca', 'azul'))}${tx('Buscar', 348, 1105)}${tx('Ver todas as opções', 348, 1161, { t: 39, cor: 'fraco' })}
  ${cx(144, 1259, 882, 151, 999, 'azul')}${tx('OK', 585, 1336, { meio: true, p: 600, cor: 'branco' })}
  ${cx(95, 2284, 980, 152, 999, 'vidro', 'ip-vidro')}${tx('Descrever um atalho', 146, 2362, { cor: 'fraco' })}
  ${anel(160, 661, 850, 160, 70)}${estado}`);

/** O que a IA montou: o cartão azul com o resumo. */
export const montado = () => tela(html`
  ${voltar()}${tx('Vard', 492, 210, { p: 600 })}${cx(624, 182, 52, 52, 99, 'seta')}${em(633, 196, tr('baixo', 'fraco'))}
  ${cx(737, 141, 373, 132, 999, 'vidro', 'ip-vidro')}${em(774, 171, tr('desfazer'))}${tx('Editar', 941, 210, { p: 500 })}
  <div class="ip-brilho"></div>${cx(96, 400, 978, 1016, 220, 'cartaoia', 'ip-cartaoia')}
  ${em(222, 538, tr('sinoia', 'branco'))}${cx(792, 519, 162, 162, 999, 'tocaia')}<span class="ip-em" style="left:838px;top:556px;zoom:1.02">${tr('rodar', 'branco', 'opacity:.88')}</span>
  ${[['Quando uma notificação', 218, 796], ['for recebida:', 218, 871], ['Criar texto formatado', 278, 991], ['com a notificação', 278, 1066], ['Enviar requisição POST', 278, 1186], ['para URL', 278, 1261]].map(([t, x, y]) => tx(t, x, y, { t: 57, p: 500, cor: 'branco' }))}
  ${cx(216, 978, 24, 24, 99, 'ponto')}${cx(216, 1173, 24, 24, 99, 'ponto')}
  ${em(326, 1474, tr('comunicar', 'apagado'))}${tx('Comunicar Problema', 418, 1508, { t: 45, p: 500, cor: 'apagado' })}
  ${cx(95, 2284, 980, 152, 999, 'vidro', 'ip-vidro')}${tx('Descreva uma alteração', 146, 2362, { cor: 'fraco' })}
  ${anel(912, 152, 192, 110)}${estado}`);

// ---------- Editor ----------

const cabecalho = (nome, icone) => html`<div class="ip-topo"></div>${voltar()}
  <span class="ip-nome">${ic(icone, 72)}<b>${nome}</b><i>${tr('baixo', 'fraco')}</i></span>${vidro(978, 141, 132, 'flor', 25, 25)}${estado}`;
const cabNovo = cabecalho('Novo Atalho', 'app_atalho');
const cabVard = cabecalho('Vard', 'app_vard');
const barra = (rodar = false) => html`${cx(60, 2097, 1050, 375, 150, 'barra', 'ip-vidro')}${cx(495, 2116, 180, 12, 9, 'alca')}
  ${cx(120, 2151, 930, 132, 999, 'busca')}${em(158, 2186, tr('busca'))}${tx('Buscar', 240, 2220, { cor: 'fraco' })}${em(953, 2185, tr('mic'))}
  ${em(156, 2326, tr('desfazer'))}${em(352, 2326, tr('refazer', 'morto'))}${em(550, 2330, tr('info'))}${em(750, 2322, tr('compartilhar'))}${em(950, 2330, tr('rodar'))}${rodar ? anel(926, 2310, 114, 114) : ''}`;
/** O conteúdo que rola, a partir de `y` da tela. */
const editor = (y, blocos, { cab = cabNovo, rodape = barra() } = {}) => tela(html`<div class="ip-rolo" style="top:${y}px">${blocos}</div>${cab}${rodape}`);

const ficha = (conteudo, classe = '') => html`<span class="ip-ficha ${classe}">${conteudo}</span>`;
const fecharBloco = html`<span class="ip-x">${tr('xis', 'branco')}</span>`;

const NOME_NO_IPHONE = { caixa: 'CAIXA', xp: 'XP Investimentos' };
/** Como o app do banco se chama no iPhone. */
export const nomeDoApp = (id) => NOME_NO_IPHONE[id] || BANCOS[id].nome;
const marcaDoApp = (id) => (ICONES[`b_${id}`] ? ic(`b_${id}`, 54) : html`<i class="ip-logo"><img src="${logoDoBanco(id)}" alt=""></i>`);
const app = (id) => ficha(html`${marcaDoApp(id)}${id === 'carteira' ? 'Carteira' : nomeDoApp(id)}`);
const listaDeApps = (ids) => ids.map((id, i) => html`${i ? (i === ids.length - 1 ? ' ou ' : ', ') : ''}${app(id)}`);

const filtro = (alvo) => html`<hr class="ip-grosso"><div class="ip-linha ip-filtro"><span class="${alvo ? 'ip-toque ip-toque--linha' : ''}">${ficha('Mensagem')} contém ${ficha('R$')}</span>${tr('menos', 'azul')}</div>
  <hr><div class="ip-linha ip-azul">${tr('maiscirculo', 'azul')}<span>Adicionar Filtro</span></div>`;
/** A automação: `ids` são os bancos; `alvo` diz onde vai o anel (app, seta, lista ou filtro). */
const automacao = (ids, { alvo = '', comFiltro = true } = {}) => html`<div class="ip-bloco"><p class="ip-frase">${fecharBloco}<i class="ip-marca">${tr('sino', 'vermelho')}</i>Quando eu receber uma notificação do app ${ids.length
  ? html`${listaDeApps(ids)}${alvo === 'mais' ? toque(ficha(tr('maischip', 'azul'), 'ip-ficha--mais')) : ficha(tr('maischip', 'azul'), 'ip-ficha--mais')} ${alvo === 'seta' ? toque(tr('setacirculo', 'azul')) : tr('setacirculo', 'azul', 'vertical-align:-16px')}`
  : toque(ficha('App', 'ip-ficha--vazia'))}</p>${comFiltro ? filtro(alvo === 'filtro') : ''}</div>`;

const variavel = (nome, traco = 'sininho') => html`<span class="ip-var">${tr(traco, 'azul')}${nome}</span>`;
const linhaDoTexto = (t) => html`${variavel('App', t)} | ${variavel('Título', t)} | ${variavel('Corpo', t)}`;
const blocoTexto = (dentro, classe = '') => html`<div class="ip-bloco ip-bloco--texto ${classe}"><p class="ip-frase">${fecharBloco}<i class="ip-marca">${ic('app_texto', 69)}</i>Texto</p><hr class="ip-grosso"><div class="ip-texto">${dentro}</div></div>`;
const fio = html`<i class="ip-fio"></i>`;
const envio = (url, linhas = '', seta = 'setacirculo') => html`<div class="ip-bloco"><p class="ip-frase">${fecharBloco}<i class="ip-marca">${ic('app_url', 69)}</i>Obter conteúdo de ${url} ${seta ? tr(seta, 'azul', 'vertical-align:-16px') : ''}</p>${linhas}</div>`;
const opcao = (nome, valor, alvo) => html`<hr class="${nome === 'Método' ? 'ip-grosso' : ''}"><div class="ip-linha"><span>${nome}</span>${alvo ? html`<b class="ip-toque ip-toque--valor">${valor}</b>` : valor ? html`<b>${valor}</b>` : tr('frente', 'frente')}</div>`;
const corpoJson = html`<hr><div class="ip-linha ip-campo"><i class="ip-tira"></i><span>fields</span><b>1 item</b><i class="ip-pega"></i></div>`;
const URL_CURTA = 'https://firestore…';

/** O bloco de envio que a IA deixou, com o endereço de exemplo. */
export const trocarEndereco = () => editor(420, html`${blocoTexto(linhaDoTexto('entradinha'))}${fio}${envio(toque(ficha('https://example.com')))}`, { cab: cabVard });
export const rodarAMao = () => editor(380, envio(ficha(URL_CURTA), html`${opcao('Método', 'POST')}${opcao('Cabeçalhos')}${opcao('Pedir Corpo', 'Arquivo')}`, 'abaixo'), { cab: cabVard, rodape: barra(true) });
export const marcarBancos = () => editor(351, html`${automacao(['carteira'], { alvo: 'mais' })}${blocoTexto(linhaDoTexto('entradinha'))}`, { cab: cabVard });
export const rodar = () => editor(330, html`${blocoTexto(linhaDoTexto('entradinha'))}${fio}${envio(ficha(URL_CURTA), html`${opcao('Método', 'POST')}${opcao('Cabeçalhos')}${opcao('Pedir Corpo', 'JSON')}${corpoJson}`, 'abaixo')}`, { cab: cabVard, rodape: barra(true) });

// ---------- O caminho à mão ----------

const linhaAcao = (y, icone, nome) => html`${cx(60, y, 1050, 156, 999, 'linha')}${em(108, y + 39, icone)}${tx(nome, 214, y + 80, { p: 600 })}${cx(998, y + 45, 66, 66, 99, 'info')}${em(1009, y + 58, tr('letrai'))}`;
const painel = (busca, marca = '') => html`${cx(0, 141, 1170, 2500, 170, 'painel', 'ip-vidro')}${cx(495, 160, 180, 12, 9, 'alca')}${cx(60, 195, marca ? 888 : 1050, 132, 999, 'busca')}${em(98, 231, tr('busca'))}${marca || tx(busca || 'Buscar', 180, 264, { cor: busca ? 'texto' : 'fraco' })}`;
export const acoes = () => tela(html`${painel()}${em(1013, 229, tr('mic'))}
  ${cx(60, 367, 408, 126, 999, 'linha')}${em(98, 404, tr('relogio', 'azul'))}${tx('Automação', 168, 431, { cor: 'azul', p: 500 })}
  ${cx(505, 367, 304, 126, 999, 'linha')}${em(543, 400, tr('scripts', 'azul'))}${tx('Scripts', 609, 431, { cor: 'azul', p: 500 })}
  ${cx(846, 367, 420, 126, 999, 'linha')}${em(885, 404, tr('controles', 'azul'))}${tx('Controles', 955, 431, { cor: 'azul', p: 500 })}
  ${linhaAcao(538, ic('app_mensagens', 78), 'Enviar Mensagem')}${linhaAcao(736, ic('app_abrir', 78), 'Abrir App')}${linhaAcao(934, ic('app_musica', 78), 'Reproduzir Música')}
  ${em(72, 1168, ic('app_ajustes', 144))}${tx('Ajustes', 264, 1240, { p: 600 })}${cx(264, 1346, 846, 3, 0, 'fio')}${em(72, 1384, ic('app_loja', 144))}${tx('App Store', 264, 1456, { p: 600 })}
  ${anel(60, 367, 408, 126)}${estado}`, 'ip-atras');
const gatilho = (y, h, traco, cor, x, dy, nome, linhas) => html`${cx(60, y, 1050, h, 66, 'linha')}${em(x, y + dy, tr(traco, cor))}${tx(nome, 218, y + 63, { p: 600 })}${linhas.map((t, i) => tx(t, 218, y + 122 + i * 55, { t: 40, cor: 'sub' }))}${cx(976, y + h / 2 - 33, 66, 66, 99, 'info')}${em(987, y + h / 2 - 20, tr('letrai'))}`;
export const gatilhos = () => tela(html`${painel('', html`${cx(184, 225, 349, 73, 12, 'marca')}${em(196, 240, tr('marca', 'marcatxt'))}${tx('Automação', 254, 262, { cor: 'marcatxt', p: 500 })}`)}${vidro(978, 195, 132, 'fechar', 39, 39)}
  ${tx('Apps', 78, 460, { t: 66, p: 700 })}
  ${gatilho(538, 228, 'carteira', 'azul', 114, 80, 'Carteira', ['“Quando eu aproximar um Cartão ou', 'Tíquete do app Carteira”'])}
  ${gatilho(806, 183, 'captura', 'azul', 118, 60, 'Captura de Tela', ['“Quando uma captura de tela for salva”'])}
  ${gatilho(1031, 237, 'sino', 'vermelho', 118, 88, 'Notificação', ['“Quando eu receber uma notificação do', 'app News”'])}
  ${tx('Potência', 78, 1368, { t: 66, p: 700 })}
  ${gatilho(1430, 237, 'bateria', 'texto', 108, 98, 'Nível da Bateria', ['“Quando o nível da bateria', 'ultrapassar 50%”'])}
  ${gatilho(1709, 237, 'carregador', 'texto', 108, 95, 'Carregador', ['“Quando este dispositivo se conectar à', 'alimentação”'])}
  ${anel(60, 1031, 1050, 237, 66)}${estado}`, 'ip-atras');
export const escolherBancos = () => editor(351, automacao([], { comFiltro: false }));
export const porFiltro = (ids) => editor(351, automacao(ids, { alvo: 'filtro' }));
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
