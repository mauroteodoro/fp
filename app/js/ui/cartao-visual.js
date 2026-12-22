// O desenho de cada cartão, copiado do cartão de verdade de cada banco (fotos
// de 22/dez/2026). O número não aparece: só os 4 últimos dígitos. Bancos sem
// desenho próprio usam o genérico, na cor escolhida. Estilo em estilo/cartoes.css.
import { html, seguro } from './dom.js';
import { bancoValido } from './selo.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { corDoBanco } from '../motor/cartoes.js';

/** Bancos com desenho fiel; os "em pé" são impressos na vertical. */
export const MODELOS = { itau: 'em-pe', mp: 'em-pe', pagbank: 'em-pe', inter: 'em-pe', revolut: 'deitado', caixa: 'deitado', bradesco: 'deitado', santander: 'deitado', nubank: 'deitado', original: 'deitado' };
/**
 * Aparências de cada banco: [id, nome, detalhes]. Só entram cartões que existem
 * (conferidos em 22/dez/2026); a primeira é o padrão ('' no cartão gravado).
 * Detalhes: `bandeira` (sugerida), `nivel` (o que vem escrito junto) e `selo`.
 */
export const ESTILOS = {
  itau: [['', 'Platinum laranja', { nivel: 'Platinum' }],
    ['personnalite', 'Personnalité', { bandeira: 'visa', nivel: 'Signature', selo: 'Personnalité' }],
    ['personblack', 'Personnalité Black', { bandeira: 'master', nivel: 'black', selo: 'Personnalité' }],
    ['uniclass', 'Uniclass', { bandeira: 'visa', nivel: 'Signature', selo: 'Uniclass' }],
    ['azul', 'Azul', { bandeira: 'visa', nivel: 'Platinum', selo: 'Azul' }],
    ['azulinfinite', 'Azul Infinite', { bandeira: 'visa', nivel: 'Infinite', selo: 'Azul' }],
    ['latam', 'LATAM Pass Gold', { bandeira: 'master', nivel: 'gold', selo: 'LATAM PASS' }],
    ['latamblack', 'LATAM Pass Black', { bandeira: 'master', nivel: 'black', selo: 'LATAM PASS' }],
    ['pda', 'Pão de Açúcar', { bandeira: 'master', nivel: 'Platinum', selo: 'Pão de Açúcar' }],
    ['theone', 'The One', { bandeira: 'master', nivel: 'black', selo: 'the one' }]],
  mp: [['', 'Mercado Pago']],
  pagbank: [['', 'PagBank']],
  revolut: [['', 'Standard roxo'],
    ['metalpreto', 'Metal preto'],
    ['metalprata', 'Metal prata'],
    ['metaldourado', 'Metal dourado'],
    ['metalbronze', 'Metal bronze'],
    ['ultra', 'Ultra platinado']],
  caixa: [['', 'Azul'],
    ['gold', 'Gold', { nivel: 'Gold' }],
    ['platinum', 'Platinum', { nivel: 'Platinum' }],
    ['black', 'Black, Infinite ou Nanquim'],
    ['diners', 'Diners Club', { bandeira: 'elo', nivel: 'Diners Club' }]],
  inter: [['', 'Gold', { bandeira: 'master' }],
    ['platinum', 'Platinum', { bandeira: 'master' }],
    ['black', 'Prime', { bandeira: 'master' }],
    ['win', 'Win', { bandeira: 'master' }]],
  bradesco: [['', 'Platinum', { bandeira: 'visa', nivel: 'Platinum' }],
    ['nanquim', 'Elo Nanquim', { bandeira: 'elo', nivel: 'Nanquim' }],
    ['elomais', 'Elo Mais', { bandeira: 'elo', nivel: 'Mais' }],
    ['elografite', 'Elo Grafite', { bandeira: 'elo', nivel: 'Grafite' }],
    ['black', 'Mastercard Black', { bandeira: 'master', nivel: 'black' }],
    ['infinite', 'Visa Infinite', { bandeira: 'visa', nivel: 'Infinite' }],
    ['aeternum', 'Aeternum', { bandeira: 'visa', nivel: 'Infinite', selo: 'ÆTERNUM' }],
    ['prime', 'Prime', { bandeira: 'visa', nivel: 'Signature', selo: 'prime' }]],
  nubank: [['', 'Roxinho', { bandeira: 'master' }], ['ultravioleta', 'Ultravioleta', { bandeira: 'master' }]],
  original: [['', 'Black', { bandeira: 'master' }]],
  santander: [['', 'Free'],
    ['elite', 'Elite', { selo: 'ELITE' }],
    ['unique', 'Unique', { selo: 'UNIQUE' }],
    ['unlimited', 'Unlimited', { selo: 'UNLIMITED' }],
    ['smilesgold', 'GOL Smiles Gold', { bandeira: 'visa', nivel: 'Gold', selo: 'GOL Smiles' }],
    ['smilesplatinum', 'GOL Smiles Platinum', { bandeira: 'visa', nivel: 'Platinum', selo: 'GOL Smiles' }],
    ['smilesinfinite', 'GOL Smiles Infinite', { bandeira: 'visa', nivel: 'Infinite', selo: 'GOL Smiles' }],
    ['aadvantage', 'AAdvantage', { bandeira: 'master', selo: 'AAdvantage' }]],
};
export const estilosDoBanco = (banco) => ESTILOS[banco] || [['', 'Cor do banco']];
/** Bandeira de uma aparência: a do cartão real que ela copia, ou a do banco. */
export const bandeiraDoEstilo = (banco, tipo, estilo) => (tipo === 'credito' && estilosDoBanco(banco).find(([id]) => id === estilo)?.[2]?.bandeira) || bandeiraPadrao(banco, tipo);
const classeDoEstilo = (c, banco) => (c.estilo && estilosDoBanco(banco).some(([id]) => id === c.estilo) ? `cc-e cc-e--${c.estilo}` : '');

/** Nome do modelo escolhido ("Prime", "Metal preto"); '' se o banco só tem um. */
export const nomeDoModelo = (banco, estilo) => {
  const lista = estilosDoBanco(banco);
  return lista.length > 1 ? (lista.find(([id]) => id === (estilo || '')) || lista[0])[1] : '';
};

export const bandeiraPadrao = (banco, tipo) => (['inter', 'nubank', 'original'].includes(banco) || (banco === 'itau' && tipo === 'debito') ? 'master' : banco in MODELOS ? 'visa' : 'master');

const ARTE = '../assets/cartoes';
const VISA = `<svg class="cc-visa" viewBox="0 8.2 24 7.6" role="img" aria-label="Visa"><path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"/></svg>`;
const MASTER = '<svg class="cc-master" viewBox="0 0 38 24" role="img" aria-label="Mastercard"><circle cx="12" cy="12" r="11.4" fill="#c1242b" stroke="#fff" stroke-width=".7"/><circle cx="26" cy="12" r="11.4" fill="#f3a81c" stroke="#fff" stroke-width=".7"/><path d="M19 3a11.400 11.400 0 0 1 0 18a11.400 11.400 0 0 1 0-18z" fill="#e8731f"/></svg>';
const ONDA = '<svg class="cc-onda" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.500a5 5 0 0 1 0 7M9.500 6a9 9 0 0 1 0 12M14 3.500a13 13 0 0 1 0 17"/></svg>';

const chip = (metal, emPe) => {
  const [a, b] = metal === 'ouro' ? ['#f4dd95', '#c9a24c'] : ['#e9e9e6', '#a7a8a6'];
  const id = `chip-${metal}`;
  return `<svg class="cc-chip" viewBox="${emPe ? '0 0 30 40' : '0 0 40 30'}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs><g${emPe ? ' transform="translate(30 0) rotate(90)"' : ''}><rect width="40" height="30" rx="5" fill="url(#${id})"/><path d="M0 10h11l3 3v4l-3 3H0M40 10H29l-3 3v4l3 3h11M14 0l6 7 6-7M14 30l6-7 6 7M20 7v16" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".8"/></g></svg>`;
};

/** O do Mercado Pago: três colunas e o desenho em forma de peixe no meio. */
const CHIP_MP = `<svg class="cc-chip" viewBox="0 0 80 104" aria-hidden="true"><defs><linearGradient id="chip-mp" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ecece9"/><stop offset=".55" stop-color="#b9bab8"/><stop offset="1" stop-color="#e4e4e1"/></linearGradient></defs><rect x="1" y="1" width="78" height="102" rx="9" fill="url(#chip-mp)" stroke="#2a4a6b" stroke-width="1.5"/><path d="M27 2V36M53 2V36M27 68V102M53 68V102M1 52H16M64 52H79M27 36V68M53 36V68M16 52Q40 22 70 52Q40 82 16 52M70 52L77 45M70 52L77 59" fill="none" stroke="#1e1e1c" stroke-opacity=".75" stroke-width="1.6"/><circle cx="60" cy="48" r="2.4" fill="#1e1e1c"/></svg>`;

/** O chip em pé do PagBank: três contatos em cima, três embaixo e a faixa do meio. */
const CHIP_PAGBANK = `<svg class="cc-chip" viewBox="0 0 80 104" aria-hidden="true"><defs><linearGradient id="chip-pag" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f3e7c8"/><stop offset=".55" stop-color="#cdbb8e"/><stop offset="1" stop-color="#efe2c0"/></linearGradient></defs><rect x="1" y="1" width="78" height="102" rx="9" fill="url(#chip-pag)" stroke="#1b1a17" stroke-width="2"/><path d="M27 2V33Q27 39 20 37Q14 36 14 40V66Q14 70 20 69Q27 67 27 73V102M53 2V33Q53 39 60 37Q66 36 66 40V66Q66 70 60 69Q53 67 53 73V102M1 37H20M60 37H79M1 69H20M60 69H79M27 35Q40 40 53 35M27 71Q40 66 53 71" fill="none" stroke="#2a2519" stroke-width="1.8"/></svg>`;

// "MERCADO PAGO" em verniz, traçado letra por letra sobre a foto do cartão dele
// já sem perspectiva (cartão = 1000 x 1586; as linhas 2 e 3 em escala 1/2).
let desenho = 0; // ids de degradê únicos por cartão

/** Alto-relevo com verniz: quina clara em cima, sombra embaixo e um brilho que anda com o celular. */
const relevo = (formas) => {
  const id = `v${desenho += 1}`;
  return `<svg class="cc-agua" viewBox="0 0 1000 1586" preserveAspectRatio="none" aria-hidden="true"><defs>
<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="1586" x2="1000" y2="0"><stop stop-color="#020203"/><stop offset=".55" stop-color="#08080a"/><stop offset="1" stop-color="#17181a"/></linearGradient>
<linearGradient id="${id}b" data-verniz gradientUnits="userSpaceOnUse" x1="0" y1="1000" x2="1000" y2="300"><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".09"/><stop offset=".68" stop-color="#fff" stop-opacity="0"/></linearGradient>
<g id="${id}f" fill-rule="evenodd">${formas}</g></defs>
<use href="#${id}f" x="-3" y="-4" fill="#fff" fill-opacity=".06"/><use href="#${id}f" x="3" y="5" fill="#000" fill-opacity=".75"/>
<use href="#${id}f" fill="url(#${id})"/><use href="#${id}f" fill="url(#${id}b)"/></svg>`;
};

// "MERCADO PAGO", traçado letra por letra sobre a foto do cartão já sem
// perspectiva (cartão = 1000 x 1586; as linhas 2 e 3 em escala 1/2).
const LETRAS_MP = `<path d="M0 117H69L130 268L190 118H297V404H219V222L152 404H108L42 225V404H0Z"/><path d="M335 118H550V184H412V226H535V292H412V340H550V404H335Z"/><path d="M583 118H700C780 118 829 160 829 222C829 262 808 290 775 302L828 404H742L697 320H660V404H583ZM660 183V246H712C738 246 752 233 752 214C752 195 738 183 712 183Z"/>
<path d="M220 517C195 470 152 441 105 441C22 441-42 507-42 588C-42 669 22 735 105 735C155 735 198 706 222 660L160 632C148 655 134 668 112 668C78 668 52 634 52 589C52 544 78 510 112 510C134 510 148 524 157 550Z"/>
<g transform="translate(0 430) scale(.5)"><path d="M620 44H815L1018 610H850L810 530H600L578 608H405ZM715 207L652 400H780Z"/><path d="M1032 45H1230C1450 45 1590 170 1590 325C1590 500 1440 612 1230 612H1026ZM1185 178V485H1260C1360 485 1433 420 1433 322C1433 240 1360 178 1270 178Z"/><path d="M1598 334a292 292 0 1 0 584 0a292 292 0 1 0-584 0ZM1753 333a135 163 0 1 0 270 0a135 163 0 1 0-270 0Z"/></g>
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
  const detalhes = estilosDoBanco(banco).find(([id]) => id === c.estilo)?.[2] || {};
  const { selo } = detalhes;
  const nivel = debito ? '' : detalhes.nivel; // "Black", "Infinite"… são de crédito
  const nomeDoSelo = selo ? html`<b class="cc-selo">${selo}</b>` : '';
  if (banco === 'inter') {
    return html`${seguro(marca)}${seguro(ONDA)}${seguro(chip('prata', true))}
      <span class="cc-dono">${dono || tipo}</span>${seguro(numero(c))}
      <img class="cc-inter" src="${ARTE}/inter.svg" alt="Inter">${c.estilo === 'win' ? html`<b class="cc-win">W</b>` : ''}`;
  }
  if (banco === 'itau') {
    return html`<span class="cc-marca">${seguro(marca)}<small>${nivel || tipo}</small></span>${seguro(chip('prata', true))}
      <img class="cc-itau" src="${ARTE}/itau.svg" alt="Itaú">${nomeDoSelo}${seguro(numero(c))}`;
  }
  if (banco === 'mp') {
    return html`${seguro(relevo(LETRAS_MP))}${seguro(CHIP_MP)}${seguro(ONDA)}
      <img class="cc-mao" src="${ARTE}/mp.png" alt="Mercado Pago">${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${tipo}</small>`;
  }
  if (banco === 'pagbank') {
    return html`${seguro(relevo(SIMBOLO_PAGBANK))}${seguro(marca)}${seguro(CHIP_PAGBANK)}${seguro(ONDA)}
      <span class="cc-dono">${dono}</span>
      <span class="cc-pagbank"><img src="${ARTE}/pagbank.svg" alt=""><b>PagBank</b></span>${seguro(numero(c))}`;
  }
  if (banco === 'revolut') {
    return html`<img class="cc-revolut" src="${ARTE}/revolut.svg" alt="Revolut">${seguro(chip('prata'))}
      ${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${tipo}</small>`;
  }
  if (banco === 'nubank') {
    const violeta = c.estilo === 'ultravioleta';
    return html`${seguro(chip('prata'))}${seguro(ONDA)}${violeta ? '' : seguro(marca)}
      <span class="cc-nome"><img src="${ARTE}/${violeta ? 'nu-prata' : 'nu'}.svg" alt="Nubank">${violeta ? '' : html`<b>${dono}</b>`}</span>${seguro(numero(c))}`;
  }
  if (banco === 'original') {
    return html`<i class="cc-hex"></i><i class="cc-hex"></i><img class="cc-original" src="${ARTE}/original.svg" alt="Original">
      ${seguro(chip('prata'))}${seguro(ONDA)}${seguro(marca)}<span class="cc-nome"><b>${dono}</b>${seguro(numero(c))}</span>`;
  }
  if (banco === 'bradesco' || banco === 'santander') {
    return html`<span class="cc-casa"><img src="${ARTE}/${banco}.svg" alt=""><b>${banco === 'bradesco' ? 'bradesco' : 'Santander'}</b></span>
      <small class="cc-tipo">${nivel || tipo}</small>${nomeDoSelo}${seguro(chip(['elomais', 'smilesgold'].includes(c.estilo) ? 'ouro' : 'prata'))}${seguro(ONDA)}${seguro(marca)}${seguro(numero(c))}`;
  }
  const rotulo = nivel || (conta?.tipo === 'poupanca' ? 'Poupança' : tipo);
  return html`<small class="cc-rotulo">${rotulo}</small><img class="cc-x" src="${ARTE}/caixa-x.svg" alt="Caixa">${seguro(chip(['platinum', 'black'].includes(c.estilo) ? 'prata' : 'ouro'))}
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
    ${seguro(numero(c))}</span></span>`;
}
