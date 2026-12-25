// As telas do Safari do iPhone (iOS 27) para pôr o Varde na tela inicial, nas
// medidas dos prints reais, 1170 × 2532 px. As peças vêm de iphone.js. As pessoas
// da janela de compartilhar são inventadas: aqui não entra contato de ninguém.
import { html, seguro } from '../ui/dom.js';
import { logo } from '../ui/marca.js';
import { tr, em, tx, cx, anel, tela, estado, letras } from './iphone.js';

const SITE = 'app.vard-app.workers.dev';
/** Um traço no quadro de 24, com o centro em (x, y) e `t` px de lado. */
const sv = (x, y, t, d, p = 1.7) => em(x - t / 2, y - t / 2, seguro(`<svg class="ip-svg" width="${t}" height="${t}" viewBox="0 0 24 24" style="stroke-width:${p}">${d}</svg>`));
const cheio = 'fill="var(--ip-texto)" stroke="none"';
const D = {
  siri: '<circle cx="12" cy="12" r="8.500"/><path d="M4 13.500c2.500-3 5.200-3 8-1.200s5.500 1.700 8-1.200"/>',
  traduzir: `<path d="M9.500 15H7l-2.500 2.500V15H3.500A1.500 1.500 0 0 1 2 13.500v-8A1.500 1.500 0 0 1 3.500 4h8A1.500 1.500 0 0 1 13 5.500V7M5 12l2.500-5.500L9.500 11"/><rect ${cheio} x="10.500" y="8.500" width="12.500" height="10.500" rx="2"/><path ${cheio} d="m18 18 3 4v-4Z"/><path stroke="var(--ip-folhaios)" stroke-width="1.200" d="M14 11.500h5.500M16.800 10.300v1.200M18.300 11.500c-.7 2.300-2.200 3.800-4 4.700M15 11.500c.7 2.300 2.200 3.800 4 4.700"/>`,
  compartilhar: '<path d="M8.500 8.500H7A1.800 1.800 0 0 0 5.200 10.300v9A1.800 1.800 0 0 0 7 21.100h10a1.800 1.800 0 0 0 1.800-1.800v-9A1.800 1.800 0 0 0 17 8.500h-1.500M12 14.500V2.800M8.800 6 12 2.800 15.200 6"/>',
  favorito: '<path d="M6.500 4.300A1.500 1.500 0 0 1 8 2.800h8a1.500 1.500 0 0 1 1.500 1.500v16.500L12 15.800l-5.500 5Z"/>',
  livro: '<path d="M12 6c-2.200-1.900-5.500-2.300-9-1.600v14c3.500-.7 6.800-.3 9 1.600 2.200-1.900 5.500-2.300 9-1.600v-14C17.500 3.700 14.200 4.100 12 6ZM12 6v14"/>',
  buscarPagina: '<path d="M18.500 11V4.500A1.500 1.500 0 0 0 17 3H7a1.500 1.500 0 0 0-1.500 1.500v15A1.500 1.500 0 0 0 7 21h5M8.700 7.200h6.500M8.700 10.700h4"/><circle cx="16" cy="16" r="3"/><path d="m18.300 18.300 2.900 2.900"/>',
  zoom: '<circle cx="10.500" cy="10.500" r="7"/><path d="m15.700 15.700 5.300 5.300M10.500 7.500v6M7.500 10.500h6"/>',
  avisar: '<path d="M4.500 17.500c1.700-1.800 2-3.500 2-7a5.500 5.500 0 0 1 11 0c0 3.500.3 5.200 2 7ZM10 20.500a2.200 2.200 0 0 0 4 0"/>',
  ocultar: `<path d="M1.500 12C4 7.800 7.700 5.700 12 5.700S20 7.800 22.500 12C20 16.200 16.300 18.300 12 18.300S4 16.200 1.500 12Z"/><circle ${cheio} cx="12" cy="12" r="3.600"/><path d="m4 3.500 16.500 17"/>`,
  somar: '<rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M12 8v8M8 12h8"/>',
  copiar: '<path d="M9.500 6V4.300A1.500 1.500 0 0 1 11 2.800h4.500l4 4v7.500a1.500 1.500 0 0 1-1.500 1.500h-2.500M15.300 3v4h4"/><path d="M4.500 8.300A1.500 1.500 0 0 1 6 6.800h4.500l4 4v8.700A1.500 1.500 0 0 1 13 21H6a1.500 1.500 0 0 1-1.500-1.500ZM10.300 7v4h4"/>',
  oculos: '<circle cx="6.300" cy="12" r="4"/><circle cx="17.700" cy="12" r="4"/><path d="M10.300 11.200c1-.8 2.400-.8 3.400 0M2.300 11.500H.8M21.700 11.500h1.500"/>',
  abaixo: '<path d="m5 9 7 6.500L19 9"/>',
  acima: '<path d="m5 15 7-6.500 7 6.500"/>',
  estrela: '<path d="m12 2.800 2.800 6.500 7 .6-5.300 4.600 1.600 6.900L12 17.700l-6.100 3.700 1.600-6.900-5.300-4.600 7-.6Z"/>',
  nota: `<rect x="2.800" y="4" width="18.400" height="16" rx="2.500"/><path ${cheio} d="M2.800 8V6.500A2.500 2.500 0 0 1 5.300 4h13.400a2.500 2.500 0 0 1 2.500 2.500V8Z"/><path d="M7 17c1-3 2-5 2.700-5s-.7 4.500.3 4.500 1.700-4.500 2.700-4.500-.7 4.500.3 4.500 1.500-1.700 2-1.700.5 1.200 2 1.200"/>`,
  marcar: `<circle cx="12" cy="12" r="9"/><path ${cheio} d="m12 6 4 10h-8Z"/>`,
  pessoa: '<circle cx="12" cy="9" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>',
  recarregar: '<path d="M18.500 8A8 8 0 1 0 20 13M18.700 3.500V8.300H14"/>',
  abas: '<rect x="3" y="3" width="13" height="13" rx="3"/><path fill="var(--ip-folhaios)" d="M11 8h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Z"/>',
  xis: '<path d="m5.500 5.500 13 13M18.500 5.500l-13 13"/>',
};

/** A Carteira do Varde aberta no Safari, com lugar para a barra embaixo. */
const pagina = () => html`${cx(0, 0, 1170, 141, 0, 'folhaios')}${cx(48, 189, 120, 120, 999, 'vlinha')}${sv(108, 249, 60, D.pessoa)}${tx('Olá!', 217, 250, { t: 52, p: 500 })}
  ${tx('Carteira', 48, 430, { t: 104, p: 600 })}${cx(48, 540, 1074, 410, 74, 'vlinha')}${tx('Você tem hoje', 108, 624, { t: 42, cor: 'fraco' })}${tx('R$ 1.250,00', 108, 732, { t: 120, p: 600 })}${tx('Livre para gastar', 108, 872, { t: 42, cor: 'fraco' })}
  ${[[48, 986], [603, 986], [48, 1388], [603, 1388], [48, 1790], [603, 1790]].map(([a, b]) => html`${cx(a, b, 519, 366, 74, 'vlinha')}${cx(a + 48, b + 50, 98, 98, 999, 'vfio')}${cx(a + 48, b + 180, 170, 34, 12, 'vfio')}${cx(a + 48, b + 254, 290, 46, 14, 'vfio')}`)}
  ${cx(0, 2238, 1170, 294, 0, 'pagina')}`;
const barra = html`${cx(101, 2285, 146, 146, 999, 'folhaios', 'ip-vidro')}${sv(172, 2358, 72, '<path d="m15 4-8 8 8 8"/>', 1.9)}
  ${cx(268, 2285, 632, 146, 999, 'folhaios', 'ip-vidro')}${sv(344, 2358, 56, '<path d="M2 5h20M2 12h20M2 19h12"/>', 2.1)}${tx(SITE.slice(-17), 595, 2358, { t: 42, meio: true })}${sv(834, 2358, 58, D.recarregar, 1.9)}
  ${cx(923, 2285, 146, 146, 999, 'folhaios', 'ip-vidro')}${sv(996, 2358, 82, D.abas, 1.6)}`;
const safari = (conteudo) => tela(html`${pagina()}${conteudo}${estado}`, 'ip-vard-app ip-safari');

export const barraDoSafari = () => safari(html`${barra}${anel(284, 2298, 120, 120)}`);

const item = (y, d, nome, y2) => html`${sv(371, y2 ? (y + y2) / 2 : y, 62, D[d])}${tx(nome[0], 446, y)}${y2 ? tx(nome[1], 446, y2) : ''}`;
const risco = (y, x = 324, w = 606) => cx(x, y, w, 3, 0, 'fio');
export const menuDoSafari = () => safari(html`<div class="ip-cx ip-vidro ip-janela ip-janela--menu" style="left:252px;top:873px;width:750px;height:1560px;border-radius:120px"><div style="left:-252px;top:-873px">
  ${item(968, 'siri', ['Pedir à Siri'])}${item(1094, 'traduzir', ['Traduzir para Inglês'])}${risco(1187)}
  ${item(1283, 'compartilhar', ['Compartilhar'])}${item(1409, 'favorito', ['Adicionar a Favoritos'])}${item(1535, 'livro', ['Adicionar', 'Favorito a…'], 1595)}${risco(1688)}
  ${item(1784, 'buscarPagina', ['Buscar na Página'])}${item(1910, 'zoom', ['Zoom da Página'])}${item(2036, 'avisar', ['Me Avisar'])}${item(2162, 'ocultar', ['Ocultar Itens', 'que Distraem'], 2222)}${risco(2315)}
  ${item(2411, 'somar', ['Descrever Extensão'])}</div></div>${cx(984, 974, 8, 816, 9, 'fraco')}${anel(300, 1226, 654, 114, 40)}`);

// ---------- A janela de compartilhar ----------

const APPS = [
  ['AirDrop', '<rect width="60" height="60" rx="14" fill="#3478F6"/><g fill="#fff"><path opacity=".35" d="M14 49a24 24 0 1 1 32 0L30 30Z"/><path opacity=".5" d="M19 43a17 17 0 1 1 22 0L30 30Z"/><circle cx="30" cy="30" r="6"/></g>'],
  ['Mensagens', '<rect width="60" height="60" rx="14" fill="#65D25C"/><path fill="#fff" d="M30 11c12 0 22 7.500 22 17.500S42 46 30 46c-2.600 0-5-.3-7.300-1-2.400 2.600-6 4-10 4 1.700-1.700 2.700-4 2.700-6.800C10.700 39 8 34 8 28.500 8 18.500 18 11 30 11Z"/>'],
  ['E-mail', '<rect width="60" height="60" rx="14" fill="#3B8AF7"/><rect x="8" y="15" width="44" height="30" rx="4" fill="#fff"/><path fill="none" stroke="#9CC3F5" stroke-width="2.500" stroke-linejoin="round" d="m9 17 17.500 15.500a5 5 0 0 0 7 0L51 17"/>'],
  ['Notas', '<rect width="60" height="60" rx="14" fill="#fff"/><path fill="#F8D347" d="M14 0h32a14 14 0 0 1 14 14v.5H0V14A14 14 0 0 1 14 0Z"/><path stroke="#B9B9BE" stroke-width="1.300" d="M8 30h44M8 45h44"/>'],
];
const PESSOAS = [['Ana', '#E9B79A'], ['Família', '#A9C4DD'], ['João', '#C3B4DC'], ['Trabalho', '#A8CDB4']];
const linhas = (nomes, x, y) => nomes.map((n, i) => tx(n, x, y + i * 48, { t: 37, meio: true }));
/** Pessoas, apps e ações, com o centro das colunas em `x` e o alto das pessoas em `y`. */
const colunas = (x, y, aberto) => html`${PESSOAS.map(([n, cor], i) => html`<div class="ip-cx" style="left:${x[i] - 99}px;top:${y}px;width:198px;height:198px;border-radius:50%;background:${cor}"></div>${em(x[i] - 60, y + 36, seguro('<svg width="120" height="120" viewBox="0 0 24 24" fill="#fff" opacity=".85"><circle cx="12" cy="8.500" r="4.500"/><path d="M3 22c.8-5 4.300-7.500 9-7.500s8.200 2.500 9 7.500Z"/></svg>'))}${tx(n, x[i], y + 237, { t: 37, meio: true })}`)}
  ${risco(y + 406, x[0] - 99, x[3] - x[0] + 198)}
  ${APPS.map(([n, d], i) => html`${em(x[i] - 97, y + 457, seguro(`<svg class="ip-appicone" width="195" height="195" viewBox="0 0 60 60">${d}</svg>`))}${tx(n, x[i], y + 697, { t: 37, meio: true })}`)}
  ${risco(y + 769, x[0] - 99, x[3] - x[0] + 198)}
  ${[['copiar', ['Copiar']], ['favorito', ['Adicionar', 'a Favoritos']], ['oculos', ['Adicionar à', 'Lista de', 'Leitura']], [aberto ? 'acima' : 'abaixo', [aberto ? 'Ver Menos' : 'Ver Mais']]].map(([d, n], i) => html`${cx(x[i] - 99, y + 819, 198, 198, 999, 'bolha')}${sv(x[i], y + 918, i === 2 ? 132 : 104, D[d], 1.5)}${linhas(n, x[i], y + 1057)}`)}`;
const cabeca = (x, y) => html`${cx(x, y, 192, 192, 46, 'branco', 'ip-cartaz')}<div class="ip-cx ip-marcav" style="left:${x + 48}px;top:${y + 48}px;width:96px;height:96px">${logo(58)}</div>
  ${tx('Varde', x + 239, y + 28, { t: 46, p: 600 })}${tx(SITE, x + 239, y + 88, { t: 45, cor: 'fraco' })}${cx(x + 238, y + 148, 272, 106, 999, 'folhaios', 'ip-vidro')}${tx('Opções', x + 274, y + 204, { t: 47 })}${sv(x + 470, y + 202, 44, '<path d="m8 4 8 8-8 8"/>', 2.4)}`;

export const compartilhar = () => safari(html`<div class="ip-veu ip-veu--leve"></div>${cx(27, 856, 1116, 1650, 130, 'folhaios', 'ip-vidro ip-sombra')}${cabeca(103, 932)}${risco(1236, 103, 964)}
  ${colunas([201, 457, 714, 970], 1283, false)}${anel(871, 2102, 198, 198)}`);
export const verMais = () => safari(html`<div class="ip-veu ip-veu--leve"></div>${cx(0, 142, 1170, 2600, 130, 'folhaalta')}
  ${colunas([185, 451, 717, 983], 375, true)}${cx(0, 142, 1170, 391, 130, 'folhaalta', 'ip-cabeca')}${cabeca(86, 229)}${cx(989, 191, 134, 134, 999, 'folhaios', 'ip-vidro')}${sv(1056, 258, 66, D.xis, 1.8)}
  ${cx(48, 1628, 1074, 754, 74, 'bolha')}${[['livro', 'Adicionar Favorito a…'], ['estrela', 'Preferidos'], ['nota', 'Adicionar à Nota Rápida'], ['buscarPagina', 'Buscar na Página'], ['somar', 'Adicionar à Tela de Início']].map(([d, n], i) => html`${sv(156, 1704 + i * 151, 72, D[d], 1.5)}${tx(n, 229, 1704 + i * 151)}${i < 4 ? risco(1776 + i * 151, 228, 834) : ''}`)}
  ${cx(48, 2442, 1074, 300, 74, 'bolha')}${sv(156, 2517, 72, D.marcar, 1.5)}${tx('Marcação', 229, 2517)}${anel(60, 2242, 1050, 132, 50)}`);

/** O nome já vem escrito: é só tocar no botão azul. */
export const adicionar = () => safari(html`<div class="ip-veu"></div>${cx(0, 141, 1170, 2600, 130, 'grupo')}
  ${cx(47, 189, 134, 134, 999, 'folhaios', 'ip-vidro')}${sv(114, 256, 66, D.xis, 1.8)}${tx('Adicionar à Tela de I…', 218, 257, { p: 600, t: 50 })}${cx(798, 188, 326, 135, 999, 'azul')}${tx('Adicionar', 961, 257, { p: 600, meio: true, cor: 'branco' })}
  ${cx(0, 405, 1170, 288, 0, 'linha')}<div class="ip-cx ip-marcav ip-marcav--app" style="left:46px;top:460px;width:179px;height:179px">${logo(100)}</div>${tx('Varde', 272, 473)}${cx(404, 438, 6, 68, 3, 'azul', 'ip-cursor')}
  ${cx(1075, 448, 50, 50, 999, 'x', 'ip-info', tr('xis', 'branco', 'zoom:.7'))}${risco(537, 271, 899)}${tx(`https://${SITE}/a…`, 272, 619, { cor: 'morto' })}
  ${cx(0, 801, 1170, 154, 0, 'linha')}${tx('Abrir como app web', 49, 880)}${cx(933, 836, 189, 84, 999, 'verdeq2')}${cx(1005, 842, 111, 72, 999, 'branco')}
  ${tx('Um ícone será adicionado à Tela de Início para acessar', 49, 1002, { t: 39, cor: 'fraco' })}${tx('este site rapidamente.', 49, 1050, { t: 39, cor: 'fraco' })}
  ${cx(0, 1548, 1170, 1100, 78, 'teclado')}${tx('“Varde”', 195, 1623, { meio: true, cor: 'fraco' })}${cx(388, 1590, 3, 66, 0, 'fio')}${cx(778, 1590, 3, 66, 0, 'fio')}${letras(true)}${cx(308, 2190, 553, 129, 26, 'tecla')}${cx(882, 2190, 267, 129, 26, 'azul')}${em(988, 2228, tr('certo', 'branco'))}${em(1012, 2364, tr('mictec', 'texto'))}
  ${anel(798, 188, 326, 135)}`);

/** A tela inicial, com o Varde junto dos outros apps. */
export const naTelaInicial = () => tela(html`${Array.from({ length: 20 }, (_, i) => [84 + (i % 4) * 269, 260 + Math.floor(i / 4) * 330, i]).map(([x, y, i]) => (i === 6
  ? html`<div class="ip-cx ip-marcav ip-marcav--app ip-chegouapp" style="left:${x}px;top:${y}px;width:195px;height:195px">${logo(108)}</div>${tx('Varde', x + 97, y + 236, { t: 37, p: 500, cor: 'branco', meio: true })}`
  : html`<div class="ip-cx ip-outroapp" style="left:${x}px;top:${y}px;width:195px;height:195px"></div><div class="ip-cx ip-outroapp" style="left:${x + 32}px;top:${y + 224}px;width:131px;height:24px;border-radius:12px"></div>`))}${estado}`, 'ip-bloqueio');
