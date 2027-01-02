// De onde sai (ou entra) o dinheiro. O que a pessoa disse manda; o que ela não disse, o app
// deduz do uso dela (o mais frequente para aquele gasto) e mostra para conferir. Sem histórico
// que ajude, fica vazio: nada é inventado. Sem DOM.
import { lerDataBR } from './datas.js';
import { semAcento } from './busca.js';
import { ehCofrinho } from './contas.js';
import { marcaDoLancamento } from './marcas-lancamento.js';

const CONTA_PADRAO = 'c_padrao';
const ehReceita = (l) => l.natureza === 'Receita' || l.tipo === 'Receita';
const pedeCartao = (forma) => forma === 'debito' || forma === 'credito';
const tipoDe = (l) => (l.isRecorrente ? 'Recorrente' : l.totalParcelas > 1 ? 'A Prazo' : 'À Vista');
const nomeDe = (l) => semAcento(l.descricaoOriginal || l.descricao || '').trim();
const DIVIDA = /\b(?:fatura|emprestimo|renegociacao|acordo|divida|cartao)\b/; // não se paga dívida no crédito
const JANELA = 180, MEIA_VIDA = 60; // dias

/** O que a pessoa já lançou desse lado, com o peso de cada um: o recente vale mais. Compra parcelada conta uma vez. */
function historico(dados, receita, hoje) {
  const vistos = new Set(), lista = [];
  for (const l of dados.lancamentos || []) {
    if (l.isAjuste || l.isTransferencia || ehReceita(l) !== receita) continue;
    const grupo = l.transacaoId || l.id;
    if (vistos.has(grupo)) continue;
    const d = lerDataBR(l.dataLancamento || l.vencimento);
    const dias = d ? (hoje - d) / 864e5 : Infinity;
    if (!l.isRecorrente && !(dias >= 0 && dias <= JANELA)) continue;
    vistos.add(grupo);
    lista.push({ l, conta: l.contaId || CONTA_PADRAO, tipo: tipoDe(l), peso: l.isRecorrente ? 0.5 : 0.5 ** (dias / MEIA_VIDA) });
  }
  return lista;
}

/** O valor mais usado, do gasto mais parecido para o mais geral: o mesmo nome ou loja, a subcategoria, a categoria, tudo. */
function maisUsado(lista, f, valorDe) {
  const nome = nomeDe(f), loja = semAcento(f.loja || '').trim(), marca = nome || loja ? marcaDoLancamento({ descricao: f.descricao, loja: f.loja })?.id : '';
  const niveis = [
    [1, ({ l }) => (nome && nomeDe(l) === nome) || (loja && semAcento(l.loja || '').trim() === loja) || (marca && marcaDoLancamento(l)?.id === marca)],
    [2, ({ l }) => f.subcategoria && l.categoria === f.categoria && l.subcategoria === f.subcategoria],
    [2, ({ l }) => f.categoria && l.categoria === f.categoria],
    [1, ({ tipo }) => tipo !== 'Recorrente'], // o aluguel não diz como se paga a padaria
  ];
  const uteis = lista.map((x) => ({ ...x, v: valorDe(x) })).filter((x) => x.v);
  for (const [minimo, serve] of niveis) {
    const votos = new Map();
    let n = 0;
    for (const x of uteis) if (serve(x)) { n++; votos.set(x.v, (votos.get(x.v) || 0) + x.peso); }
    if (n >= minimo && votos.size) return [...votos].sort((a, b) => b[1] - a[1])[0][0];
  }
  return '';
}

/** Os cartões de débito ou crédito ligados à conta. */
export const cartoesDaConta = (dados, forma, contaId) => (dados.cartoes || []).filter((c) => c.tipo === forma && c.contaId === contaId);

/**
 * Completa { contaId, forma, cartaoId } com o que falta. O que já veio preenchido foi dito pela
 * pessoa e não muda. `f` traz também o que se sabe do gasto: natureza, tipo, descricao, loja,
 * categoria, subcategoria. `semForma`: ainda não foi pago, então a forma não se deduz.
 * `porUso` diz o que saiu do uso da pessoa (e não de ser a única opção).
 */
export function deduzirPagamento(dados, f, hoje = new Date()) {
  const receita = f.natureza === 'Receita', contas = (dados.contas || []).filter((c) => !ehCofrinho(c)), cartoes = dados.cartoes || [];
  const porUso = [];
  const fim = (contaId, forma = '', cartaoId = '') => ({ contaId: contaId || '', forma, cartaoId, porUso });
  const dito = !receita && cartoes.find((c) => c.id === f.cartaoId && (!f.forma || c.tipo === f.forma));
  if (dito) return fim(dito.contaId, dito.tipo, dito.id);

  const lista = historico(dados, receita, hoje).filter((x) => contas.some((c) => c.id === x.conta) || x.conta === f.contaId);
  const usado = (campo, quais, valorDe) => { const v = maisUsado(quais, f, valorDe); if (v) porUso.push(campo); return v; };
  const contaUsada = (serve = () => true) => {
    const servem = contas.filter((c) => serve(c.id));
    return servem.length < 2 ? servem[0]?.id || '' : usado('contaId', lista.filter((x) => serve(x.conta)), (x) => x.conta);
  };
  if (receita) return fim(f.contaId || contaUsada());

  /** O cartão que sobra: o único da conta, o que ela mais usa ou, sem uso, o único que é do próprio banco. */
  const cartaoDe = (forma, contaId) => {
    const meus = cartoesDaConta(dados, forma, contaId);
    if (meus.length < 2) return meus[0]?.id || '';
    const mais = usado('cartaoId', lista.filter((x) => x.l.forma === forma && meus.some((c) => c.id === x.l.cartaoId)), (x) => x.l.cartaoId);
    const proprios = meus.filter((c) => !c.banco);
    return mais || (proprios.length === 1 ? proprios[0].id : '');
  };

  if (pedeCartao(f.forma)) {
    if (f.contaId) return fim(f.contaId, f.forma, cartaoDe(f.forma, f.contaId));
    const meus = cartoes.filter((c) => c.tipo === f.forma);
    if (!meus.length) return fim(contaUsada(), f.forma); // nenhum cadastrado: a tela oferece cadastrar
    const mais = meus.length < 2 ? meus[0]?.id : usado('cartaoId', lista.filter((x) => x.l.forma === f.forma && meus.some((c) => c.id === x.l.cartaoId)), (x) => x.l.cartaoId);
    if (mais) return fim(cartoes.find((c) => c.id === mais).contaId, f.forma, mais);
    const conta = contaUsada((id) => meus.some((c) => c.contaId === id));
    return fim(conta, f.forma, conta && cartaoDe(f.forma, conta));
  }
  const carteira = contas.find((c) => c.id === CONTA_PADRAO || c.banco === 'carteira')?.id;
  if (f.forma === 'dinheiro') return fim(f.contaId || carteira || contaUsada(), f.forma);
  if (f.forma) return fim(f.contaId || usado('contaId', lista.filter((x) => x.l.forma === f.forma), (x) => x.conta) || contaUsada(), f.forma);

  const conta = f.contaId || contaUsada();
  if (!conta || f.semForma) return fim(conta);
  const divida = DIVIDA.test(nomeDe(f));
  const vale = (x) => !(divida && x.l.forma === 'credito') && x.tipo === (f.tipo || 'À Vista') && (!pedeCartao(x.l.forma) || cartoesDaConta(dados, x.l.forma, conta).length);
  const comForma = lista.filter((x) => x.l.forma && vale(x));
  const forma = usado('forma', comForma.filter((x) => x.conta === conta), (x) => x.l.forma)
    || (contas.find((c) => c.id === conta)?.banco === 'carteira' ? 'dinheiro' : usado('forma', comForma.filter((x) => x.l.forma !== 'dinheiro'), (x) => x.l.forma));
  return fim(conta, forma, pedeCartao(forma) ? cartaoDe(forma, conta) : '');
}

/** O rascunho só com o que a pessoa disse: o deduzido sai, para ser deduzido de novo depois de uma correção. */
export function soODito(f) {
  if (!f.deduzido?.length) return f;
  const r = { ...f, ...Object.fromEntries(f.deduzido.map((k) => [k, ''])), deduzido: [] };
  if (f.deduzido.includes('forma')) { r.pago = f.pagoDito ?? null; if (f.forma === 'credito') r.vencimento = f.primeira ? f.vencimento : f.dataLancamento; }
  return r;
}

/** Quantas vezes cada valor de `chave` foi usado nos últimos 90 dias, desse lado (gasto ou entrada). */
function usos(dados, natureza, chave, hoje) {
  const desde = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 90);
  const n = new Map();
  for (const l of dados.lancamentos || []) {
    if (l.isAjuste || l.isTransferencia || ehReceita(l) !== (natureza === 'Receita')) continue;
    const d = lerDataBR(l.dataLancamento);
    if (!l.isRecorrente && !(d >= desde && d <= hoje)) continue;
    const k = chave(l);
    if (k) n.set(k, (n.get(k) || 0) + 1);
  }
  return n;
}
const ordenar = (lista, id, n) => [...lista].sort((a, b) => (n.get(id(b)) || 0) - (n.get(id(a)) || 0));

/** As contas, da mais usada para a menos; empate fica na ordem da pessoa. */
export const contasPorUso = (dados, natureza = 'Despesa', hoje = new Date()) => ordenar(dados.contas, (c) => c.id, usos(dados, natureza, (l) => l.contaId || CONTA_PADRAO, hoje));
export const cartoesPorUso = (dados, tipo, hoje = new Date()) => ordenar((dados.cartoes || []).filter((c) => c.tipo === tipo), (c) => c.id, usos(dados, 'Despesa', (l) => l.cartaoId, hoje));
/** Pix, débito, crédito e dinheiro, na ordem de uso. */
export const formasPorUso = (dados, hoje = new Date()) => ordenar(['pix', 'debito', 'credito', 'dinheiro'], (f) => f, usos(dados, 'Despesa', (l) => l.forma, hoje));

/**
 * O que a pessoa ainda precisa dizer, na ordem em que se pergunta: 'valor', 'categoria',
 * 'forma', 'cartao', 'conta'. A forma só é cobrada do que já foi pago: numa conta a pagar
 * ela pode não saber ainda.
 */
export function pendencias(f) {
  const receita = f.natureza === 'Receita', cartao = !receita && pedeCartao(f.forma) && !f.cartaoId;
  return [
    ...(f.valor > 0 ? [] : ['valor']), ...(f.categoria ? [] : ['categoria']),
    ...(!receita && !f.forma && f.pago ? ['forma'] : []), ...(cartao ? ['cartao'] : []), ...(f.contaId || cartao ? [] : ['conta']),
  ];
}
const NOMES = { valor: 'o valor', categoria: 'a categoria', forma: 'como pagou', cartao: 'qual cartão', conta: 'a conta' };
/** "como pagou e a conta" */
export const oQueFalta = (lista) => lista.map((k) => NOMES[k]).join(', ').replace(/, ([^,]*)$/, ' e $1');
