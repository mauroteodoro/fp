// De onde sai (ou entra) o dinheiro: o app nunca escolhe pela pessoa. Aqui ficam o padrão
// que ela mesma marcou, a ordem de uso para as opções e o que ainda falta dizer. Sem DOM.
import { lerDataBR } from './datas.js';

const CONTA_PADRAO = 'c_padrao';
const ehReceita = (l) => l.natureza === 'Receita' || l.tipo === 'Receita';

/** "Deixar marcado nos próximos": { contaId, forma, cartaoId } que a pessoa escolheu, ou null. Conta ou cartão apagado não vale mais. */
export function pagamentoDeSempre(dados, natureza = 'Despesa') {
  const p = dados.brutos?.raiz?.preferencias?.pagamento?.[natureza === 'Receita' ? 'entrada' : 'saida'];
  if (!p?.contaId || !dados.contas.some((c) => c.id === p.contaId)) return null;
  const precisa = p.forma === 'credito' || p.forma === 'debito';
  const temCartao = (dados.cartoes || []).some((c) => c.id === p.cartaoId && c.tipo === p.forma);
  return precisa && !temCartao ? null : { contaId: p.contaId, forma: p.forma || '', cartaoId: precisa ? p.cartaoId : '' };
}

/** Quantas vezes cada valor de `chave` foi usado nos últimos 90 dias, desse lado (gasto ou entrada). */
function usos(dados, natureza, chave, hoje) {
  const desde = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 90);
  const n = new Map();
  for (const l of dados.lancamentos || []) {
    if (l.isAjuste || l.isTransferencia || ehReceita(l) !== (natureza === 'Receita')) continue;
    const d = lerDataBR(l.dataLancamento);
    if (!l.isRecorrente && !(d >= desde && d <= hoje)) continue;
    const k = chave(l);
    if (k) n.set(k, (n.get(k) || 0) + 1);
  }
  return n;
}
const ordenar = (lista, id, n) => [...lista].sort((a, b) => (n.get(id(b)) || 0) - (n.get(id(a)) || 0));

/** As contas, da mais usada para a menos; empate fica na ordem da pessoa. */
export const contasPorUso = (dados, natureza = 'Despesa', hoje = new Date()) => ordenar(dados.contas, (c) => c.id, usos(dados, natureza, (l) => l.contaId || CONTA_PADRAO, hoje));
export const cartoesPorUso = (dados, tipo, hoje = new Date()) => ordenar((dados.cartoes || []).filter((c) => c.tipo === tipo), (c) => c.id, usos(dados, 'Despesa', (l) => l.cartaoId, hoje));
/** Pix, débito, crédito e dinheiro, na ordem de uso. */
export const formasPorUso = (dados, hoje = new Date()) => ordenar(['pix', 'debito', 'credito', 'dinheiro'], (f) => f, usos(dados, 'Despesa', (l) => l.forma, hoje));

const precisaDeCartao = (f) => f.forma === 'debito' || f.forma === 'credito';
/**
 * O que a pessoa ainda precisa dizer, na ordem em que se pergunta: 'valor', 'categoria',
 * 'forma', 'cartao', 'conta'. A forma só é cobrada do que já foi pago: numa conta a pagar
 * ela pode não saber ainda.
 */
export function pendencias(f) {
  const receita = f.natureza === 'Receita', cartao = !receita && precisaDeCartao(f) && !f.cartaoId;
  return [
    ...(f.valor > 0 ? [] : ['valor']), ...(f.categoria ? [] : ['categoria']),
    ...(!receita && !f.forma && f.pago ? ['forma'] : []), ...(cartao ? ['cartao'] : []), ...(f.contaId || cartao ? [] : ['conta']),
  ];
}
const NOMES = { valor: 'o valor', categoria: 'a categoria', forma: 'como pagou', cartao: 'qual cartão', conta: 'a conta' };
/** "como pagou e a conta" */
export const oQueFalta = (lista) => lista.map((k) => NOMES[k]).join(', ').replace(/, ([^,]*)$/, ' e $1');
