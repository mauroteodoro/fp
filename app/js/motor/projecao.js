// Projeção mês a mês (pedido do Mauro, 21/dez/2026): a realidade de hoje e,
// para cada mês pela frente, quanto entra, quanto sai e quanto sobra (ou
// falta) com o que já está lançado. A sobra de um mês passa para o seguinte:
// se março sobra R$ 300 e abril sozinho fecharia em −R$ 100, abril termina
// com R$ 200, e a tela explica de onde veio a diferença.
//
// Regras (todas sem DOM e sem alterar os dados):
// - Ponto de partida: o saldo de HOJE nas contas que não são cofrinho
//   ("disponível"). Dinheiro em cofrinho é guardado e fica fora; tirar de um
//   cofrinho para uma conta (transferência agendada) conta como entrada, e
//   guardar num cofrinho conta como saída.
// - Só entra o que ainda não aconteceu: o que já foi pago ou recebido já está
//   no saldo de hoje. Conta atrasada conta como saída de agora, também a que venceu
//   nos dois meses anteriores: virar o mês não a quita.
// - Entradas do mês: o que o simulador de salário calcula (salário, vale, férias,
//   13º e bônus, cada um na sua data), mais as receitas lançadas. Receita que é uma
//   dessas entradas vale no lugar dela (motor/recebimentos.js). Das outras, com
//   salário calculado só somam as marcadas "conta no resumo", igual ao app
//   antigo; sem ele, todas somam. No mês atual, só entra o que ainda vai cair.
// - Transferências entre as próprias contas comuns e ajustes de saldo ficam fora.
// - "Pode gastar agora" é a menor sobra acumulada entre hoje e o último mês com
//   entrada lançada (ou o mês da última meta): gastar um real hoje tira um real
//   de todos os meses seguintes.
// - Metas (dez/2026): o que foi separado de cada conta para uma meta sai do
//   livre (se veio de um cofrinho, já estava fora); o que falta juntar vira uma
//   saída no mês da meta. Assim as sobras até lá "pagam" a meta, e o pode gastar já
//   vem descontado. Transferências agendadas para a conta da meta não contam
//   de novo como saída até o mês dela.
// - PJ que recebe em dias variados: valem os recebimentos lançados; se ele informou
//   uma média por mês, os meses seguintes são completados até ela.
// - Evento marcado no Calendário: o que falta gastar nele (previsto menos o já lançado)
//   sai no dia dele, como uma conta; o que passou do dia e não foi fechado pesa hoje.
// - Reserva pessoal: o valor que a pessoa separa por mês para si (lanche,
//   combustível) sai como uma linha própria de cada mês; no mês atual, só a parte
//   dos dias que faltam.

import { paraNumero, arredondar } from './dinheiro.js';
import { nomeMes, diasNoMes, dataBR } from './datas.js';
import { reservasDeEventos } from './eventos.js';
import { lancamentosDoMes, atrasadasDeAntes } from './mes.js';
import { entradasDoTrabalho, recebimentosLancados } from './recebimentos.js';
import { mediaDoPJ } from './trabalho.js';
import { perfilEm } from './fases.js';
import { ehReceita, estaPagoNoMes, saldoDaConta, CONTA_PADRAO } from './saldos.js';
import { ehCofrinho } from './contas.js';

const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const contaDe = (l) => l.contaId || CONTA_PADRAO;

/** Saldo de hoje: total, disponível (contas comuns) e guardado (cofrinhos). */
export function saldosDeHoje(contas, lancamentos) {
  const saldos = new Map(contas.map((c) => [c.id, saldoDaConta(c, lancamentos)]));
  let disponivel = 0, guardado = 0;
  for (const c of contas) {
    if (ehCofrinho(c)) guardado += saldos.get(c.id); else disponivel += saldos.get(c.id);
  }
  return { saldos, disponivel: arredondar(disponivel), guardado: arredondar(guardado), total: arredondar(disponivel + guardado) };
}

/**
 * Decide se o lançamento mexe no dinheiro disponível e com que papel:
 * 'entrada', 'saida' ou null (fica fora).
 */
function papel(l, cofres, porId) {
  if (l.isAjuste) return null;
  const naConta = contaDe(l);
  if (l.isTransferencia && !l.isTerceiro) {
    // Só interessa quando o dinheiro cruza a fronteira disponível ↔ cofrinho.
    const par = porId.get(String(l.transferenciaParId));
    if (!par || cofres.has(naConta) || !cofres.has(contaDe(par))) return null;
    return ehReceita(l) ? 'entrada' : 'saida';
  }
  if (cofres.has(naConta)) return null;
  return ehReceita(l) ? 'entrada' : 'saida';
}

/**
 * Projeção de `meses` meses a partir do mês de `hoje`.
 * `dados` = { contas, lancamentos, perfil, configHolerite, saldoBaseMensal }.
 * Devolve { hoje: saldosDeHoje, meses: [...], podeGastar, mesMaisApertado, ultimoComEntrada }.
 * Cada mês: { ano, mes, atual, inicio, entradas, saidas, resultado, fim,
 *   holerite: [{nome, valor}], receitas: [itens], despesas: [itens],
 *   receitasForaDoResumo, temEntrada, considerado }.
 */
/** Índice ano*12+mês de "AAAA-MM". */
const indiceDe = (txt) => { const [a, m] = String(txt || '').split('-').map(Number); return a && m ? a * 12 + m - 1 : null; };

/**
 * Situação de cada meta hoje: quanto já tem, quanto falta, em quantos meses.
 * O "já tenho" vem das separações: valores tirados do saldo de cada conta ou
 * cofrinho (`separacoes: [{ contaId, valor }]`). Uma conta não separa mais do
 * que tem: o que passar do saldo (menos o que outras metas já separaram dela)
 * não conta. Metas antigas: `contaId` (o saldo inteiro da conta) ou
 * `guardado` (valor informado, tratado como dinheiro das contas comuns).
 * Devolve { metas, comprometido: Map contaId → total separado, foraDeConta }.
 */
export function avaliarMetas(metas, contas, saldos, hoje = new Date()) {
  const atual = hoje.getFullYear() * 12 + hoje.getMonth();
  const comprometido = new Map();
  const restante = (id) => Math.max(0, (saldos.get(id) ?? 0) - (comprometido.get(id) ?? 0));
  const separar = (id, v) => {
    const efetivo = arredondar(Math.min(Math.max(0, v), restante(id)));
    if (efetivo > 0) comprometido.set(id, arredondar((comprometido.get(id) ?? 0) + efetivo));
    return efetivo;
  };
  let foraDeConta = 0;
  // Livre que ainda sobra nas contas comuns (para o valor antigo sem conta).
  const livreComum = () => contas.filter((c) => !ehCofrinho(c)).reduce((s, c) => s + restante(c.id), 0);
  const lista = (metas || []).map((m) => {
    const valor = paraNumero(m.valor);
    const partes = [];
    for (const sep of m.separacoes || []) {
      const conta = contas.find((c) => c.id === sep.contaId);
      if (!conta) continue;
      const pedido = paraNumero(sep.valor);
      partes.push({ contaId: conta.id, conta, pedido, valor: separar(conta.id, pedido) });
    }
    if (m.contaId && !(m.separacoes || []).length) {
      const conta = contas.find((c) => c.id === m.contaId);
      if (conta) partes.push({ contaId: conta.id, conta, pedido: null, valor: separar(conta.id, Math.min(valor, saldos.get(conta.id) ?? 0)) });
    }
    // Meta antiga com "já tenho" digitado sem conta: vale só até o livre que
    // sobra nas contas comuns (e a tela pede para escolher de onde vem).
    const avulsoPedido = !(m.separacoes || []).length && !m.contaId ? paraNumero(m.guardado) : 0;
    const avulso = arredondar(Math.min(avulsoPedido, Math.max(0, livreComum() - foraDeConta)));
    foraDeConta += avulso;
    // O que foi pedido e a conta não tem mais (o saldo caiu depois de separar).
    const excedente = arredondar(partes.reduce((s, x) => s + (x.pedido === null ? 0 : Math.max(0, x.pedido - x.valor)), 0) + (avulsoPedido - avulso));
    const guardado = arredondar(partes.reduce((s, x) => s + x.valor, 0) + avulso);
    const alvo = indiceDe(m.mes) ?? atual;
    return {
      ...m, valor, guardado, partes, avulso, excedente,
      falta: arredondar(Math.max(0, valor - guardado)),
      alvoIdx: Math.max(0, alvo - atual),
      vencida: alvo < atual,
      ano: Math.floor(alvo / 12), mesAlvo: alvo % 12,
      pct: valor > 0 ? Math.min(100, (guardado / valor) * 100) : 0,
    };
  });
  return { metas: lista, comprometido, foraDeConta: arredondar(foraDeConta) };
}

export function projecaoMensal(dados, hoje = new Date(), { meses = 12 } = {}) {
  const { contas = [], lancamentos = [] } = dados;
  const agora = saldosDeHoje(contas, lancamentos);
  const cofres = new Set(contas.filter(ehCofrinho).map((c) => c.id));
  const porId = new Map(lancamentos.map((l) => [String(l.id), l]));
  const dia0 = meiaNoite(hoje);
  const lista = [];
  const { metas, comprometido, foraDeConta } = avaliarMetas(dados.metas, contas, agora.saldos, hoje);
  // Hoje dividido em três: livre (contas comuns menos o separado delas),
  // para metas (tudo o que foi separado, de qualquer conta) e cofrinhos (o resto deles).
  let deComuns = foraDeConta, deCofrinhos = 0;
  for (const [id, v] of comprometido) if (cofres.has(id)) deCofrinhos += v; else deComuns += v;
  agora.comprometido = comprometido;
  agora.paraMetas = arredondar(deComuns + deCofrinhos);
  agora.livre = arredondar(agora.disponivel - deComuns);
  agora.cofrinhosLivres = arredondar(agora.guardado - deCofrinhos);
  // Conta de onde uma meta separa → último mês (índice) em que ela ainda está juntando.
  const contaDeMeta = new Map();
  for (const m of metas) for (const x of m.partes) contaDeMeta.set(x.contaId, Math.max(contaDeMeta.get(x.contaId) ?? -1, m.alvoIdx));
  const reserva = paraNumero(dados.reservaPessoal?.valor);
  const eventos = reservasDeEventos(dados, hoje).map((e) => ({ ...e, k: Math.max(0, (e.data.getFullYear() - hoje.getFullYear()) * 12 + e.data.getMonth() - hoje.getMonth()) })).filter((e) => e.k < 36);
  meses = Math.min(36, Math.max(meses, ...metas.map((m) => m.alvoIdx + 1), ...eventos.map((e) => e.k + 1)));
  let saldo = agora.livre;

  for (let k = 0; k < meses; k++) {
    const ref = new Date(hoje.getFullYear(), hoje.getMonth() + k, 1);
    const ano = ref.getFullYear(), mes = ref.getMonth();
    const atual = k === 0;
    const trabalho = entradasDoTrabalho(dados, ano, mes);
    const temTrabalho = trabalho.lista.length > 0;
    const holerite = trabalho.lista.filter((r) => !r.lancados.length && !r.recebido && (!atual || r.data >= dia0)).map(({ tipo, nome, valor, data }) => ({ tipo, nome, valor, data }));

    // PJ que recebe em dias variados: nos meses seguintes, o que falta lançar para a média dele.
    const media = atual ? 0 : mediaDoPJ(perfilEm(dados.perfil, ano, mes));
    if (media > 0) {
      const falta = arredondar(media - recebimentosLancados(dados, ano, mes).reduce((s, r) => s + r.valor, 0));
      if (falta > 0.005) holerite.push({ tipo: 'media', nome: 'Pela sua média', valor: falta, data: new Date(ano, mes, diasNoMes(ano, mes)) });
    }

    const receitas = [], despesas = [];
    let receitasForaDoResumo = 0;
    const deAntes = atual ? atrasadasDeAntes(lancamentos, hoje) : [];
    for (const l of [...deAntes, ...lancamentosDoMes(lancamentos, ano, mes)]) {
      const antiga = deAntes.includes(l);
      if (!antiga && estaPagoNoMes(l, ano, mes)) continue;
      if (l.isTransferencia && !l.isTerceiro) {
        const par = porId.get(String(l.transferenciaParId));
        if (par && (contaDeMeta.get(contaDe(par)) ?? -1) >= k && !ehReceita(l)) continue; // já conta como parte da meta
      }
      const p = papel(l, cofres, porId);
      if (!p) continue;
      const item = { id: l.id, descricao: l.descricao || 'Sem descrição', valor: paraNumero(l.valor), vencimento: l.vencimento || l.dataLancamento, categoria: l.categoria, fixa: !!l.isRecorrente, presa: !!l.cartaoId || l.forma === 'credito' || l.totalParcelas > 1 || /\bfatura\b/i.test(l.descricao || ''), cofrinho: !!l.isTransferencia, ...(antiga && { deAntes: true }) };
      if (p === 'saida') despesas.push(item);
      else if (temTrabalho && !l.compoeResumo && !l.isTransferencia && !trabalho.ids.has(String(l.id))) receitasForaDoResumo += item.valor;
      else receitas.push(item);
    }
    if (reserva > 0.005) {
      const dias = diasNoMes(ano, mes);
      const valor = atual ? arredondar((reserva * (dias - hoje.getDate() + 1)) / dias) : reserva;
      despesas.push({ id: `reserva-${k}`, descricao: 'Reserva pessoal', valor, reserva: true, parcial: atual, dias: atual ? dias - hoje.getDate() + 1 : dias });
    }
    for (const m of metas) {
      if (m.alvoIdx === k && m.falta > 0.005) despesas.push({ id: `meta-${m.id}`, descricao: `Meta: ${m.nome}`, valor: m.falta, meta: true });
    }
    for (const e of eventos) {
      if (e.k === k) despesas.push({ id: `evento-${e.id}`, descricao: e.titulo, valor: e.reserva, vencimento: dataBR(e.data), evento: e.id });
    }
    const soma = (xs) => arredondar(xs.reduce((s, x) => s + x.valor, 0));
    const entradas = arredondar(soma(holerite) + soma(receitas));
    const saidas = soma(despesas);
    const resultado = arredondar(entradas - saidas);
    const inicio = arredondar(saldo);
    saldo = arredondar(inicio + resultado);
    // Separado das contas reais: a reserva pessoal é uma estimativa, e a meta é dinheiro guardado.
    const reservaMes = soma(despesas.filter((x) => x.reserva));
    const metasMes = soma(despesas.filter((x) => x.meta));
    const eventosMes = soma(despesas.filter((x) => x.evento));
    const atrasoMes = soma(despesas.filter((x) => x.deAntes));
    lista.push({
      ano, mes, atual, inicio, entradas, saidas, resultado, fim: saldo,
      saidasContas: arredondar(saidas - reservaMes - metasMes - eventosMes), reservaMes, metasMes, eventosMes, atrasoMes,
      reservaDias: despesas.find((x) => x.reserva)?.dias ?? 0,
      holerite, receitas, despesas, receitasForaDoResumo: arredondar(receitasForaDoResumo),
      temEntrada: entradas > 0.005,
    });
  }

  // Só conta para "pode gastar" até o último mês com alguma entrada lançada:
  // depois dele a projeção só tem saídas e não diz nada de útil.
  let ultimo = Math.max(0, ...metas.map((m) => m.alvoIdx), ...eventos.map((e) => e.k));
  lista.forEach((m, i) => { if (m.temEntrada && i > ultimo) ultimo = i; });
  lista.forEach((m, i) => { m.considerado = i <= ultimo; });
  let apertado = lista[0];
  for (const m of lista.slice(0, ultimo + 1)) if (m.fim < apertado.fim) apertado = m;

  // Cada meta: dá para chegar com as sobras até o mês dela?
  for (const m of metas) {
    const ate = lista.slice(0, m.alvoIdx + 1);
    const menor = Math.min(...ate.map((x) => x.fim));
    m.chega = menor >= -0.005;
    m.deficit = m.chega ? 0 : arredondar(-menor);
    m.porMes = arredondar(m.falta / Math.max(1, m.alvoIdx));
    m.folgaNoMes = lista[m.alvoIdx]?.fim ?? 0;
  }

  return {
    hoje: agora,
    metas,
    reserva,
    meses: lista,
    podeGastar: arredondar(apertado.fim),
    mesMaisApertado: apertado,
    ultimoComEntrada: lista[ultimo],
  };
}

/**
 * O saldo que o Extrato mostra para o mês e o fim da projeção têm sinais
 * trocados? Devolve por quê, em pedaços como os de `explicarMes`, ou null.
 */
export function porqueDiferente(m, saldoDoMes) {
  const v = (n) => ({ v: Math.abs(n) });
  const positivo = saldoDoMes >= 0.005;
  if (!m?.considerado || positivo === (m.fim >= -0.005)) return null;
  const nome = nomeMes(m.mes), antes = m.atual ? 'hoje' : `de ${mesAntes(m)}`;
  const partes = [];
  const por = (...p) => { if (partes.length) partes.push(', '); partes.push(...p); };
  if (positivo) {
    if (m.inicio < -0.005) por('já faltam ', v(m.inicio), ` ${antes}`);
    if (m.atrasoMes > 0.005) por(v(m.atrasoMes), ' são de contas atrasadas de meses anteriores');
    if (m.metasMes > 0.005) por(v(m.metasMes), ' vão para metas');
    if (m.eventosMes > 0.005) por(v(m.eventosMes), ' estão separados para eventos');
    if (m.reservaMes > 0.005) por(v(m.reservaMes), ' ficam na reserva pessoal');
    return { titulo: `Mesmo assim, ${nome} não fecha na projeção`, partes: partes.length ? partes : ['parte do que entrou já foi usada'] };
  }
  if (m.inicio > 0.005) por(m.atual ? 'os ' : 'a sobra de ', v(m.inicio), m.atual ? ' livres hoje cobrem a diferença' : ` que vem ${antes} cobre a diferença`);
  return partes.length ? { titulo: `Mesmo assim, ${nome} fecha na projeção`, partes } : null;
}

const Mes = (m) => nomeMes(m.mes).charAt(0).toUpperCase() + nomeMes(m.mes).slice(1);
const mesDepois = (m) => nomeMes((m.mes + 1) % 12);
const mesAntes = (m) => nomeMes((m.mes + 11) % 12);

/**
 * A explicação do mês em frases curtas. Devolve uma lista de pedaços: texto
 * (string) ou valor ({ v: número, sinal?: true }), para a tela formatar os
 * valores (e escondê-los com o olho).
 */
export function explicarMes(m) {
  const v = (n, sinal = false) => ({ v: n, sinal });
  const prox = mesDepois(m);
  if (m.atual) {
    const partes = ['Você tem ', v(m.inicio), ' livres hoje.'];
    const contas = m.saidasContas ?? m.saidas;
    if (m.entradas || contas) {
      partes.push(' Até o fim do mês ainda ');
      if (m.entradas && contas) partes.push('entram ', v(m.entradas), ' e saem ', v(contas), ' em contas');
      else if (m.entradas) partes.push('entram ', v(m.entradas));
      else partes.push('saem ', v(contas), ' em contas');
      partes.push('.');
    } else partes.push(' Não há mais contas a pagar nem a receber neste mês.');
    if (m.atrasoMes > 0) partes.push(' Dessas contas, ', v(m.atrasoMes), ' são de meses anteriores e ainda não foram pagos.');
    if (m.reservaMes > 0) partes.push(' Ficam reservados ', v(m.reservaMes), ' para o dia a dia (estimativa).');
    if (m.metasMes > 0) partes.push(' Vão para metas ', v(m.metasMes), '.');
    if (m.eventosMes > 0) partes.push(' Ficam separados ', v(m.eventosMes), ' para eventos marcados.');
    partes.push(` ${m.fim >= 0 ? 'Sobram' : 'Faltam'} `, v(Math.abs(m.fim)), ` para ${prox}.`);
    return partes;
  }
  const ant = mesAntes(m);
  const r = m.resultado, ini = m.inicio, fim = m.fim;
  const sozinho = r >= 0 ? ['Sozinho, o mês sobra ', v(r)] : [`${Mes(m)} sozinho fecharia em `, v(r, true)];
  if (Math.abs(ini) < 0.005) {
    return r >= 0 ? ['Entra mais do que sai: sobram ', v(r), ` para ${prox}.`] : ['Sai mais do que entra: faltam ', v(-r), '.'];
  }
  if (ini > 0 && r < 0) {
    return fim >= 0
      ? [...sozinho, `, mas a sobra de `, v(ini), ` que veio de ${ant} cobre a diferença e ainda ficam `, v(fim), '.']
      : [...sozinho, `. A sobra de `, v(ini), ` que veio de ${ant} ajuda, mas ainda faltam `, v(-fim), '.'];
  }
  if (ini > 0) return [...sozinho, ', que se soma aos ', v(ini), ` que vieram de ${ant}: `, v(fim), ` passam para ${prox}.`];
  if (r >= 0) {
    return fim >= 0
      ? [`${Mes(m)} começa com `, v(ini, true), ` de ${ant}. A sobra de `, v(r), ' do mês cobre isso e ficam ', v(fim), '.']
      : [`${Mes(m)} começa com `, v(ini, true), ` de ${ant}. A sobra de `, v(r), ' do mês ajuda, mas ainda faltam ', v(-fim), '.'];
  }
  return [`${Mes(m)} já começa com `, v(ini, true), ` de ${ant} e o mês fecha em `, v(r, true), ': faltam ', v(-fim), ' no total.'];
}
