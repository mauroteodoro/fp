// Marca do Vard (31/dez/2026, escolhida pelo Mauro): um anel com o V dentro. O anel é o
// mesmo da Carteira (quanto ainda dá para gastar); na abertura o V se desenha como um "certo".
// Logotipo: o símbolo e "vard" em minúsculas, na mesma grade (traço 114, anéis de raio
// 258, linha de base em y = 647). O símbolo usa --marca; as letras, a cor do texto.
import { seguro } from './dom.js';

/** O símbolo (655 x 655), em traços. */
export const SIMBOLO = { largura: 655, altura: 655 };
export const ANEL = { c: 327.5, r: 283, traco: 80, fundo: 0.24, cheio: 0.7 };
export const V = { traco: 92, pontos: [[205, 242], [327.5, 444], [450, 242]], certo: [[194, 334], [288, 438], [478, 224]] };
const ARCO = 'M327.5 44.5A283 283 0 1 1 58.4 415';
/** O "v" minúsculo do logotipo, ao lado do símbolo. */
export const LETRA_V = 'M745 147H871L960 500 1049 147H1175L1023 647H897Z';
/** Quanto "a", "r" e "d" andam para a direita para caber o símbolo antes do "v". */
export const DESLOCA = 637;

const simbolo = () => `<g class="marca-sym" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="${ANEL.c}" cy="${ANEL.c}" r="${ANEL.r}" stroke-width="${ANEL.traco}" opacity="${ANEL.fundo}"/><path class="marca-arco" d="${ARCO}" stroke-width="${ANEL.traco}"/><path class="marca-v" d="M${V.pontos.join('L')}" stroke-width="${V.traco}" pathLength="1"/></g>`;

/** As letras depois do "v", nas medidas da grade. */
export const LETRAS = {
  a: 'M856 139C998 139 1114 255 1114 397C1114 539 998 655 856 655C714 655 598 539 598 397C598 255 714 139 856 139ZM856 253C776 253 712 317 712 397C712 477 776 541 856 541C936 541 1000 477 1000 397C1000 317 936 253 856 253ZM1000 147H1114V647H1000Z',
  r: 'M1174 147H1474V261H1374A86 86 0 0 0 1288 347V647H1174Z',
  d: 'M1772 139C1914 139 2030 255 2030 397C2030 539 1914 655 1772 655C1630 655 1514 539 1514 397C1514 255 1630 139 1772 139ZM1772 253C1692 253 1628 317 1628 397C1628 477 1692 541 1772 541C1852 541 1916 477 1916 397C1916 317 1852 253 1772 253ZM1916 0H2030V647H1916Z',
};
export const LOGOTIPO = { largura: 2030 + DESLOCA, altura: 655, base: 647 };

/** Onde cada letra começa e termina (para a abertura). */
export const CAIXAS = { v: [745, 1175], a: [598 + DESLOCA, 1114 + DESLOCA], r: [1174 + DESLOCA, 1474 + DESLOCA], d: [1514 + DESLOCA, 2030 + DESLOCA] };

/** Símbolo da marca com a altura dada em px. */
export function logo(tamanho = 40) {
  return seguro(`<svg class="logo" width="${tamanho}" height="${tamanho}" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" role="img" aria-label="Vard">${simbolo()}</svg>`);
}

/** Logotipo "Vard" com a altura dada em px (a largura acompanha a proporção). */
export function logotipo(altura = 28) {
  const largura = Math.round(altura * LOGOTIPO.largura / LOGOTIPO.altura);
  return seguro(`<svg class="logotipo" width="${largura}" height="${altura}" viewBox="0 0 ${LOGOTIPO.largura} ${LOGOTIPO.altura}" fill="currentColor" role="img" aria-label="Vard">${simbolo()}<path d="${LETRA_V}"/><path transform="translate(${DESLOCA} 0)" d="${Object.values(LETRAS).join('')}"/></svg>`);
}

/** O anel girando e o V se desenhando, enquanto algo carrega (estilo/folhas.css). */
export const carregando = (rotulo = 'Pensando') => seguro(`<svg class="empilha" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" role="img" aria-label="${rotulo}">${simbolo()}</svg>`);
