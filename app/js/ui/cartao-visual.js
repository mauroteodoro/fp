// O desenho de cada cartão, copiado do cartão de verdade de cada banco (fotos
// de 22/dez/2026). O número não aparece: só os 4 últimos dígitos. Bancos sem
// desenho próprio usam o genérico, na cor escolhida. Estilo em estilo/cartoes.css.
import { html, seguro } from './dom.js';
import { bancoValido } from './selo.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { corDoBanco } from '../motor/cartoes.js';

/** Bancos com desenho próprio. Todos saem deitados, também os que o banco imprime em pé. */
export const MODELOS = Object.fromEntries(['itau', 'mp', 'pagbank', 'inter', 'revolut', 'caixa', 'bradesco', 'santander', 'nubank', 'original', 'picpay', 'c6', 'next', 'btg', 'pan', 'neon', 'agibank', 'bmg', 'xp', 'rico', 'bb', 'sicoob', 'sicredi', 'banrisul', 'digio'].map((b) => [b, 'deitado']));
/**
 * Aparências de cada banco: [id, nome, detalhes]. Só entram cartões que existem
 * (conferidos em 22/dez/2026); a primeira é o padrão ('' no cartão gravado).
 * Ordem (pedido do Mauro): os comuns, depois os PJ, e os de alta renda sempre no fim.
 * Detalhes: `bandeira` (sugerida); `arte` (o cartão redesenhado em vetor, em
 * assets/cartoes/arte/<banco>-<arte>.svg, gerado por tools/gerar-cartoes.py) e, nela, `claro` (letra
 * escura), `dono` (o cartão traz o nome impresso) e `pos` (onde vão os dígitos).
 */
const arte = (desenho, bandeira, extra) => ({ arte: desenho, bandeira, ...extra });
export const ESTILOS = {
  itau: [['', 'Platinum', { nivel: 'Platinum' }],
    ['uniclass', 'Uniclass Platinum', arte('uniclass', 'master')],
    ['empresas', 'Empresas', arte('empresas', 'master')],
    ['personnalite', 'Personnalité Signature', arte('signature', 'visa', { dono: true })],
    ['black', 'Personnalité Black', arte('black', 'master')]],
  mp: [['', 'Mercado Pago']],
  pagbank: [['', 'PagBank']],
  revolut: [['', 'Standard roxo']],
  caixa: [['', 'Azul']],
  inter: [['', 'Gold', arte('gold', 'master')],
    ['platinum', 'Platinum', arte('platinum', 'master')],
    ['empresas', 'Empresas', arte('empresas', 'master', { claro: true })],
    ['prime', 'Prime', arte('prime', 'master', { pos: 'recuo' })]],
  bradesco: [['', 'Neo Visa Platinum', arte('neo', 'visa')],
    ['elomais', 'Elo Mais', arte('elomais', 'elo')],
    ['elografite', 'Elo Grafite', arte('elografite', 'elo')],
    ['platinum', 'Visa Platinum', arte('platinum', 'visa')],
    ['amexgreen', 'Amex Green', arte('amexgreen', 'amex', { claro: true })],
    ['amexgold', 'Amex Gold', arte('amexgold', 'amex', { claro: true })],
    ['signature', 'Visa Signature', arte('signature', 'visa')],
    ['infinite', 'Visa Infinite', arte('infinite', 'visa')]],
  nubank: [['', 'Roxinho', arte('roxinho', 'master', { dono: true })],
    ['empresas', 'Empresas', arte('empresas', 'master', { claro: true, dono: true })],
    ['ultravioleta', 'Ultravioleta', arte('ultravioleta', 'master', { dono: true })]],
  picpay: [['', 'Card', arte('card', 'master')],
    ['platinum', 'Platinum', arte('platinum', 'master', { claro: true })],
    ['empresas', 'Empresas', arte('empresas', 'master')],
    ['black', 'Black', arte('black', 'master')]],
  original: [['', 'Verde', arte('verde', 'master', { dono: true })],
    ['gold', 'Gold', arte('gold', 'master', { dono: true, claro: true })],
    ['platinum', 'Platinum', arte('platinum', 'master', { dono: true })]],
  c6: [['', 'Carbon', arte('carbon', 'master')]],
  next: [['', 'Visa', arte('visa', 'visa')]],
  btg: [['', 'Platinum', arte('platinum', 'master')],
    ['gold', 'Gold', arte('gold', 'master')],
    ['black', 'Black', arte('black', 'master')],
    ['ultrablue', 'Ultrablue', arte('ultrablue', 'master')]],
  pan: [['', 'Azul', arte('azul', 'master')],
    ['grafite', 'Grafite', arte('grafite', 'master')],
    ['estelar', 'Estelar Platinum', arte('estelar', 'master')]],
  neon: [['', 'Visa Gold', arte('gold', 'visa')],
    ['virtual', 'Virtual', arte('virtual', 'visa')]],
  agibank: [['', 'Azul', arte('azul', 'master')],
    ['consignado', 'Consignado', arte('consignado', 'master')]],
  bmg: [['', 'Elo Mais', arte('mais', 'elo')],
    ['consignado', 'Consignado', arte('consignado', 'elo')]],
  xp: [['', 'Visa', arte('visa', 'visa', { dono: true })],
    ['one', 'Infinite One', arte('one', 'visa', { dono: true, claro: true })]],
  rico: [['', 'Visa Infinite', arte('visa', 'visa')],
    ['virtual', 'Virtual', arte('virtual', 'visa')]],
  bb: [['', 'Ourocard Visa', arte('ourocard', 'visa', { claro: true })],
    ['gold', 'Ourocard Gold', arte('gold', 'visa', { claro: true })],
    ['platinum', 'Ourocard Platinum', arte('platinum', 'visa', { claro: true })],
    ['infinite', 'Ourocard Infinite', arte('infinite', 'visa', {})]],
  santander: [['', 'Free', arte('free', 'visa')],
    ['sx', 'SX', arte('sx', 'visa', { pos: 'recuo' })],
    ['elite', 'Elite', arte('elite', 'master', { dono: true })],
    ['unique', 'Unique Black', arte('unique', 'master', { dono: true })]],
  sicoob: [['', 'Clássico', arte('classico', 'master', {})],
    ['debito', 'Débito', arte('debito', 'master', {})],
    ['gold', 'Gold', arte('gold', 'master', {})],
    ['platinum', 'Platinum', arte('platinum', 'master', {})],
    ['merith', 'Merith Black', arte('merith', 'master', {})]],
  sicredi: [['', 'Internacional', arte('internacional', 'master', { dono: true })],
    ['gold', 'Gold', arte('gold', 'master', { dono: true })],
    ['platinum', 'Platinum', arte('platinum', 'visa', { dono: true })],
    ['black', 'Black', arte('black', 'master', { dono: true })]],
  banrisul: [['', 'Gold', arte('gold', 'master', { claro: true })],
    ['platinum', 'Platinum', arte('platinum', 'master', { claro: true })],
    ['black', 'Black', arte('black', 'master')]],
  digio: [['', 'Azul', arte('azul', 'visa')]],
};
export const estilosDoBanco = (banco) => ESTILOS[banco] || [['', 'Cor do banco']];
/** Bandeira de uma aparência: a do cartão real que ela copia, ou a do banco. */
export const bandeiraDoEstilo = (banco, tipo, estilo) => (tipo === 'credito' && estilosDoBanco(banco).find(([id]) => id === estilo)?.[2]?.bandeira) || bandeiraPadrao(banco, tipo);
const classeDoEstilo = (c, banco) => (c.estilo && estilosDoBanco(banco).some(([id]) => id === c.estilo) ? `cc-e cc-e--${c.estilo}` : '');

const detalhesDe = (banco, estilo) => (estilosDoBanco(banco).find(([id]) => id === (estilo || '')) || estilosDoBanco(banco)[0])[2] || {};

/** Nome do modelo escolhido ("Prime", "Gold"); '' se o banco só tem um. No débito, sem o nível do crédito. */
export const nomeDoModelo = (banco, estilo, tipo) => {
  const lista = estilosDoBanco(banco);
  if (lista.length < 2 || (tipo === 'debito' && detalhesDe(banco, estilo).nivel)) return '';
  return (lista.find(([id]) => id === (estilo || '')) || lista[0])[1];
};

export const bandeiraPadrao = (banco, tipo) => (['agibank', 'banrisul', 'btg', 'c6', 'inter', 'nubank', 'original', 'pan', 'picpay', 'sicoob', 'sicredi'].includes(banco) || (banco === 'itau' && tipo === 'debito') ? 'master' : banco in MODELOS ? 'visa' : 'master');

const ARTE = '../assets/cartoes';
const VISA = `<svg class="cc-visa" viewBox="0 8.2 24 7.6" role="img" aria-label="Visa"><path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"/></svg>`;
// o símbolo da Mastercard, igual em todos os cartões (os em vetor usam o mesmo) e sem
// o nome escrito: os cartões de verdade trazem só os dois círculos
const MASTER = '<svg class="cc-master" viewBox="0 0 39 24.8" role="img" aria-label="Mastercard"><circle cx="11.94" cy="12.4" r="12" fill="#eb001b"/><circle cx="27.06" cy="12.4" r="12" fill="#f79e1b"/><path d="M19.5 3.08A12 12 0 0 1 19.5 21.72A12 12 0 0 1 19.5 3.08Z" fill="#ff5f00"/></svg>';
// as marcas da Elo e da American Express, no lugar do nome digitado
const ELO = '<svg class="cc-elo" viewBox="44 66 1218 383" role="img" aria-label="Elo"><path fill-rule="evenodd" d="M44 222H136A190 192 0 0 1 506 296H212A118 120 0 0 0 425 326L482 380A190 192 0 0 1 134 296H44Z M212 222H428A118 120 0 0 0 212 222ZM555 66H639V367H781V446H630A75 75 0 0 1 555 371Z M1172 222H1262V296H1172A192 192 0 1 1 1172 222Z M1097 257A114 114 0 1 0 869 257A114 114 0 0 0 1097 257Z"/></svg>';
const AMEX = '<svg class="cc-amex" viewBox="0 0 24 24" role="img" aria-label="American Express"><path d="M16.015 14.378c0-.32-.135-.496-.344-.622-.21-.12-.464-.135-.81-.135h-1.543v2.82h.675v-1.027h.72c.24 0 .39.024.478.125.12.13.104.38.104.55v.35h.66v-.555c-.002-.25-.017-.376-.108-.516-.06-.08-.18-.18-.33-.234l.02-.008c.18-.072.48-.297.48-.747zm-.87.407l-.028-.002c-.09.053-.195.058-.33.058h-.81v-.63h.824c.12 0 .24 0 .33.05.098.048.156.147.15.255 0 .12-.045.215-.134.27zM20.297 15.837H19v.6h1.304c.676 0 1.05-.278 1.05-.884 0-.28-.066-.448-.187-.582-.153-.133-.392-.193-.73-.207l-.376-.015c-.104 0-.18 0-.255-.03-.09-.03-.15-.105-.15-.21 0-.09.017-.166.09-.21.083-.046.177-.066.272-.06h1.23v-.602h-1.35c-.704 0-.958.437-.958.84 0 .9.776.855 1.407.87.104 0 .18.015.225.06.046.03.082.106.082.18 0 .077-.035.15-.08.18-.06.053-.15.07-.277.07zM0 0v10.096L.81 8.22h1.75l.225.464V8.22h2.043l.45 1.02.437-1.013h6.502c.295 0 .56.057.756.236v-.23h1.787v.23c.307-.17.686-.23 1.12-.23h2.606l.24.466v-.466h1.918l.254.465v-.466h1.858v3.948H20.87l-.36-.6v.585h-2.353l-.256-.63h-.583l-.27.614h-1.213c-.48 0-.84-.104-1.08-.24v.24h-2.89v-.884c0-.12-.03-.12-.105-.135h-.105v1.036H6.067v-.48l-.21.48H4.69l-.202-.48v.465H2.235l-.256-.624H1.4l-.256.624H0V24h23.786v-7.108c-.27.135-.613.18-.973.18H21.09v-.255c-.21.165-.57.255-.914.255H14.71v-.9c0-.12-.018-.12-.12-.12h-.075v1.022h-1.8v-1.066c-.298.136-.643.15-.928.136h-.214v.915h-2.18l-.54-.617-.57.6H4.742v-3.93h3.61l.518.602.554-.6h2.412c.28 0 .74.03.942.225v-.24h2.177c.202 0 .644.045.903.225v-.24h3.265v.24c.163-.164.508-.24.803-.24h1.89v.24c.194-.15.464-.24.84-.24h1.176V0H0zM21.156 14.955c.004.005.006.012.01.016.01.01.024.01.032.02l-.042-.035zM23.828 13.082h.065v.555h-.065zM23.865 15.03v-.005c-.03-.025-.046-.048-.075-.07-.15-.153-.39-.215-.764-.225l-.36-.012c-.12 0-.194-.007-.27-.03-.09-.03-.15-.105-.15-.21 0-.09.03-.16.09-.204.076-.045.15-.05.27-.05h1.223v-.588h-1.283c-.69 0-.96.437-.96.84 0 .9.78.855 1.41.87.104 0 .18.015.224.06.046.03.076.106.076.18 0 .07-.034.138-.09.18-.045.056-.136.07-.27.07h-1.288v.605h1.287c.42 0 .734-.118.9-.36h.03c.09-.134.135-.3.135-.523 0-.24-.045-.39-.135-.526zM18.597 14.208v-.583h-2.235V16.458h2.235v-.585h-1.57v-.57h1.533v-.584h-1.532v-.51M13.51 8.787h.685V11.6h-.684zM13.126 9.543l-.007.006c0-.314-.13-.5-.34-.624-.217-.125-.47-.135-.81-.135H10.43v2.82h.674v-1.034h.72c.24 0 .39.03.487.12.122.136.107.378.107.548v.354h.677v-.553c0-.25-.016-.375-.11-.516-.09-.107-.202-.19-.33-.237.172-.07.472-.3.472-.75zm-.855.396h-.015c-.09.054-.195.056-.33.056H11.1v-.623h.825c.12 0 .24.004.33.05.09.04.15.128.15.25s-.047.22-.134.266zM15.92 9.373h.632v-.6h-.644c-.464 0-.804.105-1.02.33-.286.3-.362.69-.362 1.11 0 .512.123.833.36 1.074.232.238.645.31.97.31h.78l.255-.627h1.39l.262.627h1.36v-2.11l1.272 2.11h.95l.002.002V8.786h-.684v1.963l-1.18-1.96h-1.02V11.4L18.11 8.744h-1.004l-.943 2.22h-.3c-.177 0-.362-.03-.468-.134-.125-.15-.186-.36-.186-.662 0-.285.08-.51.194-.63.133-.135.272-.165.516-.165zm1.668-.108l.464 1.118v.002h-.93l.466-1.12zM2.38 10.97l.254.628H4V9.393l.972 2.205h.584l.973-2.202.015 2.202h.69v-2.81H6.118l-.807 1.904-.876-1.905H3.343v2.663L2.205 8.787h-.997L.01 11.597h.72l.26-.626h1.39zm-.688-1.705l.46 1.118-.003.002h-.915l.457-1.12zM11.856 13.62H9.714l-.85.923-.825-.922H5.346v2.82H8l.855-.932.824.93h1.302v-.94h.838c.6 0 1.17-.164 1.17-.945l-.006-.003c0-.78-.598-.93-1.128-.93zM7.67 15.853l-.014-.002H6.02v-.557h1.47v-.574H6.02v-.51H7.7l.733.82-.764.824zm2.642.33l-1.03-1.147 1.03-1.108v2.253zm1.553-1.258h-.885v-.717h.885c.24 0 .42.098.42.344 0 .243-.15.372-.42.372zM9.967 9.373v-.586H7.73V11.6h2.237v-.58H8.4v-.564h1.527V9.88H8.4v-.507"/></svg>';
const MARCAS = { master: MASTER, visa: VISA, elo: ELO, amex: AMEX };
const ONDA = '<svg class="cc-onda" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.500a5 5 0 0 1 0 7M9.500 6a9 9 0 0 1 0 12M14 3.500a13 13 0 0 1 0 17"/></svg>';

const chip = (metal) => {
  const [a, b] = metal === 'ouro' ? ['#f4dd95', '#c9a24c'] : ['#e9e9e6', '#a7a8a6'];
  const id = `chip-${metal}`;
  return `<svg class="cc-chip" viewBox="0 0 40 30" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs><g><rect width="40" height="30" rx="5" fill="url(#${id})"/><path d="M0 10H13V20H0M13 10V0M13 4H27V0M14 30V26H27M27 4V26M27 10H40M27 20H40" fill="none" stroke="#000" stroke-opacity=".55" stroke-width=".85"/></g></svg>`;
};

// "MERCADO PAGO" em verniz, traçado letra por letra sobre a foto do cartão dele
// já sem perspectiva (cartão = 1000 x 1586; as linhas 2 e 3 em escala 1/2).
let desenho = 0; // ids de degradê únicos por cartão

/** Alto-relevo com verniz: quina clara em cima, sombra embaixo e um brilho que anda com o celular. */
const relevo = (formas, caixa) => {
  const id = `v${desenho += 1}`;
  return `<svg class="cc-agua" viewBox="${caixa}" preserveAspectRatio="xMaxYMid meet" aria-hidden="true"><defs>
<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="1586" x2="1000" y2="0"><stop stop-color="#020203"/><stop offset=".55" stop-color="#08080a"/><stop offset="1" stop-color="#17181a"/></linearGradient>
<linearGradient id="${id}b" data-verniz gradientUnits="userSpaceOnUse" x1="0" y1="1000" x2="1000" y2="300"><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".09"/><stop offset=".68" stop-color="#fff" stop-opacity="0"/></linearGradient>
<g id="${id}f" fill-rule="evenodd">${formas}</g></defs>
<use href="#${id}f" x="-3" y="-4" fill="#fff" fill-opacity=".06"/><use href="#${id}f" x="3" y="5" fill="#000" fill-opacity=".75"/>
<use href="#${id}f" fill="url(#${id})"/><use href="#${id}f" fill="url(#${id}b)"/></svg>`;
};

// "MERCADO PAGO", traçado letra por letra sobre a foto do cartão já sem
// perspectiva (cartão = 1000 x 1586; as linhas 2 e 3 em escala 1/2).
const LETRAS_MP = `<path d="M0 117H69L130 268L190 118H297V404H219V222L152 404H108L42 225V404H0Z"/><path d="M335 118H550V184H412V226H535V292H412V340H550V404H335Z"/><path d="M583 118H700C780 118 829 160 829 222C829 262 808 290 775 302L828 404H742L697 320H660V404H583ZM660 183V246H712C738 246 752 233 752 214C752 195 738 183 712 183Z"/>
<path d="M231.2 489.6A147 147 0 1 0 231.2 686.4L171.2 632.3A59 80 0 1 1 171.2 543.7Z"/>
<g transform="translate(0 430) scale(.5)"><path d="M620 44H815L1018 610H850L810 530H600L578 608H405ZM715 207L652 400H780Z"/><path d="M1032 45H1230C1450 45 1590 170 1590 325C1590 500 1440 612 1230 612H1026ZM1185 178V485H1260C1360 485 1433 420 1433 322C1433 240 1360 178 1270 178Z"/><path d="M1598 334a292 292 0 1 0 584 0a292 292 0 1 0-584 0ZM1753 333a135 163 0 1 0 270 0a135 163 0 1 0-270 0Z"/></g>
<g transform="translate(0 770) scale(.5)"><path d="M-20 22H250C360 30 425 100 425 205C425 320 340 390 210 390H92V572H-20ZM92 150V262H205C245 262 270 240 270 207C270 175 245 150 205 150Z"/><path d="M545 27H735L940 578H782L747 498H515L495 575H333ZM638 192L574 377H702Z"/><path d="M1447 160C1390 70 1300 22 1190 22C1020 22 892 150 892 312C892 480 1020 592 1195 592C1310 592 1400 540 1457 485V268H1180V390H1327V435C1290 455 1245 465 1195 465C1100 465 1040 395 1040 312C1040 222 1105 155 1195 155C1250 155 1295 180 1322 220Z"/><path d="M1475 315a295 290 0 1 0 590 0a295 290 0 1 0-590 0ZM1628 315a155 160 0 1 0 310 0a155 160 0 1 0-310 0Z"/></g>`;
// O símbolo do PagBank em tamanho grande: círculos medidos na foto do cartão.
const SIMBOLO_PAGBANK = `<path d="M981.6 442.9L980.8 432.2L978.5 410.9L977.1 400.2L973.8 379.0L969.7 357.9L967.3 347.5L964.8 337.0L959.3 316.3L953 295.8L946 275.5L938.3 255.4L934.2 245.5L929.9 235.7L920.9 216.2L911.1 197.1L906 187.6L895.3 169.1L883.9 150.8L871.9 133.1L865.6 124.3L852.7 107.2L846 98.8L832.2 82.3L825.1 74.3L817.9 66.4L803 50.9L787.5 36.0L779.6 28.8L763.4 14.7L755.1 7.9L738.2 -5.4L729.2 -12.0L640.9 -12.0L654.3 -3.9L661.4 0.6L675.2 9.9L688.8 19.8L702 30.1L714.8 40.8L727.2 52.0L739.3 63.6L750.9 75.7L756.5 81.9L762.1 88.1L772.8 100.9L783.1 114.1L793 127.7L802.3 141.5L811.2 155.7L819.6 170.2L827.4 185.0L831.2 192.5L838.2 207.7L844.8 223.1L850.8 238.7L856.2 254.5L861.1 270.5L863.4 278.6L867.4 294.8L870.9 311.2L873.8 327.7L875 336.0L877.1 352.6L878.5 369.3L879.4 386.0L879.7 402.7L879.4 419.4L879 427.8L878.5 436.1L877.1 452.8L875 469.4L872.4 486.0L868.3 506.5L860.4 495.8L851.3 484.7L841.6 474.2L831.4 464.1L820.6 454.6L809.4 445.7L797.8 437.4L785.7 429.7L777.4 424.9L769 420.4L760.4 416.2L751.6 412.4L742.8 408.8L733.8 405.5L724.7 402.6L715.5 399.9L706.3 397.6L696.9 395.6L687.5 394.0L678.1 392.6L668.6 391.6L659 391.0L643.2 390.6L632.2 376.5L622.3 364.7L612 353.2L606.7 347.6L595.7 336.6L584.4 326.1L572.8 316.0L566.8 311.1L554.6 301.5L542.1 292.5L529.3 283.8L522.8 279.7L509.6 271.7L496 264.2L482.3 257.2L475.3 253.9L461.2 247.6L446.8 241.8L432.3 236.5L417.6 231.7L410.2 229.5L395.3 225.6L387.8 223.7L372.7 220.5L357.5 217.9L349.8 216.7L334.5 214.8L319.1 213.5L303.7 212.7L295.9 212.5L288.2 212.4L272.7 212.7L257.3 213.5L249.6 214.1L234.2 215.7L226.6 216.7L218.9 217.9L203.7 220.5L196.2 222.1L181.1 225.6L173.6 227.5L158.8 231.7L151.4 234.1L136.8 239.1L122.4 244.6L115.2 247.6L101.1 253.9L87.2 260.7L80.4 264.2L73.6 267.9L60.2 275.6L47.1 283.8L34.3 292.5L21.8 301.5L9.6 311.1L-2.2 321.0L-12 329.8L-12 379.5L-6.3 373.4L3.5 363.6L8.6 358.8L18.9 349.5L24.2 344.9L35.1 336.2L46.2 327.8L51.8 323.8L57.6 319.8L69.3 312.2L75.2 308.6L87.3 301.6L93.4 298.3L105.8 292.0L112.1 289.0L124.8 283.3L131.2 280.7L144.2 275.7L157.4 271.1L164 269.0L177.4 265.2L184.2 263.5L197.7 260.3L204.6 258.9L218.3 256.5L225.2 255.5L232.1 254.6L245.9 253.1L259.8 252.1L266.8 251.8L280.7 251.6L294.6 251.8L301.6 252.1L315.5 253.1L322.4 253.8L336.2 255.5L343.1 256.5L356.8 258.9L363.7 260.3L377.2 263.5L384 265.2L397.4 269.0L404 271.1L417.2 275.7L423.7 278.1L436.6 283.3L449.3 289.0L455.6 292.0L468 298.3L474.1 301.6L486.2 308.6L492.1 312.2L498 316.0L509.6 323.8L515.2 327.8L526.3 336.2L537.2 344.9L542.5 349.5L552.8 358.8L557.9 363.6L567.7 373.4L572.5 378.5L581.8 388.8L588.3 396.5L578.5 398.7L569.3 401.2L560.1 404.0L546.6 408.8L537.8 412.4L524.7 418.3L516.2 422.6L503.7 429.7L491.6 437.4L483.8 442.9L476.2 448.6L465.1 457.7L458 464.1L451.2 470.8L444.5 477.6L435 488.4L429 495.8L423.3 503.4L417.8 511.2L410.1 523.3L405.3 531.6L398.7 544.3L392.8 557.4L389.2 566.2L384.4 579.7L381.6 588.9L379.1 598.1L377 607.4L375.2 616.8L373 630.9L371.7 645.2L371.2 654.7L371 664.3L371.2 673.9L371.7 683.4L373 697.7L374.4 707.1L377 721.2L380.3 735.1L383 744.3L385.9 753.4L389.2 762.4L392.8 771.2L398.7 784.3L403 792.8L410.1 805.3L417.8 817.4L423.3 825.2L432 836.5L438.1 843.9L444.5 851.0L451.2 857.8L458 864.5L468.8 874.0L480 882.9L487.7 888.5L495.6 893.8L507.8 901.3L516.2 906.0L524.7 910.3L533.4 914.3L546.6 919.8L555.6 923.1L568.3 927.1L557.9 937.6L547.7 947.1L542.5 951.7L537.2 956.3L526.3 965.0L515.2 973.4L503.8 981.4L498 985.2L486.2 992.6L474.1 999.6L468 1002.9L455.6 1009.2L449.3 1012.2L436.6 1017.9L430.2 1020.5L423.7 1023.1L410.6 1027.9L404 1030.1L390.7 1034.1L377.2 1037.7L363.7 1040.9L356.8 1042.3L343.1 1044.7L329.3 1046.6L315.5 1048.1L308.5 1048.6L301.6 1049.1L287.7 1049.5L273.7 1049.5L259.8 1049.1L245.9 1048.1L239 1047.4L225.2 1045.7L218.3 1044.7L204.6 1042.3L197.7 1040.9L190.9 1039.4L177.4 1036.0L164 1032.2L150.8 1027.9L137.7 1023.1L131.2 1020.5L118.4 1015.1L112.1 1012.2L105.8 1009.2L93.4 1002.9L81.2 996.1L69.3 989.0L57.6 981.4L51.8 977.4L46.2 973.4L35.1 965.0L24.2 956.3L18.9 951.7L8.6 942.4L3.5 937.6L-6.3 927.8L-12 921.7L-12 969.3L6.6 983.3L24.2 995.7L42.2 1007.3L60.6 1018.4L79.4 1028.8L98.5 1038.6L118 1047.6L137.7 1056.0L157.8 1063.7L167.9 1067.3L188.3 1073.9L208.9 1079.8L229.8 1085.0L250.8 1089.5L271.9 1093.2L293.2 1096.2L314.5 1098.5L335.9 1100.0L357.4 1100.7L378.8 1100.7L389.6 1100.4L411 1099.3L432.4 1097.4L453.7 1094.8L474.9 1091.5L496 1087.4L516.9 1082.5L537.6 1077.0L558.1 1070.7L578.4 1063.7L598.5 1056.0L618.2 1047.6L637.7 1038.6L656.8 1028.8L675.6 1018.4L694 1007.3L712 995.7L729.6 983.3L746.7 970.4L763.4 956.9L779.6 942.8L795.3 928.2L810.5 913.0L825.1 897.3L839.2 881.1L852.7 864.4L865.6 847.3L878 829.7L889.6 811.7L895.3 802.5L906 784.0L916.1 765.0L925.5 745.7L934.2 726.1L942.3 706.2L949.6 686.0L956.2 665.6L962.1 645.0L967.3 624.1L971.8 603.1L975.5 582.0L978.5 560.7L980.8 539.4L982.3 518.0L983 496.5L983.1 485.8L982.7 464.3ZM895.7 669.1L894.9 681.7L894 690.1L892.1 702.5L889.6 714.9L886.5 727.1L882.7 739.1L878.3 750.9L873.2 762.5L869.5 770.1L863.5 781.2L856.9 791.9L849.8 802.3L844.7 809.0L836.7 818.7L828.2 828.0L819.2 836.9L809.7 845.2L803.2 850.5L793.1 858.0L782.6 865.0L775.4 869.3L764.3 875.3L752.9 880.8L741.2 885.6L729.3 889.8L717.2 893.4L705 896.3L696.7 897.9L684.3 899.8L671.7 901.0L659.1 901.6L646.5 901.5L633.9 900.7L621.4 899.3L608.9 897.2L596.6 894.4L584.5 891.1L576.5 888.5L564.7 884.1L553.1 879.0L541.8 873.4L534.4 869.3L523.7 862.7L513.3 855.6L506.6 850.5L496.9 842.5L487.6 834.0L478.7 825.0L470.4 815.5L462.5 805.7L457.6 798.9L450.6 788.4L444.2 777.5L440.3 770.1L434.8 758.7L430 747.0L425.8 735.1L422.2 723.0L420.2 714.9L417.7 702.5L415.8 690.1L414.6 677.5L414 664.9L414.1 652.3L414.9 639.7L416.3 627.2L418.4 614.7L420.2 606.5L423.3 594.3L427.1 582.3L430 574.4L434.8 562.7L440.3 551.3L446.3 540.2L452.9 529.5L460 519.1L465.1 512.4L473.1 502.7L481.6 493.4L490.6 484.5L500.1 476.2L506.6 470.9L516.7 463.4L527.2 456.4L538.1 450.0L545.5 446.1L556.9 440.6L568.6 435.8L580.5 431.6L592.6 428.0L600.7 426.0L613.1 423.5L625.5 421.6L638.1 420.4L650.7 419.8L663.3 419.9L675.9 420.7L688.4 422.1L696.7 423.5L709.1 426.0L721.3 429.1L733.3 432.9L741.2 435.8L752.9 440.6L764.3 446.1L775.4 452.1L782.6 456.4L793.1 463.4L803.2 470.9L812.9 478.9L822.2 487.4L831.1 496.4L839.4 505.9L847.3 515.7L852.2 522.5L859.2 533.0L863.5 540.2L869.5 551.3L875 562.7L879.8 574.4L882.7 582.3L886.5 594.3L889.6 606.5L892.1 618.9L894 631.3L895.2 643.9L895.8 656.5ZM7 -12.0L-12 2.3L-12 157.8L-6.4 148.6L2.7 134.6L12.3 120.9L22.3 107.5L27.6 100.9L38.3 88.1L49.5 75.7L61.1 63.6L67.1 57.8L79.4 46.4L92 35.4L105 24.8L118.4 14.8L132.1 5.2L146.1 -3.9L159.5 -12.0Z"/>`;

const numero = (c) => `<span class="cc-final">•••• •••• •••• ${String(c.final).replace(/[^0-9•]/g, '')}</span>`;

/** Miolo de cada modelo. `rotulo`: o que o cartão de verdade traz escrito. */
function miolo(banco, c, conta, dono) {
  const debito = c.tipo === 'debito';
  const bandeira = c.bandeira || bandeiraPadrao(banco, c.tipo);
  const marca = MARCAS[bandeira] || '';
  const tipo = debito ? 'débito' : 'crédito';
  const nivel = debito ? '' : detalhesDe(banco, c.estilo).nivel; // "Platinum" é de crédito
  if (banco === 'itau') {
    return html`<span class="cc-marca">${seguro(marca)}<small>${nivel || tipo}</small></span>${seguro(chip('prata'))}
      <img class="cc-itau" src="${ARTE}/itau.svg" alt="Itaú">${seguro(numero(c))}`;
  }
  if (banco === 'mp') {
    return html`${seguro(relevo(LETRAS_MP, '-28 110 1122 970'))}${seguro(chip('prata'))}${seguro(ONDA)}
      <img class="cc-mao" src="${ARTE}/mp.png" alt="Mercado Pago">${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${tipo}</small>`;
  }
  if (banco === 'pagbank') {
    return html`${seguro(relevo(SIMBOLO_PAGBANK, '-18 -18 1008 1126'))}${seguro(marca)}${seguro(chip('ouro'))}${seguro(ONDA)}
      <span class="cc-dono">${dono}</span>
      <img class="cc-pagbank" src="${ARTE}/pagbank.svg" alt="PagBank">${seguro(numero(c))}`;
  }
  if (banco === 'revolut') {
    return html`<img class="cc-revolut" src="${ARTE}/revolut.svg" alt="Revolut">${seguro(chip('prata'))}
      ${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${tipo}</small>`;
  }
  const rotulo = nivel || (conta?.tipo === 'poupanca' ? 'Poupança' : tipo);
  return html`<small class="cc-rotulo">${rotulo}</small><img class="cc-x" src="${ARTE}/caixa-x.svg" alt="Caixa">${seguro(chip('ouro'))}
    <span class="cc-marca">${seguro(marca)}${debito && bandeira === 'visa' ? html`<small>Electron</small>` : ''}</span>${seguro(numero(c))}`;
}

/** A cor que mais aparece em cada arte: é o fundo enquanto a imagem não chega (nunca preto). */
const BASES = {
  'agibank-azul': '#0360ee', 'agibank-consignado': '#12b052', 'bb-gold': '#f6e2c1', 'bb-infinite': '#222221', 'bb-ourocard': '#fcfc30', 'bb-platinum': '#ced0d3',
  'bmg-consignado': '#3d4553', 'bmg-mais': '#f46f33', 'bradesco-amexgold': '#b2a15e', 'bradesco-amexgreen': '#93c6b5', 'bradesco-elografite': '#585857', 'bradesco-elomais': '#a48d61',
  'bradesco-infinite': '#08080a', 'bradesco-neo': '#93336b', 'bradesco-platinum': '#6f7072', 'bradesco-signature': '#56585a', 'btg-black': '#061c2d', 'btg-gold': '#09258a', 'btg-platinum': '#455767', 'btg-ultrablue': '#1b4078', 'c6-carbon': '#19191b',
  'inter-empresas': '#efeada', 'inter-prime': '#1c1c1d', 'inter-gold': '#f08b31', 'inter-platinum': '#9c9b9b', 'itau-black': '#0c0c0d', 'itau-empresas': '#16204b', 'itau-signature': '#112050', 'itau-uniclass': '#0534a6',
  'neon-gold': '#00a5d0', 'neon-virtual': '#1a96e6', 'next-visa': '#01ed5e', 'nubank-empresas': '#e6e2ea', 'nubank-roxinho': '#aa49f1', 'nubank-ultravioleta': '#3e2279', 'original-gold': '#8c6e3c',
  'original-platinum': '#535558', 'original-verde': '#057639', 'pan-azul': '#00b0ff', 'pan-estelar': '#063a60', 'pan-grafite': '#3b404b', 'picpay-black': '#151516', 'picpay-empresas': '#203226', 'picpay-card': '#037338', 'picpay-platinum': '#00e185',
  'banrisul-black': '#161915', 'banrisul-gold': '#d3b052', 'banrisul-platinum': '#cfcfce', 'digio-azul': '#2a5fce',
  'sicoob-classico': '#00b09b', 'sicoob-debito': '#7fbc03', 'sicoob-gold': '#bb9a38', 'sicoob-merith': '#050506', 'sicoob-platinum': '#707173',
  'sicredi-black': '#080808', 'sicredi-gold': '#cdb575', 'sicredi-internacional': '#42b03f', 'sicredi-platinum': '#a0a69e',
  'rico-virtual': '#5f1b32', 'rico-visa': '#485696', 'santander-elite': '#3b3a3c', 'santander-free': '#1b1a1b',
  'santander-unique': '#29241f', 'santander-sx': '#e8333a', 'xp-one': '#d5d5d6', 'xp-visa': '#19191a',
};

let artes = null;
/** Baixa e decodifica as artes antes de alguém escolher um banco: sem isso o cartão aparecia preto por um instante. */
export function preCarregarCartoes() {
  artes ||= [...Object.entries(ESTILOS).flatMap(([banco, l]) => l.filter(([, , d]) => d?.arte).map(([, , d]) => `arte/${banco}-${d.arte}.svg`)), 'itau.svg', 'mp.png', 'pagbank.svg', 'revolut.svg', 'caixa-x.svg']
    .map((arq) => {
      const img = new Image();
      img.src = `${ARTE}/${arq}`;
      img.decode?.().catch(() => {});
      return img;
    });
  return artes;
}

/** O cartão em vetor (nítido em qualquer tamanho); por cima, só o nome (onde há) e os 4 últimos dígitos. */
function desenhoDoCartao(banco, c, d, dono) {
  const nome = BANCOS[banco]?.nome || banco;
  return html`<img class="cc-arte" src="${ARTE}/arte/${banco}-${d.arte}.svg" alt="${nome}" draggable="false" decoding="sync">
    <span class="cc-impresso cc-impresso--${d.pos || 'canto'}">${seguro(numero(c))}${d.dono && dono ? html`<b>${dono}</b>` : ''}</span>`;
}

/** A cor da marca (tirada do logo oficial) dos bancos que ainda não têm o cartão desenhado. */
const COR_MARCA = {
  '99pay': '#fedc00', infinitepay: '#12ea22', bv: '#2139d1', safra: '#00003c', daycoval: '#001c55', sofisa: '#01a88f', mercantil: '#1425ff',
  crefisa: '#00537e', bs2: '#1125aa', parana: '#3265ff', bari: '#101010', senff: '#2c356e', tribanco: '#054375', digimais: '#161a3d',
  semear: '#183a67', omni: '#f2741a', brb: '#000000', banestes: '#004b8d', banese: '#256236', banpara: '#ea1c24', basa: '#003c2d', bnb: '#a71a3c',
  unicred: '#958146', cresol: '#ee8600', ailos: '#08ac40', sisprime: '#0a3371', recargapay: '#fd8831', magalupay: '#0187ff', ifood: '#b5004c',
  shopee: '#ee4d2d', ngcash: '#000000', wise: '#9ee76f', mb: '#e8550c', stone: '#01d701', cora: '#fe3d6c', sumup: '#000000', efi: '#f37020',
  asaas: '#0038e5', pagueveloz: '#e8006f', carrefour: '#1d5bc6', atacadao: '#f87501', casasbahia: '#2e4da8', midway: '#00595b', realize: '#000000',
  pefisa: '#010035', credsystem: '#00b2de', genial: '#00209e', agora: '#01464d', warren: '#e7ac71',
};
/** Fundo e letra do cartão na cor da marca: letra escura quando a cor é clara. */
function naCorDaMarca(cor) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
  const clara = r * .299 + g * .587 + b * .114 > 150;
  const fundo = `#${[r, g, b].map((v) => Math.round(v * .72).toString(16).padStart(2, '0')).join('')}`;
  return `--c1:${cor};--c2:${clara ? cor : fundo};--cor-texto:${clara ? '#101114' : '#fff'}`;
}

/** O cartão desenhado, sempre deitado. */
export function cartaoVisual(c, conta, { classe = '', atraso = 0, dono = '' } = {}) {
  const banco = conta ? bancoValido(conta) : 'outros';
  if (MODELOS[banco]) {
    const d = detalhesDe(banco, c.estilo);
    const extra = d.arte ? `cc--arte ${d.claro ? 'cc--claro' : ''}` : '';
    const face = html`<span class="cc__face" ${d.arte ? html`style="background:${BASES[`${banco}-${d.arte}`]}"` : ''}>
      <span class="cc__brilho" aria-hidden="true"></span>${d.arte ? desenhoDoCartao(banco, c, d, dono) : miolo(banco, c, conta, dono)}</span>`;
    return html`<span class="cc cc--deitado cc--${banco} ${extra} ${classeDoEstilo(c, banco)} ${classe}" style="--atraso:${atraso}ms">${face}</span>`;
  }
  // banco fora da lista: vale o nome que a pessoa deu à conta
  const nome = banco === 'outros' ? (conta?.nome && conta.nome !== BANCOS.outros.nome ? conta.nome : 'Outro banco') : conta ? BANCOS[banco]?.nome || conta.nome : 'Conta';
  const logo = logoDoBanco(banco);
  const bandeira = c.bandeira || 'master';
  const marca = COR_MARCA[banco];
  return html`<span class="cc cc--generico cc--${c.cor || corDoBanco(banco)} ${marca ? 'cc--marca' : ''} ${classeDoEstilo(c, banco)} ${classe}" style="--atraso:${atraso}ms"><span class="cc__face" ${marca ? html`style="${naCorDaMarca(marca)}"` : ''}>
    <span class="cc__brilho" aria-hidden="true"></span>
    ${logo ? html`<img class="cc-logo cc-logo--${banco}" src="${logo}" alt="${nome}">` : html`<b class="cc-banco">${banco === 'outros' ? nome : conta?.nome || nome}</b>`}
    <small class="cc-tipo">${c.tipo === 'debito' ? 'débito' : 'crédito'}</small>${seguro(chip('ouro'))}${seguro(ONDA)}
    ${seguro(MARCAS[bandeira] || '')}
    ${seguro(numero(c))}</span></span>`;
}
