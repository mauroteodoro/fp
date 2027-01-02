// Ajudas do lançamento novo: o que a pessoa já escreveu antes e o 5º dia útil.
import { semAcento } from './busca.js';
import { quintoDiaUtil } from './calendario.js';
import { docsDaDivisao, inteiro } from './dividir.js';

const ehReceita = (l) => l.tipo === 'Receita' || l.natureza === 'Receita';

/**
 * Lançamentos antigos cuja descrição casa com o que está sendo digitado: um por
 * descrição (o mais novo). Quem começa pelo texto vem antes; depois, o mais recente.
 */
export function jaUsadas(lancamentos = [], texto = '', { receita = false, limite = 5 } = {}) {
  const q = semAcento(texto).trim();
  if (q.length < 2) return [];
  const porNome = new Map();
  for (const l of lancamentos) {
    if (l.isAjuste || l.isTransferencia || ehReceita(l) !== receita) continue;
    const nome = String(l.descricaoOriginal || l.descricao || '').trim();
    const chave = semAcento(nome);
    if (!chave.includes(q)) continue;
    const antes = porNome.get(chave);
    if (!antes || Number(l.id) > Number(antes.item.id)) porNome.set(chave, { nome, item: l });
  }
  const comeca = (chave) => (chave.startsWith(q) ? 1 : 0);
  return [...porNome.entries()]
    .sort(([a, x], [b, y]) => comeca(b) - comeca(a) || Number(y.item.id) - Number(x.item.id))
    // comprada de mais de um jeito: repete o valor todo, e não o de uma parte
    .slice(0, limite).map(([, v]) => (v.item.divisaoId ? { ...v, item: inteiro(docsDaDivisao(v.item, lancamentos)) } : v));
}

/** O 5º dia útil do mês de `base`; se cair antes de `minimo` (a compra), o do mês seguinte. */
export function quintoPerto(base, minimo = null, cidade) {
  let q = quintoDiaUtil(base.getFullYear(), base.getMonth(), cidade);
  if (minimo && q < minimo) q = quintoDiaUtil(minimo.getFullYear(), minimo.getMonth(), cidade);
  if (minimo && q < minimo) q = quintoDiaUtil(minimo.getFullYear(), minimo.getMonth() + 1, cidade);
  return q;
}
