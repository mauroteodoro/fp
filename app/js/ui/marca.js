// Marca do Vard (01/jan/2027, escolhida pelo Mauro): o símbolo é um alfinete de mapa em V,
// cortado em três pedras; o nome é "vard" numa linha só. Um não encosta no outro: cada um
// vive sozinho, ou os dois lado a lado com a frase embaixo (`conjunto`). Tudo na cor do texto.
// Arquivos de origem: project-files marca-nova/passo-12/logo-final.
import { seguro } from './dom.js';

/** A caixa do símbolo. */
export const SIMBOLO = { caixa: '39 9 122 185', largura: 122, altura: 185 };
/** As três pedras, de cima para baixo. */
export const PEDRAS = [
  'M153 98.1L154.2 95.6L155.4 92.9L156.5 90.2L157.4 87.4L158.2 84.5L158.8 81.7L159.3 78.8L159.7 75.9L159.9 72.9L160 70L159.9 67L159.7 64.1L159.3 61.2L158.8 58.3L158.2 55.4L157.4 52.6L156.5 49.8L155.4 47L154.2 44.3L152.9 41.7L151.4 39.1L149.9 36.6L148.2 34.2L146.4 31.9L144.4 29.7L142.4 27.6L140.3 25.5L138 23.6L135.7 21.8L133.3 20.1L130.8 18.5L128.3 17.1L125.6 15.8L122.9 14.6L120.2 13.5L117.4 12.6L114.5 11.8L111.7 11.2L108.8 10.7L105.9 10.3L102.9 10.1L100 10L97 10.1L94.1 10.3L91.2 10.7L88.3 11.2L85.4 11.8L82.6 12.6L79.8 13.5L77 14.6L74.3 15.8L71.7 17.1L69.1 18.6L66.6 20.1L64.2 21.8L61.9 23.6L59.7 25.6L57.6 27.6L55.5 29.7L53.6 32L51.8 34.3L50.1 36.7L48.5 39.2L47.1 41.7L46.1 43.7L45.1 45.7L44 48.4L43.3 50.5L42.6 52.6L42 54.7L41.5 56.9L41 59L40.6 61.2L40.3 64.1L40.1 66.3L40 68.5L40 70.8L40.1 73L40.3 75.8L40.5 78L41.2 81.7L41.6 83.9L42.2 86L42.8 88.1L43.5 90.2L44.9 93.7L45.8 95.7L46.8 97.7L56.2 115.5L56.5 115.9L56.9 116.2L57.2 116.3L57.7 116.4L144.5 112.9L144.9 112.8L145.2 112.6L145.6 112.1ZM121 68.3L120.9 70.4L120.5 72.4L120 74.4L119.3 76.3L118.4 78.2L117.3 80L116 81.6L114.6 83.1L113 84.5L111.4 85.7L109.6 86.7L107.7 87.5L105.8 88.2L103.8 88.7L101.7 88.9L99.7 89L97.6 88.9L95.6 88.5L93.6 88L91.7 87.3L89.8 86.4L88 85.3L86.4 84L84.9 82.6L83.5 81L82.3 79.4L81.3 77.6L80.5 75.7L79.8 73.8L79.3 71.8L79.1 69.7L79 67.7L79.1 65.6L79.5 63.6L80 61.6L80.7 59.6L81.6 57.8L82.7 56L84 54.4L85.4 52.9L87 51.5L88.6 50.4L90.4 49.3L92.3 48.5L94.2 47.8L96.2 47.3L98.3 47.1L100.3 47L102.4 47.1L104.4 47.5L106.4 48L108.3 48.7L110.2 49.6L112 50.7L113.6 52L115.1 53.4L116.5 55L117.7 56.6L118.7 58.4L119.5 60.3L120.2 62.2L120.7 64.2L120.9 66.3Z',
  'M73.8 148.7L74.1 149.1L74.5 149.4L74.8 149.5L75.2 149.6L123.9 151.1L124.2 151L124.5 150.9L125 150.7L125.2 150.5L125.4 150.2L139.8 123.1L139.9 122.8L139.9 122.5L139.9 122L139.8 121.7L139.6 121.3L139.2 121L138.8 120.8L138.3 120.7L63.1 123.7L62.6 123.8L62.1 124.2L61.7 124.7L61.6 125.3L61.7 125.9Z',
  'M95.6 189.7L96 190.3L96.3 190.7L96.8 191.2L97.2 191.5L97.8 191.8L98.3 192.1L99 192.2L99.5 192.3L100.2 192.3L100.8 192.3L101.5 192.1L102.1 191.9L102.6 191.6L103.2 191.2L103.6 190.8L104 190.3L104.4 189.7L119.8 160.7L120 160.2L119.9 159.5L119.7 159.1L119.3 158.7L118.9 158.5L118.4 158.4L81.1 157.2L80.6 157.3L80.3 157.4L79.9 157.7L79.7 157.9L79.5 158.4L79.4 158.8L79.5 159.3L79.6 159.6Z',
];
/** Em tamanho pequeno o símbolo leva um corte só. */
const PEQUENO = 'M153 98.1L154.2 95.6L155.4 92.9L156.5 90.2L157.4 87.4L158.2 84.5L158.8 81.7L159.3 78.8L159.7 75.9L159.9 72.9L160 70L159.9 67L159.7 64.1L159.3 61.2L158.8 58.3L158.2 55.4L157.4 52.6L156.5 49.8L155.4 47L154.2 44.3L152.9 41.7L151.4 39.1L149.9 36.6L148.2 34.2L146.4 31.9L144.4 29.7L142.4 27.6L140.3 25.5L138 23.6L135.7 21.8L133.3 20.1L130.8 18.5L128.3 17.1L125.6 15.8L122.9 14.6L120.2 13.5L117.4 12.6L114.5 11.8L111.7 11.2L108.8 10.7L105.9 10.3L102.9 10.1L100 10L97 10.1L94.1 10.3L91.2 10.7L88.3 11.2L85.4 11.8L82.6 12.6L79.8 13.5L77 14.6L74.3 15.8L71.7 17.1L69.1 18.6L66.6 20.1L64.2 21.8L61.9 23.6L59.7 25.6L57.6 27.6L55.5 29.7L53.6 32L51.8 34.3L50.1 36.7L48.5 39.2L47.1 41.7L45.8 44.3L44.9 46.3L44 48.4L43 51.1L42.4 53.3L41.8 55.5L41.2 58.3L40.8 60.5L40.5 62.7L40.2 65.6L40 67.8L40 70.7L40.1 73L40.3 75.8L40.5 78L40.9 80.3L41.6 83.9L42.2 86L42.8 88.1L44 91.6L45.5 95L47 98.1L61.2 125L61.5 125.3L61.9 125.6L62.2 125.8L62.7 125.8L138.6 123.5L139.1 123.4L139.6 123.1L140 122.6ZM124 68.4L123.8 70.7L123.5 73.1L122.8 75.3L122 77.5L121 79.7L119.7 81.7L118.3 83.5L116.7 85.2L114.9 86.8L113 88.2L111 89.3L108.8 90.3L106.6 91.1L104.3 91.6L102 91.9L99.6 92L97.3 91.8L94.9 91.5L92.7 90.8L90.5 90L88.3 89L86.3 87.7L84.5 86.3L82.8 84.7L81.2 82.9L79.8 81L78.7 79L77.7 76.8L76.9 74.6L76.4 72.3L76.1 70L76 67.6L76.2 65.3L76.5 62.9L77.2 60.7L78 58.5L79 56.3L80.3 54.3L81.7 52.5L83.3 50.8L85.1 49.2L87 47.8L89 46.6L91.2 45.7L93.4 44.9L95.7 44.4L98 44.1L100.4 44L102.7 44.2L105.1 44.5L107.3 45.1L109.5 46L111.7 47L113.7 48.3L115.5 49.7L117.2 51.3L118.8 53.1L120.2 55L121.3 57L122.3 59.2L123.1 61.4L123.6 63.7L123.9 66ZM95.6 189.7L96 190.3L96.3 190.7L96.8 191.2L97.2 191.5L97.9 191.9L98.5 192.1L99.1 192.2L99.7 192.3L100.3 192.3L101 192.2L101.7 192.1L102.2 191.8L102.8 191.5L103.3 191.1L103.7 190.7L104.1 190.1L131.8 138.1L131.9 137.8L132 137.5L132 137.2L131.9 136.9L131.7 136.4L131.5 136.2L131.2 136L130.8 135.8L130.3 135.7L70.5 137.6L70.2 137.6L69.8 137.8L69.4 138.1L69.2 138.3L69.1 138.6L69 139L69 139.5L69.2 139.9Z';
/** O nome: uma linha de espessura 13. */
export const NOME = { caixa: '1 7 271 120', largura: 271, altura: 120, linha: 'M8 62C22 62 26 120 42 120C56 120 58 62 76 62L112 62A29 29 0 1 0 141 91A29 29 0 0 0 112 62M141 62L141 104Q141 120 155 120Q169 120 169 104L169 78Q169 62 185 62L236 62A29 29 0 1 0 265 91A29 29 0 0 0 236 62M265 120L265 14' };
export const FRASE = 'De onde veio. Pra onde vai.';

const linhaDoNome = `<path d="${NOME.linha}" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
const pedras = PEDRAS.map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join('');

/** Símbolo da marca com a altura dada em px. */
export function logo(tamanho = 40) {
  const largura = Math.round(tamanho * SIMBOLO.largura / SIMBOLO.altura * 10) / 10;
  return seguro(`<svg class="logo" overflow="visible" width="${largura}" height="${tamanho}" viewBox="${SIMBOLO.caixa}" fill="currentColor" role="img" aria-label="Vard">${tamanho < 34 ? `<path fill-rule="evenodd" d="${PEQUENO}"/>` : pedras}</svg>`);
}

/** O nome "vard" com a altura dada em px (a largura acompanha a proporção). */
export function logotipo(altura = 28) {
  const largura = Math.round(altura * NOME.largura / NOME.altura);
  return seguro(`<svg class="logotipo" width="${largura}" height="${altura}" viewBox="${NOME.caixa}" role="img" aria-label="Vard">${linhaDoNome}</svg>`);
}

/** Símbolo, nome e frase juntos: o símbolo na altura do nome, a frase na largura dos dois. */
export function conjunto(largura = 220) {
  return seguro(`<svg class="logotipo logotipo--conjunto" width="${largura}" height="${Math.round(largura * 172 / 372)}" viewBox="0 0 372 172" role="img" aria-label="Vard. ${FRASE}"><svg width="79" height="120" viewBox="${SIMBOLO.caixa}" fill="currentColor">${pedras}</svg><svg x="101" width="271" height="120" viewBox="${NOME.caixa}">${linhaDoNome}</svg><text x="-1" y="163" textLength="374" lengthAdjust="spacingAndGlyphs" fill="currentColor" font-size="33" font-weight="600">${FRASE}</text></svg>`);
}

/** As pedras acendendo de baixo para cima, enquanto algo carrega (estilo/folhas.css). */
export const carregando = (rotulo = 'Pensando') => seguro(`<svg class="empilha" viewBox="${SIMBOLO.caixa}" fill="currentColor" role="img" aria-label="${rotulo}">${pedras}</svg>`);
