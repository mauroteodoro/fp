// Análise: para onde o dinheiro foi, no mês e no ano. Parte dos mesmos itens do
// Extrato (lançamentos e entradas do simulador), sem transferências próprias nem
// ajustes de saldo. Sem DOM e sem alterar os dados.
import { extratoDoMes } from './extrato.js';
import { previstasDoMes } from './recebimentos.js';
import { diasNoMes, chaveMesCompacta, lerDataBR } from './datas.js';

const centavos = (n) => Math.round(n * 100) / 100;
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Gastos que merecem um olhar à parte. Vale primeiro o que a pessoa marcou
 * (`marca`, na subcategoria ou categoria). Só sem marca o nome é interpretado, e
 * ainda assim dentro da categoria escolhida (`categorias`).
 */
export const HABITOS = [
  { id: 'delivery', nome: 'Delivery e lanches', icone: 'entrega', marca: /delivery|lanche/, categorias: /aliment|comida|refeic/, pista: /delivery|ifood|i-food|rappi|99 ?food|uber ?eats|lanche|pizza|hamburg/ },
  { id: 'combustivel', nome: 'Combustível', icone: 'posto', marca: /combust/, categorias: /transport|carro|veicul/, pista: /combust|gasolina|etanol|alcool|diesel|posto\b|abastec/ },
  { id: 'aplicativo', nome: 'Carro por aplicativo', icone: 'carroApp', marca: /aplicativo/, categorias: /transport/, pista: /\buber\b(?! ?eats)|\b99\b(?! ?food)|\bindrive\b/ },
  { id: 'mercado', nome: 'Mercado', icone: 'sacola', marca: /mercado|supermerc/, categorias: /aliment|comida/, pista: /mercado(?! pago)|supermerc|atacad|feira/ },
  { id: 'assinaturas', nome: 'Assinaturas', icone: 'repetir', marca: /assinat/, categorias: /lazer|outros|servic/, pista: /assinatura|netflix|spotify|prime video|amazon prime|disney|hbo|youtube|icloud|google one/ },
];

/** A que hábito o gasto pertence (um só), ou undefined. */
export function habitoDe(l) {
  const sub = semAcento(l.subcategoria), cat = semAcento(l.categoria);
  const pelaSub = sub && HABITOS.find((h) => h.marca.test(sub));
  if (pelaSub) return pelaSub;
  // "Assinaturas / Streaming": a subcategoria não diz o hábito, a categoria diz
  if (sub) return HABITOS.find((h) => h.marca.test(cat));
  const marcado = HABITOS.find((h) => h.marca.test(cat));
  if (marcado) return marcado;
  const semCategoria = !cat || cat === 'outros';
  const nome = semAcento(l.descricao);
  return HABITOS.find((h) => (semCategoria || h.categorias.test(cat)) && h.pista.test(nome));
}

/** Dentro de uma categoria, quanto foi de cada tipo (a subcategoria, ou o que o nome indica). */
export function porTipo(itens) {
  const grupos = new Map();
  for (const l of itens) {
    const nome = l.subcategoria || habitoDe(l)?.nome || (/onibus|metro\b|passagem|bilhete/.test(semAcento(l.descricao)) ? 'Transporte público' : 'Sem tipo');
    grupos.set(nome, centavos((grupos.get(nome) || 0) + l._valor));
  }
  return [...grupos].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor);
}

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
    const itens = saidas.filter((l) => habitoDe(l)?.id === h.id).sort((a, b) => b._valor - a._valor);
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

/**
 * O ritmo do mês: quanto já saiu até hoje, dia a dia, contra o mês passado no
 * mesmo dia. O que ainda não foi pago e vence depois de hoje fica à parte (`porVir`), para os dois
 * totais da Carteira se explicarem: gasto + porVir.valor = gastos do mês.
 * `acumulado` e `acumuladoAntes` começam em 0 e têm um ponto por dia até hoje.
 */
export function ritmoDoMes(dados, hoje = new Date()) {
  const ano = hoje.getFullYear(), mes = hoje.getMonth(), dia = hoje.getDate();
  const antes = new Date(ano, mes - 1, 1);
  const ultimoAntes = diasNoMes(antes.getFullYear(), antes.getMonth());
  // já pago, mas com vencimento depois de hoje: conta no dia em que foi pago, porque não falta pagar
  const diaDe = (l) => {
    const vence = l._data?.getDate() || 1;
    if (!l._pago || vence <= dia) return vence;
    const [a, m] = [l._data.getFullYear(), l._data.getMonth()];
    const pagoEm = lerDataBR(l.isRecorrente ? l.pagamentos?.[chaveMesCompacta(a, m)] : l.dataPagamento);
    if (pagoEm && pagoEm < l._data) return pagoEm < new Date(a, m, 1) ? 1 : pagoEm.getDate();
    return a === ano && m === mes ? dia : vence; // sem a data do pagamento, neste mês vale hoje
  };
  const porDia = (saidas) => {
    const dias = Array.from({ length: dia }, (_, i) => ({ dia: i + 1, valor: 0, itens: [] }));
    for (const l of saidas) {
      const d = dias[diaDe(l) - 1];
      if (d) { d.valor = centavos(d.valor + l._valor); d.itens.push(l); }
    }
    return dias;
  };
  const acumular = (dias) => dias.reduce((s, d) => [...s, centavos(s.at(-1) + d.valor)], [0]);
  const { saidas, gasto: total } = resumoDoMes(dados, ano, mes, hoje);
  const saidasAntes = resumoDoMes(dados, antes.getFullYear(), antes.getMonth(), hoje).saidas;
  const dias = porDia(saidas);
  const acumulado = acumular(dias);
  // no último dia do mês, compara com o mês passado inteiro (30 contra 31 dias)
  const fechou = dia === diasNoMes(ano, mes);
  const acumuladoAntes = acumular(porDia(fechou && ultimoAntes > dia ? saidasAntes.map((l) => (diaDe(l) > dia ? { ...l, _data: hoje } : l)) : saidasAntes));
  const itensPorVir = saidas.filter((l) => diaDe(l) > dia).sort((a, b) => a._data - b._data);
  return {
    dia, dias, acumulado, acumuladoAntes, total,
    gasto: acumulado.at(-1),
    antes: { mes: antes.getMonth(), dia: fechou ? ultimoAntes : Math.min(dia, ultimoAntes), gasto: acumuladoAntes.at(-1) },
    porVir: { itens: itensPorVir, valor: centavos(itensPorVir.reduce((s, l) => s + l._valor, 0)) },
  };
}
