// O desenho de cada cartão, copiado do cartão de verdade de cada banco, na orientação
// dele: o que o banco imprime em pé aparece em pé, sem girar nem esticar (decisão de
// 01/jan/2027). As artes são vetor, feitas por tools/gerar-cartoes.py.
//
// Dois níveis, sem meio-termo: a arte pesquisada, ou o cartão neutro (a cor da marca e o
// logo). A frente é limpa: os 4 últimos dígitos e o tipo nunca vão desenhados no cartão,
// vão na legenda embaixo dele; o nome só onde o cartão de verdade o traz na frente.
import { html, seguro } from './dom.js';
import { bancoValido } from './selo.js';
import { BANCOS } from '../dados/bancos.js';
import { BANDEIRAS } from '../motor/cartoes.js';
import { VAGAS } from './cartoes-vagas.js';

/**
 * Aparências de cada banco: [id, nome, detalhes]. Só entram cartões que existem;
 * a primeira é o padrão ('' no cartão gravado).
 * Ordem (pedido do Mauro): os comuns, depois os PJ, e os de alta renda sempre no fim.
 * Detalhes: `bandeira` (a do cartão real); `arte` (assets/cartoes/arte/<banco>-<arte>.svg;
 * sem ela, é o neutro) e, nela, `claro` (fundo claro, letra escura), `dono` (o cartão traz o
 * nome impresso: 'base' ou 'meio', onde) e `debito` (a arte do cartão de débito, quando é outra).
 */
const arte = (desenho, bandeira, extra) => ({ arte: desenho, bandeira, ...extra });
export const ESTILOS = {
  itau: [['', 'Platinum', arte('platinum', 'visa', { nivel: 'Platinum', debito: { arte: 'debito', bandeira: 'master' } })],
    ['uniclass', 'Uniclass Platinum', arte('uniclass', 'master')],
    ['empresas', 'Empresas', arte('empresas', 'master')],
    ['personnalite', 'Personnalité Signature', arte('signature', 'visa', { dono: 'alto' })],
    ['black', 'Personnalité Black', arte('black', 'master')]],
  mp: [['', 'Preto', arte('preto', 'visa')],
    ['novo', 'Novo', arte('novo', 'visa')]],
  // crédito preto e conta amarela são cartões diferentes: o tipo escolhe a arte
  pagbank: [['', 'PagBank', arte('credito', 'visa', { dono: 'meio', debito: { arte: 'conta', claro: true } })]],
  revolut: [['', 'Standard', arte('standard', 'visa')]],
  caixa: [['', 'Azul', arte('azul', 'visa', { debito: { arte: 'debito' } })],
    ['infinite', 'Visa Infinite', arte('infinite', 'visa')]],
  inter: [['', 'Gold', arte('gold', 'master')],
    ['platinum', 'Platinum', arte('platinum', 'master')],
    ['empresas', 'Empresas', arte('empresas', 'master', { claro: true })],
    ['prime', 'Prime', arte('prime', 'master')]],
  bradesco: [['', 'Neo Visa Platinum', arte('neo', 'visa', { dono: 'base' })],
    ['elomais', 'Elo Mais', arte('elomais', 'elo', { dono: 'base' })],
    ['elografite', 'Elo Grafite', arte('elografite', 'elo', { dono: 'base' })],
    ['platinum', 'Visa Platinum', arte('platinum', 'visa', { dono: 'base' })],
    ['amexgreen', 'Amex Green', arte('amexgreen', 'amex', { claro: true })],
    ['amexgold', 'Amex Gold', arte('amexgold', 'amex', { claro: true })],
    ['signature', 'Visa Signature', arte('signature', 'visa', { dono: 'base' })],
    ['infinite', 'Visa Infinite', arte('infinite', 'visa', { dono: 'base' })]],
  nubank: [['', 'Roxinho', arte('roxinho', 'master', { dono: 'sobre' })],
    ['croma', 'Croma', arte('croma', 'master', { claro: true })],
    ['empresas', 'Empresas', arte('empresas', 'master', { claro: true, dono: 'sobre' })],
    ['ultravioleta', 'Ultravioleta', arte('ultravioleta', 'master', { dono: 'sobre' })]],
  picpay: [['', 'Gold', arte('card', 'master')],
    ['platinum', 'Platinum', arte('platinum', 'master', { claro: true })],
    ['empresas', 'Empresas', arte('empresas', 'master')],
    ['black', 'Black', arte('black', 'master')]],
  original: [['', 'Verde', arte('verde', 'master', { dono: 'base' })],
    ['gold', 'Gold', arte('gold', 'master', { dono: 'base', claro: true })],
    ['platinum', 'Platinum', arte('platinum', 'master', { dono: 'base' })]],
  c6: [['', 'Carbon', arte('carbon', 'master')],
    ['branco', 'Branco', arte('branco', 'master', { claro: true })],
    ['black', 'Black', arte('black', 'master')]],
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
  xp: [['', 'Visa Infinite', arte('infinite', 'visa')],
    ['one', 'Infinite One', arte('one', 'visa', { dono: 'base', claro: true })]],
  rico: [['', 'Visa Infinite', arte('visa', 'visa')],
    ['virtual', 'Virtual', arte('virtual', 'visa')]],
  bb: [['', 'Ourocard Visa', arte('ourocard', 'visa', { claro: true })],
    ['gold', 'Ourocard Gold', arte('gold', 'visa', { claro: true })],
    ['platinum', 'Ourocard Platinum', arte('platinum', 'visa', { claro: true })],
    ['infinite', 'Ourocard Infinite', arte('infinite', 'visa', {})]],
  santander: [['', 'Free', arte('free', 'visa')],
    ['sx', 'SX', arte('sx', 'visa')],
    ['elite', 'Elite', arte('elite', 'master', { dono: 'base' })],
    ['unique', 'Unique Infinite', arte('unique', 'visa', { dono: 'base' })]],
  sicoob: [['', 'Clássico', arte('classico', 'master', {})],
    ['debito', 'Débito', arte('debito', 'master', {})],
    ['gold', 'Gold', arte('gold', 'master', {})],
    ['platinum', 'Platinum', arte('platinum', 'master', {})],
    ['merith', 'Merith Black', arte('merith', 'master', {})]],
  sicredi: [['', 'Internacional', arte('internacional', 'master', { dono: 'base' })],
    ['gold', 'Gold', arte('gold', 'master', { dono: 'base' })],
    ['platinum', 'Platinum', arte('platinum', 'visa', { dono: 'base' })],
    ['black', 'Black', arte('black', 'master')]],
  banrisul: [['', 'Gold', arte('gold', 'master', { claro: true })],
    ['platinum', 'Platinum', arte('platinum', 'master', { claro: true })],
    ['black', 'Black', arte('black', 'master')]],
  digio: [['', 'Azul', arte('azul', 'visa')]],
  // só o modelo conferido tem arte; os outros do banco ficam no neutro
  safra: [['', 'Cor do banco'], ['infinite', 'Infinite', arte('infinite', 'visa')]],
  carrefour: [['', 'Gold', arte('gold', 'master')]],
  brb: [['', 'Connect', arte('connect', 'visa')],
    ['gold', 'Gold', arte('gold', 'visa')]],
  // a frente do BV não traz bandeira
  bv: [['', 'Azul Índigo', arte('indigo', 'master')],
    ['mercurio', 'Cinza Mercúrio', arte('mercurio', 'master')],
    ['onix', 'Preto Ônix', arte('onix', 'master')]],
  cresol: [['', 'Clássico', arte('classico', 'master', { dono: 'sobre' })],
    ['platinum', 'Platinum', arte('platinum', 'master', { dono: 'sobre' })],
    ['black', 'Black', arte('black', 'master', { dono: 'sobre' })]],
  recargapay: [['', 'Platinum', arte('platinum', 'master')]],
  magalupay: [['', 'Platinum', arte('platinum', 'visa')]],
  wise: [['', 'Débito', arte('debito', 'visa', { claro: true })]],
};
export const estilosDoBanco = (banco) => ESTILOS[banco] || [['', 'Cor do banco']];
/** Bandeira de uma aparência: a do cartão real que ela copia, ou a do banco. */
export const bandeiraDoEstilo = (banco, tipo, estilo) => (tipo === 'credito' && estilosDoBanco(banco).find(([id]) => id === estilo)?.[2]?.bandeira) || bandeiraPadrao(banco, tipo);
const detalhesDe = (banco, estilo, tipo) => {
  const d = (estilosDoBanco(banco).find(([id]) => id === (estilo || '')) || estilosDoBanco(banco)[0])[2] || {};
  return tipo === 'debito' && d.debito ? { ...d, ...d.debito } : d;
};
/** O cartão de verdade é lido em pé? */
/** O desenho de verdade é em pé? O que não é aparece girado. */
const desenhadoEmPe = (banco, estilo, tipo) => !!VAGAS[`${banco}-${detalhesDe(banco, estilo, tipo).arte}`]?.[0];

/** Nome do modelo escolhido ("Prime", "Gold"); '' se o banco só tem um. No débito, sem o nível do crédito. */
export const nomeDoModelo = (banco, estilo, tipo) => {
  const lista = estilosDoBanco(banco);
  if (lista.length < 2 || (tipo === 'debito' && detalhesDe(banco, estilo).nivel)) return '';
  const [, nome, d] = lista.find(([id]) => id === (estilo || '')) || lista[0];
  return d?.arte ? nome : ''; // o neutro não inventa modelo
};

// quem usa Visa (ou outra) por padrão aparece nas aparências; estes são os de Mastercard
const DE_MASTER = ['agibank', 'banrisul', 'btg', 'c6', 'inter', 'nubank', 'original', 'pan', 'picpay', 'sicoob', 'sicredi', 'carrefour', 'bv', 'cresol', 'recargapay'];
export const bandeiraPadrao = (banco, tipo) => (banco === 'wise' ? 'visa' : DE_MASTER.includes(banco) || !ESTILOS[banco] || (banco === 'itau' && tipo === 'debito') ? 'master' : 'visa');
/** A Wise só tem cartão de débito no Brasil; a Shopee não tem cartão nenhum (conferido em 01/jan/2027). */
export const soDebito = (banco) => banco === 'wise';
export const semCartao = (banco) => banco === 'shopee';

const ARTE = '../assets/cartoes';
const VISA = `<svg class="cc-visa" viewBox="0 8.2 24 7.6" role="img" aria-label="Visa"><path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"/></svg>`;
// o símbolo da Mastercard, igual em todos os cartões (os em vetor usam o mesmo) e sem
// o nome escrito: os cartões de verdade trazem só os dois círculos
const MASTER = '<svg class="cc-master" viewBox="0 0 39 24.8" role="img" aria-label="Mastercard"><circle cx="11.94" cy="12.4" r="12" fill="#eb001b"/><circle cx="27.06" cy="12.4" r="12" fill="#f79e1b"/><path d="M19.5 3.08A12 12 0 0 1 19.5 21.72A12 12 0 0 1 19.5 3.08Z" fill="#ff5f00"/></svg>';
// as marcas da Elo e da American Express, no lugar do nome digitado
const ELO = '<svg class="cc-elo" viewBox="44 66 1218 383" role="img" aria-label="Elo"><path fill-rule="evenodd" d="M44 222H136A190 192 0 0 1 506 296H212A118 120 0 0 0 425 326L482 380A190 192 0 0 1 134 296H44Z M212 222H428A118 120 0 0 0 212 222ZM555 66H639V367H781V446H630A75 75 0 0 1 555 371Z M1172 222H1262V296H1172A192 192 0 1 1 1172 222Z M1097 257A114 114 0 1 0 869 257A114 114 0 0 0 1097 257Z"/></svg>';
const AMEX = '<svg class="cc-amex" viewBox="0 0 24 24" role="img" aria-label="American Express"><path d="M16.015 14.378c0-.32-.135-.496-.344-.622-.21-.12-.464-.135-.81-.135h-1.543v2.82h.675v-1.027h.72c.24 0 .39.024.478.125.12.13.104.38.104.55v.35h.66v-.555c-.002-.25-.017-.376-.108-.516-.06-.08-.18-.18-.33-.234l.02-.008c.18-.072.48-.297.48-.747zm-.87.407l-.028-.002c-.09.053-.195.058-.33.058h-.81v-.63h.824c.12 0 .24 0 .33.05.098.048.156.147.15.255 0 .12-.045.215-.134.27zM20.297 15.837H19v.6h1.304c.676 0 1.05-.278 1.05-.884 0-.28-.066-.448-.187-.582-.153-.133-.392-.193-.73-.207l-.376-.015c-.104 0-.18 0-.255-.03-.09-.03-.15-.105-.15-.21 0-.09.017-.166.09-.21.083-.046.177-.066.272-.06h1.23v-.602h-1.35c-.704 0-.958.437-.958.84 0 .9.776.855 1.407.87.104 0 .18.015.225.06.046.03.082.106.082.18 0 .077-.035.15-.08.18-.06.053-.15.07-.277.07zM0 0v10.096L.81 8.22h1.75l.225.464V8.22h2.043l.45 1.02.437-1.013h6.502c.295 0 .56.057.756.236v-.23h1.787v.23c.307-.17.686-.23 1.12-.23h2.606l.24.466v-.466h1.918l.254.465v-.466h1.858v3.948H20.87l-.36-.6v.585h-2.353l-.256-.63h-.583l-.27.614h-1.213c-.48 0-.84-.104-1.08-.24v.24h-2.89v-.884c0-.12-.03-.12-.105-.135h-.105v1.036H6.067v-.48l-.21.48H4.69l-.202-.48v.465H2.235l-.256-.624H1.4l-.256.624H0V24h23.786v-7.108c-.27.135-.613.18-.973.18H21.09v-.255c-.21.165-.57.255-.914.255H14.71v-.9c0-.12-.018-.12-.12-.12h-.075v1.022h-1.8v-1.066c-.298.136-.643.15-.928.136h-.214v.915h-2.18l-.54-.617-.57.6H4.742v-3.93h3.61l.518.602.554-.6h2.412c.28 0 .74.03.942.225v-.24h2.177c.202 0 .644.045.903.225v-.24h3.265v.24c.163-.164.508-.24.803-.24h1.89v.24c.194-.15.464-.24.84-.24h1.176V0H0zM21.156 14.955c.004.005.006.012.01.016.01.01.024.01.032.02l-.042-.035zM23.828 13.082h.065v.555h-.065zM23.865 15.03v-.005c-.03-.025-.046-.048-.075-.07-.15-.153-.39-.215-.764-.225l-.36-.012c-.12 0-.194-.007-.27-.03-.09-.03-.15-.105-.15-.21 0-.09.03-.16.09-.204.076-.045.15-.05.27-.05h1.223v-.588h-1.283c-.69 0-.96.437-.96.84 0 .9.78.855 1.41.87.104 0 .18.015.224.06.046.03.076.106.076.18 0 .07-.034.138-.09.18-.045.056-.136.07-.27.07h-1.288v.605h1.287c.42 0 .734-.118.9-.36h.03c.09-.134.135-.3.135-.523 0-.24-.045-.39-.135-.526zM18.597 14.208v-.583h-2.235V16.458h2.235v-.585h-1.57v-.57h1.533v-.584h-1.532v-.51M13.51 8.787h.685V11.6h-.684zM13.126 9.543l-.007.006c0-.314-.13-.5-.34-.624-.217-.125-.47-.135-.81-.135H10.43v2.82h.674v-1.034h.72c.24 0 .39.03.487.12.122.136.107.378.107.548v.354h.677v-.553c0-.25-.016-.375-.11-.516-.09-.107-.202-.19-.33-.237.172-.07.472-.3.472-.75zm-.855.396h-.015c-.09.054-.195.056-.33.056H11.1v-.623h.825c.12 0 .24.004.33.05.09.04.15.128.15.25s-.047.22-.134.266zM15.92 9.373h.632v-.6h-.644c-.464 0-.804.105-1.02.33-.286.3-.362.69-.362 1.11 0 .512.123.833.36 1.074.232.238.645.31.97.31h.78l.255-.627h1.39l.262.627h1.36v-2.11l1.272 2.11h.95l.002.002V8.786h-.684v1.963l-1.18-1.96h-1.02V11.4L18.11 8.744h-1.004l-.943 2.22h-.3c-.177 0-.362-.03-.468-.134-.125-.15-.186-.36-.186-.662 0-.285.08-.51.194-.63.133-.135.272-.165.516-.165zm1.668-.108l.464 1.118v.002h-.93l.466-1.12zM2.38 10.97l.254.628H4V9.393l.972 2.205h.584l.973-2.202.015 2.202h.69v-2.81H6.118l-.807 1.904-.876-1.905H3.343v2.663L2.205 8.787h-.997L.01 11.597h.72l.26-.626h1.39zm-.688-1.705l.46 1.118-.003.002h-.915l.457-1.12zM11.856 13.62H9.714l-.85.923-.825-.922H5.346v2.82H8l.855-.932.824.93h1.302v-.94h.838c.6 0 1.17-.164 1.17-.945l-.006-.003c0-.78-.598-.93-1.128-.93zM7.67 15.853l-.014-.002H6.02v-.557h1.47v-.574H6.02v-.51H7.7l.733.82-.764.824zm2.642.33l-1.03-1.147 1.03-1.108v2.253zm1.553-1.258h-.885v-.717h.885c.24 0 .42.098.42.344 0 .243-.15.372-.42.372zM9.967 9.373v-.586H7.73V11.6h2.237v-.58H8.4v-.564h1.527V9.88H8.4v-.507"/></svg>';
const MARCAS = { master: MASTER, visa: VISA, elo: ELO, amex: AMEX };
const ONDA = '<svg class="cc-onda" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.500a5 5 0 0 1 0 7M8.500 6a9 9 0 0 1 0 12M13 3.500a13 13 0 0 1 0 17"/></svg>';

// o mesmo chip das artes: 11,6 x 8,9 mm no tamanho do cartão
const CHIP = '<svg class="cc-chip" viewBox="0 0 40 34" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="chip-neutro" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1f1ee"/><stop offset=".6" stop-color="#abacaa"/><stop offset="1" stop-color="#f1f1ee"/></linearGradient></defs><rect x=".3" y=".3" width="39.4" height="33.4" rx="5.4" fill="url(#chip-neutro)" stroke="#000" stroke-opacity=".38" stroke-width=".6"/><path d="M0 11.3H13V22.7H0M13 11.3V0M13 4.500H27V0M14 34V29.500H27M27 4.500V29.500M27 11.3H40M27 22.7H40" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".8"/></svg>';

/** A cor que mais aparece em cada arte: é o fundo enquanto a imagem não chega (nunca preto). A Wise tem o recorte da borda furado. */
const BASES = {
  'agibank-azul': '#065eed', 'agibank-consignado': '#12af51', 'banrisul-black': '#1b1f1b', 'banrisul-gold': '#dcb85b', 'banrisul-platinum': '#dad8d7',
  'bb-gold': '#f8e4c3', 'bb-infinite': '#20201f', 'bb-ourocard': '#fcfc30', 'bb-platinum': '#cbcfd3', 'bmg-consignado': '#404856',
  'bmg-mais': '#f37339', 'bradesco-amexgold': '#b4a360', 'bradesco-amexgreen': '#97c9b8', 'bradesco-elografite': '#595958',
  'bradesco-elomais': '#a48c60', 'bradesco-infinite': '#050507', 'bradesco-neo': '#953369', 'bradesco-platinum': '#747577',
  'bradesco-signature': '#56585a', 'brb-connect': '#027dc1', 'brb-gold': '#a38840', 'btg-black': '#061c2d', 'btg-gold': '#0a278a',
  'btg-platinum': '#455767', 'btg-ultrablue': '#1e4074', 'bv-indigo': '#5872bd', 'bv-mercurio': '#989c9a', 'bv-onix': '#0f0f0f',
  'c6-black': '#161617', 'c6-branco': '#f7f7f6', 'c6-carbon': '#18181a', 'caixa-azul': '#1b3f93', 'caixa-debito': '#1b3f93',
  'caixa-infinite': '#1e1e20', 'carrefour-gold': '#29bacc', 'cresol-black': '#33332f', 'cresol-classico': '#e0790b', 'cresol-platinum': '#6b6f71',
  'digio-azul': '#0a66c4', 'inter-empresas': '#eee8d5', 'inter-gold': '#f4922a', 'inter-platinum': '#a3a2a2', 'inter-prime': '#1f1f1e',
  'itau-black': '#0c0c0d', 'itau-debito': '#f97000', 'itau-empresas': '#16204b', 'itau-platinum': '#f97000', 'itau-signature': '#152251',
  'itau-uniclass': '#0532a2', 'magalupay-platinum': '#008cff', 'mp-novo': '#222326', 'mp-preto': '#171819', 'neon-gold': '#00b1cd',
  'neon-virtual': '#1899e6', 'next-visa': '#12ff63', 'nubank-croma': '#ad9e90', 'nubank-empresas': '#e4dfe8', 'nubank-roxinho': '#783cb3',
  'nubank-ultravioleta': '#43177c', 'original-gold': '#a48953', 'original-platinum': '#7f7f81', 'original-verde': '#0f8544',
  'pagbank-conta': '#dee151', 'pagbank-credito': '#1e1f22', 'pan-azul': '#00b0ff', 'pan-estelar': '#034f77', 'pan-grafite': '#3b404b',
  'picpay-black': '#1a1a1b', 'picpay-card': '#2eb37a', 'picpay-empresas': '#203226', 'picpay-platinum': '#0ed37f', 'recargapay-platinum': '#516a81',
  'revolut-standard': '#411f6b', 'rico-virtual': '#5f1a32', 'rico-visa': '#303f87', 'safra-infinite': '#0e0e0f', 'santander-elite': '#403f41',
  'santander-free': '#000000', 'santander-sx': '#e2231a', 'santander-unique': '#2d2824', 'sicoob-classico': '#00b09b', 'sicoob-debito': '#7fbc03',
  'sicoob-gold': '#bb9a3c', 'sicoob-merith': '#050506', 'sicoob-platinum': '#747475', 'sicredi-black': '#060606', 'sicredi-gold': '#cab06f',
  'sicredi-internacional': '#41ad3e', 'sicredi-platinum': '#989e95', 'wise-debito': 'transparent', 'xp-infinite': '#1a1a19', 'xp-one': '#d5d5d6',
};

let artes = null;
/** Baixa e decodifica as artes antes de alguém escolher um banco: sem isso o cartão aparecia preto por um instante. */
export function preCarregarCartoes() {
  artes ||= Object.keys(BASES).map((nome) => `arte/${nome}.svg`)
    .map((arq) => {
      const img = new Image();
      img.src = `${ARTE}/${arq}`;
      img.decode?.().catch(() => {});
      return img;
    });
  return artes;
}

const ladoDireito = (svg) => svg.replace('<svg ', '<svg preserveAspectRatio="xMaxYMid meet" ');
/** A bandeira que a pessoa escolheu no lugar da que veio na arte: na mesma ponta, no tamanho de verdade. */
function outraBandeira([pe, , x, y, w, h], bandeira, nivel) {
  const larga = Math.max(w, pe ? 25 : 18), alta = Math.max(h, pe ? 9 : 15);
  const direita = x + w / 2 > 50;
  return html`<span class="cc-vaga" style="left:${(direita ? x + w - larga : x).toFixed(2)}%;top:${(y + h / 2 - alta / 2).toFixed(2)}%;width:${larga}%;height:${alta}%">${seguro(direita ? ladoDireito(MARCAS[bandeira]) : MARCAS[bandeira].replace('<svg ', '<svg preserveAspectRatio="xMinYMid meet" '))}${nivel ? html`<small>${nivel}</small>` : ''}</span>`;
}

/** O cartão em vetor (nítido em qualquer tamanho). A bandeira é sempre a do cadastro; o nome, só onde o real traz. */
function desenhoDoCartao(banco, c, d, dono) {
  const vaga = VAGAS[`${banco}-${d.arte}`];
  const bandeira = BANDEIRAS[c.bandeira] ? c.bandeira : d.bandeira;
  const troca = bandeira !== d.bandeira;
  return html`<img class="cc-arte" src="${ARTE}/arte/${banco}-${d.arte}${troca && vaga[1] ? '-sem' : ''}.svg" alt="${BANCOS[banco]?.nome || banco}" draggable="false" decoding="sync">
    ${troca && MARCAS[bandeira] ? outraBandeira(vaga, bandeira, c.tipo === 'debito' ? '' : d.nivel) : ''}
    ${d.dono && dono ? html`<b class="cc-dono cc-dono--${d.dono}">${dono}</b>` : ''}`;
}

/** A cor de cada marca, a mesma do fundo do logo oficial: assim ele entra no cartão sem caixa em volta. */
const COR_MARCA = {
  '99pay': '#ffdd00', infinitepay: '#171527', safra: '#00003c', daycoval: '#001c55', sofisa: '#01a88f', mercantil: '#1425ff',
  crefisa: '#00537e', bs2: '#1226aa', parana: '#2b62ff', bari: '#101010', senff: '#2c356e', tribanco: '#054375', digimais: '#161a3d',
  semear: '#ffffff', omni: '#f2741a', banestes: '#004b8d', banese: '#256236', banpara: '#ea1c24', basa: '#ffffff', bnb: '#a71a3c',
  unicred: '#958146', ailos: '#ffffff', sisprime: '#0a3371', ifood: '#b5004c',
  shopee: '#ee4d2d', ngcash: '#000000', mb: '#e8550c', stone: '#ffffff', cora: '#fe3e6d', sumup: '#000000', efi: '#f37020',
  asaas: '#0038e5', pagueveloz: '#e8006f', atacadao: '#f87501', casasbahia: '#ffffff', midway: '#00595b', realize: '#000000',
  pefisa: '#010035', credsystem: '#00b2de', genial: '#00209e', agora: '#01464d', warren: '#d9835d',
};
/** Fundo liso na cor da marca, com a letra que se lê nela. Casas Bahia: branco com a faixa azul no terço de baixo. */
function naCorDaMarca(banco) {
  const cor = COR_MARCA[banco];
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
  const clara = r * .299 + g * .587 + b * .114 > 165 && banco !== 'casasbahia';
  return `background:${banco === 'casasbahia' ? 'linear-gradient(#fff 0 66.6%,#2e4da8 66.6%)' : cor};--cor-texto:${clara ? '#101114' : '#fff'}`;
}

/** O nome do banco, para o cartão de um banco fora da lista: o que a pessoa deu à conta. */
const nomeEscrito = (banco, c, conta) => (banco !== 'outros' ? BANCOS[banco]?.nome || conta?.nome : conta?.nome && conta.nome !== BANCOS.outros.nome ? conta.nome : c.apelido || 'Outro banco');

/** O banco do cartão: o da conta ligada a ele ou, sem conta, o que ficou gravado no cartão. */
export const bancoDoCartao = (c, conta) => (conta ? bancoValido(conta) : BANCOS[c.banco] ? c.banco : 'outros');

/** O fundo da capa de um cartão (telas/painel-olho.js): a cor dele, mais escura embaixo. */
export function fundoDoCartao(c, conta) {
  const banco = bancoDoCartao(c, conta), d = detalhesDe(banco, c.estilo, c.tipo);
  const cor = (d.arte && BASES[`${banco}-${d.arte}`]) || (COR_MARCA[banco] && naCorDaMarca(banco).match(/#[0-9a-f]{6}/i)?.[0]) || '#3b404b';
  return `radial-gradient(circle at 30% 18%,rgba(255,255,255,.1),transparent 60%),linear-gradient(150deg,rgba(0,0,0,.12),rgba(0,0,0,.68)),${cor === 'transparent' ? '#9fe870' : cor}`;
}

/** O cartão desenhado, em pé ou deitado como o de verdade. */
export function cartaoVisual(c, conta, { classe = '', atraso = 0, dono = '' } = {}) {
  const banco = bancoDoCartao(c, conta);
  const d = detalhesDe(banco, c.estilo, c.tipo);
  if (d.arte) {
    const pe = desenhadoEmPe(banco, c.estilo, c.tipo);
    const peca = (extra) => html`<span class="cc cc--${pe ? 'pe' : 'deitado'} cc--${banco} cc--arte ${d.claro ? 'cc--claro' : ''} ${extra}" style="--atraso:${atraso}ms"><span class="cc__face" style="background:${BASES[`${banco}-${d.arte}`]}">${desenhoDoCartao(banco, c, d, dono)}</span></span>`;
    // todos aparecem em pé (pedido de 01/jan/2027): o que é deitado só gira, com tudo escrito como no de verdade
    return pe ? peca(classe) : html`<span class="cc cc--em-pe cc--virado ${classe}" style="--atraso:${atraso}ms">${peca('')}</span>`;
  }
  const marca = COR_MARCA[banco];
  return html`<span class="cc cc--deitado cc--generico cc--${marca ? 'marca' : c.cor || 'grafite'} ${classe}" style="--atraso:${atraso}ms"><span class="cc__face" ${marca ? html`style="${naCorDaMarca(banco)}"` : ''}>
    ${marca ? html`<img class="cc-logo" src="${ARTE}/neutro/${banco}.png" alt="${BANCOS[banco].nome}">` : html`<b class="cc-banco">${nomeEscrito(banco, c, conta)}</b>`}
    ${seguro(CHIP)}${seguro(ONDA)}${seguro(ladoDireito(MARCAS[BANDEIRAS[c.bandeira] ? c.bandeira : bandeiraPadrao(banco, c.tipo)] || ''))}</span></span>`;
}

/** A informação do cartão, sempre no mesmo lugar e do mesmo jeito: embaixo dele, nunca desenhada na frente. */
export const legendaDoCartao = (c) => `•••• ${String(c.final).replace(/[^0-9•]/g, '')} · ${c.tipo === 'debito' ? 'Débito' : 'Crédito'}`;
