// O mês como o app atual enxerga: quais lançamentos pertencem a ele e os
// "saldos projetados" (Salário, Vale e total do mês). Portado de
// js/features/extrato.js (itemPertenceAoMes, ajustarVencimentosRecorrentes,
// atualizarCardsSaldo e atualizarCardsSaldoPJ), sem DOM e sem alterar os dados.

import { paraNumero, arredondar } from './dinheiro.js';
import { chaveMesBarra, chaveMesCompacta, diasNoMes, lerDataBR } from './datas.js';
import { origemDoLancamento, quintoDiaUtil, diaDoVale } from './calendario.js';
import { ehReceita, estaPagoNoMes, saldoDaConta, CONTA_PADRAO } from './saldos.js';

const doisDig = (n) => String(n).padStart(2, '0');
const normalizarData = (s) => {
  const p = String(s).split('/');
  return p.length === 3 ? `${p[0].padStart(2, '0')}/${p[1].padStart(2, '0')}/${p[2]}` : String(s);
};

/** O lançamento aparece no mês (`mes` 0–11)? Recorrentes valem do início até o encerramento. */
export function pertenceAoMes(l, ano, mes) {
  const alvo = ano * 100 + (mes + 1);
  const ref = l.vencimento || l.vencimentoOriginal || l.dataLancamento;
  if (!ref) return false;
  if (l.isRecorrente) {
    if (!l.vencimentoOriginal) return false;
    const p = l.vencimentoOriginal.split('/');
    if (p.length !== 3) return false;
    const inicio = parseInt(p[2], 10) * 100 + parseInt(p[1], 10);
    if (inicio > alvo) return false;
    if (l.encerradoEm && alvo >= l.encerradoEm) return false;
    if (l.mesesOcultos && l.mesesOcultos.includes(alvo)) return false;
    return true;
  }
  const d = normalizarData(ref);
  return d.length === 10 && d.substring(3) === `${doisDig(mes + 1)}/${ano}`;
}

/**
 * Lançamentos do mês, com o vencimento das fixas trazido para o mês
 * (dia original, limitado ao último dia). Devolve cópias.
 */
export function lancamentosDoMes(lancamentos, ano, mes) {
  return lancamentos.filter((l) => pertenceAoMes(l, ano, mes)).map((l) => {
    if (!l.isRecorrente || !l.vencimentoOriginal) return l;
    const dia = Math.min(parseInt(l.vencimentoOriginal.split('/')[0], 10), diasNoMes(ano, mes));
    const vencimento = `${doisDig(dia)}/${doisDig(mes + 1)}/${ano}`;
    return { ...l, vencimento, _vencimento: lerDataBR(vencimento) };
  });
}

/** Entra no total de "Despesas do mês": pendentes e pagas; transferência própria e ajustes ficam fora. */
export const contaComoDespesa = (l) => !ehReceita(l) && !l.isAjuste && (!l.isTransferencia || l.isTerceiro);

/** Valores base do mês vindos do holerite salvo (config do simulador ou saldo base). */
export function baseDoHolerite(configHolerite, saldoBaseMensal, ano, mes) {
  const chave = chaveMesBarra(ano, mes);
  const cfg = configHolerite?.[chave];
  const sb = saldoBaseMensal?.[chave];
  if (cfg) return { salario: parseFloat(cfg.salarioLiquido || 0), vale: parseFloat(cfg.valeAdiantamento || 0), valor13: parseFloat(cfg.valor13 || 0), origem: 'holerite' };
  if (sb) return { salario: parseFloat(sb.salario || 0), vale: parseFloat(sb.vale || 0), valor13: parseFloat(sb.valor13 || 0), origem: 'base' };
  return { salario: 0, vale: 0, valor13: 0, origem: null };
}

/**
 * Saldos projetados do mês (a "fotografia" do Resumo do app atual):
 * base do holerite + receitas marcadas para compor o resumo − despesas do mês
 * (pendentes e pagas), separadas em Salário e Vale pela origem.
 */
export function resumoDoMes({ lancamentos, perfil = {}, configHolerite = {}, saldoBaseMensal = {} }, ano, mes) {
  const doMes = lancamentosDoMes(lancamentos, ano, mes);
  const despesasDoMes = doMes.filter(contaComoDespesa).reduce((s, l) => s + paraNumero(l.valor), 0);
  const chave = chaveMesBarra(ano, mes);

  if (perfil.regime === 'PJ') {
    const cfg = configHolerite[chave] || {};
    const faturamento = parseFloat(cfg.bruto || 0) + parseFloat(cfg.bonusVal || 0);
    const custos = parseFloat(cfg.despesasPJ || 0);
    let total = faturamento - custos;
    const ov = saldoBaseMensal[chave]?.overrideSalario;
    if (ov !== undefined && ov !== null) total = parseFloat(typeof ov === 'object' && ov.valor !== undefined ? ov.valor : ov);
    return { regime: 'PJ', despesasDoMes, total, salario: { base: faturamento, gasto: custos, saldo: faturamento }, vale: { base: 0, gasto: 0, receita: 0, saldo: 0 }, lancamentos: doMes };
  }

  const base = baseDoHolerite(configHolerite, saldoBaseMensal, ano, mes);
  const semVale = perfil.temVale === 'Não';
  if (semVale) { base.vale = 0; base.valor13 = 0; }
  // 13º: em dezembro fica no Salário; nos outros meses vai para o Vale.
  const baseSalario = mes === 11 ? base.salario : base.salario - base.valor13;
  const baseVale = mes === 11 ? base.vale : base.vale + base.valor13;

  const visiveis = doMes.filter((l) => !l.isTransferencia || l.isTerceiro);
  const redir = (a) => (semVale && a === 'Vale' ? 'Salário' : a);
  const alvo = (l) => {
    if (l.isAjuste) {
      if (l.alvoAjuste === 'Vale') return redir('Vale');
      if (l.alvoAjuste === 'Salário') return 'Salário';
      if (typeof l.alvoAjuste === 'string' && l.alvoAjuste.startsWith('Conta|')) return 'Nenhum';
      return 'Salário';
    }
    if (ehReceita(l) && !l.compoeResumo) return 'Nenhum';
    if (l.origem === 'Vale') return redir('Vale');
    if (l.origem === 'Salário') return 'Salário';
    return redir(origemDoLancamento(l.vencimento || l.vencimentoOriginal || l.dataLancamento, perfil, l.natureza || l.tipo || 'Despesa'));
  };
  const somar = (filtro, comSinal = false) => visiveis.filter(filtro)
    .reduce((s, l) => s + (comSinal && !ehReceita(l) ? -paraNumero(l.valor) : paraNumero(l.valor)), 0);

  const em = (b) => (l) => alvo(l) === b;
  const sal = {
    base: baseSalario,
    receita: somar((l) => ehReceita(l) && !l.isAjuste && em('Salário')(l)),
    gasto: somar((l) => !ehReceita(l) && !l.isAjuste && em('Salário')(l)),
    ajuste: somar((l) => l.isAjuste && em('Salário')(l), true),
  };
  const val = {
    base: baseVale,
    receita: somar((l) => ehReceita(l) && !l.isAjuste && em('Vale')(l)),
    gasto: somar((l) => !ehReceita(l) && !l.isAjuste && em('Vale')(l)),
    ajuste: somar((l) => l.isAjuste && em('Vale')(l), true),
  };
  sal.saldo = sal.base + sal.receita - sal.gasto + sal.ajuste;
  const ov = saldoBaseMensal[chave]?.overrideSalario;
  if (ov) sal.saldo = parseFloat(typeof ov === 'object' && ov.valor !== undefined ? ov.valor : ov);
  val.saldo = val.base + val.receita - val.gasto + val.ajuste;

  return { regime: 'CLT', despesasDoMes, total: val.saldo + sal.saldo, salario: sal, vale: val, temHolerite: !!base.origem, lancamentos: doMes };
}

/** Gasto por categoria no mês (mesma regra dos orçamentos do app atual). */
export function gastosPorCategoria(lancamentos, ano, mes) {
  const cats = {};
  for (const l of lancamentosDoMes(lancamentos, ano, mes)) {
    if (l.ocultoExtrato || l.isAjuste || (l.isTransferencia && !l.isTerceiro) || ehReceita(l)) continue;
    const c = l.categoria || 'Outros';
    cats[c] = (cats[c] || 0) + paraNumero(l.valor);
  }
  return cats;
}

/** Orçamentos com o gasto do mês, do mais consumido para o menos. `_total` é o teto geral. */
export function statusOrcamentos(orcamentos, lancamentos, ano, mes) {
  const gastos = gastosPorCategoria(lancamentos, ano, mes);
  const itens = Object.entries(orcamentos || {})
    .filter(([cat, teto]) => cat !== '_total' && teto > 0.005)
    .map(([cat, teto]) => ({ cat, teto, gasto: gastos[cat] || 0, pct: ((gastos[cat] || 0) / teto) * 100 }))
    .sort((a, b) => b.pct - a.pct);
  const totalGasto = Object.values(gastos).reduce((a, b) => a + b, 0);
  return { itens, tetoTotal: orcamentos?._total > 0 ? orcamentos._total : null, totalGasto };
}

/**
 * Previsão para o fim do mês: saldo de hoje nas contas + receitas ainda não
 * recebidas − despesas ainda não pagas, todas do mês. Transferências próprias
 * só trocam dinheiro de conta e ficam fora.
 */
export function previsaoFimDoMes(saldoAtual, lancamentos, ano, mes) {
  let previsto = saldoAtual;
  for (const l of lancamentosDoMes(lancamentos, ano, mes)) {
    if (l.isAjuste || (l.isTransferencia && !l.isTerceiro) || estaPagoNoMes(l, ano, mes)) continue;
    previsto += ehReceita(l) ? paraNumero(l.valor) : -paraNumero(l.valor);
  }
  return arredondar(previsto);
}

const indiceMes = (ano, mes) => ano * 12 + mes;

/** Mês (índice ano*12+mes) em que um lançamento não recorrente movimenta a conta. */
function mesDoLancamento(l) {
  const d = lerDataBR(normalizarData(l.vencimento || l.vencimentoOriginal || l.dataLancamento || ''));
  return d ? indiceMes(d.getFullYear(), d.getMonth()) : null;
}

/**
 * Saldo de cada conta e o total no FIM do mês navegado (`mes` 0–11).
 * - Mês atual ou futuro: saldo real de hoje + tudo que ainda não foi pago
 *   (receitas entram, despesas saem) do mês atual até o mês escolhido,
 *   como a previsão do fim do mês, só que mês a mês.
 * - Mês passado: saldo real de hoje − o que foi efetivado depois daquele mês.
 * Transferências entre contas mexem nas duas contas e se anulam no total.
 */
export function saldosNoFimDoMes(contas, lancamentos, ano, mes, hoje = new Date()) {
  const alvo = indiceMes(ano, mes);
  const atual = indiceMes(hoje.getFullYear(), hoje.getMonth());
  const delta = new Map(contas.map((c) => [c.id, 0]));
  const mexer = (l, v) => {
    const id = l.contaId || CONTA_PADRAO;
    if (delta.has(id)) delta.set(id, delta.get(id) + (ehReceita(l) ? v : -v));
  };

  if (alvo >= atual) {
    for (let k = atual; k <= alvo; k++) {
      const a = Math.floor(k / 12), m = k % 12;
      for (const l of lancamentosDoMes(lancamentos, a, m)) {
        if (l.isAjuste || estaPagoNoMes(l, a, m)) continue;
        mexer(l, paraNumero(l.valor));
      }
    }
  } else {
    const chaveAlvo = Number(chaveMesCompacta(ano, mes));
    for (const l of lancamentos) {
      const v = paraNumero(l.valor);
      if (l.isRecorrente) {
        const depois = Object.entries(l.pagamentos || {}).filter(([k, p]) => p && Number(k) > chaveAlvo).length;
        if (depois) mexer(l, -v * depois);
      } else if (l.pago) {
        const m = mesDoLancamento(l);
        if (m !== null && m > alvo) mexer(l, -v);
      }
    }
  }

  const porConta = contas.map((c) => ({ id: c.id, saldo: arredondar(saldoDaConta(c, lancamentos) + delta.get(c.id)) }));
  return { total: arredondar(porConta.reduce((s, c) => s + c.saldo, 0)), contas: porConta };
}

/** Gasto por dia do mês (índice 0 = dia 1), para as mini barras de ritmo. */
export function gastoPorDia(lancamentos, ano, mes) {
  const dias = new Array(diasNoMes(ano, mes)).fill(0);
  for (const l of lancamentosDoMes(lancamentos, ano, mes)) {
    if (!contaComoDespesa(l)) continue;
    const d = lerDataBR(l.vencimento || l.dataLancamento);
    if (d && d.getMonth() === mes) dias[d.getDate() - 1] += paraNumero(l.valor);
  }
  return dias;
}

/**
 * Ritmo: compara a fração da renda do mês já comprometida com a fração do mês
 * que passou. "No rumo" até 5 pontos acima do ritmo; "Atenção" até 15; depois "Acima".
 */
export function ritmoDoMes(gasto, renda, diaAtual, totalDias) {
  const pctGasto = renda > 0 ? (gasto / renda) * 100 : 0;
  const pctMes = (diaAtual / totalDias) * 100;
  const folga = pctGasto - pctMes;
  const estado = renda <= 0 ? 'sem-renda' : folga <= 5 ? 'no-rumo' : folga <= 15 ? 'atencao' : 'acima';
  return { pctGasto, pctMes, estado };
}

const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const somarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Até quantos meses para trás uma conta sem pagar ainda pesa (o Assistente usa os mesmos). */
export const MESES_DE_ATRASO = 2;

/**
 * Despesas dos meses anteriores que continuam sem pagar, da mais antiga à mais nova.
 * Virar o mês não quita a conta: ela segue pesando até ser paga. Transferência própria e
 * ajuste ficam fora; cada mês de uma fixa é uma conta.
 */
export function atrasadasDeAntes(lancamentos, hoje) {
  const lista = [];
  for (let k = MESES_DE_ATRASO; k >= 1; k--) {
    const r = new Date(hoje.getFullYear(), hoje.getMonth() - k, 1), ano = r.getFullYear(), mes = r.getMonth();
    for (const l of lancamentosDoMes(lancamentos, ano, mes)) if (contaComoDespesa(l) && !estaPagoNoMes(l, ano, mes)) lista.push(l);
  }
  return lista;
}

/**
 * Contas a pagar e receber pela frente: o que já venceu e não foi pago
 * (atrasados, com os dos meses anteriores) e o que vence de hoje até `dias` à frente, atravessando o mês.
 * Ajustes e transferências próprias ficam fora.
 */
export function agendaDePagamentos(lancamentos, hoje, dias = 7) {
  const inicio = meiaNoite(hoje);
  const fim = somarDias(inicio, dias);
  const meses = [[inicio.getFullYear(), inicio.getMonth()]];
  if (fim.getMonth() !== inicio.getMonth()) meses.push([fim.getFullYear(), fim.getMonth()]);
  const atrasados = [];
  const proximos = [];
  meses.forEach(([ano, mes], i) => {
    for (const l of lancamentosDoMes(lancamentos, ano, mes)) {
      if (l.isAjuste || (l.isTransferencia && !l.isTerceiro) || estaPagoNoMes(l, ano, mes)) continue;
      const d = lerDataBR(l.vencimento);
      if (!d) continue;
      const item = { ...l, _data: d, _receita: ehReceita(l), _valor: paraNumero(l.valor) };
      if (d < inicio) { if (i === 0) atrasados.push(item); } else if (d <= fim) proximos.push(item);
    }
  });
  const porData = (a, b) => a._data - b._data;
  for (const l of atrasadasDeAntes(lancamentos, hoje)) {
    const d = lerDataBR(l.vencimento || l.dataLancamento);
    if (d) atrasados.push({ ...l, _data: d, _receita: false, _valor: paraNumero(l.valor) });
  }
  return { atrasados: atrasados.sort(porData), proximos: proximos.sort(porData) };
}

/**
 * Datas de entrada de dinheiro do holerite (CLT): vale no dia 20 (antecipado
 * em domingo/feriado) e salário no 5º dia útil. Devolve as próximas, a partir de hoje.
 */
export function proximasRendas({ perfil = {}, configHolerite = {}, saldoBaseMensal = {} }, hoje, quantas = 2) {
  if (perfil.regime === 'PJ') return [];
  const inicio = meiaNoite(hoje);
  const eventos = [];
  for (let k = 0; k < 3; k++) {
    const ref = new Date(inicio.getFullYear(), inicio.getMonth() + k, 1);
    const ano = ref.getFullYear(), mes = ref.getMonth();
    // Mesma divisão dos envelopes do mês: o Salário do 5º dia útil e o Vale do dia 20.
    const base = baseDoHolerite(configHolerite, saldoBaseMensal, ano, mes);
    eventos.push({ tipo: 'Salário', data: quintoDiaUtil(ano, mes, perfil.cidade), valor: base.salario, temBase: !!base.origem });
    if (perfil.temVale !== 'Não') eventos.push({ tipo: 'Vale', data: diaDoVale(ano, mes, perfil.cidade), valor: base.vale, temBase: !!base.origem });
  }
  return eventos.filter((e) => e.data >= inicio).sort((a, b) => a.data - b.data).slice(0, quantas);
}

/**
 * Despesas e receitas fixas do mês (ativas), do dia mais cedo para o mais
 * tarde, e as que já foram encerradas antes dele. Transferências próprias e
 * ajustes ficam fora.
 */
export function fixasDoMes(lancamentos, ano, mes) {
  const alvo = ano * 100 + mes + 1;
  const ehFixa = (l) => l.isRecorrente && !l.isAjuste && (!l.isTransferencia || l.isTerceiro);
  const dia = (l) => parseInt(String(l.vencimentoOriginal || '').split('/')[0], 10) || 1;
  const enfeitar = (l) => ({ ...l, _pago: estaPagoNoMes(l, ano, mes), _valor: paraNumero(l.valor), _receita: ehReceita(l), _dia: dia(l) });
  const ativas = lancamentosDoMes(lancamentos, ano, mes).filter(ehFixa).map(enfeitar)
    .sort((a, b) => a._dia - b._dia || String(a.descricao).localeCompare(String(b.descricao)));
  const encerradas = lancamentos.filter((l) => ehFixa(l) && l.encerradoEm && alvo >= l.encerradoEm).map(enfeitar)
    .sort((a, b) => b.encerradoEm - a.encerradoEm);
  const despesas = ativas.filter((l) => !l._receita);
  const receitas = ativas.filter((l) => l._receita);
  const soma = (lista) => arredondar(lista.reduce((s, l) => s + l._valor, 0));
  return {
    ativas, encerradas,
    totalDespesas: soma(despesas), totalReceitas: soma(receitas),
    pagas: despesas.filter((l) => l._pago).length, qtdDespesas: despesas.length,
    faltaPagar: soma(despesas.filter((l) => !l._pago)),
  };
}

/** Novo mapa de orçamentos com o teto da categoria trocado (0 ou vazio tira o teto), como o app atual. */
export function definirTeto(orcamentos, categoria, valor) {
  const novo = { ...(orcamentos || {}) };
  const v = paraNumero(valor);
  if (v > 0.005) novo[categoria] = v; else delete novo[categoria];
  return novo;
}
