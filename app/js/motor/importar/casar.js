// Monta a proposta de importação: cada linha do arquivo classificada e comparada com o que
// já está no Vard, para nada entrar duas vezes. Só propõe; quem confirma é a pessoa e quem
// transforma em documentos é motor/importar/montar.js. Sem DOM.
import { simples, centavos, reais, semNumeros } from './valores.js';
import { classificar } from './classificar.js';
import { comOsNomes, contaNoTexto, paresDoArquivo } from './pares.js';
import { TERCEIRO } from '../lancamentos.js';
import { lerDataBR, dataBR, chaveMesCompacta } from '../datas.js';
import { paraNumero } from '../dinheiro.js';
import { lancamentosDoMes } from '../mes.js';
import { ehReceita, estaPagoNoMes, saldoDaConta, valorEfetivado, CONTA_PADRAO } from '../saldos.js';
import { faturaDoMes, faturaDaCompra } from '../cartoes.js';
import { ehCofrinho } from '../contas.js';
import { recebimentosCalculados } from '../holerite.js';
import { dadosEm } from '../fases.js';
import { acharMarca } from '../marcas.js';

const DIA = 864e5;
const palavras = (t) => new Set(simples(t).split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !/^(?:pix|compra|para|com|enviado|enviada|recebido|recebida|pagamento|cartao|debito|credito|conta|transferencia|boleto|fatura|loja|dos|das)$/.test(p)));
/** Os dois textos falam da mesma coisa? */
export function parecidos(a, b) {
  const x = palavras(a), y = palavras(b);
  for (const p of x) for (const q of y) if (p === q || (p.length > 3 && q.length > 3 && (p.startsWith(q) || q.startsWith(p)))) return true;
  const m = acharMarca(a, { tipo: 'empresa' });
  return !!m && m.id === acharMarca(b, { tipo: 'empresa' })?.id;
}

/** O que já está no Vard perto do período do arquivo, uma entrada por vez que acontece. */
function ocorrencias(dados, de, ate) {
  const lista = [];
  const inicio = new Date(de.getFullYear(), de.getMonth() - 1, 1), fim = new Date(ate.getFullYear(), ate.getMonth() + 1, 1);
  const vistos = new Set();
  for (let m = inicio; m <= fim; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const ano = m.getFullYear(), mes = m.getMonth();
    for (const l of lancamentosDoMes(dados.lancamentos, ano, mes)) {
      const id = `${l.id}|${l.isRecorrente ? chaveMesCompacta(ano, mes) : ''}`;
      if (l.isAjuste || vistos.has(id)) continue;
      vistos.add(id);
      const pago = estaPagoNoMes(l, ano, mes);
      const datas = [pago && !l.isRecorrente ? l.dataEfetivacao : null, l.vencimento, l.isRecorrente ? null : l.dataLancamento].map((d) => lerDataBR(d)).filter(Boolean);
      lista.push({ l, id, ano, mes, pago, datas, cent: centavos(paraNumero(l.valor)), entra: ehReceita(l), conta: l.contaId || CONTA_PADRAO, usado: false });
    }
  }
  return lista;
}

/** Escolhe a conta ou o cartão do Vard que combina com o arquivo; '' se ninguém combina. */
export function acharDestino(extrato, dados) {
  if (extrato.tipo === 'cartao') {
    const cs = (dados.cartoes || []).filter((c) => c.tipo === 'credito');
    const banco = (c) => dados.contas.find((x) => x.id === c.contaId)?.banco;
    const doFinal = cs.filter((c) => extrato.finais.includes(c.final));
    const doBanco = cs.filter((c) => extrato.banco && banco(c) === extrato.banco);
    if (doFinal.length) return doFinal.find((c) => doBanco.includes(c))?.id || doFinal[0].id;
    // o final do arquivo é outro: pode ser um cartão que falta cadastrar
    return doBanco.length === 1 && !extrato.finais.length ? doBanco[0].id : '';
  }
  const lote = extrato.numero && dados.lancamentos.findLast((l) => l.importado?.numero === extrato.numero.slice(-4) && dados.contas.some((c) => c.id === l.contaId && (!extrato.banco || c.banco === extrato.banco)));
  if (lote) return lote.contaId;
  const contas = dados.contas.filter((c) => extrato.banco && c.banco === extrato.banco && !ehCofrinho(c));
  return (contas.find((c) => c.tipo !== 'poupanca') || contas[0])?.id || '';
}

/** O vencimento da fatura quando o arquivo não diz: pela última compra e pelos dias do cartão. */
export function vencimentoProvavel(extrato, cartao) {
  if (extrato.vencimento) return extrato.vencimento;
  const compras = extrato.movimentos.filter((m) => m.valor < 0 && !(m.parcela > 1)).map((m) => lerDataBR(m.data)).sort((a, b) => a - b);
  const ultima = compras.at(-1) || lerDataBR(extrato.ate);
  return cartao && ultima ? dataBR(faturaDaCompra(cartao, ultima).vencimento) : '';
}

/**
 * A proposta: { extrato, tipo, contaId, cartaoId, vencimento, paga, itens, saldo }.
 * Cada item: { i, data, valor, original, id, ...classificação, situacao: 'novo'|'ja'|'fora', com, destinoId }.
 * `com`: a ocorrência do Vard que é a mesma coisa. `destinoId`: a outra conta, nas transferências ('' = perguntar).
 */
export function propor(extrato, dados, { contaId = '', cartaoId = '', vencimento, paga, hoje = new Date() } = {}) {
  const cartao = extrato.tipo === 'cartao' ? (dados.cartoes || []).find((c) => c.id === cartaoId) : null;
  if (cartao) contaId = cartao.contaId || CONTA_PADRAO;
  const ehCartao = extrato.tipo === 'cartao';
  const venc = ehCartao ? (vencimento ?? vencimentoProvavel(extrato, cartao)) : null;
  const dVenc = lerDataBR(venc);
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  if (ehCartao && paga === undefined) paga = !!dVenc && dVenc < dia;

  const perfil = comOsNomes(dados);
  const itens = extrato.movimentos.map((m, i) => ({ i, data: m.data, valor: m.valor, original: m.descricao, idBanco: m.id || '', parcela: m.parcela, parcelas: m.parcelas, situacao: 'novo', com: null, destinoId: '', ...classificar(m, { ...dados, perfil }, { cartao: ehCartao }) }));
  for (const x of itens) if (x.oque === 'fora' || x.oque === 'pagamento') x.situacao = 'fora';
  if (!itens.length) return { extrato, tipo: extrato.tipo, contaId, cartaoId, vencimento: venc, paga, itens, saldo: null };

  // compra e estorno iguais no mesmo arquivo: um anula o outro
  for (const e of itens.filter((x) => x.oque === 'estorno' || (x.oque === 'entrada' && /^Estorno/.test(x.descricao)))) {
    const compra = itens.find((x) => x.situacao === 'novo' && x.oque === 'gasto' && centavos(x.valor) === -centavos(e.valor) && (ehCartao || lerDataBR(x.data) <= lerDataBR(e.data)) && (parecidos(x.original, e.original) || !palavras(e.descricao.replace(/^Estorno/, '')).size));
    if (compra) for (const x of [e, compra]) Object.assign(x, { situacao: 'fora', motivo: 'Compra que voltou: uma anula a outra' });
  }

  // ---------- o que já está no Vard ----------
  const datas = itens.map((x) => lerDataBR(x.data)).sort((a, b) => a - b);
  const todas = ocorrencias(dados, ehCartao && dVenc ? new Date(Math.min(datas[0], dVenc)) : datas[0], ehCartao && dVenc ? new Date(Math.max(datas.at(-1), dVenc)) : datas.at(-1));
  const doLugar = todas.filter((o) => (ehCartao
    ? (o.l.cartaoId === cartaoId && o.l.forma === 'credito') || (o.entra && o.l.importado?.cartaoId === cartaoId && cartaoId)
    : o.l.forma !== 'credito' && (o.conta === contaId || (!o.pago && !o.l.isTransferencia))));
  const usar = (x, o, como = '') => { o.usado = true; x.com = { id: String(o.l.id), ano: o.ano, mes: o.mes, pago: o.pago, descricao: o.l.descricao, valor: paraNumero(o.l.valor), fixa: !!o.l.isRecorrente }; x.situacao = o.pago || ehCartao ? 'ja' : 'baixa'; if (como) x.motivo = como; };
  const abertos = () => itens.filter((x) => x.situacao === 'novo' && x.oque !== 'pagamento');
  const passa = (testar) => {
    for (const x of abertos()) {
      const quando = lerDataBR(x.data);
      const lista = doLugar.filter((o) => !o.usado && o.entra === x.valor > 0).map((o) => ({ o, nota: testar(x, o, quando) })).filter((k) => k.nota !== null && k.nota !== undefined).sort((a, b) => a.nota - b.nota);
      if (lista[0]) usar(x, lista[0].o);
    }
  };
  const cent = (x) => Math.abs(centavos(x.valor));
  const longe = (o, quando) => Math.min(...o.datas.map((d) => Math.abs(d - quando) / DIA));
  // 1º: o que veio de uma importação e é a mesma linha
  passa((x, o, quando) => (o.l.importado && o.l.importado.valor === centavos(x.valor) && o.l.importado.data === x.data && ((x.idBanco && o.l.importado.id === x.idBanco) || simples(o.l.importado.texto) === simples(semNumeros(x.original))) ? longe(o, quando) : null));
  // veio do mesmo tipo de arquivo e não é a mesma linha: são duas coisas diferentes
  const podeSer = (x, o) => {
    const im = o.l.importado;
    if (!im || im.par) return true; // (o outro lado de uma transferência espera este arquivo)
    if (im.formato === extrato.formato && !o.l.totalParcelas) return false;
    return longe(o, lerDataBR(x.data)) <= 1 && (parecidos(im.texto, x.original) || parecidos(o.l.descricao, x.descricao));
  };
  if (ehCartao) {
    // a parcela deste mês, criada quando a compra entrou
    passa((x, o) => (x.parcelas && o.l.totalParcelas === x.parcelas && Number(o.l.parcelaAtual) === x.parcela && Math.abs(o.cent - cent(x)) <= 2 && (o.l.importado?.compra === x.data || parecidos(o.l.descricao, x.descricao)) ? 0 : null));
    passa((x, o, quando) => (o.cent === cent(x) && (o.l.totalParcelas || 1) === (x.parcelas || 1) && podeSer(x, o) && longe(o, quando) <= 4 && (longe(o, quando) <= 1 || parecidos(o.l.descricao, x.descricao)) ? longe(o, quando) + (parecidos(o.l.descricao, x.descricao) ? 0 : 5) : null));
    // assinatura fixa no cartão, da fatura deste mês
    passa((x, o) => (o.l.isRecorrente && dVenc && o.ano === dVenc.getFullYear() && o.mes === dVenc.getMonth() && parecidos(o.l.descricao, x.descricao) && Math.abs(o.cent - cent(x)) <= Math.max(100, cent(x) * 0.1) ? Math.abs(o.cent - cent(x)) : null));
  } else {
    // já pago ou recebido no Vard, com o mesmo valor
    passa((x, o, quando) => {
      if (!o.pago || o.cent !== cent(x) || !podeSer(x, o)) return null;
      const d = longe(o, quando), nome = parecidos(`${o.l.descricao} ${o.l.terceiroNome || ''}`, `${x.descricao} ${x.original}`);
      return d <= 1 || (d <= 3 && (nome || o.l.isTransferencia)) || (nome && d <= 6 && o.l.isRecorrente) ? d + (nome ? 0 : 4) : null;
    });
    // conta que estava a pagar: é dada baixa
    passa((x, o, quando) => {
      if (o.pago || o.cent !== cent(x) || !podeSer(x, o)) return null;
      const d = longe(o, quando), nome = parecidos(o.l.descricao, `${x.descricao} ${x.original}`);
      return (nome && d <= 25) || d <= 6 ? d + (nome ? 0 : 10) : null;
    });
    // conta de luz, água…: fixa no Vard com valor parecido, o arquivo tem o de verdade
    passa((x, o, quando) => (!o.pago && o.l.isRecorrente && !o.entra && cent(x) > 0 && o.cent <= cent(x) * 2.2 && o.cent >= cent(x) * 0.45 && longe(o, quando) <= 20 && parecidos(o.l.descricao, `${x.descricao} ${x.original}`) ? longe(o, quando) + Math.abs(o.cent - cent(x)) / cent(x) : null));
  }

  if (!ehCartao) {
    const contas = dados.contas, daqui = contas.find((c) => c.id === contaId);
    const carteira = contas.find((c) => c.id !== contaId && (c.id === 'c_padrao' || c.banco === 'carteira'));
    const cofres = contas.filter((c) => ehCofrinho(c) && c.id !== contaId && daqui && (c.banco || '') === (daqui.banco || ''));
    // o outro lado já está no Vard, contando como gasto ou ganho: é uma transferência só
    const livres = itens.filter((k) => k.situacao === 'novo' && ['propria', 'gasto', 'entrada'].includes(k.oque) && !/^Estorno/.test(k.descricao));
    for (const [x, par] of paresDoArquivo(livres, contaId, dados, perfil)) {
      x.par = { ...par, antes: { chave: x.chave, oque: x.oque, destinoId: x.oque === 'propria' ? contaNoTexto(x.original, dados, contaId) || TERCEIRO : '' } };
      x.chave = `par:${x.i}`;
      if (par.certo) Object.assign(x, { oque: 'propria', destinoId: par.contaId });
    }
    for (const x of itens.filter((k) => k.situacao === 'novo')) {
      // para qual conta, o banco às vezes diz; se não disser, também não é gasto
      if (x.oque === 'propria' && !x.destinoId) x.destinoId = contaNoTexto(x.original, dados, contaId) || TERCEIRO;
      if (x.oque === 'saque') x.destinoId = carteira?.id || 'gasto';
      if (x.oque === 'guardado') x.destinoId = cofres.length === 1 ? cofres[0].id : 'fora';
      if (x.oque === 'fatura') x.fatura = acharFatura(x, dados, daqui, hoje);
      if (x.fatura?.paga) Object.assign(x, { situacao: 'ja', motivo: 'Esta fatura já está paga no Vard' });
    }
    // salário que o banco não chama de salário: o valor e o dia do que o Vard já espera
    for (const x of itens.filter((k) => k.situacao === 'novo' && k.oque === 'entrada' && !k.certo)) {
      const d = lerDataBR(x.data);
      const r = previstos(dados, d).find((k) => k.valor > 0 && Math.abs(k.valor - x.valor) <= k.valor * 0.02 && Math.abs(k.data - d) <= 6 * DIA);
      if (r) { const c = classificar({ descricao: r.tipo === 'vale' ? 'adiantamento' : r.tipo === 'decimo' ? '13 salario' : r.tipo === 'ferias' ? 'ferias' : 'salario', valor: 1 }, dados); Object.assign(x, { descricao: r.nome || c.descricao, categoria: c.categoria, subcategoria: c.subcategoria, certo: true }); }
    }
  }
  return { extrato, tipo: extrato.tipo, contaId, cartaoId, vencimento: venc, paga, itens, saldo: null };
}

function previstos(dados, d) {
  try { return recebimentosCalculados(dadosEm(dados, d.getFullYear(), d.getMonth()), d.getFullYear(), d.getMonth()); } catch { return []; }
}

/** A fatura que este pagamento quitou: { cartaoId, ano, mes, aberto, paga } ou null. */
function acharFatura(x, dados, conta, hoje) {
  const quando = lerDataBR(x.data), cent = Math.abs(centavos(x.valor));
  const cartoes = (dados.cartoes || []).filter((c) => c.tipo === 'credito').sort((a, b) => (b.contaId === conta?.id) - (a.contaId === conta?.id));
  let perto = null;
  for (const c of cartoes) for (const d of [0, 1, -1]) {
    const m = new Date(quando.getFullYear(), quando.getMonth() + d, 1);
    const f = faturaDoMes(dados.lancamentos, c, m.getFullYear(), m.getMonth(), hoje);
    if (!f.itens.length || Math.abs(f.vencimento - quando) > 20 * DIA) continue;
    const r = { cartaoId: c.id, ano: m.getFullYear(), mes: m.getMonth(), aberto: f.aberto };
    if (f.aberto <= 0) { if (Math.abs(centavos(f.total) - cent) <= 2) return { ...r, paga: true }; continue; }
    if (Math.abs(centavos(f.aberto) - cent) <= 2) return r;
    // pagou mais do que o Vard sabia: faltava compra lançada
    if (cent > centavos(f.aberto) && c.contaId === conta?.id) perto ||= r;
  }
  return perto;
}

/** Quanto haveria hoje no banco: o saldo do arquivo mais o que aconteceu depois dele. Null se o arquivo não diz. */
export function saldoDeHoje(proposta, dados, hoje = new Date()) {
  const s = proposta.extrato.saldo, conta = dados.contas.find((c) => c.id === proposta.contaId);
  if (!conta) return s ? { valor: s.valor, doBanco: true, data: s.data } : null; // conta que ainda vai ser criada
  if (!s) return { valor: saldoDaConta(conta, dados.lancamentos), doBanco: false };
  const ate = lerDataBR(s.data);
  let c = centavos(s.valor);
  for (const l of dados.lancamentos) {
    if ((l.contaId || CONTA_PADRAO) !== conta.id || l.isAjuste || l.isRecorrente || !l.pago) continue;
    const d = lerDataBR(l.dataEfetivacao || l.vencimento || l.dataLancamento);
    if (d > ate && d <= hoje) c += centavos(valorEfetivado(l));
  }
  return { valor: reais(c), doBanco: true, data: s.data };
}
