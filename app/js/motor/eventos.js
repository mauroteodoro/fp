// Calendário inteligente: o rolê marcado num dia, quanto ele deve custar e quanto
// custou. Sem DOM e sem alterar os dados. O efeito no dinheiro está em projecao.js
// (a reserva é uma saída com data, como uma conta) e as perguntas em cabe.js.
//
// Um evento, em dados.eventos:
//   { id, titulo, tipo, data: 'AAAA-MM-DD', estimativa: número ou null,
//     marcado: { valor, n }, fechado: null ou { em, previsto, n, estimado, informado } }
// - `estimativa` é da pessoa e manda sobre o histórico; `marcado` guarda a previsão do dia
//   em que foi marcado, para o evento nunca ficar sem número se o histórico sumir.
// - O gasto é um lançamento comum com `eventoId`. Nada é copiado: itens de nota, valores e
//   datas são lidos do lançamento.
// - Regra da reserva: previsto menos o que já foi lançado no evento, até a pessoa fechar o
//   evento. Passou do dia e não fechou: continua contando, como uma conta que venceu.
import { arredondar, paraNumero } from './dinheiro.js';
import { lerDataBR, dataBR } from './datas.js';

export const TIPOS_PADRAO = [
  { id: 'churrasco', nome: 'Churrasco' }, { id: 'mercado-festa', nome: 'Mercado de festa' }, { id: 'viagem-curta', nome: 'Viagem curta' },
  { id: 'aniversario', nome: 'Aniversário' }, { id: 'role-livre', nome: 'Rolê livre' },
];
/** Com menos que isto, a previsão sai com aviso de pouca base. */
export const BASE_BOA = 3;

const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export function dataDoEvento(ev) {
  const [a, m, d] = String(ev?.data || '').split('-').map(Number);
  const r = new Date(a, m - 1, d);
  return a && r.getMonth() === m - 1 && r.getDate() === d ? r : null;
}

// ---------- Tipos ----------

/** Todos, também os que a pessoa tirou da lista (o histórico deles continua valendo). */
const todosOsTipos = (dados) => (Array.isArray(dados.tiposEvento) ? dados.tiposEvento : TIPOS_PADRAO);
export const tiposDeEvento = (dados) => todosOsTipos(dados).filter((t) => !t.fora);
export const nomeDoTipo = (dados, id) => todosOsTipos(dados).find((t) => t.id === id)?.nome || 'Evento';
const chave = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Cria (sem `id`) ou renomeia um tipo. Devolve { erro } ou { tipos, id }. */
export function salvarTipo(dados, nome, id = null, novoId = `tipo_${Date.now()}`) {
  const limpo = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!limpo) return { erro: 'Dê um nome ao tipo.' };
  const todos = todosOsTipos(dados);
  const igual = todos.find((t) => chave(t.nome) === chave(limpo) && t.id !== id);
  if (igual && !igual.fora) return { erro: `Já existe o tipo ${igual.nome}.` };
  // o mesmo nome de um que saiu da lista: volta com o histórico dele
  if (igual && !id) return { id: igual.id, tipos: todos.map((t) => (t === igual ? { id: t.id, nome: limpo } : t)) };
  if (igual) return { erro: `O tipo ${igual.nome} já existiu. Crie-o de novo para trazer o histórico dele.` };
  return id ? { id, tipos: todos.map((t) => (t.id === id ? { ...t, nome: limpo } : t)) } : { id: novoId, tipos: [...todos, { id: novoId, nome: limpo }] };
}

/** Tira da lista de escolha; os eventos que já existem continuam com ele. */
export const tirarTipo = (dados, id) => todosOsTipos(dados).map((t) => (t.id === id ? { ...t, fora: true } : t));

/** "4 churrascos", "2 mercados de festa", "3 viagens curtas". */
export function contarTipo(n, nome) {
  const minusculo = nome.charAt(0).toLowerCase() + nome.slice(1);
  if (n === 1) return `1 ${minusculo}`;
  const palavras = minusculo.split(' ');
  const fim = palavras.findIndex((p) => /^(?:d[aeo]s?|com|em|n[ao]s?|para|pra|a|à|ao)$/i.test(p));
  const plural = (p) => {
    if (/ão$/.test(p)) return p.replace(/ão$/, 'ões');
    if (/m$/.test(p)) return p.replace(/m$/, 'ns');
    if (/[rz]$/.test(p)) return `${p}es`;
    if (/ol$/.test(p)) return p.replace(/ol$/, 'óis');
    if (/[au]l$/.test(p)) return p.replace(/l$/, 'is');
    if (/el$/.test(p)) return p.replace(/el$/, 'éis');
    return /[aeiouáéíóúâêôãõ]$/.test(p) ? `${p}s` : p;
  };
  return `${n} ${palavras.map((p, i) => (fim < 0 || i < fim ? plural(p) : p)).join(' ')}`;
}

// ---------- Gasto e previsão ----------

/** Os gastos ligados ao evento. Entrada e transferência entre contas não são custo dele. */
export const gastosDoEvento = (lancamentos, id) => (lancamentos || []).filter((l) => l.eventoId && String(l.eventoId) === String(id)
  && l.natureza !== 'Receita' && l.tipo !== 'Receita' && !l.isAjuste && (!l.isTransferencia || l.isTerceiro));
const gastoDe = (lancamentos, id) => arredondar(gastosDoEvento(lancamentos, id).reduce((s, l) => s + paraNumero(l.valor), 0));

/** Quanto custou um evento fechado: o que a pessoa disse ou a soma do que foi lançado. */
export const realDoEvento = (ev, lancamentos) => (!ev.fechado ? null : paraNumero(ev.fechado.informado) > 0 ? arredondar(paraNumero(ev.fechado.informado)) : gastoDe(lancamentos, ev.id));

const meio = (xs) => { const o = [...xs].sort((a, b) => a - b), k = o.length >> 1; return arredondar(o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2); };

/** O que o histórico da pessoa diz de um tipo: mediana, faixa e quantos eventos sustentam. */
export function previsaoDoTipo(dados, tipo, { exceto = null } = {}) {
  const reais = (dados.eventos || []).filter((e) => e.fechado && e.tipo === tipo && e.id !== exceto).map((e) => realDoEvento(e, dados.lancamentos)).filter((v) => v > 0.005);
  const n = reais.length;
  if (!n) return { n: 0, valor: null, minimo: null, maximo: null, poucaBase: false, base: '' };
  return { n, valor: meio(reais), minimo: Math.min(...reais), maximo: Math.max(...reais), poucaBase: n < BASE_BOA, base: `baseado em ${contarTipo(n, nomeDoTipo(dados, tipo))}` };
}

/** Quanto o evento deve custar e de onde vem o número (`de`: 'pessoa', 'historico', 'marcado' ou null). */
export function previsaoDoEvento(dados, ev) {
  const h = previsaoDoTipo(dados, ev.tipo, { exceto: ev.id });
  const sua = paraNumero(ev.estimativa);
  if (sua > 0) return { ...h, historico: h.valor, valor: arredondar(sua), de: 'pessoa', poucaBase: false, base: 'estimativa sua' };
  if (h.n) return { ...h, historico: h.valor, de: 'historico' };
  const antes = paraNumero(ev.marcado?.valor);
  return { ...h, historico: null, valor: antes > 0 ? arredondar(antes) : 0, de: antes > 0 ? 'marcado' : null, base: antes > 0 ? 'previsão de quando você marcou' : '' };
}

/** O evento com os números de agora. `fase`: 'antes', 'hoje', 'fechar' (passou e falta fechar) ou 'fechado'. */
export function situacaoDoEvento(dados, ev, hoje = new Date()) {
  const data = dataDoEvento(ev), dia = meiaNoite(hoje);
  const gasto = gastoDe(dados.lancamentos, ev.id);
  const comum = { evento: ev, id: ev.id, titulo: ev.titulo, tipo: ev.tipo, nomeTipo: nomeDoTipo(dados, ev.tipo), data, gasto };
  if (ev.fechado) {
    const previsto = ev.fechado.previsto === null ? null : arredondar(paraNumero(ev.fechado.previsto)), real = realDoEvento(ev, dados.lancamentos);
    return { ...comum, fase: 'fechado', previsto, real, diferenca: previsto === null ? null : arredondar(real - previsto), reserva: 0, passou: 0, previsao: null };
  }
  const previsao = previsaoDoEvento(dados, ev);
  return {
    ...comum, fase: data < dia ? 'fechar' : +data === +dia ? 'hoje' : 'antes', previsao, previsto: previsao.valor, real: null, diferenca: null,
    reserva: arredondar(Math.max(0, previsao.valor - gasto)), passou: arredondar(Math.max(0, gasto - previsao.valor)),
  };
}

/** As reservas que ainda pesam no dinheiro, por data. É o que projecao.js desconta. */
export const reservasDeEventos = (dados, hoje = new Date()) => (dados.eventos || []).filter((e) => !e.fechado && dataDoEvento(e))
  .map((e) => situacaoDoEvento(dados, e, hoje)).filter((s) => s.reserva > 0.005).sort((a, b) => a.data - b.data);

/**
 * A memória do evento: cada coisa comprada, com o valor. Lançamento com nota entra pelos
 * itens; sem nota, por ele mesmo. É só lembrança: os totais vêm sempre dos lançamentos.
 */
export function memoriaDoEvento(lancamentos, id) {
  const gastos = gastosDoEvento(lancamentos, id);
  // compra parcelada (ou paga de mais de um jeito) com nota: os itens vêm numa parcela só, e as outras não repetem a compra
  const compra = (l) => String(l.divisaoId || l.transacaoId);
  const comNota = new Set(gastos.filter((l) => l.itens?.length && l.transacaoId).map(compra));
  return gastos.filter((l) => l.itens?.length || !comNota.has(compra(l))).flatMap((l) => (l.itens?.length
    ? l.itens.map((i) => ({ nome: i.nome, qtd: i.qtd ?? null, un: i.un || '', valor: paraNumero(i.valor), lancamentoId: l.id, daNota: true }))
    : [{ nome: l.totalParcelas > 1 ? `${l.descricao} (${l.parcelaAtual}/${l.totalParcelas})` : l.descricao, qtd: null, un: '', valor: paraNumero(l.valor), lancamentoId: l.id, daNota: false }]));
}

// ---------- Mudanças: devolvem o que gravar ----------

/** Cria ou edita. `f`: { titulo, tipo, data, estimativa }. Devolve { erro } ou { eventos, evento }. */
export function salvarEvento(dados, f, id = null, { novoId = `ev_${Date.now()}`, hoje = new Date() } = {}) {
  const lista = dados.eventos || [];
  const antes = id ? lista.find((e) => e.id === id) : null;
  if (id && !antes) return { erro: 'Este evento não existe mais.' };
  if (!f.tipo || !todosOsTipos(dados).some((t) => t.id === f.tipo)) return { erro: 'Escolha o tipo.' };
  const dia = dataDoEvento(f);
  if (!dia) return { erro: 'Informe o dia.' };
  // a projeção do app vai até três anos à frente
  if (dia > new Date(hoje.getFullYear() + 2, hoje.getMonth() + 12, 0)) return { erro: 'Escolha um dia dos próximos três anos.' };
  const ev = { ...antes, id: id || novoId, titulo: String(f.titulo || '').trim() || nomeDoTipo(dados, f.tipo), tipo: f.tipo, data: f.data, estimativa: paraNumero(f.estimativa) > 0 ? arredondar(paraNumero(f.estimativa)) : null, fechado: antes?.fechado || null };
  if (antes && antes.tipo !== ev.tipo) delete ev.marcado; // a previsão de outro tipo não serve
  if (!ev.fechado) {
    const p = previsaoDoEvento(dados, ev);
    if (!(p.valor > 0)) return { erro: 'Você ainda não tem histórico deste tipo. Diga quanto acha que vai gastar.' };
    ev.marcado ||= { valor: p.valor, n: p.n };
  }
  return { evento: ev, eventos: antes ? lista.map((e) => (e.id === id ? ev : e)) : [...lista, ev] };
}

/** Fecha: guarda o previsto e o real. `informado`: o total, quando a pessoa não lançou tudo. */
export function fecharEvento(dados, id, { informado = null, hoje = new Date() } = {}) {
  const ev = (dados.eventos || []).find((e) => e.id === id);
  if (!ev) return { erro: 'Este evento não existe mais.' };
  if (dataDoEvento(ev) > meiaNoite(hoje)) return { erro: 'Este evento ainda não aconteceu.' };
  const dito = paraNumero(informado), gasto = gastoDe(dados.lancamentos, id);
  if (!(dito > 0) && !(gasto > 0)) return { erro: 'Diga quanto gastou ou ligue os gastos a este evento.' };
  const p = previsaoDoEvento(dados, ev);
  const novo = { ...ev, fechado: { em: dataBR(hoje), previsto: p.valor, n: p.n, estimado: p.de === 'pessoa', informado: dito > 0 ? arredondar(dito) : null } };
  return { evento: novo, eventos: dados.eventos.map((e) => (e.id === id ? novo : e)) };
}

/** Um evento que já passou, com o que custou: entra direto no histórico, sem previsão para comparar. */
export function registrarPassado(dados, f, { novoId, hoje = new Date() } = {}) {
  if (!(paraNumero(f.estimativa) > 0)) return { erro: 'Diga quanto gastou.' };
  const r = salvarEvento(dados, f, null, { ...(novoId ? { novoId } : {}), hoje });
  if (r.erro) return r;
  const { marcado: _marcado, ...ev } = r.evento;
  const novo = { ...ev, estimativa: null, fechado: { em: dataBR(hoje), previsto: null, n: 0, estimado: false, informado: r.evento.estimativa } };
  return { evento: novo, eventos: [...(dados.eventos || []), novo] };
}
/** Volta a aberto. Um anotado depois de passar fica com o valor dele como estimativa. */
export const reabrirEvento = (dados, id) => (dados.eventos || []).map((e) => (e.id === id ? { ...e, estimativa: e.fechado?.previsto === null ? e.fechado.informado : e.estimativa, fechado: null } : e));

/** Liga (ou desliga, com `eventoId` vazio) lançamentos a um evento. Recebe e devolve documentos crus. */
export const ligarAoEvento = (docs, eventoId) => docs.map((d) => {
  const { eventoId: _antes, ...resto } = structuredClone(d);
  return eventoId ? { ...resto, eventoId } : resto;
});

/** Apaga o evento; os gastos dele ficam, só sem a etiqueta. `crus`: documentos do Firebase. */
export const apagarEvento = (dados, id, crus = []) => ({
  eventos: (dados.eventos || []).filter((e) => e.id !== id),
  docs: ligarAoEvento(crus.filter((d) => String(d.eventoId || '') === String(id)), null),
});

/** Eventos abertos perto da data de um gasto, do mais perto ao mais longe: sugestão, nunca já marcada. */
export function eventosPerto(dados, dataGasto, { dias = 7 } = {}) {
  const d = dataGasto instanceof Date ? dataGasto : lerDataBR(dataGasto);
  if (!d) return [];
  return (dados.eventos || []).filter((e) => !e.fechado && dataDoEvento(e)).map((e) => ({ e, longe: Math.abs(Math.round((dataDoEvento(e) - meiaNoite(d)) / 864e5)) }))
    .filter((x) => x.longe <= dias).sort((a, b) => a.longe - b.longe).map((x) => x.e);
}
