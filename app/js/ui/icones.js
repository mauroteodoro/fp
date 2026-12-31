// Um só sistema de ícones: cheios, do Phosphor (rodada 3, item 6). Os desenhos
// são gerados por tools/gerar-icones.py em icones-solidos.js.
import { seguro } from './dom.js';
import { SOLIDOS } from './icones-solidos.js';

// Figuras têm no mínimo 24px; setas e sinais dentro de botões e linhas ficam do tamanho pedido.
const SINAIS = new Set(['seta', 'baixo', 'cima', 'voltar', 'fechar', 'mais', 'entrada', 'saida', 'pagar', 'ordenar', 'externo']);

export const icone = (nome, tamanho = 20, classe = '') => {
  const t = SINAIS.has(nome) ? tamanho : Math.max(tamanho, 24);
  return seguro(`<svg class="ic${classe && ` ${classe}`}" width="${t}" height="${t}" viewBox="0 0 256 256" aria-hidden="true">${SOLIDOS[nome] || ''}</svg>`);
};
