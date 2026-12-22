// INSS, IRRF e PLR, com a tabela de cada época. O INSS segue o mês trabalhado
// (competência) e o IRRF o mês em que o dinheiro cai. Quando a tabela de um ano
// ainda não foi publicada, vale a última conhecida (ver tabelaProvisoria).
// Fontes: portarias do INSS de 2025 e 2026, Lei 15.191/2025 (tabela do IRRF desde
// maio de 2025) e Lei 15.270/2025 (redução até R$ 7.350, que vale também no 13º).

import { arredondar } from './dinheiro.js';

/** Faixas [limite, alíquota] por ano; o último limite é o teto. */
const INSS = {
  2025: [[1518, 0.075], [2793.88, 0.09], [4190.83, 0.12], [8157.41, 0.14]],
  2026: [[1621, 0.075], [2902.84, 0.09], [4354.27, 0.12], [8475.55, 0.14]],
};
/** IRRF: `desde` em AAAAMM; faixas [limite, alíquota, parcela a deduzir]. */
const IRRF = [
  { desde: 0, simplificado: 564.8, faixas: [[2259.2, 0, 0], [2826.65, 0.075, 169.44], [3751.05, 0.15, 381.44], [4664.68, 0.225, 662.77], [Infinity, 0.275, 896]] },
  { desde: 202505, simplificado: 607.2, faixas: [[2428.8, 0, 0], [2826.65, 0.075, 182.16], [3751.05, 0.15, 394.16], [4664.68, 0.225, 675.49], [Infinity, 0.275, 908.73]] },
  { desde: 202601, simplificado: 607.2, reducao: true, faixas: [[2428.8, 0, 0], [2826.65, 0.075, 182.16], [3751.05, 0.15, 394.16], [4664.68, 0.225, 675.49], [Infinity, 0.275, 908.73]] },
];
/** PLR: tabela anual própria, sem INSS. */
const PLR = [[8214.4, 0, 0], [9922.28, 0.075, 616.08], [13167, 0.15, 1360.25], [16380.38, 0.225, 2347.78], [Infinity, 0.275, 3166.8]];

export const ULTIMO_ANO_TABELA = 2026;
export const DEDUCAO_DEPENDENTE = 189.59;
export const DESCONTO_SIMPLIFICADO = 607.2;

const HOJE_TABELA = { ano: ULTIMO_ANO_TABELA, mes: 0 };
export const tabelaProvisoria = (ano) => ano > ULTIMO_ANO_TABELA;
const faixasINSS = (ano) => INSS[Math.min(ULTIMO_ANO_TABELA, Math.max(2025, ano))];
const tabelaIRRF = ({ ano, mes }) => IRRF.filter((t) => t.desde <= ano * 100 + mes + 1).pop();

function somaINSS(base, faixas) {
  const usadas = [];
  let anterior = 0;
  for (const [limite, aliquota] of faixas) {
    if (!(base > anterior)) break;
    const parte = Math.min(base, limite) - anterior;
    usadas.push({ de: anterior, ate: limite, aliquota, parte, valor: parte * aliquota });
    anterior = limite;
  }
  return usadas;
}

/** INSS progressivo: cada alíquota incide só na parte da base dentro da faixa. */
export function calcularINSS(base, ref = HOJE_TABELA) {
  return somaINSS(base, faixasINSS(ref.ano)).reduce((s, f) => s + f.valor, 0);
}

/** Centavos sem arredondar para cima, como o INSS manda em cada faixa. */
const truncar = (n) => Math.floor(n * 100 + 1e-6) / 100;

/** INSS com a conta aberta, em centavos. `ref` = { ano, mes } do mês trabalhado. */
export function detalharINSS(base, ref = HOJE_TABELA) {
  const faixas = faixasINSS(ref.ano);
  const usadas = somaINSS(base, faixas).map((f) => ({ ...f, valor: truncar(f.valor) }));
  const teto = faixas[faixas.length - 1][0];
  return { base, faixas: usadas, teto, noTeto: base > teto, valor: arredondar(usadas.reduce((s, f) => s + f.valor, 0)), tabela: Math.min(ref.ano, ULTIMO_ANO_TABELA) };
}

function contaIRRF({ rendimento, inss, dependentes, pensao }, ref) {
  const t = tabelaIRRF(ref);
  const dep = (parseInt(dependentes, 10) || 0) * DEDUCAO_DEPENDENTE;
  const legais = inss + dep + (pensao || 0);
  const simplificado = t.simplificado > legais;
  const deducao = simplificado ? t.simplificado : legais;
  const base = Math.max(0, rendimento - deducao);
  const [, aliquota, deduzir] = t.faixas.find(([limite]) => base <= limite);
  const tabela = Math.max(0, base * aliquota - deduzir);
  let reducao = 0;
  if (t.reducao && rendimento <= 5000) reducao = tabela;
  else if (t.reducao && rendimento <= 7350) reducao = Math.min(tabela, Math.max(0, 978.62 - 0.133145 * rendimento));
  return { rendimento, inss, dependentes: dep, pensao: pensao || 0, simplificado, deducao, base, aliquota, deduzir, tabela, reducao, valor: Math.max(0, tabela - reducao) };
}

/** IRRF de um rendimento, com o INSS calculado sobre ele mesmo. */
export function calcularIRRF(baseTributavel, dependentes = 0, ref = HOJE_TABELA) {
  if (!(baseTributavel > 0)) return 0;
  return contaIRRF({ rendimento: baseTributavel, inss: calcularINSS(baseTributavel), dependentes, pensao: 0 }, ref).valor;
}

/**
 * IRRF com a conta aberta: a dedução é a maior entre o desconto simplificado e
 * INSS + dependentes + pensão; depois vem a redução da lei de 2025.
 * `ref` = { ano, mes } do pagamento.
 */
export function detalharIRRF(entrada, ref = HOJE_TABELA) {
  const r = contaIRRF({ inss: 0, dependentes: 0, pensao: 0, ...entrada, rendimento: Math.max(0, entrada.rendimento) }, ref);
  return { ...r, valor: arredondar(r.valor) };
}

/** Imposto da PLR (tributação exclusiva, tabela anual). */
export function detalharPLR(valor) {
  const [, aliquota, deduzir] = PLR.find(([limite]) => valor <= limite);
  return { rendimento: valor, aliquota, deduzir, valor: arredondar(Math.max(0, valor * aliquota - deduzir)) };
}
