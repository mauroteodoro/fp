// Marca do Varde (dez/2026). Varde é o nome norueguês e dinamarquês (do nórdico "varða") do marco de pedras que
// mostrava o caminho antes dos mapas. O símbolo é um marco: um V apoiado em duas
// pedras achatadas (escolha do Mauro, 23/dez), e é também a primeira letra do logotipo "Varde": "a", "r", "d" e "e"
// usam a mesma grade (traço 114, anéis de raio 258, linha de base em y = 647).
// Tudo em caminhos e em currentColor.
import { seguro } from './dom.js';

/** As pedras do símbolo, de baixo para cima (680 x 647). */
export const PEDRAS = {
  base: 'M107.7 585.4Q120.0 558.0 150.0 558.0L530.0 558.0Q560.0 558.0 572.3 585.4L587.7 619.6Q600.0 647.0 570.0 647.0L110.0 647.0Q80.0 647.0 92.3 619.6Z',
  meio: 'M204.6 453.2Q215.0 425.0 245.0 425.0L435.0 425.0Q465.0 425.0 475.4 453.2L489.6 491.8Q500.0 520.0 470.0 520.0L210.0 520.0Q180.0 520.0 190.4 491.8Z',
  topo: 'M18.5 28.5Q0.0 0.0 34.0 0.0L156.0 0.0Q190.0 0.0 208.6 28.5L321.4 201.5Q340.0 230.0 358.6 201.5L471.4 28.5Q490.0 0.0 524.0 0.0L646.0 0.0Q680.0 0.0 661.5 28.5L448.5 356.5Q430.0 385.0 396.0 385.0L284.0 385.0Q250.0 385.0 231.5 356.5Z',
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
  e: 'M2591.1 447A258 258 0 1 0 2510.6 588.7L2434.4 504A144 144 0 0 1 2203 447ZM2203 347A144 144 0 0 1 2473 347Z',
};
export const LOGOTIPO = { largura: 2596, altura: 655, base: 647 };
export const CAMINHO_LOGOTIPO = CAMINHO_SIMBOLO + Object.values(LETRAS).join('');

/** Onde cada letra começa e termina (para a abertura). */
export const CAIXAS = { a: [598, 1114], r: [1174, 1474], d: [1514, 2030], e: [2080, 2596] };

/** Símbolo da marca com a altura dada em px. */
export function logo(tamanho = 40) {
  const largura = Math.round(tamanho * SIMBOLO.largura / SIMBOLO.altura);
  return seguro(`<svg class="logo" width="${largura}" height="${tamanho}" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" fill="currentColor" role="img" aria-label="Varde"><path d="${CAMINHO_SIMBOLO}"/></svg>`);
}

/** Logotipo "Varde" com a altura dada em px (a largura acompanha a proporção). */
export function logotipo(altura = 28) {
  const largura = Math.round(altura * LOGOTIPO.largura / LOGOTIPO.altura);
  return seguro(`<svg class="logotipo" width="${largura}" height="${altura}" viewBox="0 0 ${LOGOTIPO.largura} ${LOGOTIPO.altura}" fill="currentColor" role="img" aria-label="Varde"><path d="${CAMINHO_LOGOTIPO}"/></svg>`);
}

/** O V se empilhando, pedra por pedra, enquanto algo carrega (estilo/folhas.css). */
export const carregando = (rotulo = 'Pensando') => seguro(`<svg class="empilha" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" fill="currentColor" role="img" aria-label="${rotulo}">${Object.values(PEDRAS).map((d) => `<path d="${d}"/>`).join('')}</svg>`);
