// O rolê cabe? Tudo aqui parte de possoGastar (caixa.js), o único "pode gastar" do app.
import { possoGastar, previsaoDiaria, diasEntre } from './caixa.js';
import { dataDoEvento, situacaoDoEvento, reservasDeEventos, previsaoDoTipo, tiposDeEvento } from './eventos.js';
import { arredondar } from './dinheiro.js';

const margem = (g) => (g.falta > 0 ? -g.falta : g.valor);
const semReservas = (dados, fora) => ({ ...dados, eventos: (dados.eventos || []).filter((e) => !fora(e)) });
/** O mesmo dinheiro sem nenhum evento aberto. */
const semEventos = (dados) => semReservas(dados, (e) => !e.fechado);

/** Abertos por data, com a sobra depois de cada um: o primeiro que não cabe é o que aperta. */
function emFila(dados, hoje) {
  const reservas = reservasDeEventos(dados, hoje);
  let antes = margem(possoGastar(semEventos(dados), hoje));
  const sobra = antes;
  const fila = reservas.map((s, i) => {
    const ficam = new Set(reservas.slice(0, i + 1).map((r) => r.id));
    const m = margem(possoGastar(semReservas(dados, (e) => !e.fechado && !ficam.has(e.id)), hoje));
    const r = { ...s, cabe: m >= -0.005, falta: m < -0.005 ? -m : 0, aperta: antes >= -0.005 && m < -0.005 };
    antes = m;
    return r;
  });
  return { sobra, fila };
}

/**
 * "E se eu gastar X a mais?" Devolve { cabe, resta, falta, quando, evento }: `quando` é o
 * primeiro dia em que falta; `evento`, o rolê que aperta (sem os rolês, caberia).
 */
export function seGastar(dados, x, hoje = new Date()) {
  const g = possoGastar(dados, hoje);
  const resta = arredondar(margem(g) - x);
  if (resta >= -0.005) return { cabe: true, resta: Math.max(0, resta), falta: 0, quando: null, evento: null };
  const dia = g.previsao.dias.find((d) => d.considerado && d.saldo - x < -0.005);
  let evento = null;
  if (margem(possoGastar(semEventos(dados), hoje)) - x >= -0.005) {
    const { fila } = emFila(dados, hoje);
    // na ordem das datas, o primeiro rolê que deixa de caber com esse gasto
    evento = fila.find((s, i) => {
      const ate = new Set(fila.slice(0, i + 1).map((r) => r.id));
      return margem(possoGastar(semReservas(dados, (e) => !e.fechado && !ate.has(e.id)), hoje)) - x < -0.005;
    }) || null;
  }
  return { cabe: false, resta: 0, falta: -resta, quando: dia?.data || g.quando, evento };
}

/**
 * Antes de salvar um gasto: ele tira dinheiro de um rolê marcado? `docs` são os lançamentos
 * novos, já com `eventoId` quando a pessoa ligou. Devolve null ou { evento, falta, podia }.
 */
export function avisoAntesDeGastar(dados, docs, hoje = new Date()) {
  if (!reservasDeEventos(dados, hoje).length) return null;
  const ids = new Set(docs.map((d) => String(d.id)));
  const depois = { ...dados, lancamentos: [...dados.lancamentos.filter((l) => !ids.has(String(l.id))), ...docs] };
  const a = possoGastar(dados, hoje), b = possoGastar(depois, hoje);
  if (!(b.falta > 0.005) || b.falta <= a.falta + 0.005) return null;
  // sem rolê nenhum também faltaria: é outro aviso (mesQueQuebra), não culpa do rolê
  if (possoGastar(semEventos(depois), hoje).falta > 0.005) return null;
  const evento = emFila(depois, hoje).fila.find((s) => s.aperta);
  return evento ? { evento, falta: b.falta, podia: a.valor } : null;
}

/** A tela do evento: previsão, livre hoje, o que entra e sai até o dia e o que sobra depois dele. */
export function contaDoEvento(dados, id, hoje = new Date()) {
  const ev = (dados.eventos || []).find((e) => e.id === id);
  if (!ev) return null;
  const s = situacaoDoEvento(dados, ev, hoje);
  const g = possoGastar(dados, hoje);
  const comum = { ...s, livre: g.livre, podeGastar: g.valor, falta: g.falta, quando: g.quando, por: g };
  if (s.fase === 'fechado') return { ...comum, entradas: [], saidas: [], totalEntradas: 0, totalSaidas: 0, noDia: null, semEntrada: false };
  const n = Math.max(0, diasEntre(hoje, dataDoEvento(ev))) + 1;
  const ate = previsaoDiaria(dados, hoje, { dias: n }).dias;
  const lista = (lado) => ate.flatMap((d) => d[lado].map((x) => ({ ...x, data: d.data })));
  const entradas = lista('entradas');
  const todas = lista('saidas').filter((x) => x.evento !== id);
  const reserva = arredondar(todas.filter((x) => x.reserva).reduce((t, x) => t + x.valor, 0));
  const saidas = todas.filter((x) => !x.reserva);
  if (reserva > 0.005) saidas.push({ nome: 'Reserva pessoal', valor: reserva, data: ate.at(-1).data, reserva: true });
  const soma = (xs) => arredondar(xs.reduce((t, x) => t + x.valor, 0));
  return {
    ...comum, entradas, saidas, totalEntradas: soma(entradas), totalSaidas: soma(saidas),
    noDia: ate.at(-1).saldo, semEntrada: !entradas.length,
    // o dia mais apertado vem depois do rolê: a tela diz por que o "pode gastar" é menor que a sobra do dia
    apertaDepois: g.quando > dataDoEvento(ev),
  };
}

/**
 * Os rolês de um período ("este mês", "seis meses"). `ate`: último dia.
 * { eventos, custo, sobra, cabem, aperta, jaFalta, mais }: `sobra` é o pode gastar sem
 * nenhum rolê; `mais`, quantos de cada tipo ainda cabem com o que resta.
 */
export function visaoDosEventos(dados, hoje = new Date(), { ate = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0) } = {}) {
  const { sobra, fila } = emFila(dados, hoje);
  const eventos = fila.filter((s) => s.data <= ate);
  const resta = possoGastar(dados, hoje).valor;
  const mais = tiposDeEvento(dados).map((t) => ({ ...t, previsao: previsaoDoTipo(dados, t.id) })).filter((t) => t.previsao.valor > 0)
    .map((t) => ({ id: t.id, nome: t.nome, valor: t.previsao.valor, quantos: Math.floor((resta + 0.005) / t.previsao.valor), poucaBase: t.previsao.poucaBase }));
  return {
    eventos, custo: arredondar(eventos.reduce((t, s) => t + s.reserva, 0)), sobra: Math.max(0, sobra), jaFalta: sobra < -0.005 ? -sobra : 0,
    cabem: eventos.filter((s) => s.cabe).length, aperta: eventos.find((s) => s.aperta) || null, resta, mais,
  };
}
