// Contas vencendo e atrasadas (arquivo 04, item 8). Compras no crédito entram
// juntas, como uma fatura por cartão e data.
import { agendaDePagamentos } from './mes.js';
import { arredondar } from './dinheiro.js';

export const chaveDoAviso = (a) => (a.cartaoId ? `fat:${a.cartaoId}:${a.data.toISOString().slice(0, 10)}` : `${a.id}:${a.data.getFullYear()}${String(a.data.getMonth() + 1).padStart(2, '0')}`);

/**
 * `antes` = com quantos dias de antecedência avisar. Devolve, do mais antigo ao
 * mais novo: { id, nome, valor, data, dias (negativo = atrasada), cartaoId?, quantas }.
 */
export function aVencer({ lancamentos = [], cartoes = [] }, hoje = new Date(), { antes = 3, ignorados = [] } = {}) {
  const { atrasados, proximos } = agendaDePagamentos(lancamentos, hoje, antes);
  const zero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const lista = [], faturas = new Map();
  for (const l of [...atrasados, ...proximos]) {
    if (l._receita) continue;
    const cartao = l.forma === 'credito' && cartoes.find((c) => c.id === l.cartaoId);
    const base = { data: l._data, dias: Math.round((l._data - zero) / 864e5) };
    if (cartao) {
      const k = `${cartao.id}:${+l._data}`;
      let f = faturas.get(k);
      if (!f) { f = { ...base, cartaoId: cartao.id, nome: `Fatura do cartão ${cartao.apelido || `final ${cartao.final}`}`, valor: 0, quantas: 0 }; faturas.set(k, f); lista.push(f); }
      f.valor = arredondar(f.valor + l._valor); f.quantas += 1;
    } else lista.push({ ...base, id: l.id, nome: l.descricao || 'Sem descrição', valor: l._valor, quantas: 1 });
  }
  const fora = new Set(ignorados);
  return lista.filter((a) => !fora.has(chaveDoAviso(a))).sort((a, b) => a.data - b.data);
}

export const quandoVence = (dias) => (dias < -1 ? `venceu há ${-dias} dias` : dias === -1 ? 'venceu ontem' : dias === 0 ? 'vence hoje' : dias === 1 ? 'vence amanhã' : `vence em ${dias} dias`);
