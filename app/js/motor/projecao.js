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
//   no saldo de hoje. Atrasados do mês atual contam como saída.
// - Entradas do mês: salário e vale do holerite salvo para o mês (como o
//   resumo do app antigo), mais as receitas lançadas. Com holerite salvo, só as
//   receitas marcadas "conta no resumo" somam (as outras costumam ser o próprio
//   salário lançado na conta, e somariam duas vezes), igual ao app antigo; sem
//   holerite, todas as receitas lançadas somam. No mês atual, só a parte do
//   holerite que ainda vai cair (5º dia útil e dia do vale) entra.
// - Transferências entre as próprias contas comuns e ajustes de saldo ficam fora.
// - "Pode gastar agora" é a menor sobra acumulada entre hoje e o último mês com
//   entrada lançada: gastar um real hoje tira um real de todos os meses seguintes.

import { paraNumero, arredondar } from './dinheiro.js';
import { nomeMes, chaveMesBarra } from './datas.js';
import { lancamentosDoMes, baseDoHolerite } from './mes.js';
import { quintoDiaUtil, diaDoVale } from './calendario.js';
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

/** Partes do holerite que entram no mês (salário e vale), com a data de cada uma. */
function holeriteDoMes(dados, ano, mes) {
  const perfil = dados.perfil || {};
  const cfg = dados.configHolerite || {};
  if (perfil.regime === 'PJ') {
    const c = cfg[chaveMesBarra(ano, mes)];
    if (!c) return { tem: false, partes: [] };
    const valor = parseFloat(c.bruto || 0) + parseFloat(c.bonusVal || 0) - parseFloat(c.despesasPJ || 0);
    return { tem: true, partes: [{ nome: 'Faturamento (PJ)', valor, data: quintoDiaUtil(ano, mes, perfil.cidade) }] };
  }
  const base = baseDoHolerite(cfg, dados.saldoBaseMensal || {}, ano, mes);
  if (!base.origem) return { tem: false, partes: [] };
  const semVale = perfil.temVale === 'Não';
  const partes = [{ nome: 'Salário', valor: base.salario, data: quintoDiaUtil(ano, mes, perfil.cidade) }];
  if (!semVale) partes.push({ nome: 'Vale', valor: base.vale, data: diaDoVale(ano, mes, perfil.cidade) });
  return { tem: true, partes: partes.filter((p) => p.valor > 0.005) };
}

/**
 * Projeção de `meses` meses a partir do mês de `hoje`.
 * `dados` = { contas, lancamentos, perfil, configHolerite, saldoBaseMensal }.
 * Devolve { hoje: saldosDeHoje, meses: [...], podeGastar, mesMaisApertado, ultimoComEntrada }.
 * Cada mês: { ano, mes, atual, inicio, entradas, saidas, resultado, fim,
 *   holerite: [{nome, valor}], receitas: [itens], despesas: [itens],
 *   receitasForaDoResumo, temEntrada, considerado }.
 */
export function projecaoMensal(dados, hoje = new Date(), { meses = 12 } = {}) {
  const { contas = [], lancamentos = [] } = dados;
  const agora = saldosDeHoje(contas, lancamentos);
  const cofres = new Set(contas.filter(ehCofrinho).map((c) => c.id));
  const porId = new Map(lancamentos.map((l) => [String(l.id), l]));
  const dia0 = meiaNoite(hoje);
  const lista = [];
  let saldo = agora.disponivel;

  for (let k = 0; k < meses; k++) {
    const ref = new Date(hoje.getFullYear(), hoje.getMonth() + k, 1);
    const ano = ref.getFullYear(), mes = ref.getMonth();
    const atual = k === 0;
    const hol = holeriteDoMes(dados, ano, mes);
    const holerite = hol.partes.filter((p) => !atual || p.data >= dia0).map(({ nome, valor }) => ({ nome, valor: arredondar(valor) }));

    const receitas = [], despesas = [];
    let receitasForaDoResumo = 0;
    for (const l of lancamentosDoMes(lancamentos, ano, mes)) {
      if (estaPagoNoMes(l, ano, mes)) continue;
      const p = papel(l, cofres, porId);
      if (!p) continue;
      const item = { id: l.id, descricao: l.descricao || 'Sem descrição', valor: paraNumero(l.valor), vencimento: l.vencimento || l.dataLancamento, categoria: l.categoria, fixa: !!l.isRecorrente, cofrinho: !!l.isTransferencia };
      if (p === 'saida') despesas.push(item);
      else if (hol.tem && !l.compoeResumo && !l.isTransferencia) receitasForaDoResumo += item.valor;
      else receitas.push(item);
    }
    const soma = (xs) => arredondar(xs.reduce((s, x) => s + x.valor, 0));
    const entradas = arredondar(soma(holerite) + soma(receitas));
    const saidas = soma(despesas);
    const resultado = arredondar(entradas - saidas);
    const inicio = arredondar(saldo);
    saldo = arredondar(inicio + resultado);
    lista.push({
      ano, mes, atual, inicio, entradas, saidas, resultado, fim: saldo,
      holerite, receitas, despesas, receitasForaDoResumo: arredondar(receitasForaDoResumo),
      temEntrada: entradas > 0.005,
    });
  }

  // Só conta para "pode gastar" até o último mês com alguma entrada lançada:
  // depois dele a projeção só tem saídas e não diz nada de útil.
  let ultimo = 0;
  lista.forEach((m, i) => { if (m.temEntrada) ultimo = i; });
  lista.forEach((m, i) => { m.considerado = i <= ultimo; });
  let apertado = lista[0];
  for (const m of lista.slice(0, ultimo + 1)) if (m.fim < apertado.fim) apertado = m;

  return {
    hoje: agora,
    meses: lista,
    podeGastar: arredondar(apertado.fim),
    mesMaisApertado: apertado,
    ultimoComEntrada: lista[ultimo],
  };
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
    const partes = ['Você tem ', v(m.inicio), ' disponíveis hoje.'];
    if (m.entradas || m.saidas) {
      partes.push(' Até o fim do mês ainda ');
      if (m.entradas && m.saidas) partes.push('entram ', v(m.entradas), ' e saem ', v(m.saidas));
      else if (m.entradas) partes.push('entram ', v(m.entradas));
      else partes.push('saem ', v(m.saidas));
      partes.push('.');
    } else partes.push(' Nada mais a pagar ou receber neste mês.');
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
