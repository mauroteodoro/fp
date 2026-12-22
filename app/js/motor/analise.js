// Análise: para onde o dinheiro foi, no mês e no ano. Parte dos mesmos itens do
// Extrato (lançamentos e entradas do simulador), sem transferências próprias nem
// ajustes de saldo. Sem DOM e sem alterar os dados.
import { extratoDoMes } from './extrato.js';
import { previstasDoMes } from './recebimentos.js';

const centavos = (n) => Math.round(n * 100) / 100;
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Gastos que merecem um olhar à parte, reconhecidos pela subcategoria ou descrição. */
export const HABITOS = [
  { id: 'delivery', nome: 'Delivery e lanches', icone: 'entrega', regra: /delivery|ifood|i-food|rappi|lanche|pizza|hamburg/ },
  { id: 'combustivel', nome: 'Combustível', icone: 'posto', regra: /combust|gasolina|etanol|alcool|diesel|posto\b|abastec/ },
  { id: 'aplicativo', nome: 'Carro por aplicativo', icone: 'carro', regra: /\buber\b|\b99\b|aplicativo/ },
  { id: 'mercado', nome: 'Mercado', icone: 'sacola', regra: /mercado(?! pago)|supermerc|atacad|feira/ },
  { id: 'assinaturas', nome: 'Assinaturas', icone: 'repetir', regra: /assinatura|netflix|spotify|prime video|amazon prime|disney|hbo|youtube|icloud|google one/ },
];

/** Entradas e saídas de um mês (0–11). */
export function resumoDoMes(dados, ano, mes, hoje = new Date()) {
  // em mês que já passou só vale o que foi lançado: o simulador não é prova de que caiu
  const passado = ano * 12 + mes < hoje.getFullYear() * 12 + hoje.getMonth();
  const e = extratoDoMes(dados.lancamentos, ano, mes, hoje, passado ? [] : previstasDoMes(dados, ano, mes));
  const lista = (lado) => [...lado.pendentes, ...lado.feitos].filter((l) => !l.isAjuste && !l._transferencia);
  const saidas = lista(e.saidas);
  return { ano, mes, saidas, entradas: centavos(e.totais.entradas), gasto: centavos(e.totais.saidas) };
}

/** Saídas somadas por categoria, da maior para a menor. */
export function porCategoria(saidas) {
  const total = saidas.reduce((s, l) => s + l._valor, 0);
  const grupos = new Map();
  for (const l of saidas) {
    const nome = l.categoria || 'Outros';
    const g = grupos.get(nome) || { nome, valor: 0, itens: [] };
    g.valor += l._valor;
    g.itens.push(l);
    grupos.set(nome, g);
  }
  return [...grupos.values()]
    .map((g) => ({ ...g, valor: centavos(g.valor), parte: total > 0 ? g.valor / total : 0, itens: g.itens.sort((a, b) => b._valor - a._valor) }))
    .sort((a, b) => b.valor - a.valor);
}

/** Quanto foi em cada hábito (só os que aparecem), do maior para o menor. */
export function habitos(saidas) {
  return HABITOS.map((h) => {
    const itens = saidas.filter((l) => h.regra.test(semAcento(`${l.subcategoria || ''} ${l.descricao || ''}`))).sort((a, b) => b._valor - a._valor);
    return { ...h, itens, valor: centavos(itens.reduce((s, l) => s + l._valor, 0)) };
  }).filter((h) => h.valor > 0).sort((a, b) => b.valor - a.valor);
}

/** Variação em relação ao período anterior (0,12 = 12% a mais); null sem base. */
export const variacao = (agora, antes) => (antes > 0.005 ? (agora - antes) / antes : null);

/**
 * Os 12 meses do ano. As somas vão até o mês atual (o que vem depois aparece no
 * gráfico como previsto, mas não entra); num ano que ainda não começou, tudo é previsto.
 */
export function resumoDoAno(dados, ano, hoje = new Date()) {
  const meses = Array.from({ length: 12 }, (_, m) => resumoDoMes(dados, ano, m, hoje));
  const contam = ano === hoje.getFullYear() ? meses.slice(0, hoje.getMonth() + 1) : meses;
  const soma = (campo) => centavos(contam.reduce((s, m) => s + m[campo], 0));
  return { ano, meses, entradas: soma('entradas'), gasto: soma('gasto'), saidas: contam.flatMap((m) => m.saidas) };
}
