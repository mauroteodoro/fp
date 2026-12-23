// Marca do Vard (dez/2026). Vard vem do nórdico "varða", o marco de pedras que
// mostrava o caminho antes dos mapas. O símbolo é um V feito de três camadas de
// pedra empilhadas, e é também a primeira letra do logotipo "Vard": "a", "r" e "d"
// usam a mesma grade (traço 114, anéis de raio 258, linha de base em y = 647).
// Tudo em caminhos e em currentColor.
import { seguro } from './dom.js';

/** As pedras do símbolo, de baixo para cima (680 x 647). */
export const PEDRAS = {
  base: 'M172.7 481.7Q165.3 461.0 187.3 461.0L492.7 461.0Q514.7 461.0 507.3 481.7L455.4 626.3Q448.0 647.0 426.0 647.0L254.0 647.0Q232.0 647.0 224.6 626.3Z',
  meio: 'M95.3 265.7Q87.9 245.0 109.9 245.0L281.9 245.0Q303.9 245.0 311.3 265.7L332.6 325.1Q340.0 345.8 347.4 325.1L368.7 265.7Q376.1 245.0 398.1 245.0L570.1 245.0Q592.1 245.0 584.7 265.7L538.6 394.3Q531.2 415.0 509.2 415.0L170.8 415.0Q148.8 415.0 141.4 394.3Z',
  topo: 'M7.4 20.7Q0.0 0.0 22.0 0.0L194.0 0.0Q216.0 0.0 223.4 20.7L279.9 178.3Q287.4 199.0 265.4 199.0L93.4 199.0Q71.4 199.0 63.9 178.3ZM456.6 20.7Q464.0 0.0 486.0 0.0L658.0 0.0Q680.0 0.0 672.6 20.7L616.1 178.3Q608.6 199.0 586.6 199.0L414.6 199.0Q392.6 199.0 400.1 178.3Z',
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
