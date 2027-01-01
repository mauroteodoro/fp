// Metas e reserva pessoal (pedido do Mauro, dez/2026), guardadas no documento
// principal (userData/{uid}: `metas` e `reservaPessoal`). O app antigo grava
// esse documento com merge e não mexe nesses campos.
//   meta = { id, nome, valor, mes: 'AAAA-MM', separacoes: [{ contaId, valor }] }
//   (o "já tenho": quanto foi separado do saldo de cada conta ou cofrinho).
//   Metas antigas podem ter `contaId` ou `guardado`; ao salvar viram separações.
//   reservaPessoal = { valor }  (por mês; 0 desliga)
import { arredondar } from './dinheiro.js';

/**
 * Nova meta (sem `id`) ou edição. Devolve { erro } ou { metas } (a lista nova inteira).
 * `limites` (Map contaId → quanto a conta ainda pode separar, sem contar esta
 * meta) barra separar mais do que a conta tem.
 */
export function salvarMeta({ id, nome, valor, mes, separacoes, guardado }, metas = [], { agora = Date.now(), limites = null, nomes = null } = {}) {
  const n = (nome || '').trim();
  if (!n) return { erro: 'Dê um nome à meta.' };
  if (!(valor > 0)) return { erro: 'Quanto você precisa juntar?' };
  if (!/^\d{4}-\d{2}$/.test(mes || '')) return { erro: 'Até quando? Escolha o mês.' };
  if (separacoes && limites) {
    for (const x of separacoes) {
      const max = limites.get(x.contaId) ?? 0;
      if (x.valor > max + 0.005) {
        const quem = nomes?.get(x.contaId) || 'Essa conta';
        return { erro: `${quem} só tem ${max.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} livre para separar.`, contaId: x.contaId };
      }
    }
  }
  const doc = { id: id || `meta_${agora}`, nome: n, valor: arredondar(valor), mes };
  if (separacoes) doc.separacoes = separacoes.filter((x) => x.contaId && x.valor > 0.005).map((x) => ({ contaId: x.contaId, valor: arredondar(x.valor) }));
  else doc.guardado = arredondar(Math.max(0, guardado || 0));
  const lista = metas.map((m) => ({ ...m }));
  const i = lista.findIndex((m) => m.id === doc.id);
  if (id && i < 0) return { erro: 'Esta meta não existe mais.' };
  if (i >= 0) lista[i] = doc; else lista.push(doc);
  return { metas: lista.sort((a, b) => a.mes.localeCompare(b.mes)) };
}

/** "viagem em dezembro", "31 de dezembro", "até 03/2028": o mês que o nome já diz, como "2027-12", ou null. */
export function mesDoNome(nome, hoje = new Date()) {
  const t = (nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const numero = t.match(/\b(?:\d{1,2}\/)?(0?[1-9]|1[0-2])\/(20\d\d)\b/);
  const m = numero ? numero[1] - 1 : MESES.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t));
  if (m < 0) return null;
  const dito = Number(numero?.[2] || t.match(/\b20\d\d\b/)?.[0]);
  const ano = dito || hoje.getFullYear() + (m < hoje.getMonth() ? 1 : 0);
  return ano < hoje.getFullYear() || (ano === hoje.getFullYear() && m < hoje.getMonth()) ? null : `${ano}-${String(m + 1).padStart(2, '0')}`;
}

export const apagarMeta = (id, metas = []) => metas.filter((m) => m.id !== id);

/** Reserva pessoal por mês (0 ou vazio desliga). */
export const salvarReserva = (valor) => ({ valor: arredondar(Math.max(0, Number(valor) || 0)) });
