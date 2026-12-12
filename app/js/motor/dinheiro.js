// Dinheiro: leitura de valores no formato brasileiro e formatação em reais.
// Portado de js/core/utils.js (paraFloat / formatMoeda), sem depender do DOM.

/**
 * Converte o que o usuário digitou (ou o que está gravado no Firebase) em número.
 * Aceita "10.000,50", "10.000", "10.5", "5000", "R$ 1.200,00" e números.
 */
export function paraNumero(val) {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (!val) return 0;
  const str = String(val).trim().replace(/r\$\s*/gi, '');
  if (str === '') return 0;
  if (str.includes(',')) return parseFloat(str.replace(/\./g, '').replace(',', '.')) || 0;
  if (/^\d{1,3}(\.\d{3})+$/.test(str)) return parseFloat(str.replace(/\./g, '')) || 0;
  return parseFloat(str) || 0;
}

/** Arredonda para centavos, evitando o 0,1 + 0,2 = 0,30000000000000004. */
export const arredondar = (n) => Math.round((Number(n) || 0) * 100) / 100;

const fmtMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtNumero = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "R$ 1.234,56". Valores menores que meio centavo viram R$ 0,00 (sem "-0"). */
export function formatarMoeda(val) {
  let n = Number(val);
  if (Number.isNaN(n) || Math.abs(n) < 0.005) n = 0;
  return fmtMoeda.format(n);
}

/** "1.234,56", sem o símbolo. */
export function formatarNumero(val) {
  let n = Number(val);
  if (Number.isNaN(n) || Math.abs(n) < 0.005) n = 0;
  return fmtNumero.format(n);
}

/**
 * Separa um valor em partes para o visual do Norte, que mostra os centavos menores:
 * 14328.78 → { sinal: '', inteiro: '14.328', centavos: '78' }.
 */
export function partesMoeda(val) {
  let n = arredondar(val);
  const sinal = n < 0 ? '−' : '';
  n = Math.abs(n);
  const [inteiro, centavos] = formatarNumero(n).split(',');
  return { sinal, inteiro, centavos };
}

/**
 * Divide um total em parcelas sem perder centavos: arredonda para baixo e
 * põe a sobra na última (R$ 100 em 3x = 33,33 + 33,33 + 33,34).
 * Mesma regra do lançamento parcelado do app atual.
 */
export function dividirEmParcelas(total, quantidade) {
  const qtd = Math.max(1, parseInt(quantidade, 10) || 1);
  const totalCent = Math.round(paraNumero(total) * 100);
  const parcelaCent = Math.floor(Math.round((totalCent / qtd) * 1000) / 1000);
  const ultimaCent = totalCent - parcelaCent * (qtd - 1);
  return Array.from({ length: qtd }, (_, i) => (i === qtd - 1 ? ultimaCent : parcelaCent) / 100);
}
