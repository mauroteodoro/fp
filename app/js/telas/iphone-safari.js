// As telas do Safari do iPhone (iOS 27) para pôr o Vard na tela inicial, nas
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
  pessoa: '<circle cx="12" cy="9" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>',
  recarregar: '<path d="M18.500 8A8 8 0 1 0 20 13M18.700 3.500V8.300H14"/>',
  abas: '<rect x="3" y="3" width="13" height="13" rx="3"/><path fill="var(--ip-folhaios)" d="M11 8h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Z"/>',
  xis: '<path d="m5.500 5.500 13 13M18.500 5.500l-13 13"/>',
};

/** A Carteira do Vard aberta no Safari, com lugar para a barra embaixo. */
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
export const menuDoSafari = () => safari(html`<div class="ip-cx ip-vidro ip-janela ip-janela--menu ip-cinza" style="left:252px;top:873px;width:750px;height:1560px;border-radius:120px"><div style="left:-252px;top:-873px">
  ${item(968, 'siri', ['Pedir à Siri'])}${item(1094, 'traduzir', ['Traduzir Site…'])}${risco(1187)}
  ${item(1283, 'compartilhar', ['Compartilhar'])}${item(1409, 'favorito', ['Adicionar a Favoritos'])}${item(1535, 'livro', ['Adicionar', 'Favorito a…'], 1595)}${risco(1688)}
  ${item(1784, 'buscarPagina', ['Buscar na Página'])}${item(1910, 'zoom', ['Zoom da Página'])}${item(2036, 'avisar', ['Me Avisar'])}${item(2162, 'ocultar', ['Ocultar Itens', 'que Distraem'], 2222)}${risco(2315)}
  ${item(2411, 'somar', ['Descrever Extensão'])}</div></div>${cx(984, 974, 8, 816, 9, 'fraco')}${anel(300, 1226, 654, 114, 40)}`);

// ---------- A janela de compartilhar ----------

const grad = (id, de, ate) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${de}"/><stop offset="1" stop-color="${ate}"/></linearGradient></defs><rect width="60" height="60" rx="14" fill="url(#${id})"/>`;
const APPS = [
  // o do iOS: discos em camadas, abertos embaixo, em volta de um ponto branco
  ['AirDrop', '<rect width="60" height="60" rx="14" fill="#007AFF"/><path fill="#fff" opacity=".34" d="M17.9 49.800A23.700 23.700 0 1 1 42.100 49.800L30 29.400Z"/><path fill="#fff" opacity=".55" d="M22.600 41.900A14.500 14.500 0 1 1 37.400 41.900L30 29.400Z"/><circle cx="30" cy="29.400" r="5.800" fill="#fff"/>'],
  ['Mensagens', `${grad('ip-ms', '#5CF777', '#12BD2A')}<path fill="#fff" d="M30 12c12.200 0 22 7.600 22 17s-9.800 17-22 17c-2.400 0-4.800-.3-7-.9-2.500 2.400-6 3.800-9.800 3.900 2-1.800 3.200-4.200 3.200-6.800C11.400 39.100 8 34.300 8 29c0-9.400 9.800-17 22-17Z"/>`],
  ['E-mail', `${grad('ip-em', '#1CB8FB', '#1E6CF2')}<rect x="8" y="16" width="44" height="29" rx="4.500" fill="#fff"/><path fill="none" stroke="#3C97F4" stroke-width="2" stroke-linejoin="round" d="m9 18 17.800 15.200a5 5 0 0 0 6.400 0L51 18M9.500 43.500 24 31M50.500 43.500 36 31"/>`],
  ['Notas', '<rect width="60" height="60" rx="14" fill="#fff"/><path fill="#FDD33B" d="M14 0h32a14 14 0 0 1 14 14v1H0v-1A14 14 0 0 1 14 0Z"/><path stroke="#C7C7CC" stroke-width="1.600" stroke-dasharray=".1 3.700" stroke-linecap="round" d="M4 19.500h52"/><path stroke="#BDBDC2" stroke-width="1.200" d="M9 31h42M9 43h42"/>'],
  ['Lembretes', '<rect width="60" height="60" rx="14" fill="#fff"/><g fill="#1E88FF"><circle cx="14" cy="17" r="5"/><circle cx="14" cy="31" r="5" fill="#FF453A"/><circle cx="14" cy="45" r="5" fill="#FF9F0A"/></g><path stroke="#C7C7CC" stroke-width="2.200" d="M24 17h28M24 31h28M24 45h28"/>'],
];
const PESSOAS = [
  [['Sofy'], { fundo: '#F6D5DC', pele: '#EEC1A2', cabelo: '#4A2B1D', roupa: '#C9456D', menina: true }],
  [['Apollo'], { fundo: '#CFE0F2', pele: '#E6B08C', cabelo: '#6B4423', roupa: '#24508F' }],
  [['Ju'], { fundo: '#D7E8D2', pele: '#8D5A3B', cabelo: '#17100C', roupa: '#F4F4F2' }],
  [['Voleizera'], { bola: true }],
  [['Carla', '(Trabalho)'], { fundo: '#E9E2D4', pele: '#D99F7B', cabelo: '#2E1D14', roupa: '#3F6B57', menina: true }],
];
const gente = ({ fundo, pele, cabelo, roupa, menina }) => `<rect width="40" height="40" fill="${fundo}"/>${menina ? `<path d="M10.500 31C9 16 12 7.500 20 7.500S31 16 29.500 31Z" fill="${cabelo}"/>` : ''}<path d="M7 42c0-10 6-14 13-14s13 4 13 14z" fill="${roupa}"/><path d="M17 23h6v6a3 3 0 0 1-6 0z" fill="${pele}"/><ellipse cx="20" cy="18.500" rx="6.500" ry="8" fill="${pele}"/><path d="${menina ? 'M13.200 19c-.8-7.500 2.300-10.500 6.800-10.500s7.600 3 6.800 10.500c-1.500-1.800-2.300-4.300-2.800-6-2.500 3-7 4.500-10.800 6Z' : 'M13.300 17c-.8-6.500 2.500-9 6.700-9s7.500 2.500 6.700 9c-.8-2.500-1.500-3.800-2.700-4.700-2.500 1-6.5 1.200-9 .4-.9 1-1.400 2.3-1.700 4.300Z'}" fill="${cabelo}"/><circle cx="17.400" cy="18.800" r=".9" fill="#2A1B14"/><circle cx="22.600" cy="18.800" r=".9" fill="#2A1B14"/><path d="M17.500 22.200q2.500 2 5 0" fill="none" stroke="#7A3E30" stroke-width=".8" stroke-linecap="round"/>`;
/* a bola de vôlei azul e amarela, como as de jogo: três gomos girando em volta do meio */
const BOLA = `<rect width="40" height="40" fill="#E9E5DC"/><g transform="translate(20 20)"><circle r="16" fill="#FFD21F"/>${[0, 120, 240].map((g) => `<g transform="rotate(${g})"><path d="M0 0C-1-7 3-13 10-12.500A16 16 0 0 1 15.600-3.500C10-7 3-6 0 0Z" fill="#1546A0"/><path d="M1.500-1.500C4-6 9-7 14-5M-.5-2.500C0-7 3-10.500 8-11" fill="none" stroke="#fff" stroke-width=".5"/></g>`).join('')}<circle r="16" fill="none" stroke="#0E2F6E" stroke-opacity=".35" stroke-width=".6"/></g>`;
const rosto = (p, i) => `<svg width="198" height="198" viewBox="0 0 40 40"><defs><clipPath id="ip-c${i}"><circle cx="20" cy="20" r="20"/></clipPath></defs><g clip-path="url(#ip-c${i})">${p.bola ? BOLA : gente(p)}</g></svg>`;
const ZAP = '<svg width="66" height="66" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#25D366"/><path fill="none" stroke="#fff" stroke-width="1.500" d="M5 19l1.200-3.500a7.500 7.500 0 1 1 2.700 2.600Z"/><path fill="#fff" d="M9.300 8.300c.3-.5 1-.5 1.200 0l.6 1.500-.6.9c.6 1.300 1.600 2.200 2.900 2.800l.7-.8 1.600.7c.1 1-.7 1.900-1.700 1.900-2.800 0-5.800-3-5.800-5.400 0-.7.4-1.300 1.100-1.600Z"/></svg>';
const linhas = (nomes, x, y) => nomes.map((n, i) => tx(n, x, y + i * 48, { t: 37, meio: true }));
/** Pessoas, apps e ações, com o centro das colunas em `x` e o alto das pessoas em `y`. */
const colunas = (x, y, aberto) => html`${PESSOAS.map(([nomes, quem], i) => { const cx0 = i < 4 ? x[i] : x[3] + (x[3] - x[2]); return html`${em(cx0 - 99, y, seguro(rosto(quem, i)))}${em(cx0 + 34, y + 134, seguro(ZAP))}${linhas(nomes, cx0, y + 237)}`; })}
  ${risco(y + 406, x[0] - 99, x[3] - x[0] + 198)}
  ${APPS.map(([n, d], i) => { const cx0 = i < 4 ? x[i] : x[3] + (x[3] - x[2]); return html`${em(cx0 - 97, y + 457, seguro(`<svg class="ip-appicone" width="195" height="195" viewBox="0 0 60 60">${d}</svg>`))}${tx(n, cx0, y + 697, { t: 37, meio: true })}`; })}
  ${risco(y + 769, x[0] - 99, x[3] - x[0] + 198)}
  ${[['copiar', ['Copiar']], ['favorito', ['Adicionar', 'a Favoritos']], ['oculos', ['Adicionar à', 'Lista de', 'Leitura']], [aberto ? 'acima' : 'abaixo', [aberto ? 'Ver Menos' : 'Ver Mais']]].map(([d, n], i) => html`${cx(x[i] - 99, y + 819, 198, 198, 999, 'bolha')}${sv(x[i], y + 918, i === 2 ? 132 : 104, D[d], 1.5)}${linhas(n, x[i], y + 1057)}`)}`;
const cabeca = (x, y) => html`${cx(x, y, 192, 192, 46, 'branco', 'ip-cartaz')}<div class="ip-cx ip-marcav" style="left:${x + 48}px;top:${y + 48}px;width:96px;height:96px">${logo(58)}</div>
  ${tx('Vard', x + 239, y + 28, { t: 46, p: 600 })}${tx(SITE, x + 239, y + 88, { t: 45, cor: 'fraco' })}${cx(x + 238, y + 148, 272, 106, 999, 'folhaios', 'ip-vidro')}${tx('Opções', x + 274, y + 204, { t: 47 })}${sv(x + 470, y + 202, 44, '<path d="m8 4 8 8-8 8"/>', 2.4)}`;

export const compartilhar = () => safari(html`<div class="ip-veu ip-veu--leve"></div><div class="ip-cinza">${cx(27, 856, 1116, 1650, 130, 'folhaios', 'ip-vidro ip-sombra ip-corta', html`<div style="position:absolute;left:-27px;top:-856px">${cabeca(103, 932)}${risco(1236, 103, 964)}
  ${colunas([201, 457, 714, 970], 1283, false)}</div>`)}</div>${anel(871, 2102, 198, 198)}`);
export const verMais = () => safari(html`<div class="ip-veu ip-veu--leve"></div><div class="ip-noite">${cx(0, 142, 1170, 2600, 130, 'folhaalta')}
  ${colunas([185, 451, 717, 983], 494, true)}${cx(0, 142, 1170, 391, 130, 'folhaalta', 'ip-cabeca')}${cabeca(86, 229)}${cx(989, 191, 134, 134, 999, 'folhaios', 'ip-vidro')}${sv(1056, 258, 66, D.xis, 1.8)}
  ${cx(48, 1747, 1074, 754, 74, 'bolha')}${[['livro', 'Adicionar Favorito a…'], ['estrela', 'Preferidos'], ['nota', 'Adicionar à Nota Rápida'], ['buscarPagina', 'Buscar na Página'], ['somar', 'Adicionar à Tela de Início']].map(([d, n], i) => html`${sv(156, 1823 + i * 151, 72, D[d], 1.5)}${tx(n, 229, 1823 + i * 151)}${i < 4 ? risco(1895 + i * 151, 228, 834) : ''}`)}</div>${anel(60, 2361, 1050, 132, 50)}`);

/** O nome já vem escrito: é só tocar no botão azul. */
export const adicionar = () => safari(html`<div class="ip-veu"></div><div class="ip-noite">${cx(0, 141, 1170, 2600, 130, 'grupo')}
  ${cx(47, 189, 134, 134, 999, 'folhaios', 'ip-vidro')}${sv(114, 256, 66, D.xis, 1.8)}${tx('Adicionar à Tela de I…', 218, 257, { p: 600, t: 50 })}${cx(798, 188, 326, 135, 999, 'azul')}${tx('Adicionar', 961, 257, { p: 600, meio: true, cor: 'branco' })}
  ${cx(0, 405, 1170, 288, 0, 'linha')}<div class="ip-cx ip-marcav ip-marcav--app" style="left:46px;top:460px;width:179px;height:179px">${logo(100)}</div>${tx('Vard', 272, 473)}${cx(404, 438, 6, 68, 3, 'azul', 'ip-cursor')}
  ${cx(1075, 448, 50, 50, 999, 'x', 'ip-info', tr('xis', 'branco', 'zoom:.7'))}${risco(537, 271, 899)}${tx(`https://${SITE}/a…`, 272, 619, { cor: 'morto' })}
  ${cx(0, 801, 1170, 154, 0, 'linha')}${tx('Abrir como app web', 49, 880)}${cx(933, 836, 189, 84, 999, 'verdeq2')}${cx(1005, 842, 111, 72, 999, 'branco')}
  ${tx('Um ícone será adicionado à Tela de Início para acessar', 49, 1002, { t: 39, cor: 'fraco' })}${tx('este site rapidamente.', 49, 1050, { t: 39, cor: 'fraco' })}
  ${cx(0, 1548, 1170, 1100, 78, 'teclado')}${tx('“Vard”', 195, 1623, { meio: true, cor: 'fraco' })}${cx(388, 1590, 3, 66, 0, 'fio')}${cx(778, 1590, 3, 66, 0, 'fio')}${letras(true)}${cx(308, 2190, 553, 129, 26, 'tecla')}${cx(882, 2190, 267, 129, 26, 'azul')}${em(988, 2228, tr('certo', 'branco'))}${em(1012, 2364, tr('mictec', 'texto'))}
</div>${anel(798, 188, 326, 135)}`);

/** A tela inicial, com o Vard junto dos outros apps. */
export const naTelaInicial = () => tela(html`${Array.from({ length: 20 }, (_, i) => [84 + (i % 4) * 269, 260 + Math.floor(i / 4) * 330, i]).map(([x, y, i]) => (i === 6
  ? html`<div class="ip-cx ip-marcav ip-marcav--app ip-chegouapp" style="left:${x}px;top:${y}px;width:195px;height:195px">${logo(108)}</div>${tx('Vard', x + 97, y + 236, { t: 37, p: 500, cor: 'branco', meio: true })}`
  : html`<div class="ip-cx ip-outroapp" style="left:${x}px;top:${y}px;width:195px;height:195px"></div><div class="ip-cx ip-outroapp" style="left:${x + 32}px;top:${y + 224}px;width:131px;height:24px;border-radius:12px"></div>`))}${estado}`, 'ip-bloqueio');
