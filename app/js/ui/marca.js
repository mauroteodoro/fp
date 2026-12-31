// Marca do Vard (dez/2026). Vard vem do nórdico "varða", o marco de pedras que
// mostrava o caminho antes dos mapas. O símbolo é um marco: um V feito de três
// pedras empilhadas (31/dez: o desenho anterior, V sobre duas pedras, se lia "Y"), e é também a primeira letra do logotipo "Vard": "a", "r" e "d"
// usam a mesma grade (traço 114, anéis de raio 258, linha de base em y = 647).
// Tudo em caminhos e em currentColor.
import { seguro } from './dom.js';

/** As pedras do símbolo, de baixo para cima (680 x 647). */
export const PEDRAS = {
  base: 'M231.7 599.7Q224.5 581 244.5 581L435.5 581Q455.5 581 448.3 599.7L437.2 628.3Q430 647 410 647L270 647Q250 647 242.8 628.3Z',
  meio: 'M191.9 496.7Q184.7 478 204.7 478L475.3 478Q495.3 478 488.1 496.7L475.5 529.3Q468.3 548 448.3 548L231.7 548Q211.7 548 204.5 529.3Z',
  topo: 'M10.8 28Q0 0 30 0L150 0Q180 0 190.9 27.9L329.1 382.1Q340 410 350.9 382.1L489.1 27.9Q500 0 530 0L650 0Q680 0 669.2 28L518.9 417Q508.1 445 478.1 445L201.9 445Q171.9 445 161.1 417Z',
};
export const CAMINHO_SIMBOLO = Object.values(PEDRAS).join('');
export const SIMBOLO = { largura: 680, altura: 647 };
/** Compatibilidade com as telas guardadas, que importam CAMINHO_LOGO. */
export const CAMINHO_LOGO = CAMINHO_SIMBOLO;

/** As letras depois do V, já no lugar. */
export const LETRAS = {
  a: 'M856 139C998 139 1114 255 1114 397C1114 539 998 655 856 655C714 655 598 539 598 397C598 255 714 139 856 139ZM856 253C776 253 712 317 712 397C712 477 776 541 856 541C936 541 1000 477 1000 397C1000 317 936 253 856 253ZM1000 147H1114V647H1000Z',
  r: 'M1174 147H1474V261H1374A86 86 0 0 0 1288 347V647H1174Z',
  d: 'M1772 139C1914 139 2030 255 2030 397C2030 539 1914 655 1772 655C1630 655 1514 539 1514 397C1514 255 1630 139 1772 139ZM1772 253C1692 253 1628 317 1628 397C1628 477 1692 541 1772 541C1852 541 1916 477 1916 397C1916 317 1852 253 1772 253ZM1916 0H2030V647H1916Z',
};
export const LOGOTIPO = { largura: 2030, altura: 655, base: 647 };
export const CAMINHO_LOGOTIPO = CAMINHO_SIMBOLO + Object.values(LETRAS).join('');

/** Onde cada letra começa e termina (para a abertura). */
export const CAIXAS = { a: [598, 1114], r: [1174, 1474], d: [1514, 2030] };

/** Símbolo da marca com a altura dada em px. */
export function logo(tamanho = 40) {
  const largura = Math.round(tamanho * SIMBOLO.largura / SIMBOLO.altura);
  return seguro(`<svg class="logo" width="${largura}" height="${tamanho}" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" fill="currentColor" role="img" aria-label="Vard"><path d="${CAMINHO_SIMBOLO}"/></svg>`);
}

/** Logotipo "Vard" com a altura dada em px (a largura acompanha a proporção). */
export function logotipo(altura = 28) {
  const largura = Math.round(altura * LOGOTIPO.largura / LOGOTIPO.altura);
  return seguro(`<svg class="logotipo" width="${largura}" height="${altura}" viewBox="0 0 ${LOGOTIPO.largura} ${LOGOTIPO.altura}" fill="currentColor" role="img" aria-label="Vard"><path d="${CAMINHO_LOGOTIPO}"/></svg>`);
}

/** O V se empilhando, pedra por pedra, enquanto algo carrega (estilo/folhas.css). */
export const carregando = (rotulo = 'Pensando') => seguro(`<svg class="empilha" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" fill="currentColor" role="img" aria-label="${rotulo}">${Object.values(PEDRAS).map((d) => `<path d="${d}"/>`).join('')}</svg>`);
