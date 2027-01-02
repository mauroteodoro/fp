// Um gasto ou uma entrada pagos de mais de um jeito: a TV com R$ 1.000 no Pix e o resto no
// crédito. Cada parte é um lançamento comum (conta, forma, vencimento e parcelas próprios), e por
// isso saldo, fatura, limite e projeção não mudam de conta. O que as junta é `divisaoId`; as telas
// mostram a compra como uma só. Sem DOM e sem alterar os dados.
import { criarLancamento, grupo, TIPOS } from './lancamentos.js';
import { faturaDaCompra, FORMAS } from './cartoes.js';
import { lerDataBR, dataBR } from './datas.js';
import { paraNumero, arredondar } from './dinheiro.js';

const PASSO = 1000; // distância entre os ids das partes: cabem as 360 parcelas de cada uma
const ehReceita = (d) => d.tipo === 'Receita' || d.natureza === 'Receita';
const doCredito = (p, receita) => p.forma === 'credito' && !receita;
const somar = (docs) => arredondar(docs.reduce((s, d) => s + paraNumero(d.valor), 0));

/** Todos os documentos da mesma compra (as partes e as parcelas delas); só ele, se não foi dividida. */
export const docsDaDivisao = (doc, todos) => (doc?.divisaoId ? todos.filter((d) => d.divisaoId === doc.divisaoId) : [doc]);

/** As partes de uma compra: [{ id, valor, forma, contaId, cartaoId, vezes, pagas, docs }], na ordem em que foram ditas. */
export function partesDe(docs) {
  const por = new Map();
  for (const d of docs) por.set(grupo(d), [...(por.get(grupo(d)) || []), d]);
  return [...por].sort(([, a], [, b]) => (a[0].parte ?? 0) - (b[0].parte ?? 0)).map(([id, ds]) => {
    ds = [...ds].sort((a, b) => (a.parcelaAtual || 0) - (b.parcelaAtual || 0));
    return { id, valor: somar(ds), forma: ds[0].forma || '', contaId: ds[0].contaId || 'c_padrao', cartaoId: ds[0].cartaoId || '', vezes: ds[0].totalParcelas || 1, pagas: ds.filter((d) => d.pago).length, docs: ds };
  });
}

/** A compra inteira como um lançamento só: o total, e a data e a situação do que não é no crédito. */
export function inteiro(docs) {
  const partes = partesDe(docs), receita = ehReceita(docs[0]);
  const fora = partes.filter((p) => !doCredito(p, receita)).flatMap((p) => p.docs);
  const base = docs.find((d) => d.itens?.length) || partes[0].docs[0], ref = fora.find((d) => !d.pago) || fora[0];
  const { totalParcelas: _t, parcelaAtual: _p, forma: _f, cartaoId: _c, periodicidade: _q, ...resto } = base;
  return { ...resto, valor: somar(docs).toFixed(2), tipo: TIPOS.avista, vencimento: ref?.vencimento || base.dataLancamento, pago: fora.length > 0 && fora.every((d) => d.pago), dataPagamento: ref?.dataPagamento ?? null, dataEfetivacao: ref?.dataEfetivacao ?? null };
}

/** "Pix e Crédito" */
export const nomesDasFormas = (formas) => [...new Set(formas.filter(Boolean).map((f) => FORMAS[f]))].join(', ').replace(/, ([^,]*)$/, ' e $1');

/** O que falta para as partes fecharem com o total: positivo falta, negativo passou. */
export const restoDaDivisao = (total, partes) => arredondar(total - partes.reduce((s, p) => s + (Number(p.valor) || 0), 0));

/** O erro das partes, em palavras, ou ''. */
export function erroDasPartes(partes, total, receita = false) {
  if (!partes.length) return 'Diga como pagou.';
  for (const [i, p] of partes.entries()) {
    const qual = partes.length > 1 ? ` na ${i + 1}ª parte` : '';
    if (!(p.valor > 0)) return `Falta o valor${qual}.`;
    if (!p.forma) return `Diga como ${receita ? 'recebeu' : 'pagou'}${qual}.`;
    if (!receita && (p.forma === 'debito' || p.forma === 'credito') && !p.cartaoId) return `Escolha o cartão${qual}.`;
    if (!p.contaId) return `Escolha a conta${qual}.`;
  }
  const r = restoDaDivisao(total, partes);
  return Math.abs(r) < 0.005 ? '' : r > 0 ? 'A soma das partes está menor que o valor total.' : 'A soma das partes passa do valor total.';
}

/** Uma parte, pronta para gravar. No crédito vence com a fatura; o resto segue a data e o "já paguei" do lançamento. */
function docsDaParte(f, p, i, { cartoes, idBase, vencimento, ...opcoes }) {
  const receita = f.natureza === 'Receita', credito = doCredito(p, receita), vezes = credito ? Math.min(360, Math.max(1, parseInt(p.vezes, 10) || 1)) : 1;
  const cartao = credito && cartoes.find((c) => c.id === p.cartaoId), compra = lerDataBR(f.dataLancamento);
  const { itens, nota, pagas: _, ...resto } = f;
  const r = criarLancamento({
    ...resto, ...(i ? {} : { itens, nota }), valor: p.valor, forma: p.forma, cartaoId: receita ? '' : p.cartaoId, contaId: p.contaId,
    tipo: vezes > 1 ? TIPOS.parcelado : TIPOS.avista, parcelas: vezes, parcelaAtual: 1, periodicidade: 'Mensal', tipoValor: 'total', ate: '',
    vencimento: vencimento || (credito && cartao && compra ? dataBR(faturaDaCompra(cartao, compra).vencimento) : f.vencimento), pago: credito ? false : !!f.pago,
  }, { ...opcoes, idBase });
  // criarLancamento não guarda forma em entrada: aqui é ela que diz como cada parte chegou
  return r.erro ? r : { docs: r.docs.map((d) => ({ ...d, ...(receita ? { forma: p.forma } : {}), parte: i })) };
}

/** Lançamento novo, dividido em `partes` [{ valor, forma, contaId, cartaoId, vezes }]. Devolve { erro } ou { docs }. */
export function criarDividido(f, partes, { cartoes = [], idBase = Date.now(), ...opcoes } = {}) {
  const erro = erroDasPartes(partes, f.valor, f.natureza === 'Receita');
  if (erro) return { erro };
  const docs = [];
  for (const [i, p] of partes.entries()) {
    const r = docsDaParte(f, p, i, { ...opcoes, cartoes, idBase: idBase + i * PASSO });
    if (r.erro) return r;
    docs.push(...r.docs);
  }
  return { docs: docs.map((d) => ({ ...d, divisaoId: `div_${idBase}` })) };
}

const COMUNS = ['descricao', 'categoria', 'subcategoria', 'observacao', 'loja', 'para'];

/**
 * Edição da compra inteira. `antigos`: os documentos dela (um só, se ainda não era dividida).
 * Parte com `id` é a que já existia: se o dinheiro dela não mudou, guarda o que já foi pago e só
 * recebe o nome, a categoria e os outros campos comuns; se mudou, é refeita com as parcelas pagas
 * que tinha. Devolve { erro } ou { docs, apagar }.
 */
export function editarDividido(antigos, f, partes, { cartoes = [], idBase = Date.now(), ...opcoes } = {}) {
  const receita = ehReceita(antigos[0]);
  f = { ...f, natureza: receita ? 'Receita' : 'Despesa' };
  const erro = erroDasPartes(partes, f.valor, receita);
  if (erro) return { erro };
  if (!lerDataBR(f.dataLancamento)) return { erro: 'Data da compra inválida.' };
  if (partes.some((p) => !doCredito(p, receita)) && !(lerDataBR(f.vencimento) >= lerDataBR(f.dataLancamento))) return { erro: 'O vencimento não pode ser antes da data da compra.' };
  if (!f.descricao) return { erro: 'Preencha a descrição e um valor válido.' };
  const antes = new Map(partesDe(antigos).map((p) => [String(p.id), p])), era = inteiro(antigos);
  const mudouCompra = f.dataLancamento !== era.dataLancamento, mudouVenc = f.vencimento !== era.vencimento;
  const mudouEfetivacao = !!f.dataEfetivacao && f.dataEfetivacao !== era.dataEfetivacao;
  // o que a tela não mostra, mas continua valendo para a compra
  const guardar = Object.fromEntries(['eventoId', 'recebimento'].filter((k) => era[k]).map((k) => [k, era[k]]));
  const anexos = f.anexos || era.anexos || [], itens = f.itens || era.itens, nota = f.nota || era.nota;
  const completo = { ...f, anexos, itens, nota, anexo: f.anexos ? null : era.anexo };
  const docs = [];
  for (const [i, p] of partes.entries()) {
    const a = antes.get(String(p.id ?? '')), credito = doCredito(p, receita), vezes = credito ? Number(p.vezes) || 1 : 1;
    const mesmoDinheiro = a && Math.abs(a.valor - p.valor) < 0.005 && (a.forma === p.forma || !a.forma) && a.contaId === p.contaId && (a.cartaoId || '') === (receita ? '' : p.cartaoId || '') && a.vezes === vezes;
    if (mesmoDinheiro && !(credito ? mudouCompra : mudouVenc)) {
      for (const [n, d] of a.docs.entries()) {
        const novo = { ...structuredClone(d), ...Object.fromEntries(COMUNS.filter((k) => f[k] !== undefined && (f[k] || d[k] !== undefined)).map((k) => [k, String(f[k]).trim()])), descricaoOriginal: f.descricao, dataLancamento: f.dataLancamento, parte: i, forma: p.forma };
        if (receita) novo.compoeResumo = !!f.compoeResumo;
        else if (f.origemManual && f.origemManual !== 'Auto') novo.origem = f.origemManual;
        if (f.anexos) Object.assign(novo, { anexos, anexo: anexos[0]?.url ?? null });
        if (i || n) { delete novo.itens; delete novo.nota; } else if (itens?.length) Object.assign(novo, { itens, nota: nota || null });
        if (novo.pago && !credito && mudouEfetivacao) Object.assign(novo, { dataEfetivacao: f.dataEfetivacao, dataPagamento: f.dataEfetivacao });
        docs.push(novo);
      }
      continue;
    }
    const mesmoCartao = a && credito && a.forma === 'credito' && a.cartaoId === p.cartaoId;
    const base = a && Number(a.id) ? Number(a.id) : idBase + i * PASSO;
    // a 1ª parcela só muda de fatura se mudou o cartão ou o dia da compra
    const r = docsDaParte({ ...completo, pago: a && !doCredito(a, receita) ? a.docs[0].pago : f.pago }, p, i, { ...opcoes, cartoes, idBase: base, vencimento: mesmoCartao && !mudouCompra ? a.docs[0].vencimento : '' });
    if (r.erro) return r;
    for (const d of r.docs) {
      const velho = a && doCredito(a, receita) === credito ? a.docs.find((x) => (x.parcelaAtual || 1) === (d.parcelaAtual || 1)) : null;
      if (velho?.pago) Object.assign(d, { pago: true, dataPagamento: velho.dataPagamento ?? null, dataEfetivacao: (!credito && mudouEfetivacao && f.dataEfetivacao) || velho.dataEfetivacao || null });
      if (velho?.importado) d.importado = velho.importado;
    }
    docs.push(...r.docs);
  }
  const divisaoId = partes.length > 1 ? antigos[0].divisaoId || `div_${grupo(antigos[0])}` : '';
  const prontos = docs.map((d) => {
    const { divisaoId: _d, parte, ...resto } = d;
    return { ...resto, ...guardar, ...(divisaoId ? { divisaoId, parte } : {}) };
  });
  const ficam = new Set(prontos.map((d) => String(d.id)));
  return { docs: prontos, apagar: antigos.map((d) => d.id).filter((id) => !ficam.has(String(id))) };
}

/**
 * As linhas de uma lista com as partes que andam juntas numa só: mesma compra, mesmo dia, mesma
 * situação, fora do crédito (que tem a fatura). O total da lista não muda. Itens do Extrato
 * (motor/extrato.js); a linha junta traz `_formas`.
 */
export function juntarPartes(itens) {
  const linhas = new Map();
  for (const l of itens) {
    const k = l.divisaoId && (l._receita || l.forma !== 'credito') ? `${l.divisaoId}|${l._pago}|${l._data?.getTime()}|${l._receita}` : `#${l.id}`;
    const antes = linhas.get(k);
    linhas.set(k, antes ? { ...antes, _valor: arredondar(antes._valor + l._valor), _formas: [...antes._formas, l.forma] } : { ...l, _formas: l._formas || [l.forma] });
  }
  return [...linhas.values()];
}

/** As partes que mudam de situação junto com `doc`: as do mesmo dia, fora do crédito. */
export const andamJuntas = (doc, todos) => (!doc?.divisaoId || doCredito(doc, ehReceita(doc)) ? [doc]
  : todos.filter((d) => d.divisaoId === doc.divisaoId && !doCredito(d, ehReceita(d)) && d.vencimento === doc.vencimento && !!d.pago === !!doc.pago));
