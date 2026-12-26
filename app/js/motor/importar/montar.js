// A proposta confirmada → documentos no formato do Vard, e o caminho de volta (desfazer).
// Todo documento leva `importado` (de que arquivo veio e o texto do banco): é o que evita
// lançar duas vezes e o que permite desfazer uma importação inteira. Sem DOM.
import { centavos, reais, semNumeros } from './valores.js';
import { criarLancamento, criarTransferencia, TERCEIRO, TIPOS } from '../lancamentos.js';
import { pagarFatura } from '../cartoes.js';
import { ajusteDeConta } from '../contas.js';
import { saldoDaConta, ehReceita, CONTA_PADRAO } from '../saldos.js';
import { lerDataBR, dataBR, chaveMesCompacta } from '../datas.js';
import { paraNumero } from '../dinheiro.js';
import { juntar, deContaFora, comoEra } from './pares.js';
import { carimboAgora } from '../acoes.js';

const PERGUNTAM = new Set(['propria', 'guardado', 'saque']);
export const vaiEntrar = (x) => (x.situacao === 'novo' && x.destinoId !== 'fora') || x.situacao === 'baixa';

/**
 * Devolve { docs, apagar, lote, novos, baixas }. `saldoHoje` (número ou null) é quanto há no
 * banco: a diferença vira um ajuste escondido antes do período, sem mexer nos meses do extrato.
 */
export function montar(p, dados, { saldoHoje = null, hoje = new Date(), agora = Date.now(), carimbo = carimboAgora() } = {}) {
  const lote = `imp_${agora}`, perfil = dados.perfil || {}, ehCartao = p.tipo === 'cartao';
  const contaId = p.contaId, cartao = ehCartao ? dados.cartoes.find((c) => c.id === p.cartaoId) : null;
  const brutos = dados.brutos.despesas, docs = new Map(), apagar = [];
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const entram = p.itens.filter(vaiEntrar);

  // os números ficam para trás no tempo, para não esbarrar no que for lançado logo depois
  const precisa = entram.reduce((s, x) => s + 3 + (x.parcelas || 0), 4);
  let livre = agora - precisa;
  while ([...brutos.keys()].some((k) => Number(k) >= livre && Number(k) < livre + precisa)) livre -= precisa;
  const base = (n) => { const b = livre; livre += n; return b; };

  const ficha = (x, mais = {}) => ({ lote, formato: p.extrato.formato, arquivo: p.extrato.nome || '', em: carimbo, id: x.idBanco || '', texto: semNumeros(x.original), nome: x.descricao, valor: centavos(x.valor), data: x.data, ...(p.extrato.numero ? { numero: p.extrato.numero.slice(-4) } : {}), ...(x.certo ? {} : { duvida: true }), ...mais });
  const guardar = (d) => docs.set(String(d.id), d);
  const doc = (id) => docs.get(String(id)) || brutos.get(String(id));
  const antes = (d) => d.baixaImportada?.antes || Object.fromEntries(['pago', 'dataPagamento', 'dataEfetivacao', 'contaId', 'pagamentos', 'mesesOcultos', 'forma'].map((k) => [k, d[k] === undefined ? null : structuredClone(d[k])]));
  const marcar = (d, original) => { d.baixaImportada = { lote, antes: antes(original) }; guardar(d); };
  let novos = 0, baixas = 0;

  const criar = (x, extra = {}) => {
    const futuro = lerDataBR(x.data) > dia;
    const f = {
      natureza: x.natureza, descricao: x.descricao, valor: Math.abs(x.valor), categoria: x.categoria, subcategoria: x.subcategoria,
      contaId, tipo: TIPOS.avista, dataLancamento: x.data, vencimento: x.data, pago: !futuro, dataEfetivacao: x.data,
      compoeResumo: true, forma: x.forma, observacao: x.observacao || '', ...extra,
    };
    const r = criarLancamento(f, { perfil, idBase: base(1 + (f.tipo === TIPOS.parcelado ? f.parcelas : 0)), carimbo });
    if (r.erro) throw new Error(`${x.original}: ${r.erro}`);
    novos++;
    return r.docs;
  };
  const transferir = (x) => {
    const lancar = () => ({ ...criar(x, { forma: '' })[0], importado: ficha({ ...x, certo: true }) });
    const outroLado = x.par && x.destinoId === x.par.contaId && doc(x.par.id);
    if (outroLado) {
      // já estava no Vard, vindo do outro banco: os dois viram uma transferência
      const meu = x.par.antes.oque === 'propria' ? deContaFora(lancar()) : lancar(), idPar = outroLado.isTransferencia && outroLado.transferenciaParId, par = idPar ? doc(idPar) : null;
      const r = juntar(x.valor < 0 ? { sai: meu, entra: outroLado, parEntra: par, nome: x.par.nome } : { sai: outroLado, entra: meu, parSai: par, nome: x.par.nome }, dados);
      apagar.push(...r.apagar);
      return r.docs;
    }
    if (x.destinoId === TERCEIRO) return [deContaFora(lancar())];
    const sai = x.valor < 0, outra = x.destinoId;
    const r = criarTransferencia({ origemId: sai ? contaId : outra, destinoId: sai ? outra : contaId, valor: Math.abs(x.valor), data: x.data, pago: lerDataBR(x.data) <= dia, observacao: x.observacao || '' }, { contas: dados.contas, perfil, idBase: base(3), transId: `trf_${lote}_${x.i}`, carimbo });
    if (r.erro) throw new Error(`${x.original}: ${r.erro}`);
    novos++;
    // só o lado deste extrato guarda a linha do banco; o outro espera o arquivo da outra conta
    return r.docs.map((d) => ({ ...d, importado: d.contaId === contaId ? ficha(x) : { lote, em: carimbo, formato: '', texto: '', valor: null, data: x.data, par: true } }));
  };

  // a fatura paga pelo extrato antes de o cartão existir no Vard: sai aquele gasto e entram as compras
  let trocou = null;
  const venc = ehCartao ? lerDataBR(p.vencimento) : null;
  let paga = ehCartao && p.paga, contaDaFatura = contaId, quandoPagou = p.vencimento;
  if (ehCartao && venc) {
    const total = -p.itens.filter((x) => x.oque !== 'pagamento').reduce((s, x) => s + centavos(x.valor), 0);
    const g = dados.lancamentos.find((l) => l.importado?.tipo === 'fatura' && l.pago && centavos(paraNumero(l.valor)) === total && Math.abs(lerDataBR(l.dataEfetivacao || l.vencimento) - venc) <= 20 * 864e5);
    if (g) { trocou = structuredClone(brutos.get(String(g.id))); apagar.push(g.id); paga = true; contaDaFatura = g.contaId || CONTA_PADRAO; quandoPagou = g.dataEfetivacao || g.vencimento; }
  }

  for (const x of entram) {
    if (ehCartao) {
      const f = lerDataBR(x.data) > venc ? { ...x, data: p.vencimento } : x;
      if (x.valor > 0) {
        // o estorno entra na conta do cartão, no dia da fatura
        criar(f, { vencimento: p.vencimento, pago: paga, dataEfetivacao: quandoPagou, contaId: contaDaFatura }).forEach((d) => guardar({ ...d, importado: ficha(x, { cartaoId: p.cartaoId }) }));
        continue;
      }
      const parcelado = x.parcelas > 1;
      criar(f, {
        vencimento: p.vencimento, contaId: contaDaFatura, forma: 'credito', cartaoId: p.cartaoId, pago: paga, dataEfetivacao: quandoPagou,
        ...(parcelado ? { tipo: TIPOS.parcelado, parcelas: x.parcelas, parcelaAtual: x.parcela, tipoValor: 'parcela' } : {}),
      }).forEach((d, k) => guardar({
        ...d, ...(k ? { contaId } : {}), ...(k === 0 && paga ? { pago: true, dataPagamento: carimbo, dataEfetivacao: quandoPagou } : {}),
        importado: k ? { lote, em: carimbo, formato: '', texto: '', valor: null, data: '', compra: x.data } : ficha(x, { compra: x.data }),
      }));
      continue;
    }
    if (x.situacao === 'baixa') {
      const original = doc(x.com.id), d = structuredClone(original);
      const mesmo = Math.abs(centavos(paraNumero(d.valor))) === Math.abs(centavos(x.valor));
      baixas++;
      if (d.isRecorrente && !mesmo) {
        // a fixa deste mês dá lugar ao valor de verdade
        d.mesesOcultos = [...(d.mesesOcultos || []), x.com.ano * 100 + x.com.mes + 1];
        marcar(d, original);
        criar(x, { descricao: d.descricao, categoria: d.categoria, subcategoria: d.subcategoria }).forEach((n) => guardar({ ...n, importado: ficha({ ...x, certo: true }) }));
        novos--;
      } else if (d.isRecorrente) {
        d.pagamentos = { ...(d.pagamentos || {}), [chaveMesCompacta(x.com.ano, x.com.mes)]: carimbo };
        d.dataEfetivacao = x.data;
        if (!Object.values(original.pagamentos || {}).some(Boolean)) d.contaId = contaId;
        marcar(d, original);
      } else {
        Object.assign(d, { pago: true, dataPagamento: carimbo, dataEfetivacao: x.data, contaId, ...(!ehReceita(d) && !d.forma && x.forma ? { forma: x.forma } : {}), importado: { ...ficha(x), baixa: true } });
        marcar(d, original);
      }
      continue;
    }
    if (x.oque === 'fatura' && x.fatura) {
      const c = dados.cartoes.find((k) => k.id === x.fatura.cartaoId);
      const atuais = new Map([...brutos, ...docs]);
      const pagos = pagarFatura(dados.lancamentos, atuais, c, x.fatura.ano, x.fatura.mes, contaId, { hoje: lerDataBR(x.data), carimbo });
      pagos.forEach((d) => marcar(d, atuais.get(String(d.id))));
      baixas++;
      const sobra = Math.abs(centavos(x.valor)) - centavos(x.fatura.aberto);
      if (sobra > 2) criar({ ...x, valor: -reais(sobra) }, { descricao: `Outras compras da fatura (${c.apelido || c.nome || c.final})`, observacao: 'O que a fatura tinha a mais do que o lançado no Vard.' }).forEach((d) => guardar({ ...d, importado: ficha(x) }));
      else if (pagos[0]) docs.get(String(pagos[0].id)).importado ||= { ...ficha(x), baixa: true, fatura: true };
      continue;
    }
    if (PERGUNTAM.has(x.oque) && x.destinoId && x.destinoId !== 'gasto') { transferir(x).forEach(guardar); continue; }
    // a pessoa viu o par e disse que não é: o Vard não pergunta de novo
    criar(x).forEach((d) => guardar({ ...d, importado: ficha(x, { ...(x.oque === 'fatura' ? { tipo: 'fatura' } : {}), ...(x.par ? { separado: true } : {}) }) }));
  }

  // a transferência que o Vard já esperava ver neste extrato: agora o banco confirmou
  if (!ehCartao) for (const x of p.itens.filter((k) => k.situacao === 'ja' && k.com)) {
    const d = doc(x.com.id);
    if (d?.importado?.par) guardar({ ...structuredClone(d), importado: { ...ficha({ ...x, certo: true }), lote: d.importado.lote } });
  }

  // o que já estava no Vard em aberto e veio numa fatura paga
  if (ehCartao && paga) for (const x of p.itens.filter((k) => k.situacao === 'ja' && k.com && !k.com.pago)) {
    const original = doc(x.com.id), d = structuredClone(original);
    if (d.isRecorrente) d.pagamentos = { ...(d.pagamentos || {}), [chaveMesCompacta(x.com.ano, x.com.mes)]: carimbo };
    else Object.assign(d, { pago: true, dataPagamento: carimbo, contaId: contaDaFatura });
    d.dataEfetivacao = quandoPagou;
    marcar(d, original); baixas++;
  }
  if (trocou) { const d = [...docs.values()].find((k) => k.importado?.lote === lote); if (d) d.importado.trocou = trocou; else apagar.length = 0; }

  const lista = [...docs.values()];
  const conta = dados.contas.find((c) => c.id === contaId);
  if (saldoHoje !== null && conta && lista.length) {
    const mudados = new Set([...lista.map((d) => String(d.id)), ...apagar.map(String)]);
    const depois = saldoDaConta(conta, [...dados.lancamentos.filter((l) => !mudados.has(String(l.id))), ...lista]);
    const primeiro = (ehCartao ? venc : lerDataBR(p.extrato.de)) || dia, vespera = new Date(primeiro.getFullYear(), primeiro.getMonth(), primeiro.getDate() - 1);
    const a = ajusteDeConta({ contaId, saldoAtual: depois, novoSaldo: saldoHoje, descricao: 'Saldo antes do extrato importado', ano: vespera.getFullYear(), mes: vespera.getMonth(), hoje: vespera, idBase: base(1), carimbo });
    if (a) lista.push({ ...a, observacao: 'Diferença entre o Vard e o banco antes do extrato importado', importado: { lote, em: carimbo, formato: '', texto: '', valor: null, data: '', ajuste: true } });
  }
  return { docs: lista, apagar, lote, novos, baixas };
}

/** As importações feitas, da mais nova para a mais antiga: [{ lote, em, arquivo, contaId, cartaoId, quantos, de, ate }]. */
export function importacoes(dados) {
  const lotes = new Map();
  const ver = (lote) => { if (!lotes.has(lote)) lotes.set(lote, { lote, em: '', arquivo: '', contaId: '', cartaoId: '', quantos: 0, datas: [] }); return lotes.get(lote); };
  for (const l of dados.lancamentos) {
    for (const id of new Set([l.importado?.lote, l.baixaImportada?.lote].filter(Boolean))) {
      const g = ver(id), im = l.importado?.lote === id ? l.importado : null;
      if (im?.em) g.em = im.em;
      if (im?.valor === null || im?.ajuste) continue;
      g.quantos++;
      if (im) { g.arquivo ||= im.arquivo || ''; g.contaId ||= l.contaId; g.cartaoId ||= l.cartaoId || ''; if (im.data) g.datas.push(lerDataBR(im.data)); }
    }
  }
  return [...lotes.values()].map(({ datas, ...g }) => { const d = datas.filter(Boolean).sort((a, b) => a - b); return { ...g, de: d[0] ? dataBR(d[0]) : '', ate: d.length ? dataBR(d.at(-1)) : '' }; })
    .sort((a, b) => Number(b.lote.slice(4)) - Number(a.lote.slice(4)));
}

/** Volta tudo ao que era antes daquela importação: { docs, apagar }. */
export function desfazer(lote, dados) {
  const docs = [], apagar = [];
  for (const d of dados.brutos.despesas.values()) {
    if (d.importado?.trocou && d.importado.lote === lote) docs.push(structuredClone(d.importado.trocou));
    if (d.baixaImportada?.lote === lote) {
      const v = structuredClone(d);
      for (const [k, x] of Object.entries(d.baixaImportada.antes)) { if (x === null && !['dataPagamento', 'dataEfetivacao'].includes(k)) delete v[k]; else v[k] = x; }
      delete v.baixaImportada;
      if (v.importado?.lote === lote) delete v.importado;
      docs.push(v);
    } else if (d.importado?.lote === lote) {
      apagar.push(d.id);
      // o outro lado veio de outro arquivo: volta a ser o que era antes de juntar
      const outro = d.juntou && d.transferenciaParId ? dados.brutos.despesas.get(String(d.transferenciaParId)) : null;
      if (outro?.juntou && outro.importado?.lote !== lote) docs.push(...comoEra(outro));
    }
  }
  return { docs, apagar };
}

/** Uma escolha de categoria vale para todas as linhas iguais. */
export function aplicarCategoria(p, item, { categoria, subcategoria = '' }) {
  const iguais = p.itens.filter((x) => x === item || (x.chave === item.chave && x.situacao === 'novo'));
  for (const x of iguais) Object.assign(x, { categoria, subcategoria, certo: true });
  return iguais.length;
}
