// Taxas de referência direto do Banco Central (SGS, API pública, sem chave).
// Guarda a última consulta no aparelho: sem rede, a calculadora usa a última e
// diz de quando é. Nenhum valor de taxa fica escrito no código.

import { lerDataBR, dataBR } from '../motor/datas.js';

/** Séries do SGS: Selic meta, CDI anualizado (base 252), IPCA 12 meses e poupança no mês. */
export const SERIES = { selic: 432, cdi: 4389, ipca: 13522, poupanca: 195 };
const CHAVE = 'norte:taxas';
const VALIDADE = 3 * 60 * 60 * 1000;
// com "ultimos/1" a série do IPCA respondia 304 sem conteúdo; pedir dois e usar o mais novo
// (a ordem da resposta muda de uma série para outra)
const endereco = (n) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/2?formato=json`;

export function taxasGuardadas() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}

async function consultar(serie) {
  const parar = new AbortController();
  const limite = setTimeout(() => parar.abort(), 9000);
  try {
    const r = await fetch(endereco(serie), { signal: parar.signal });
    if (!r.ok) throw new Error(`BCB ${r.status}`);
    const [item] = (await r.json()).sort((a, b) => lerDataBR(b.data) - lerDataBR(a.data));
    const v = Number(item?.valor);
    if (!Number.isFinite(v)) throw new Error('BCB sem valor');
    // a meta Selic vem datada até a próxima reunião do Copom: mostra no máximo hoje
    const hoje = new Date();
    const data = lerDataBR(item.data) > hoje ? dataBR(hoje) : item.data;
    return { v, data };
  } finally { clearTimeout(limite); }
}

/**
 * Devolve { selic, cdi, ipca, poupanca, em, falhou }, cada taxa como { v, data }.
 * Sem `forcar`, só consulta de novo depois de 3 horas.
 */
export async function carregarTaxas({ forcar = false, agora = Date.now() } = {}) {
  const antes = taxasGuardadas();
  const completas = Object.keys(SERIES).every((k) => antes[k]);
  if (!forcar && completas && agora - antes.em < VALIDADE) return { ...antes, falhou: false };
  const nomes = Object.keys(SERIES);
  const respostas = await Promise.allSettled(nomes.map((k) => consultar(SERIES[k])));
  const novas = { ...antes };
  respostas.forEach((r, i) => { if (r.status === 'fulfilled') novas[nomes[i]] = r.value; });
  const falhou = respostas.some((r) => r.status === 'rejected');
  if (!falhou) novas.em = agora;
  try { localStorage.setItem(CHAVE, JSON.stringify(novas)); } catch { /* sem espaço: segue só na tela */ }
  return { ...novas, falhou };
}
