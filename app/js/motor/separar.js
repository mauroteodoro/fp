// PJ (arquivo 04, item 3): de cada recebimento, quanto separar para o imposto e
// para o pró-labore. As porcentagens são da pessoa; o app não calcula o tributo.
import { arredondar, paraNumero } from './dinheiro.js';

export const lerSeparacao = (perfilNorte = {}) => {
  const s = perfilNorte?.separaPJ;
  return s ? { imposto: paraNumero(s.imposto), prolabore: paraNumero(s.prolabore) } : null;
};

export function validarSeparacao({ imposto, prolabore }) {
  if ([imposto, prolabore].some((n) => n < 0 || n > 100)) return 'Cada porcentagem vai de 0 a 100.';
  if (imposto + prolabore > 100) return 'Imposto e pró-labore juntos passam de 100%.';
  return imposto + prolabore > 0 ? '' : 'Preencha pelo menos uma das duas.';
}

export function separar(recebido, { imposto, prolabore }) {
  const v = Math.max(0, paraNumero(recebido));
  const i = arredondar((v * imposto) / 100);
  const p = arredondar((v * prolabore) / 100);
  return { imposto: i, prolabore: p, resto: arredondar(v - i - p) };
}
