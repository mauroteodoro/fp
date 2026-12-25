// A parte de bolsa em Investimentos: procurar, separar e dizer de quando é a cotação. Sem DOM.
// papel = { c: código, n: nome, t: 'acao'|'fii'|'etf'|'bdr'|'fundo', p: preço, v: variação do dia em % (ou null) }
import { semAcento } from './busca.js';
import { dataBR, dataISO } from './datas.js';
import { feriados, pascoa } from './calendario.js';

export const TIPOS = { acao: 'Ação', fii: 'Fundo imobiliário', etf: 'ETF', bdr: 'BDR', fundo: 'Fundo' };
export const MAX_ACOMPANHA = 50;

/** Pelo código ou pelo nome; quem começa com o que foi digitado vem antes, e a ordem de mais negociado se mantém. */
export function procurar(papeis, texto, limite = 20) {
  const q = semAcento(texto).trim();
  if (q.length < 2) return [];
  const nota = (x) => {
    const c = x.c.toLowerCase(), n = semAcento(x.n);
    if (c === q) return 0;
    if (c.startsWith(q)) return 1;
    if (n.startsWith(q)) return 2;
    return q.split(/\s+/).every((p) => n.includes(p)) ? 3 : 9;
  };
  return papeis.map((x) => [nota(x), x]).filter(([k]) => k < 9).sort((a, b) => a[0] - b[0]).slice(0, limite).map(([, x]) => x);
}

/** Os mais negociados do dia: a lista já chega nessa ordem. */
export const maisNegociados = (papeis, tipo, quantos = 5) => papeis.filter((x) => x.t === tipo).slice(0, quantos);

/** Os códigos que a pessoa acompanha, limpos. */
export const acompanhados = (bolsa) => [...new Set((Array.isArray(bolsa?.acompanha) ? bolsa.acompanha : []).map(String))];

/** Acompanha ou deixa de acompanhar. Devolve { acompanha } ou { erro }. */
export function alternar(bolsa, codigo) {
  const lista = acompanhados(bolsa);
  if (lista.includes(codigo)) return { acompanha: lista.filter((c) => c !== codigo) };
  if (lista.length >= MAX_ACOMPANHA) return { erro: `Dá para acompanhar até ${MAX_ACOMPANHA}.` };
  return { acompanha: [...lista, codigo] };
}

/** "hoje às 14:32", "ontem às 18:10" ou "23/12/2026 às 18:10". */
export function quando(em, agora = Date.now()) {
  const d = new Date(em), h = new Date(agora);
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const ontem = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1);
  const dia = dataBR(d) === dataBR(h) ? 'hoje' : dataBR(d) === dataBR(ontem) ? 'ontem' : dataBR(d);
  return `${dia} às ${hora}`;
}

/** Por que a B3 não abre neste dia, ou '' quando ela abre. */
export function bolsaFechada(dia = new Date()) {
  if (dia.getDay() % 6 === 0) return 'fim de semana';
  const ano = dia.getFullYear(), hoje = dataISO(dia), p = pascoa(ano);
  // os feriados só de São Paulo não fecham a bolsa; o Carnaval e os dias 24 e 31 de dezembro fecham
  const nacional = feriados(ano, 'Outro estado').find((f) => f.data === hoje);
  if (nacional) return nacional.nome;
  if ([47, 48].some((n) => dataISO(new Date(ano, p.getMonth(), p.getDate() - n)) === hoje)) return 'Carnaval';
  return { '12-24': 'véspera de Natal', '12-31': 'véspera de Ano-Novo' }[hoje.slice(5)] || '';
}
