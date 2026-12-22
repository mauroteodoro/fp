// Marca do Norte (dez/2026): o símbolo é o "o" com a agulha no meio (um disco
// redondo, com a estrela polar cuja ponta norte rompe o anel). O logotipo "norte"
// (minúsculo) é desenhado aqui, numa grade só: todos os traços têm 114 de espessura
// (inclusive o braço do "r" e a barra do "t"), "n", "r" e "e" têm a altura do "o"
// e o "e" é um anel do mesmo tamanho dele. Tudo em caminhos e em currentColor.
import { seguro } from './dom.js';

/** As letras do logotipo, já no lugar (2298 x 659; a linha de base fica em y = 647). */
export const LETRAS = {
  n: 'M0 147H230A200 200 0 0 1 430 347V647H316V347A86 86 0 0 0 230 261H200A86 86 0 0 0 114 347V647H0Z',
  o: 'M757.7 139.2L792.6 352.4 893.5 397 792.6 441.6 748 542.5 703.4 441.6 602.5 397 703.4 352.4 738.3 139.2A258 258 0 1 0 757.7 139.2Z',
  r: 'M1066 147H1366V261H1266A86 86 0 0 0 1180 347V647H1066Z',
  t: 'M1514 39H1628V147H1736V261H1628V647H1514V261H1406V147H1514Z',
  e: 'M2237.6 562.8A258 258 0 1 1 2291.6 454H1907.8A144 144 0 0 0 2150.3 489.6ZM1907.8 340A144 144 0 0 1 2172.2 340Z',
};
export const CAMINHO_LOGOTIPO = Object.values(LETRAS).join('');
export const LOGOTIPO = { largura: 2298, altura: 659, base: 647 };

/** Onde cada letra começa e termina, e a caixa e o centro do "o" (para a abertura). */
export const CAIXAS = { n: [0, 430], o: [490, 1006], r: [1066, 1366], t: [1406, 1736], e: [1782, 2298] };
export const O = { x: 490, lado: 516, topo: 139, centro: [748, 397] };

/** Símbolo isolado (o "o" com a agulha no meio), 532 x 532: cabeçalho, ícone e favicon. */
export const CAMINHO_SIMBOLO = 'M276 .2L312 220 416 266 312 312 266 416 220 312 116 266 220 220 256 .2A266 266 0 1 0 276 .2Z';
export const SIMBOLO = { largura: 532, altura: 532 };
/** Compatibilidade com as telas guardadas, que importam CAMINHO_LOGO. */
export const CAMINHO_LOGO = CAMINHO_SIMBOLO;

/** Símbolo da marca (o "o" com a agulha no meio) com a altura dada em px. */
export function logo(tamanho = 40) {
  const largura = Math.round(tamanho * SIMBOLO.largura / SIMBOLO.altura);
  return seguro(`<svg class="logo" width="${largura}" height="${tamanho}" viewBox="0 0 ${SIMBOLO.largura} ${SIMBOLO.altura}" fill="currentColor" role="img" aria-label="norte"><path fill-rule="evenodd" d="${CAMINHO_SIMBOLO}"/></svg>`);
}

/** Logotipo "norte" com a altura dada em px (a largura acompanha a proporção). */
export function logotipo(altura = 28) {
  const largura = Math.round(altura * LOGOTIPO.largura / LOGOTIPO.altura);
  return seguro(`<svg class="logotipo" width="${largura}" height="${altura}" viewBox="0 0 ${LOGOTIPO.largura} ${LOGOTIPO.altura}" fill="currentColor" role="img" aria-label="norte"><path fill-rule="evenodd" d="${CAMINHO_LOGOTIPO}"/></svg>`);
}
