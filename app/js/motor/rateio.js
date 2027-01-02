// Grupo de rateio (rodada 4, 1.3): a viagem ou o churrasco com amigos, separado das
// finanças do mês. Quem pagou cada gasto, divisão igual ou com valores próprios e o acerto
// com o menor número de transferências. Tudo em centavos, para não perder nenhum. Sem DOM.
import { paraNumero } from './dinheiro.js';

export const EU = 'Você';
export const MAX_PESSOAS = 20;
const cent = (v) => Math.round(paraNumero(v) * 100);
const soma = (xs) => xs.reduce((s, v) => s + v, 0);

/** Partes iguais em centavos; o que não divide vai para os primeiros. */
export const partesIguais = (total, quantos) => Array.from({ length: quantos }, (_, i) => Math.floor(total / quantos) + (i < total % quantos ? 1 : 0));

/** Quanto cabe a cada um num gasto: Map nome → centavos. `partes` ({ nome: valor }) são os valores próprios; sem ele, por igual entre `entre` (ou todos). */
export function partesDoGasto(g, pessoas) {
  if (g.partes) return new Map(pessoas.map((n) => [n, cent(g.partes[n] || 0)]));
  const entre = pessoas.filter((n) => !g.entre || g.entre.includes(n));
  const iguais = partesIguais(cent(g.valor), entre.length || 1);
  return new Map(pessoas.map((n) => [n, entre.includes(n) ? iguais[entre.indexOf(n)] : 0]));
}

/**
 * Quem passa quanto para quem, com o menor número de transferências. Pessoas cujos saldos
 * se anulam entre si formam um grupinho à parte (cada um economiza uma transferência); até
 * 12 pessoas a busca é exata, acima disso junta os que se anulam aos pares.
 * `saldos`: [{ nome, v }] em centavos, positivo recebe. Devolve [{ de, para, valor }] em reais.
 */
export function acertos(saldos) {
  const xs = saldos.filter((x) => x.v).map((x) => ({ ...x }));
  const grupos = [];
  if (xs.length <= 12) {
    // melhor[m]: em quantos grupos que somam zero o conjunto m se divide
    const n = xs.length, tudo = (1 << n) - 1, total = new Array(tudo + 1).fill(0), melhor = new Array(tudo + 1).fill(0), veio = new Array(tudo + 1).fill(0);
    for (let m = 1; m <= tudo; m++) {
      const baixo = m & -m;
      total[m] = total[m ^ baixo] + xs[31 - Math.clz32(baixo)].v;
      for (let i = 0; i < n; i++) if (m & (1 << i) && melhor[m ^ (1 << i)] >= melhor[m]) { melhor[m] = melhor[m ^ (1 << i)]; veio[m] = m ^ (1 << i); }
      if (!total[m]) melhor[m] += 1;
    }
    let atual = [];
    for (let m = tudo; m; m = veio[m]) {
      if (!total[m] && atual.length) { grupos.push(atual); atual = []; }
      atual.push(xs[31 - Math.clz32(m ^ veio[m])]);
    }
    if (atual.length) grupos.push(atual);
  } else {
    for (let i = 0; i < xs.length; i++) {
      const par = xs[i].v && xs.find((y, j) => j > i && y.v === -xs[i].v);
      if (par) { grupos.push([{ ...xs[i] }, { ...par }]); xs[i].v = 0; par.v = 0; }
    }
    grupos.push(xs.filter((x) => x.v));
  }
  return grupos.flatMap((g) => {
    const devem = g.filter((x) => x.v < 0).sort((a, b) => a.v - b.v), recebem = g.filter((x) => x.v > 0).sort((a, b) => b.v - a.v), feito = [];
    for (let i = 0, j = 0; i < devem.length && j < recebem.length;) {
      const v = Math.min(-devem[i].v, recebem[j].v);
      feito.push({ de: devem[i].nome, para: recebem[j].nome, valor: v / 100 });
      devem[i].v += v; recebem[j].v -= v;
      if (!devem[i].v) i += 1;
      if (!recebem[j].v) j += 1;
    }
    return feito;
  });
}

/** O grupo inteiro: total, quanto cada um pagou e lhe cabe, quem passa para quem e o que resta do orçamento. */
export function contasDoGrupo(grupo) {
  const pessoas = grupo.pessoas || [EU], gastos = grupo.gastos || [];
  const pagou = new Map(pessoas.map((n) => [n, 0])), cabe = new Map(pessoas.map((n) => [n, 0]));
  for (const g of gastos) {
    pagou.set(g.quem, (pagou.get(g.quem) || 0) + cent(g.valor));
    for (const [n, v] of partesDoGasto(g, pessoas)) cabe.set(n, cabe.get(n) + v);
  }
  const total = soma(gastos.map((g) => cent(g.valor))), orcamento = cent(grupo.orcamento || 0);
  return {
    total: total / 100, orcamento: orcamento / 100, resta: (orcamento - total) / 100, minhaParte: (cabe.get(EU) || 0) / 100,
    pessoas: pessoas.map((nome) => ({ nome, pagou: pagou.get(nome) / 100, cabe: cabe.get(nome) / 100, saldo: (pagou.get(nome) - cabe.get(nome)) / 100 })),
    acertos: acertos(pessoas.map((nome) => ({ nome, v: pagou.get(nome) - cabe.get(nome) }))),
  };
}

const limpo = (n, max = 30) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, max);

/** { nome, orcamento, pessoas: [{ antes, nome }] } → { grupo } ou { erro }. Quem muda de nome leva os gastos junto. */
export function salvarGrupo(antes, { nome, orcamento, pessoas }) {
  const nomes = pessoas.map((p) => ({ antes: p.antes || '', nome: limpo(p.nome) })).filter((p) => p.nome);
  const gastos = antes?.gastos || [];
  if (!limpo(nome, 60)) return { erro: 'Dê um nome ao grupo.' };
  if (!nomes.length) return { erro: 'Coloque pelo menos mais uma pessoa.' };
  if (nomes.length + 1 > MAX_PESSOAS) return { erro: `Cabem até ${MAX_PESSOAS} pessoas, contando você.` };
  const iguais = nomes.map((p) => p.nome.toLowerCase());
  if (new Set(iguais).size < iguais.length || iguais.includes(EU.toLowerCase())) return { erro: 'Há dois nomes iguais. Diferencie um deles.' };
  const usado = (n) => gastos.some((g) => g.quem === n || (g.partes ? cent(g.partes[n] || 0) > 0 : !g.entre || g.entre.includes(n)));
  const saiu = (antes?.pessoas || []).find((n) => n !== EU && !nomes.some((p) => p.antes === n) && usado(n));
  if (saiu) return { erro: `${saiu} está em gastos do grupo. Mude esses gastos antes de tirar.` };
  const novo = new Map(nomes.filter((p) => p.antes).map((p) => [p.antes, p.nome]));
  const de = (n) => novo.get(n) || n;
  const entrou = nomes.some((p) => !p.antes);
  return { grupo: {
    ...(antes || { id: `r${Date.now()}`, criado: new Date().toISOString().slice(0, 10) }), nome: limpo(nome, 60), orcamento: Math.max(0, cent(orcamento) / 100), pessoas: [EU, ...nomes.map((p) => p.nome)],
    // quem entra depois não paga o que já foi dividido entre os outros
    gastos: gastos.map((g) => ({ ...g, quem: de(g.quem), ...(g.partes ? { partes: Object.fromEntries(Object.entries(g.partes).map(([n, v]) => [de(n), v])) } : g.entre || entrou ? { entre: (g.entre || antes.pessoas).map(de) } : {}) })),
  } };
}

/** Confere um gasto do grupo: { gasto } ou { erro }. `modo`: 'igual' (entre os marcados) ou 'valores'. */
export function salvarGasto(antes, { descricao, valor, quem, data, modo, entre, partes, anexos, itens }, pessoas) {
  const v = cent(valor);
  if (!(v > 0)) return { erro: 'Informe o valor.' };
  if (!limpo(descricao, 80)) return { erro: 'Diga o que foi.' };
  if (!pessoas.includes(quem)) return { erro: 'Escolha quem pagou.' };
  const base = { id: antes?.id || `g${Date.now()}`, descricao: limpo(descricao, 80), valor: v / 100, quem, data, ...(anexos?.length ? { anexos } : {}), ...(itens?.length ? { itens } : {}) };
  if (modo === 'valores') {
    const dif = v - soma(pessoas.map((n) => cent(partes[n] || 0)));
    if (dif) return { erro: dif > 0 ? `Ainda faltam R$ ${(dif / 100).toFixed(2).replace('.', ',')} para dividir.` : `Passou R$ ${(-dif / 100).toFixed(2).replace('.', ',')} do valor do gasto.` };
    return { gasto: { ...base, partes: Object.fromEntries(pessoas.filter((n) => cent(partes[n] || 0)).map((n) => [n, cent(partes[n]) / 100])) } };
  }
  const quais = pessoas.filter((n) => entre.includes(n));
  if (!quais.length) return { erro: 'Marque entre quem dividir.' };
  return { gasto: { ...base, entre: quais } };
}
