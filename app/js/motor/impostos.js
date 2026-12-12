// INSS e IRRF de 2026 (Lei 15.270/2025). Portado de js/features/holerite.js.

const INSS_FAIXAS = [
  [1621.0, 0.075],
  [2902.84, 0.09],
  [4354.27, 0.12],
  [8475.55, 0.14], // teto
];

/** INSS progressivo: cada alíquota incide só na parte da base dentro da faixa. */
export function calcularINSS(base) {
  if (!(base > 0)) return 0;
  let total = 0;
  let anterior = 0;
  for (const [limite, aliquota] of INSS_FAIXAS) {
    if (base <= anterior) break;
    total += (Math.min(base, limite) - anterior) * aliquota;
    anterior = limite;
  }
  return total;
}

export const DEDUCAO_DEPENDENTE = 189.59;
export const DESCONTO_SIMPLIFICADO = 607.2;

/**
 * IRRF mensal: dedução = maior entre (INSS + dependentes) e o desconto
 * simplificado; tabela progressiva; redutor de 2026 sobre o rendimento bruto
 * (zera até R$ 5.000, reduz até R$ 7.350).
 */
export function calcularIRRF(baseTributavel, dependentes = 0) {
  if (!baseTributavel || baseTributavel <= 0) return 0;
  const inss = calcularINSS(baseTributavel);
  const deducao = Math.max(inss + (parseInt(dependentes, 10) || 0) * DEDUCAO_DEPENDENTE, DESCONTO_SIMPLIFICADO);
  const base = baseTributavel - deducao;
  if (base <= 0) return 0;

  let tabela;
  if (base <= 2428.8) tabela = 0;
  else if (base <= 2826.65) tabela = base * 0.075 - 182.16;
  else if (base <= 3751.05) tabela = base * 0.15 - 394.16;
  else if (base <= 4664.68) tabela = base * 0.225 - 675.49;
  else tabela = base * 0.275 - 908.73;
  tabela = Math.max(0, tabela);

  let redutor = 0;
  if (baseTributavel <= 5000) redutor = tabela;
  else if (baseTributavel <= 7350) redutor = Math.max(0, 978.62 - 0.133145 * baseTributavel);

  return Math.max(0, tabela - Math.min(redutor, tabela));
}
