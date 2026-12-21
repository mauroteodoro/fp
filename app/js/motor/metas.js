// Metas e reserva pessoal (pedido do Mauro, dez/2026), guardadas no documento
// principal (userData/{uid}: `metas` e `reservaPessoal`). O app antigo grava
// esse documento com merge e não mexe nesses campos.
//   meta = { id, nome, valor, mes: 'AAAA-MM', separacoes: [{ contaId, valor }] }
//   (o "já tenho": quanto foi separado do saldo de cada conta ou cofrinho).
//   Metas antigas podem ter `contaId` ou `guardado`; ao salvar viram separações.
//   reservaPessoal = { valor }  (por mês; 0 desliga)
import { arredondar } from './dinheiro.js';

/** Nova meta (sem `id`) ou edição. Devolve { erro } ou { metas } (a lista nova inteira). */
export function salvarMeta({ id, nome, valor, mes, separacoes, guardado }, metas = [], { agora = Date.now() } = {}) {
  const n = (nome || '').trim();
  if (!n) return { erro: 'Dê um nome à meta.' };
  if (!(valor > 0)) return { erro: 'Quanto você precisa juntar?' };
  if (!/^\d{4}-\d{2}$/.test(mes || '')) return { erro: 'Até quando? Escolha o mês.' };
  const doc = { id: id || `meta_${agora}`, nome: n, valor: arredondar(valor), mes };
  if (separacoes) doc.separacoes = separacoes.filter((x) => x.contaId && x.valor > 0.005).map((x) => ({ contaId: x.contaId, valor: arredondar(x.valor) }));
  else doc.guardado = arredondar(Math.max(0, guardado || 0));
  const lista = metas.map((m) => ({ ...m }));
  const i = lista.findIndex((m) => m.id === doc.id);
  if (id && i < 0) return { erro: 'Esta meta não existe mais.' };
  if (i >= 0) lista[i] = doc; else lista.push(doc);
  return { metas: lista.sort((a, b) => a.mes.localeCompare(b.mes)) };
}

export const apagarMeta = (id, metas = []) => metas.filter((m) => m.id !== id);

/** Reserva pessoal por mês (0 ou vazio desliga). */
export const salvarReserva = (valor) => ({ valor: arredondar(Math.max(0, Number(valor) || 0)) });
