// Modo viagem (arquivo 04, item 15): orçamento próprio, conversão pela cotação que
// a pessoa informa e quanto dá para gastar por dia que resta. O gasto é um
// lançamento comum, marcado com `viagem`.
import { arredondar, paraNumero } from './dinheiro.js';

export const MOEDAS = [['BRL', 'Real'], ['USD', 'Dólar'], ['EUR', 'Euro'], ['GBP', 'Libra'], ['ARS', 'Peso argentino'], ['CLP', 'Peso chileno'], ['UYU', 'Peso uruguaio'], ['OUT', 'Outra moeda']];
export const TIPOS_DE_GASTO = ['Hospedagem', 'Transporte', 'Alimentação', 'Passeios', 'Compras', 'Outros'];

const doISO = (s) => { const [a, m, d] = String(s || '').split('-').map(Number); return a ? new Date(a, m - 1, d) : null; };
const dias = (de, ate) => Math.round((ate - de) / 86400000);

export function validarViagem(v) {
  if (!String(v.nome || '').trim()) return 'Dê um nome à viagem.';
  if (!doISO(v.inicio) || !doISO(v.fim)) return 'Informe a ida e a volta.';
  if (v.fim < v.inicio) return 'A volta não pode ser antes da ida.';
  if (!(paraNumero(v.orcamento) > 0)) return 'Diga quanto pretende gastar.';
  if (v.moeda !== 'BRL' && !(paraNumero(v.cotacao) > 0)) return 'Informe quantos reais vale 1 da moeda.';
  return '';
}

export const emReais = (valor, viagem) => arredondar(paraNumero(valor) * (viagem.moeda === 'BRL' ? 1 : paraNumero(viagem.cotacao)));

export const gastosDaViagem = (lancamentos, id) => lancamentos.filter((l) => l.viagem === id && l.natureza !== 'Receita' && !l.isTransferencia);

export function resumoDaViagem(viagem, lancamentos, hoje = new Date()) {
  const itens = gastosDaViagem(lancamentos, viagem.id);
  const gasto = arredondar(itens.reduce((s, l) => s + paraNumero(l.valor), 0));
  const orcamento = paraNumero(viagem.orcamento);
  const resta = arredondar(orcamento - gasto);
  const ini = doISO(viagem.inicio), fim = doISO(viagem.fim);
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const total = dias(ini, fim) + 1;
  const fase = dia < ini ? 'antes' : dia > fim ? 'depois' : 'durante';
  const restam = fase === 'antes' ? total : fase === 'depois' ? 0 : dias(dia, fim) + 1;
  const porTipo = TIPOS_DE_GASTO.map((tipo) => ({ tipo, valor: arredondar(itens.filter((l) => (TIPOS_DE_GASTO.includes(l.subcategoria) ? l.subcategoria : 'Outros') === tipo).reduce((s, l) => s + paraNumero(l.valor), 0)) })).filter((x) => x.valor > 0);
  return { itens, gasto, orcamento, resta, total, restam, fase, porDia: restam && resta > 0 ? arredondar(resta / restam) : 0, porTipo };
}

/**
 * Rateio em partes iguais entre quem está no grupo ("Você" e os nomes em `pessoas`).
 * O que você pagou são os lançamentos da viagem; o que os outros pagaram fica só em
 * `doGrupo`, sem mexer no seu dinheiro. Devolve null sem grupo.
 */
export const EU = 'Você';
export function rateio(viagem, lancamentos) {
  const outros = (viagem.pessoas || []).filter(Boolean);
  if (!outros.length) return null;
  const nomes = [EU, ...outros];
  const centavos = (v) => Math.round(paraNumero(v) * 100);
  const pagou = new Map(nomes.map((n) => [n, 0]));
  pagou.set(EU, gastosDaViagem(lancamentos, viagem.id).reduce((s, l) => s + centavos(l.valor), 0));
  for (const x of viagem.doGrupo || []) if (pagou.has(x.quem)) pagou.set(x.quem, pagou.get(x.quem) + centavos(x.valor));
  const total = [...pagou.values()].reduce((s, v) => s + v, 0);
  // os centavos que não dividem vão para os primeiros da lista
  const parte = nomes.map((_, i) => Math.floor(total / nomes.length) + (i < total % nomes.length ? 1 : 0));
  const saldo = nomes.map((n, i) => ({ nome: n, v: pagou.get(n) - parte[i] }));
  const devem = saldo.filter((x) => x.v < 0).sort((a, b) => a.v - b.v), recebem = saldo.filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const acertos = [];
  for (let i = 0, j = 0; i < devem.length && j < recebem.length;) {
    const v = Math.min(-devem[i].v, recebem[j].v);
    acertos.push({ de: devem[i].nome, para: recebem[j].nome, valor: v / 100 });
    devem[i].v += v; recebem[j].v -= v;
    if (!devem[i].v) i += 1;
    if (!recebem[j].v) j += 1;
  }
  return { total: total / 100, pessoas: nomes.map((n, i) => ({ nome: n, pagou: pagou.get(n) / 100, parte: parte[i] / 100 })), acertos };
}
