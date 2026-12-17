// Logo do Norte: N de três peças no estilo do vídeo "Monofirm" (faixas inclinadas chapadas,
// cantos obtusos arredondados, agudos vivos); a haste direita termina em ponta para o norte.
// Desenho gerado em grade de 118 x 100; usa currentColor, então segue o tema (var(--tinta)).
import { seguro } from './dom.js';

export const CAMINHO_LOGO = 'M0.00 90.00A10.00 10.00 0 0 0 10.00 100.00L24.00 100.00A10.00 10.00 0 0 0 34.00 90.00L34.00 64.33A22.00 22.00 0 0 0 30.19 51.96L0.00 7.56ZM34.00 0.00L5.14 0.00L70.09 95.51A10.26 10.26 0 0 0 78.57 100.00L84.00 100.00L112.86 100.00L47.91 4.49A10.26 10.26 0 0 0 39.43 0.00ZM84.00 41.52A3.00 3.00 0 0 0 84.52 43.21L118.00 92.44L118.00 24.76A3.00 3.00 0 0 0 117.44 23.02L101.00 0.00L84.56 23.02A3.00 3.00 0 0 0 84.00 24.76Z';

export function logo(tamanho = 40) {
  return seguro(`<svg class="logo" width="${tamanho}" height="${tamanho}" viewBox="-7 -16 132 132" fill="currentColor" role="img" aria-label="Norte"><path d="${CAMINHO_LOGO}"/></svg>`);
}
