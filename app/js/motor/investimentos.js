// Contas da calculadora de investimentos. Renda fixa com as taxas de hoje
// mantidas até o fim: é uma estimativa, não promessa. Sem DOM.

/** Taxa ao ano (%) → rendimento de um mês (fração). */
export const aoMes = (aa) => (1 + aa / 100) ** (1 / 12) - 1;

/** Rendimento ao ano (%) de um papel que paga `pct`% do CDI (o CDI rende por dia útil). */
export function pctDoCDI(cdi, pct) {
  const dia = (1 + cdi / 100) ** (1 / 252) - 1;
  return ((1 + (dia * pct) / 100) ** 252 - 1) * 100;
}

/** Tabela regressiva do IR da renda fixa, pelos dias de aplicação. */
export const aliquotaIR = (dias) => (dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15);

/** Taxa de custódia da B3 no Tesouro Direto (ao ano); no Selic, isenta até R$ 10 mil. */
const CUSTODIA = 0.002;
const ISENCAO_SELIC = 10000;

/**
 * Aplica `inicial` hoje e `aporte` no fim de cada mês, por `meses`, rendendo
 * `mensal` (fração). `custodia`: null, 'tesouro' ou 'selic'.
 * Devolve { investido, bruto, ir, taxa, liquido, ganho }.
 */
export function simular({ inicial = 0, aporte = 0, meses, mensal, isento = false, custodia = null }) {
  let bruto = 0;
  let ir = 0;
  let investido = 0;
  // cada depósito paga o IR pelo tempo que ele mesmo ficou aplicado
  for (let k = 0; k <= meses; k++) {
    const posto = k === 0 ? inicial : aporte;
    const idade = meses - k;
    const final = posto * (1 + mensal) ** idade;
    investido += posto;
    bruto += final;
    if (!isento) ir += Math.max(0, final - posto) * (aliquotaIR(Math.round((idade * 365) / 12)) / 100);
  }
  let taxa = 0;
  if (custodia) {
    let saldo = inicial;
    for (let m = 1; m <= meses; m++) {
      taxa += Math.max(0, saldo - (custodia === 'selic' ? ISENCAO_SELIC : 0)) * (CUSTODIA / 12);
      saldo = saldo * (1 + mensal) + aporte;
    }
  }
  const liquido = bruto - ir - taxa;
  return { investido, bruto, ir, taxa, liquido, ganho: liquido - investido };
}

/**
 * Compara os investimentos mais comuns. `taxas`: { selic, cdi, ipca (% a.a.),
 * poupanca (% ao mês) }. Entra só o que tem taxa. Ordenado pelo que sobra no bolso.
 */
export function comparar({ inicial, aporte, meses, taxas, cdb = 100, lci = 90, ipcaMais = 0, prefixado = 0 }) {
  const { selic, cdi, ipca, poupanca } = taxas;
  const tem = (n) => Number.isFinite(n);
  const lista = [
    tem(poupanca) && { id: 'poupanca', nome: 'Poupança', regra: 'Sem IR', mensal: poupanca / 100, isento: true },
    tem(selic) && { id: 'selic', nome: 'Tesouro Selic', regra: 'Taxa Selic', mensal: aoMes(selic), custodia: 'selic' },
    tem(cdi) && cdb > 0 && { id: 'cdb', nome: 'CDB', regra: `${String(cdb).replace('.', ',')}% do CDI`, mensal: aoMes(pctDoCDI(cdi, cdb)) },
    tem(cdi) && lci > 0 && { id: 'lci', nome: 'LCI / LCA', regra: `${String(lci).replace('.', ',')}% do CDI · sem IR`, mensal: aoMes(pctDoCDI(cdi, lci)), isento: true },
    tem(ipca) && ipcaMais > 0 && { id: 'ipca', nome: 'Tesouro IPCA+', regra: `IPCA + ${String(ipcaMais).replace('.', ',')}%`, mensal: aoMes(((1 + ipca / 100) * (1 + ipcaMais / 100) - 1) * 100), custodia: 'tesouro' },
    prefixado > 0 && { id: 'prefixado', nome: 'Tesouro Prefixado', regra: `${String(prefixado).replace('.', ',')}% ao ano`, mensal: aoMes(prefixado), custodia: 'tesouro' },
  ].filter(Boolean);
  return lista.map((i) => ({ ...i, ...simular({ inicial, aporte, meses, mensal: i.mensal, isento: i.isento, custodia: i.custodia }) }))
    .sort((a, b) => b.liquido - a.liquido);
}
