// O desenho de cada cartão, copiado do cartão de verdade de cada banco (fotos
// de 22/dez/2026). O número não aparece: só os 4 últimos dígitos. Bancos sem
// desenho próprio usam o genérico, na cor escolhida. Estilo em estilo/cartoes.css.
import { html, seguro } from './dom.js';
import { bancoValido } from './selo.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { corDoBanco } from '../motor/cartoes.js';

/** Bancos com desenho fiel; os "em pé" são impressos na vertical. */
export const MODELOS = { itau: 'em-pe', mp: 'em-pe', pagbank: 'em-pe', revolut: 'deitado', caixa: 'deitado' };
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
const AGUA_MP = `<svg class="cc-agua" viewBox="0 0 1000 1586" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mp-verniz" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#020203"/><stop offset=".55" stop-color="#08080a"/><stop offset="1" stop-color="#17181a"/></linearGradient></defs><g fill="url(#mp-verniz)" fill-rule="evenodd">
<path d="M0 117H69L130 268L190 118H297V404H219V222L152 404H108L42 225V404H0Z"/><path d="M335 118H550V184H412V226H535V292H412V340H550V404H335Z"/><path d="M583 118H700C780 118 829 160 829 222C829 262 808 290 775 302L828 404H742L697 320H660V404H583ZM660 183V246H712C738 246 752 233 752 214C752 195 738 183 712 183Z"/>
<g transform="translate(0 430) scale(.5)"><path d="M445 185C400 90 310 30 200 30C60 30-30 150-30 320C-30 490 60 615 210 615C320 615 400 560 445 470L320 408C295 455 260 485 205 485C105 485 38 415 38 320C38 230 105 162 205 162C255 162 292 190 315 243Z"/><path d="M620 44H815L1018 610H850L810 530H600L578 608H405ZM715 207L652 400H780Z"/><path d="M1032 45H1230C1450 45 1590 170 1590 325C1590 500 1440 612 1230 612H1026ZM1185 178V485H1260C1360 485 1433 420 1433 322C1433 240 1360 178 1270 178Z"/><path d="M1598 334a292 292 0 1 0 584 0a292 292 0 1 0-584 0ZM1753 333a135 163 0 1 0 270 0a135 163 0 1 0-270 0Z"/></g>
<g transform="translate(0 770) scale(.5)"><path d="M-20 22H250C360 30 425 100 425 205C425 320 340 390 210 390H92V572H-20ZM92 150V262H205C245 262 270 240 270 207C270 175 245 150 205 150Z"/><path d="M545 27H735L940 578H782L747 498H515L495 575H333ZM638 192L574 377H702Z"/><path d="M1447 160C1390 70 1300 22 1190 22C1020 22 892 150 892 312C892 480 1020 592 1195 592C1310 592 1400 540 1457 485V268H1180V390H1327V435C1290 455 1245 465 1195 465C1100 465 1040 395 1040 312C1040 222 1105 155 1195 155C1250 155 1295 180 1322 220Z"/><path d="M1475 315a295 290 0 1 0 590 0a295 290 0 1 0-590 0ZM1628 315a155 160 0 1 0 310 0a155 160 0 1 0-310 0Z"/></g></g></svg>`;
const AGUA_PAGBANK = '<svg class="cc-agua" viewBox="0 0 100 158.6" aria-hidden="true"><g fill="none" stroke="#000" stroke-opacity=".55"><circle cx="66" cy="66" r="23.500" stroke-width="3.400"/><path d="M-4 66C6 24 46 6 76 24c24 15 34 56 16 96" stroke-width="7"/><path d="M42 57C24 66 18 92 30 118c4 8 9 13 15 18" stroke-width="4"/></g></svg>';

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
    return html`${seguro(AGUA_MP)}${seguro(chip('prata', true))}${seguro(ONDA)}
      <img class="cc-mao" src="${ARTE}/mp.png" alt="Mercado Pago">${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${c.nome || tipo}</small>`;
  }
  if (banco === 'pagbank') {
    return html`${seguro(AGUA_PAGBANK)}${seguro(marca)}${seguro(chip('prata', true))}${seguro(ONDA)}
      <span class="cc-dono">${c.nome || dono || ''}</span>
      <span class="cc-pagbank"><img src="${ARTE}/pagbank.svg" alt=""><b>PagBank</b></span>${seguro(numero(c))}<small class="cc-tipo">${tipo}</small>`;
  }
  if (banco === 'revolut') {
    return html`<img class="cc-revolut" src="../assets/bancos/transparente/revolut.png" alt="Revolut">${seguro(chip('prata'))}
      ${seguro(marca)}${seguro(numero(c))}<small class="cc-tipo">${c.nome || tipo}</small>`;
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
    return html`<span class="cc cc--${formato} cc--${banco} ${classe}" style="--atraso:${atraso}ms"><span class="cc__face">
      <span class="cc__brilho" aria-hidden="true"></span>${miolo(banco, c, conta, dono)}</span></span>`;
  }
  const nome = conta ? BANCOS[banco]?.nome || conta.nome : 'Conta';
  const logo = logoDoBanco(banco);
  const bandeira = c.bandeira || 'master';
  return html`<span class="cc cc--deitado cc--generico cc--${c.cor || corDoBanco(banco)} ${classe}" style="--atraso:${atraso}ms"><span class="cc__face">
    <span class="cc__brilho" aria-hidden="true"></span>
    ${logo ? html`<img class="cc-logo cc-logo--${banco}" src="${logo}" alt="${nome}">` : html`<b class="cc-banco">${conta?.nome || nome}</b>`}
    <small class="cc-tipo">${c.tipo === 'debito' ? 'débito' : 'crédito'}</small>${seguro(chip('ouro'))}${seguro(ONDA)}
    ${seguro(bandeira === 'master' ? MASTER : bandeira === 'visa' ? VISA : bandeira === 'elo' ? '<b class="cc-elo">elo</b>' : '')}
    ${seguro(numero(c))}<span class="cc-dono">${c.nome || ''}</span></span></span>`;
}
