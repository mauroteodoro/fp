// Cartões: cadastro, fatura (fechamento e vencimento), limite e pagamento.
// Uma compra no crédito é um lançamento comum com vencimento no dia em que a
// fatura vence e ainda não pago: aparece em "A pagar", não mexe no saldo até lá
// e o app antigo entende do mesmo jeito. Sem DOM e sem alterar os dados.
import { lancamentosDoMes } from './mes.js';
import { estaPagoNoMes, CONTA_PADRAO } from './saldos.js';
import { lerDataBR, dataBR, diasNoMes, chaveMesCompacta } from './datas.js';
import { paraNumero, arredondar } from './dinheiro.js';
import { carimboAgora } from './acoes.js';
import { BANCOS } from '../dados/bancos.js';

export const FORMAS = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', dinheiro: 'Dinheiro' };
export const BANDEIRAS = { visa: 'Visa', master: 'Mastercard', elo: 'Elo', amex: 'American Express', outra: 'Outra' };
export const CORES = { grafite: 'Grafite', preto: 'Preto', laranja: 'Laranja', azul: 'Azul', roxo: 'Roxo', verde: 'Verde', prata: 'Prata', dourado: 'Dourado' };
const COR_DO_BANCO = { itau: 'grafite', inter: 'laranja', mp: 'azul', revolut: 'preto', picpay: 'verde', nubank: 'roxo', caixa: 'azul', pagbank: 'preto', bradesco: 'vinho', santander: 'vinho', original: 'verde', c6: 'preto', bb: 'azul', next: 'verde', btg: 'azul', pan: 'azul', neon: 'azul', agibank: 'azul', bmg: 'laranja', xp: 'preto', rico: 'laranja', sicoob: 'verde', sicredi: 'verde', banrisul: 'dourado', digio: 'azul' };
/** Banco sem cartão desenhado: o cartão claro, onde o logo aparece nas cores dele. */
export const corDoBanco = (banco) => COR_DO_BANCO[banco] || (BANCOS[banco] && !BANCOS[banco].icone ? 'prata' : 'grafite');

const diaValido = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 31 ? n : null; };

/** Novo cartão (sem id) ou edição. Devolve { erro } ou { lista, cartao }. */
export function salvarCartao(f, cartoes = [], { agora = Date.now() } = {}) {
  const tipo = f.tipo === 'debito' ? 'debito' : 'credito';
  const final = String(f.final || '').replace(/\D/g, '');
  if (!f.contaId) return { erro: 'Escolha o banco do cartão.' };
  if (final.length !== 4) return { erro: 'Informe os 4 últimos números do cartão.' };
  const cartao = {
    id: f.id || `cartao_${agora}`, tipo, contaId: f.contaId, final,
    nome: String(f.nome || '').trim(), apelido: String(f.apelido || '').replace(/\s+/g, ' ').trim().slice(0, 24), bandeira: BANDEIRAS[f.bandeira] ? f.bandeira : 'outra', cor: CORES[f.cor] ? f.cor : 'grafite',
    estilo: /^[a-z]{0,20}$/.test(f.estilo || '') ? f.estilo || '' : '',
  };
  // banco em que a pessoa não tem conta: o cartão guarda o banco, e `contaId` é só quem paga
  if (f.banco === 'outros' || (BANCOS[f.banco] && !BANCOS[f.banco].icone)) cartao.banco = f.banco;
  if (tipo === 'credito') {
    cartao.fechamento = diaValido(f.fechamento);
    cartao.vencimento = diaValido(f.vencimento);
    if (!cartao.fechamento || !cartao.vencimento) return { erro: 'Informe o dia de fechamento e o de vencimento da fatura.' };
    cartao.limite = arredondar(Math.max(0, Number(f.limite) || 0));
    cartao.debitoAutomatico = !!f.debitoAutomatico;
  }
  const i = cartoes.findIndex((c) => c.id === cartao.id);
  return { cartao, lista: i >= 0 ? cartoes.map((c) => (c.id === cartao.id ? cartao : c)) : [...cartoes, cartao] };
}

const noDia = (ano, mes, dia) => new Date(ano, mes, Math.min(dia, diasNoMes(new Date(ano, mes, 1).getFullYear(), new Date(ano, mes, 1).getMonth())));

/**
 * Em qual fatura cai uma compra: { vencimento, fechamento } (Date). Compra a
 * partir do dia do fechamento já vai para a fatura seguinte.
 */
export function faturaDaCompra(cartao, compra) {
  let mes = compra.getMonth();
  const ano = compra.getFullYear();
  if (compra >= noDia(ano, mes, cartao.fechamento)) mes += 1;
  const fechamento = noDia(ano, mes, cartao.fechamento);
  const vencimento = noDia(ano, mes + (cartao.vencimento > cartao.fechamento ? 0 : 1), cartao.vencimento);
  return { fechamento, vencimento };
}

/** Datas da fatura que vence em `mes` (0–11) de `ano`. */
export function datasDaFatura(cartao, ano, mes) {
  return {
    vencimento: noDia(ano, mes, cartao.vencimento),
    fechamento: noDia(ano, mes - (cartao.vencimento > cartao.fechamento ? 0 : 1), cartao.fechamento),
  };
}

const doCartao = (l, cartao) => l.cartaoId === cartao.id && l.forma === 'credito' && !(l.natureza === 'Receita' || l.tipo === 'Receita');

/** A fatura que vence em `mes`: itens, total, o que falta pagar e a situação. */
export function faturaDoMes(lancamentos, cartao, ano, mes, hoje = new Date()) {
  const itens = lancamentosDoMes(lancamentos, ano, mes)
    .filter((l) => doCartao(l, cartao) && !l.ocultoExtrato)
    .map((l) => ({ ...l, _valor: paraNumero(l.valor), _pago: estaPagoNoMes(l, ano, mes), _compra: lerDataBR(l.dataLancamento) }))
    .sort((a, b) => (b._compra || 0) - (a._compra || 0));
  const total = arredondar(itens.reduce((s, l) => s + l._valor, 0));
  const aberto = arredondar(itens.filter((l) => !l._pago).reduce((s, l) => s + l._valor, 0));
  const datas = datasDaFatura(cartao, ano, mes);
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const situacao = !itens.length ? 'vazia' : aberto <= 0 ? 'paga' : dia > datas.vencimento ? 'atrasada' : dia >= datas.fechamento ? 'fechada' : 'aberta';
  return { ano, mes, itens, total, aberto, situacao, ...datas };
}

/** O mês (vencimento) da fatura que está recebendo compras hoje. */
export function faturaAtual(cartao, hoje = new Date()) {
  const v = faturaDaCompra(cartao, new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())).vencimento;
  return { ano: v.getFullYear(), mes: v.getMonth() };
}

/**
 * Quanto do limite está ocupado: toda compra e parcela ainda não paga, mais a
 * assinatura (fixa) das faturas já fechadas e não pagas e da fatura aberta.
 */
export function limiteUsado(lancamentos, cartao, hoje = new Date()) {
  const meus = lancamentos.filter((l) => doCartao(l, cartao));
  let usado = meus.filter((l) => !l.isRecorrente && !l.pago).reduce((s, l) => s + paraNumero(l.valor), 0);
  const atual = faturaAtual(cartao, hoje);
  for (let d = -2; d <= 0; d++) {
    const m = new Date(atual.ano, atual.mes + d, 1);
    usado += lancamentosDoMes(meus.filter((l) => l.isRecorrente), m.getFullYear(), m.getMonth())
      .filter((l) => !estaPagoNoMes(l, m.getFullYear(), m.getMonth())).reduce((s, l) => s + paraNumero(l.valor), 0);
  }
  return arredondar(usado);
}

/**
 * De onde vem o "usado" do limite: a fatura de `ref` ({ ano, mes }), o que ficou aberto
 * antes dela e o que já está comprometido depois (parcelas e compras das próximas faturas).
 * As três partes somam o usado.
 */
export function quebraDoUsado(lancamentos, cartao, ref, hoje = new Date()) {
  const usado = limiteUsado(lancamentos, cartao, hoje);
  const fatura = faturaDoMes(lancamentos, cartao, ref.ano, ref.mes, hoje).aberto;
  const inicio = new Date(ref.ano, ref.mes, 1);
  const antes = arredondar(lancamentos.filter((l) => doCartao(l, cartao) && !l.isRecorrente && !l.pago && l._vencimento && l._vencimento < inicio).reduce((s, l) => s + paraNumero(l.valor), 0));
  return { usado, fatura, antes, depois: arredondar(usado - fatura - antes) };
}

/** A conta vista como a do banco do cartão: num cartão sem conta no banco, o nome e o banco são os dele. */
export function contaDoCartao(dados, c) {
  const conta = dados.contas.find((x) => x.id === c.contaId);
  return BANCOS[c.banco] ? { ...conta, id: c.contaId, banco: c.banco, nome: c.banco === 'outros' ? c.apelido || 'Outro banco' : BANCOS[c.banco].nome, emprestada: conta } : conta;
}

/**
 * Paga a fatura do mês pela conta escolhida. `docs` são os documentos crus
 * (Map id → doc); devolve só os alterados (cópias).
 */
export function pagarFatura(lancamentos, docs, cartao, ano, mes, contaId, { hoje = new Date(), carimbo = carimboAgora() } = {}) {
  const chave = chaveMesCompacta(ano, mes);
  return faturaDoMes(lancamentos, cartao, ano, mes, hoje).itens.filter((l) => !l._pago).flatMap((l) => {
    const d = docs.get(String(l.id));
    if (!d) return [];
    const novo = structuredClone(d);
    if (novo.isRecorrente) {
      // a fixa guarda uma conta só: troca apenas se ainda não houve pagamento
      if (!Object.values(novo.pagamentos || {}).some(Boolean)) novo.contaId = contaId;
      novo.pagamentos = { ...(novo.pagamentos || {}), [chave]: carimbo };
    } else Object.assign(novo, { pago: true, contaId, dataPagamento: carimbo });
    novo.dataEfetivacao = dataBR(hoje);
    return [novo];
  });
}

/**
 * Faturas com débito automático que já venceram: os documentos a gravar como
 * pagos pela conta do cartão. Olha a fatura deste mês e as duas anteriores.
 */
export function debitosAutomaticos(lancamentos, docs, cartoes, hoje = new Date()) {
  const mudados = new Map();
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  for (const c of cartoes.filter((x) => x.tipo === 'credito' && x.debitoAutomatico)) {
    for (let d = -2; d <= 0; d++) {
      const m = new Date(dia.getFullYear(), dia.getMonth() + d, 1);
      if (datasDaFatura(c, m.getFullYear(), m.getMonth()).vencimento > dia) continue;
      const atuais = new Map([...docs, ...mudados]);
      for (const n of pagarFatura(lancamentos, atuais, c, m.getFullYear(), m.getMonth(), c.contaId || CONTA_PADRAO, { hoje })) mudados.set(String(n.id), n);
    }
  }
  return [...mudados.values()];
}

/** A última forma de pagamento usada na conta (para já vir preenchida). */
export function ultimaForma(lancamentos, contaId) {
  const usados = lancamentos.filter((l) => l.forma && (!contaId || (l.contaId || CONTA_PADRAO) === contaId));
  const l = usados.reduce((a, b) => (!a || Number(b.id) > Number(a.id) ? b : a), null);
  return l ? { forma: l.forma, cartaoId: l.cartaoId || '' } : { forma: 'pix', cartaoId: '' };
}
