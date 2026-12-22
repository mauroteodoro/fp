// O desenho de cada cartão, copiado do cartão de verdade de cada banco (fotos
// de 22/dez/2026). O número não aparece: só os 4 últimos dígitos. Bancos sem
// desenho próprio usam o genérico, na cor escolhida. Estilo em estilo/cartoes.css.
import { html, seguro } from './dom.js';
import { bancoValido } from './selo.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { corDoBanco } from '../motor/cartoes.js';

/** Bancos com desenho fiel; os "em pé" são impressos na vertical. */
export const MODELOS = { itau: 'em-pe', mp: 'em-pe', pagbank: 'em-pe', revolut: 'deitado', caixa: 'deitado', bradesco: 'deitado', santander: 'deitado' };
/**
 * Aparências de cada banco: [id, nome]. A primeira é o padrão ('' no cartão
 * gravado) e, nos bancos em MODELOS, é a copiada da foto do cartão de verdade;
 * as outras mudam cor e acabamento sobre o mesmo desenho.
 */
export const ESTILOS = {
  itau: [['', 'Laranja'], ['preto', 'Preto'], ['grafite', 'Grafite metálico'], ['marinho', 'Azul-marinho'], ['azul', 'Azul'], ['dourado', 'Dourado'], ['prata', 'Prata'], ['vinho', 'Vinho'], ['verde', 'Verde']],
  mp: [['', 'Preto'], ['grafite', 'Grafite'], ['marinho', 'Azul-marinho'], ['azul', 'Azul'], ['dourado', 'Dourado']],
  pagbank: [['', 'Preto'], ['amarelo', 'Amarelo'], ['verde', 'Verde'], ['grafite', 'Grafite']],
  revolut: [['', 'Roxo'], ['preto', 'Preto metálico'], ['grafite', 'Cinza espacial'], ['prata', 'Prata'], ['dourado', 'Dourado'], ['rose', 'Ouro rosé'], ['branco', 'Branco'], ['lavanda', 'Lavanda'], ['marinho', 'Azul-marinho']],
  caixa: [['', 'Azul'], ['preto', 'Preto'], ['grafite', 'Grafite'], ['marinho', 'Azul-marinho'], ['vinho', 'Vinho']],
  inter: [['', 'Laranja'], ['dourado', 'Dourado'], ['prata', 'Prata'], ['preto', 'Preto'], ['win', 'Preto e laranja']],
  bradesco: [['', 'Vermelho'], ['preto', 'Preto'], ['marinho', 'Azul-marinho'], ['grafite', 'Grafite metálico'], ['prata', 'Prata'], ['dourado', 'Dourado']],
  santander: [['', 'Vermelho'], ['preto', 'Preto'], ['vinho', 'Vinho'], ['grafite', 'Grafite metálico'], ['prata', 'Prata'], ['dourado', 'Dourado']],
  outros: [['', 'Cor do banco'], ['preto', 'Preto'], ['grafite', 'Grafite'], ['prata', 'Prata'], ['dourado', 'Dourado'], ['azul', 'Azul'], ['verde', 'Verde'], ['roxo', 'Roxo'], ['vinho', 'Vinho']],
};
export const estilosDoBanco = (banco) => ESTILOS[banco] || ESTILOS.outros;
const classeDoEstilo = (c, banco) => (c.estilo && estilosDoBanco(banco).some(([id]) => id === c.estilo) ? `cc-e cc-e--${c.estilo}` : '');

export const bandeiraPadrao = (banco, tipo) => (banco === 'itau' && tipo === 'debito' ? 'master' : banco in MODELOS ? 'visa' : 'master');

const ARTE = '../assets/cartoes';
const VISA = `<svg class="cc-visa" viewBox="0 8.2 24 7.6" role="img" aria-label="Visa"><path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"/></svg>`;
const MASTER = '<svg class="cc-master" viewBox="0 0 38 24" role="img" aria-label="Mastercard"><circle cx="12" cy="12" r="11.4" fill="#c1242b" stroke="#fff" stroke-width=".7"/><circle cx="26" cy="12" r="11.4" fill="#f3a81c" stroke="#fff" stroke-width=".7"/><path d="M19 3a11.400 11.400 0 0 1 0 18a11.400 11.400 0 0 1 0-18z" fill="#e8731f"/></svg>';
const ONDA = '<svg class="cc-onda" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.500a5 5 0 0 1 0 7M9.500 6a9 9 0 0 1 0 12M14 3.500a13 13 0 0 1 0 17"/></svg>';

const chip = (metal, emPe) => {
  const [a, b] = metal === 'ouro' ? ['#f4dd95', '#c9a24c'] : ['#e9e9e6', '#a7a8a6'];
  const id = `chip-${metal}`;
  return `<svg class="cc-chip" viewBox="${emPe ? '0 0 30 40' : '0 0 40 30'}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs><g${emPe ? ' transform="translate(30 0) rotate(90)"' : ''}><rect width="40" height="30" rx="5" fill="url(#${id})"/><path d="M0 10h11l3 3v4l-3 3H0M40 10H29l-3 3v4l3 3h11M14 0l6 7 6-7M14 30l6-7 6 7M20 7v16" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".8"/></g></svg>`;
};

// "MERCADO PAGO" em verniz, traçado letra por letra sobre a foto do cartão dele
// já sem perspectiva (cartão = 1000 x 1586; as linhas 2 e 3 em escala 1/2).
let desenho = 0; // ids de degradê únicos por cartão

/** Alto-relevo com verniz: quina clara em cima, sombra embaixo e um brilho que anda com o celular. */
const relevo = (formas) => {
  const id = `v${desenho += 1}`;
  return `<svg class="cc-agua" viewBox="0 0 1000 1586" preserveAspectRatio="none" aria-hidden="true"><defs>
<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="1586" x2="1000" y2="0"><stop stop-color="#020203"/><stop offset=".55" stop-color="#08080a"/><stop offset="1" stop-color="#17181a"/></linearGradient>
<linearGradient id="${id}b" data-verniz gradientUnits="userSpaceOnUse" x1="0" y1="1000" x2="1000" y2="300"><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".2"/><stop offset=".68" stop-color="#fff" stop-opacity="0"/></linearGradient>
<g id="${id}f" fill-rule="evenodd">${formas}</g></defs>
<use href="#${id}f" x="-3" y="-4" fill="#fff" fill-opacity=".17"/><use href="#${id}f" x="3" y="5" fill="#000" fill-opacity=".75"/>
<use href="#${id}f" fill="url(#${id})"/><use href="#${id}f" fill="url(#${id}b)"/></svg>`;
};

// "MERCADO PAGO", traçado letra por letra sobre a foto do cartão já sem
// perspectiva (cartão = 1000 x 1586; as linhas 2 e 3 em escala 1/2).
const LETRAS_MP = `<path d="M0 117H69L130 268L190 118H297V404H219V222L152 404H108L42 225V404H0Z"/><path d="M335 118H550V184H412V226H535V292H412V340H550V404H335Z"/><path d="M583 118H700C780 118 829 160 829 222C829 262 808 290 775 302L828 404H742L697 320H660V404H583ZM660 183V246H712C738 246 752 233 752 214C752 195 738 183 712 183Z"/>
<g transform="translate(0 430) scale(.5)"><path d="M445 185C400 90 310 30 200 30C60 30-30 150-30 320C-30 490 60 615 210 615C320 615 400 560 445 470L320 408C295 455 260 485 205 485C128 485 74 412 74 320C74 232 132 162 215 162C262 162 294 190 315 243Z"/><path d="M620 44H815L1018 610H850L810 530H600L578 608H405ZM715 207L652 400H780Z"/><path d="M1032 45H1230C1450 45 1590 170 1590 325C1590 500 1440 612 1230 612H1026ZM1185 178V485H1260C1360 485 1433 420 1433 322C1433 240 1360 178 1270 178Z"/><path d="M1598 334a292 292 0 1 0 584 0a292 292 0 1 0-584 0ZM1753 333a135 163 0 1 0 270 0a135 163 0 1 0-270 0Z"/></g>
<g transform="translate(0 770) scale(.5)"><path d="M-20 22H250C360 30 425 100 425 205C425 320 340 390 210 390H92V572H-20ZM92 150V262H205C245 262 270 240 270 207C270 175 245 150 205 150Z"/><path d="M545 27H735L940 578H782L747 498H515L495 575H333ZM638 192L574 377H702Z"/><path d="M1447 160C1390 70 1300 22 1190 22C1020 22 892 150 892 312C892 480 1020 592 1195 592C1310 592 1400 540 1457 485V268H1180V390H1327V435C1290 455 1245 465 1195 465C1100 465 1040 395 1040 312C1040 222 1105 155 1195 155C1250 155 1295 180 1322 220Z"/><path d="M1475 315a295 290 0 1 0 590 0a295 290 0 1 0-590 0ZM1628 315a155 160 0 1 0 310 0a155 160 0 1 0-310 0Z"/></g>`;
// O símbolo do PagBank em tamanho grande, também traçado sobre a foto.
const SIMBOLO_PAGBANK = `<path d="M640 -10C652 -2 688 16 715 35C742 54 776 76 805 105C834 134 866 173 890 210C914 247 933 286 948 325C963 364 972 406 978 445C984 484 985 524 984 560C983 596 979 629 972 660C965 691 955 718 942 745C929 772 912 798 893 825C874 852 850 880 825 905C800 930 769 952 740 975C711 998 682 1025 650 1045C618 1065 585 1082 550 1095C515 1108 475 1118 440 1122C405 1126 377 1124 340 1120C303 1116 258 1107 220 1096C182 1085 148 1070 110 1052C72 1034 10 996 -10 985L-10 948C3 958 42 991 70 1008C98 1025 128 1038 160 1048C192 1058 225 1065 260 1068C295 1071 334 1070 370 1064C406 1058 442 1049 475 1032C508 1015 524 985 565 960C606 935 672 917 720 880C768 843 824 803 850 740C876 677 873 550 878 500C883 450 882 466 882 440C882 414 882 377 876 345C870 313 862 281 848 250C834 219 816 189 795 160C774 131 748 103 720 75C692 47 643 4 628 -10Z"/><path d="M-10 330C5 318 47 275 80 258C113 241 153 235 190 230C227 225 265 227 300 230C335 233 367 240 400 250C433 260 469 274 500 292C531 310 562 338 585 360C608 382 631 414 640 425L590 450C578 436 547 389 520 365C493 341 462 320 430 305C398 290 363 279 330 272C297 265 262 263 230 264C198 265 168 270 140 278C112 286 85 299 60 315C35 331 2 365 -10 375Z"/><path d="M370 689a281 281 0 1 0 562 0a281 281 0 1 0-562 0ZM408 688a245 245 0 1 0 490 0a245 245 0 1 0-490 0Z"/><path d="M-10-10H95C55 5 20 30-10 70Z"/>`;

const numero = (c) => `<span class="cc-final">•••• ${String(c.final).replace(/[^0-9•]/g, '')}</span>`;

/** Miolo de cada modelo. `rotulo`: o que o cartão de verdade traz escrito. */
function miolo(banco, c, conta, dono) {
  const debito = c.tipo === 'debito';
  const bandeira = c.bandeira || bandeiraPadrao(banco, c.tipo);
  const marca = bandeira === 'master' ? MASTER : bandeira === 'visa' ? VISA : bandeira === 'elo' ? '<b class="cc-elo">elo</b>' : '';
  const tipo = debito ? 'débito' : 'crédito';
  if (banco === 'itau') {
    return html`<span class="cc-marca">${seguro(marca)}<small>${c.nome || tipo}</small></span>${seguro(chip('prata', true))}
      <img class="cc-itau" src="${ARTE}/itau.svg" alt="Itaú">${seguro(numero(c))}`;
  }
  if (banco === 'mp') {
    return html`${seguro(relevo(LETRAS_MP))}${seguro(chip('prata', true))}${seguro(ONDA)}
      <img class="cc-mao" src="${ARTE}/mp.png" alt="Mercado Pago">${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${c.nome || tipo}</small>`;
  }
  if (banco === 'pagbank') {
    return html`${seguro(relevo(SIMBOLO_PAGBANK))}${seguro(marca)}${seguro(chip('prata', true))}${seguro(ONDA)}
      <span class="cc-dono">${c.nome || dono || ''}</span>
      <span class="cc-pagbank"><img src="${ARTE}/pagbank.svg" alt=""><b>PagBank</b></span>${seguro(numero(c))}<small class="cc-tipo">${tipo}</small>`;
  }
  if (banco === 'revolut') {
    return html`<img class="cc-revolut" src="../assets/bancos/transparente/revolut.png" alt="Revolut">${seguro(chip('prata'))}
      ${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${c.nome || tipo}</small>`;
  }
  if (banco === 'bradesco' || banco === 'santander') {
    return html`<span class="cc-casa"><img src="${ARTE}/${banco}.svg" alt=""><b>${banco === 'bradesco' ? 'bradesco' : 'Santander'}</b></span>
      <small class="cc-tipo">${c.nome || tipo}</small>${seguro(chip(c.estilo === 'prata' ? 'prata' : 'ouro'))}${seguro(ONDA)}${seguro(marca)}${seguro(numero(c))}`;
  }
  const rotulo = c.nome || (conta?.tipo === 'poupanca' ? 'Poupança' : tipo);
  return html`<small class="cc-rotulo">${rotulo}</small><img class="cc-x" src="${ARTE}/caixa-x.svg" alt="Caixa">${seguro(chip('ouro'))}
    <span class="cc-marca">${seguro(marca)}${debito && bandeira === 'visa' ? html`<small>Electron</small>` : ''}</span>${seguro(numero(c))}`;
}

/** O cartão desenhado. */
export function cartaoVisual(c, conta, { classe = '', atraso = 0, dono = '' } = {}) {
  const banco = conta ? bancoValido(conta) : 'outros';
  const formato = MODELOS[banco];
  if (formato) {
    return html`<span class="cc cc--${formato} cc--${banco} ${classeDoEstilo(c, banco)} ${classe}" style="--atraso:${atraso}ms"><span class="cc__face">
      <span class="cc__brilho" aria-hidden="true"></span>${miolo(banco, c, conta, dono)}</span></span>`;
  }
  const nome = conta ? BANCOS[banco]?.nome || conta.nome : 'Conta';
  const logo = logoDoBanco(banco);
  const bandeira = c.bandeira || 'master';
  return html`<span class="cc cc--deitado cc--generico cc--${c.cor || corDoBanco(banco)} ${classeDoEstilo(c, banco)} ${classe}" style="--atraso:${atraso}ms"><span class="cc__face">
    <span class="cc__brilho" aria-hidden="true"></span>
    ${logo ? html`<img class="cc-logo cc-logo--${banco}" src="${logo}" alt="${nome}">` : html`<b class="cc-banco">${conta?.nome || nome}</b>`}
    <small class="cc-tipo">${c.tipo === 'debito' ? 'débito' : 'crédito'}</small>${seguro(chip('ouro'))}${seguro(ONDA)}
    ${seguro(bandeira === 'master' ? MASTER : bandeira === 'visa' ? VISA : bandeira === 'elo' ? '<b class="cc-elo">elo</b>' : '')}
    ${seguro(numero(c))}<span class="cc-dono">${c.nome || ''}</span></span></span>`;
}
