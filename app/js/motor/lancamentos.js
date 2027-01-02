// Criar, editar, apagar e encerrar lançamentos, e criar transferências, como
// funções puras. Recebem os documentos crus do Firebase e devolvem o que
// gravar e o que apagar, no MESMO formato que o app atual produz.
// Portado de js/features/extrato-crud.js (btnLancar, btnSalvarEdicao,
// btnConfirmarApagar, encerrarRecorrencia, reativarRecorrenciaEdicao) e de
// js/features/transferencias.js (salvarTransferencia). Os testes em
// tests/motor/lancamentos.test.mjs rodam o código antigo e comparam.

import { paraNumero } from './dinheiro.js';
import { origemDoLancamento } from './calendario.js';
import { lerDataBR, dataBR } from './datas.js';
import { carimboAgora, diaDoPagamento } from './acoes.js';

const dois = (n) => String(n).padStart(2, '0');
const normalizarData = (s) => {
  const p = String(s).split('/');
  return p.length === 3 ? `${p[0].padStart(2, '0')}/${p[1].padStart(2, '0')}/${p[2]}` : s;
};
export const grupo = (d) => d.transacaoId || d.id;
export const TIPOS = { avista: 'À Vista', parcelado: 'A Prazo', fixa: 'Recorrente' };
/** A fixa que acaba: o 1º mês (AAAAMM) em que ela não aparece mais, para a última vez ser até `ate`. Sem `ate`, null. */
export function mesDoFim(ate, venc) {
  const f = lerDataBR(ate), v = lerDataBR(venc);
  if (!f || !v) return null;
  const naoChega = Math.min(v.getDate(), new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()) > f.getDate();
  const m = new Date(f.getFullYear(), f.getMonth() + (naoChega ? 0 : 1), 1);
  return m.getFullYear() * 100 + m.getMonth() + 1;
}
/** A data da última vez de uma fixa que acaba; '' se ela não tem fim. */
export function ultimoMes(d) {
  const v = lerDataBR(d?.vencimentoOriginal);
  if (!d?.encerradoEm || !v) return '';
  const a = Math.floor(d.encerradoEm / 100), m = (d.encerradoEm % 100) - 2, fim = new Date(a, m + 1, 0);
  return dataBR(new Date(fim.getFullYear(), fim.getMonth(), Math.min(v.getDate(), fim.getDate())));
}
/** Como a fixa se chama nas listas: "Fixa" ou "Até out/27". */
export const rotuloFixa = (d) => { const u = ultimoMes(d); return u ? `Até ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(u.slice(3, 5)) - 1]}/${u.slice(8)}` : 'Fixa'; };
export const PERIODICIDADES = ['Mensal', 'Semanal', 'Diário', 'Trimestral', 'Anual'];

/** Data da parcela `offset` posições depois da base, pela periodicidade (31/01 → 28/02). */
export function dataDaParcela(dBase, mBase, aBase, offset, periodicidade) {
  let d;
  if (periodicidade === 'Diário' || periodicidade === 'Semanal') {
    d = new Date(aBase, mBase, dBase, 12);
    d.setDate(d.getDate() + offset * (periodicidade === 'Semanal' ? 7 : 1));
  } else {
    const passo = periodicidade === 'Trimestral' ? 3 : periodicidade === 'Anual' ? 12 : 1;
    d = new Date(aBase, mBase + offset * passo, 1, 12);
    d.setDate(Math.min(dBase, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  }
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Periodicidade de um parcelamento; os antigos não guardavam, então deduz pelas datas. */
export function periodicidadeDoGrupo(item, todos) {
  if (item.periodicidade) return item.periodicidade;
  const g = todos.filter((d) => d.transacaoId === item.transacaoId && d.vencimento && d.vencimento.length === 10)
    .sort((a, b) => a.parcelaAtual - b.parcelaAtual);
  for (let i = 1; i < g.length; i++) {
    if (g[i].parcelaAtual !== g[i - 1].parcelaAtual + 1) continue;
    const dias = Math.round((lerDataBR(g[i].vencimento) - lerDataBR(g[i - 1].vencimento)) / 864e5);
    if (dias === 1) return 'Diário';
    if (dias === 7) return 'Semanal';
    if (dias > 300) return 'Anual';
    if (dias > 80) return 'Trimestral';
    return 'Mensal';
  }
  return 'Mensal';
}

/**
 * Novo lançamento. `f`: { natureza, descricao, valor (número), categoria,
 * subcategoria, contaId, tipo ('À Vista' | 'A Prazo' | 'Recorrente'),
 * dataLancamento, vencimento, parcelas, parcelaAtual, periodicidade,
 * tipoValor ('total' | 'parcela'), pago, pagas, dataEfetivacao, observacao,
 * origemManual, compoeResumo, forma, cartaoId }. `pagas` marca uma a uma o que já
 * foi pago: números das parcelas ou, na fixa, os meses (AAAAMM).
 * Devolve { erro } ou { docs }.
 */
/**
 * A conta que o lançamento novo já traz. Com `natureza` ('Despesa' ou 'Receita'),
 * é aquela por onde passou mais dinheiro desse lado nos últimos 90 dias (a fixa
 * conta sempre). Sem histórico: a última usada, ou a que foi criada depois disso.
 */
export function contaPadrao({ contas = [], lancamentos = [] }, natureza = '', hoje = new Date()) {
  const existe = (id) => contas.some((c) => c.id === id);
  if (natureza) {
    const desde = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 90);
    const somas = new Map();
    for (const l of lancamentos) {
      const id = l.contaId || 'c_padrao';
      if (l.isAjuste || l.isTransferencia || !existe(id)) continue;
      if ((l.tipo === 'Receita' || l.natureza === 'Receita') !== (natureza === 'Receita')) continue;
      const d = lerDataBR(l.dataLancamento);
      if (!l.isRecorrente && !(d && d >= desde && d <= hoje)) continue;
      somas.set(id, (somas.get(id) || 0) + paraNumero(l.valor));
    }
    const [maior] = [...somas].sort((a, b) => b[1] - a[1]);
    if (maior) return maior[0];
  }
  let conta = '', quando = 0;
  for (const l of lancamentos) {
    if (l.isAjuste || l.isTransferencia || !(Number(l.id) > quando) || !existe(l.contaId || 'c_padrao')) continue;
    quando = Number(l.id); conta = l.contaId || 'c_padrao';
  }
  for (const c of contas) {
    const criada = Number(String(c.id).match(/^conta_(\d+)$/)?.[1] || 0);
    if (criada > quando) { quando = criada; conta = c.id; }
  }
  return conta || (existe('c_padrao') ? 'c_padrao' : contas[0]?.id || 'c_padrao');
}

export function criarLancamento(f, { perfil = {}, idBase = Date.now(), carimbo = carimboAgora(), hoje = new Date() } = {}) {
  const valorBase = Number(f.valor) || 0;
  if (!f.descricao || valorBase <= 0) return { erro: 'Preencha a descrição e um valor válido.' };
  if (!f.categoria) return { erro: 'Escolha uma categoria.' };
  const tipo = f.tipo || TIPOS.avista;
  if ((tipo === TIPOS.parcelado || tipo === TIPOS.fixa) && !lerDataBR(f.vencimento)) return { erro: 'Vencimento inválido.' };
  if (!lerDataBR(f.dataLancamento)) return { erro: 'Data da compra inválida.' };
  const dataLancamento = f.dataLancamento;
  const venc = lerDataBR(f.vencimento) ? f.vencimento : dataLancamento;
  if (lerDataBR(venc) < lerDataBR(dataLancamento)) return { erro: 'O vencimento não pode ser antes da data da compra.' };

  const nat = f.natureza || 'Despesa';
  const comum = {
    transacaoId: idBase, dataLancamento, descricaoOriginal: f.descricao, descricao: f.descricao,
    categoria: f.categoria, subcategoria: f.subcategoria || '', contaId: f.contaId || 'c_padrao',
    tipo, natureza: nat, compoeResumo: nat === 'Receita' ? !!f.compoeResumo : false,
    observacao: f.observacao || '', anexo: f.anexo ?? null, ...(f.loja ? { loja: String(f.loja).trim() } : {}),
    // de quem foi o gasto: uma pessoa, um pet ou a casa (rodada 3)
    ...(f.para?.trim() ? { para: f.para.trim() } : {}),
  };
  // Como foi pago (campos só do Norte).
  if (nat !== 'Receita' && f.forma) Object.assign(comum, { forma: f.forma, cartaoId: f.cartaoId || '' });
  // Comprovantes do Norte: lista em `anexos`, e o 1º em `anexo` para o app atual.
  if (f.anexos?.length) Object.assign(comum, { anexos: f.anexos, anexo: f.anexos[0].url });
  // o que estava escrito na nota lida: é memória da compra e não entra em conta nenhuma
  const daNota = { ...(f.itens?.length ? { itens: f.itens } : {}), ...(f.nota ? { nota: f.nota } : {}) };
  const origem = (data) => origemDoLancamento(data, perfil, nat, f.origemManual || 'Auto');
  const efetivacao = f.pago ? (f.dataEfetivacao || dataLancamento) : null;

  if (tipo === TIPOS.parcelado) {
    const qtd = parseInt(f.parcelas, 10) || 1;
    const pAtual = parseInt(f.parcelaAtual, 10) || 1;
    if (pAtual > qtd) return { erro: 'A parcela inicial não pode ser maior que a quantidade.' };
    const periodicidade = f.periodicidade || 'Mensal';
    const porParcela = f.tipoValor === 'parcela';
    const valorFinal = porParcela ? valorBase : valorBase / qtd;
    const total = porParcela ? valorBase * qtd : valorBase;
    const [dBase, mBase, aBase] = venc.split('/').map((x) => parseInt(x, 10));
    // Centavos: arredonda para baixo e põe a sobra na última parcela.
    const parcelaCent = Math.floor(Math.round(valorFinal * 100 * 1000) / 1000);
    const ultimaCent = Math.round(total * 100) - parcelaCent * (qtd - 1);
    const docs = [];
    for (let p = pAtual; p <= qtd; p++) {
      const v = dataDaParcela(dBase, mBase - 1, aBase, p - pAtual, periodicidade);
      // sem a lista, "já paguei" vale para a primeira que está sendo lançada
      const paga = f.pagas ? f.pagas.includes(p) : p === pAtual && !!f.pago;
      const quando = !f.pagas && f.dataEfetivacao ? f.dataEfetivacao : f.pagas ? diaDoPagamento(v, hoje) : efetivacao;
      docs.push({
        ...comum, ...(p === pAtual ? daNota : {}), id: idBase + p, valorCompraOriginal: total, valor: ((p === qtd ? ultimaCent : parcelaCent) / 100).toFixed(2),
        origem: origem(v), totalParcelas: qtd, parcelaAtual: p, periodicidade, vencimentoOriginal: venc, vencimento: v,
        pago: paga, dataPagamento: paga ? carimbo : null, dataEfetivacao: paga ? quando : null,
      });
    }
    return { docs };
  }
  if (tipo === TIPOS.fixa) {
    const [, m, a] = venc.split('/');
    if (f.ate && !(lerDataBR(f.ate) >= lerDataBR(venc))) return { erro: 'A última vez não pode ser antes da primeira.' };
    return { docs: [{
      ...comum, ...daNota, id: idBase, valorCompraOriginal: valorBase, valor: valorBase.toFixed(2), origem: origem(venc),
      vencimentoOriginal: venc, vencimento: '', isRecorrente: true, encerradoEm: mesDoFim(f.ate, venc),
      pago: false, dataPagamento: null, mesesOcultos: [], dataEfetivacao: efetivacao,
      pagamentos: f.pagas ? Object.fromEntries(f.pagas.map((chave) => [chave, diaDoPagamento(`${venc.slice(0, 2)}/${String(chave).slice(4)}/${String(chave).slice(0, 4)}`, hoje)]))
        : f.pago ? { [`${a}${m}`]: carimbo } : {},
    }] };
  }
  return { docs: [{
    ...comum, ...daNota, id: idBase, valorCompraOriginal: valorBase, valor: valorBase.toFixed(2), origem: origem(venc),
    vencimentoOriginal: venc, vencimento: venc,
    pago: !!f.pago, dataPagamento: f.pago ? carimbo : null, dataEfetivacao: efetivacao,
  }] };
}

/**
 * Edição. `ano`/`mes` (0–11) são do mês exibido: nas parcelas e nas fixas o novo
 * vencimento tem que cair nele (regra do app atual); o lançamento único pode mudar
 * de mês. `escopo` vale para parcelas: 'unica', 'seguintes' (esta e as próximas)
 * ou 'todas'. A data do pagamento é só da que está sendo editada.
 * Devolve { erro } ou { docs }.
 */
export function editarLancamento(item, todos, f, { escopo = 'unica', ano, mes, perfil = {} }) {
  if (item.isTransferencia) return { erro: 'Para mudar uma transferência, apague e crie de novo.' };
  const nv = Number(f.valor) || 0;
  const venc = f.vencimento || '';
  const compra = f.dataLancamento || '';
  if (!f.descricao || nv <= 0 || !lerDataBR(venc) || !lerDataBR(compra)) return { erro: 'Preencha todos os campos corretamente.' };
  if (f.dataEfetivacao && !lerDataBR(f.dataEfetivacao)) return { erro: 'Data do pagamento inválida.' };
  const objV = lerDataBR(venc);
  if (objV < lerDataBR(compra)) return { erro: 'O vencimento não pode ser antes da data da compra.' };
  if ((item.totalParcelas || item.isRecorrente) && (objV.getMonth() !== mes || objV.getFullYear() !== ano)) return { erro: 'O vencimento precisa ficar no mês que você está vendo.' };

  const receita = (d) => d.tipo === 'Receita' || d.natureza === 'Receita';
  const origemManual = f.origemManual || 'Auto';
  const contaId = f.contaId || item.contaId || 'c_padrao';

  // data do pagamento mudada à mão vale também como o dia em que foi marcado
  const pagouEm = (d) => {
    if (f.dataEfetivacao === undefined) return;
    if (f.dataEfetivacao && f.dataEfetivacao !== (d.dataEfetivacao || '') && d.pago) d.dataPagamento = f.dataEfetivacao;
    d.dataEfetivacao = f.dataEfetivacao;
  };
  if (escopo === 'unica' || !item.totalParcelas) {
    const d = structuredClone(item);
    Object.assign(d, {
      descricaoOriginal: f.descricao, descricao: f.descricao, valor: nv.toFixed(2), dataLancamento: compra,
      vencimento: normalizarData(venc), categoria: f.categoria ?? d.categoria, subcategoria: f.subcategoria ?? d.subcategoria,
      origem: origemDoLancamento(venc, perfil, d.natureza, origemManual), observacao: f.observacao ?? '', ...(f.loja !== undefined && (f.loja || d.loja) ? { loja: String(f.loja).trim() } : {}), ...(f.para !== undefined && (f.para || d.para) ? { para: String(f.para).trim() } : {}),
      contaId, anexo: d.anexo ?? null,
    });
    if (d.isRecorrente) {
      // na fixa, a data do pagamento é a do mês que se está vendo
      const chave = `${ano}${dois(mes + 1)}`;
      if (f.dataEfetivacao && d.pagamentos?.[chave]) d.pagamentos = { ...d.pagamentos, [chave]: f.dataEfetivacao };
      d.dataEfetivacao = f.dataEfetivacao ?? d.dataEfetivacao ?? '';
    } else pagouEm(d);
    // fixa que ficou mais cara: guarda o preço de antes (radar de assinaturas)
    if (d.isRecorrente && !receita(d) && nv > paraNumero(item.valor) + 0.005) d.reajuste = { de: item.valor, em: `${dois(mes + 1)}/${ano}` };
    if (receita(d)) d.compoeResumo = !!f.compoeResumo;
    else if (f.forma) Object.assign(d, { forma: f.forma, cartaoId: f.cartaoId || '' });
    if (f.anexos) Object.assign(d, { anexos: f.anexos, anexo: f.anexos[0]?.url ?? null });
    if (f.itens) Object.assign(d, { itens: f.itens, nota: f.nota || d.nota || null });
    if (d.isRecorrente && d.vencimentoOriginal) {
      const o = d.vencimentoOriginal.split('/');
      const n = venc.split('/');
      if (o.length === 3 && n.length === 3) d.vencimentoOriginal = `${n[0].padStart(2, '0')}/${o[1]}/${o[2]}`;
    } else d.vencimentoOriginal = normalizarData(venc);
    if (d.isRecorrente && f.ate !== undefined) {
      if (f.ate && !(lerDataBR(f.ate) >= lerDataBR(d.vencimentoOriginal))) return { erro: 'A última vez não pode ser antes da primeira.' };
      d.encerradoEm = mesDoFim(f.ate, d.vencimentoOriginal);
    }
    return { docs: [d] };
  }

  const [dBase, mBase, aBase] = venc.split('/').map((x) => parseInt(x, 10));
  const periodicidade = periodicidadeDoGrupo(item, todos);
  const valorMudou = nv.toFixed(2) !== (Number(String(item.valor).replace(',', '.')) || 0).toFixed(2);
  const docs = todos.filter((d) => d.transacaoId === item.transacaoId && (escopo === 'todas' || d.parcelaAtual >= item.parcelaAtual)).map((orig) => {
    const d = structuredClone(orig);
    Object.assign(d, {
      descricaoOriginal: f.descricao, descricao: f.descricao, dataLancamento: compra, categoria: f.categoria ?? d.categoria,
      subcategoria: f.subcategoria ?? d.subcategoria, observacao: f.observacao ?? '', ...(f.loja !== undefined && (f.loja || d.loja) ? { loja: String(f.loja).trim() } : {}), ...(f.para !== undefined && (f.para || d.para) ? { para: String(f.para).trim() } : {}), contaId,
      anexo: item.anexo ?? null,
    });
    if (String(d.id) === String(item.id)) pagouEm(d);
    if (valorMudou) d.valor = nv.toFixed(2);
    if (receita(d)) d.compoeResumo = !!f.compoeResumo;
    else if (f.forma) Object.assign(d, { forma: f.forma, cartaoId: f.cartaoId || '' });
    d.vencimento = dataDaParcela(dBase, mBase - 1, aBase, d.parcelaAtual - item.parcelaAtual, periodicidade);
    d.periodicidade = periodicidade;
    if (f.anexos) Object.assign(d, { anexos: f.anexos, anexo: f.anexos[0]?.url ?? null });
    d.origem = origemDoLancamento(d.vencimento, perfil, d.natureza, origemManual);
    return d;
  });
  return { docs };
}

/**
 * Muda o "Como é" (única, parcelada ou fixa) de um lançamento que já existe. `f` é o
 * de criarLancamento. O que já passou fica: a fixa termina antes do mês visto e a
 * parcelada que vira fixa guarda as parcelas anteriores. Devolve { erro } ou { docs, apagar }.
 */
export function converterLancamento(item, todos, f, { perfil = {}, ano, mes, idBase = Date.now(), carimbo = carimboAgora(), hoje = new Date() } = {}) {
  if (item.isTransferencia) return { erro: 'Para mudar uma transferência, apague e crie de novo.' };
  const g = todos.filter((d) => grupo(d) === grupo(item));
  const visto = ano * 100 + mes + 1;
  let ficam = [], saem = g;
  if (item.isRecorrente) {
    if (Object.entries(item.pagamentos || {}).some(([k, x]) => x && Number(k) > visto)) return { erro: 'Há um mês mais à frente marcado como pago. Desmarque antes de mudar.' };
    const [, m, a] = (item.vencimentoOriginal || '').split('/');
    if (Number(a) * 100 + Number(m) < visto) { ficam = [{ ...structuredClone(item), encerradoEm: visto }]; saem = []; }
  } else if (item.totalParcelas > 1) {
    if (f.tipo === TIPOS.fixa) saem = g.filter((d) => d.parcelaAtual >= item.parcelaAtual);
    else if (f.tipo === TIPOS.avista && !f.pago && g.some((d) => d.pago)) return { erro: 'Esta compra já tem parcela paga. Marque “Já paguei” para juntar tudo num lançamento pago.' };
  }
  const reusar = !ficam.length && saem.length === g.length && Number(grupo(item));
  const r = criarLancamento({ ...f, origemManual: f.origemManual || 'Auto' }, { perfil, idBase: reusar || idBase, carimbo, hoje });
  if (r.erro) return r;
  const novos = new Set(r.docs.map((d) => String(d.id)));
  const nota = f.itens ? { itens: f.itens, nota: f.nota } : g.find((d) => d.itens?.length || d.nota);
  const docs = r.docs.map((d, i) => ({ ...d, ...(nota && !i ? { ...(nota.itens ? { itens: nota.itens } : {}), ...(nota.nota ? { nota: nota.nota } : {}) } : {}), ...(item.importado ? { importado: item.importado } : {}), ...(item.eventoId ? { eventoId: item.eventoId } : {}), ...(item.anexos?.length && !f.anexos?.length ? { anexos: item.anexos, anexo: item.anexo } : {}) }));
  return { docs: [...ficam, ...docs], apagar: saem.map((d) => d.id).filter((id) => !novos.has(String(id))) };
}

/**
 * Apagar. `escopo` 'unica': só esta parcela, ou só este mês da fixa (vai para
 * mesesOcultos). Transferência apaga os dois lados. Devolve { apagar: ids, docs }.
 */
export function apagarLancamento(item, todos, { escopo = 'todas', ano, mes }) {
  if (item.isTransferencia && item.transferenciaId) return { apagar: todos.filter((d) => d.transferenciaId === item.transferenciaId).map((d) => d.id), docs: [] };
  // paga de mais de um jeito: sai a compra inteira, com todas as partes
  if (item.divisaoId) return { apagar: todos.filter((d) => d.divisaoId === item.divisaoId).map((d) => d.id), docs: [] };
  if (item.isRecorrente && escopo === 'unica') {
    const d = structuredClone(item);
    if (!d.mesesOcultos) d.mesesOcultos = [];
    d.mesesOcultos.push(ano * 100 + mes + 1);
    return { apagar: [], docs: [d] };
  }
  if (item.totalParcelas > 1 && escopo === 'unica') return { apagar: [item.id], docs: [] };
  return { apagar: todos.filter((d) => grupo(d) === grupo(item)).map((d) => d.id), docs: [] };
}

/** Encerra a fixa a partir do mês seguinte ao exibido. */
export function encerrarFixa(item, todos, { ano, mes }) {
  const prox = new Date(ano, mes + 1, 1);
  const em = prox.getFullYear() * 100 + prox.getMonth() + 1;
  return todos.filter((d) => grupo(d) === grupo(item) && d.isRecorrente).map((d) => ({ ...structuredClone(d), encerradoEm: em }));
}

/** Volta a fixa encerrada a valer todo mês. */
export function reativarFixa(item, todos) {
  return todos.filter((d) => grupo(d) === grupo(item)).map((d) => ({ ...structuredClone(d), encerradoEm: null }));
}

export const TERCEIRO = '__TERCEIRO__';

/**
 * Transferência. `f`: { origemId, destinoId (ou TERCEIRO), terceiroNome, valor,
 * data, dataLancamento, dataEfetivacao, pago, observacao, origemManual }.
 * Entre contas próprias cria o par saída + entrada (a entrada fica oculta no extrato).
 */
export function criarTransferencia(f, { contas, perfil = {}, idBase = Date.now(), transId, carimbo = carimboAgora() }) {
  const { origemId, destinoId } = f;
  const valor = Number(f.valor) || 0;
  const deTerceiro = origemId === TERCEIRO;
  const paraTerceiro = destinoId === TERCEIRO;
  if (!origemId) return { erro: 'Escolha a conta de origem.' };
  if (!destinoId) return { erro: 'Escolha a conta de destino.' };
  if (deTerceiro && paraTerceiro) return { erro: 'Origem e destino não podem ser ambos de terceiros.' };
  if (!deTerceiro && !paraTerceiro && origemId === destinoId) return { erro: 'Origem e destino não podem ser a mesma conta.' };
  if (valor <= 0) return { erro: 'Informe um valor válido.' };
  if (!lerDataBR(f.data)) return { erro: 'Data inválida.' };
  const terceiroNome = (deTerceiro || paraTerceiro) ? (f.terceiroNome || '').trim() : '';
  if ((deTerceiro || paraTerceiro) && !terceiroNome) return { erro: 'Informe o nome de quem envia ou recebe.' };
  const origemObj = deTerceiro ? null : contas.find((c) => c.id === origemId);
  const destinoObj = paraTerceiro ? null : contas.find((c) => c.id === destinoId);
  if (!deTerceiro && !origemObj) return { erro: 'Conta de origem não encontrada.' };
  if (!paraTerceiro && !destinoObj) return { erro: 'Conta de destino não encontrada.' };

  const tid = transId || `trf_${idBase}_${Math.floor(Math.random() * 1000)}`;
  const dataVenc = f.data;
  const dataLanc = f.dataLancamento || dataVenc;
  const pago = !!f.pago;
  const base = (descricao) => ({
    transferenciaId: tid, isTransferencia: true, dataLancamento: dataLanc, descricaoOriginal: descricao, descricao,
    categoria: 'Transferência', valorCompraOriginal: valor, valor: valor.toFixed(2), vencimentoOriginal: dataVenc,
    vencimento: dataVenc, observacao: (f.observacao || '').trim(), pago, dataPagamento: pago ? carimbo : null,
    dataEfetivacao: pago ? (f.dataEfetivacao || dataVenc) : null, anexo: null,
  });
  const origemSaida = f.origemManual && f.origemManual !== 'Auto'
    ? f.origemManual : origemDoLancamento(dataVenc, perfil, 'Despesa', null);

  if (deTerceiro) {
    return { docs: [{
      ...base(`${terceiroNome} → ${destinoObj.nome}`), id: idBase, transacaoId: idBase, isTerceiro: true, terceiroNome,
      direcao: 'entrada', subcategoria: terceiroNome, contaId: destinoId, tipo: 'Receita', natureza: 'Receita',
      origem: 'Transferência', compoeResumo: true,
    }] };
  }
  if (paraTerceiro) {
    return { docs: [{
      ...base(`${origemObj.nome} → ${terceiroNome}`), id: idBase, transacaoId: idBase, isTerceiro: true, terceiroNome,
      direcao: 'saida', subcategoria: terceiroNome, contaId: origemId, tipo: 'Despesa', natureza: 'Despesa', origem: origemSaida,
    }] };
  }
  const desc = `${origemObj.nome} → ${destinoObj.nome}`;
  return { docs: [
    { ...base(desc), id: idBase, transacaoId: idBase, transferenciaParId: idBase + 1, isTerceiro: false, direcao: 'saida',
      subcategoria: destinoObj.nome, contaId: origemId, tipo: 'Despesa', natureza: 'Despesa', origem: origemSaida },
    { ...base(desc), id: idBase + 1, transacaoId: idBase + 1, transferenciaParId: idBase, isTerceiro: false, direcao: 'entrada',
      subcategoria: origemObj.nome, contaId: destinoId, tipo: 'Receita', natureza: 'Receita', origem: 'Transferência', ocultoExtrato: true },
  ] };
}
