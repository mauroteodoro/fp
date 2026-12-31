// Potes (arquivo 04, item 5): a entrada do mês dividida em quatro destinos, com
// porcentagens que a pessoa escolhe. Só mostra a divisão; não move dinheiro.
import { arredondar } from './dinheiro.js';

export const POTES = [
  { id: 'essenciais', nome: 'Essenciais', padrao: 55, o: 'moradia, comida, transporte e contas' },
  { id: 'lazer', nome: 'Lazer', padrao: 10, o: 'o que dá gosto, sem culpa' },
  { id: 'reserva', nome: 'Reserva de emergência', padrao: 20, o: 'para o imprevisto e os meses sem renda' },
  { id: 'independencia', nome: 'Independência financeira', padrao: 15, o: 'dinheiro investido que não se gasta' },
];

export const potesPadrao = () => Object.fromEntries(POTES.map((p) => [p.id, p.padrao]));

/** Porcentagens inteiras ou com vírgula, de 0 a 100, somando 100. */
export function validarPotes(partes) {
  const v = POTES.map((p) => Number(partes[p.id]) || 0);
  if (v.some((n) => n < 0 || n > 100)) return 'Cada pote vai de 0 a 100%.';
  const soma = arredondar(v.reduce((s, n) => s + n, 0));
  return soma === 100 ? '' : `A soma precisa dar 100%. Hoje dá ${String(soma).replace('.', ',')}%.`;
}

export const dividir = (total, partes) => POTES.map((p) => {
  const pct = Number(partes?.[p.id]) || 0;
  return { ...p, pct, valor: arredondar((Math.max(0, total) * pct) / 100) };
});
