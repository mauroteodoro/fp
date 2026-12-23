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
  a: 'M958 139C1100 139 1216 255 1216 397C1216 539 1100 655 958 655C816 655 700 539 700 397C700 255 816 139 958 139ZM958 253C878 253 814 317 814 397C814 477 878 541 958 541C1038 541 1102 477 1102 397C1102 317 1038 253 958 253ZM1102 147H1216V647H1102Z',
  r: 'M1276 147H1576V261H1476A86 86 0 0 0 1390 347V647H1276Z',
  d: 'M1874 139C2016 139 2132 255 2132 397C2132 539 2016 655 1874 655C1732 655 1616 539 1616 397C1616 255 1732 139 1874 139ZM1874 253C1794 253 1730 317 1730 397C1730 477 1794 541 1874 541C1954 541 2018 477 2018 397C2018 317 1954 253 1874 253ZM2018 0H2132V647H2018Z',
};
export const LOGOTIPO = { largura: 2132, altura: 655, base: 647 };
export const CAMINHO_LOGOTIPO = CAMINHO_SIMBOLO + Object.values(LETRAS).join('');

/** Onde cada letra começa e termina (para a abertura). */
export const CAIXAS = { a: [700, 1216], r: [1276, 1576], d: [1616, 2132] };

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
