// O dinheiro dia a dia (arquivo 04, itens 1, 2, 6 e 13). Tudo parte da mesma
// projeção mês a mês (motor/projecao.js), então os números batem entre as telas.
import { projecaoMensal, saldosDeHoje } from './projecao.js';
import { lancamentosDoMes, contaComoDespesa } from './mes.js';
import { estaPagoNoMes } from './saldos.js';
import { paraNumero, arredondar } from './dinheiro.js';
import { lerDataBR, diasNoMes } from './datas.js';

const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const DIA = 864e5;
export const diasEntre = (a, b) => Math.round((meiaNoite(b) - meiaNoite(a)) / DIA);

/**
 * Saldo livre no fim de cada dia, de hoje até `dias` à frente. Atrasados pesam
 * hoje; a reserva pessoal se espalha pelos dias; a meta pesa no fim do mês dela.
 * Devolve { dias: [{ data, saldo, entradas, saidas }], negativo, minimo, proximaEntrada, sugestao, projecao }.
 */
export function previsaoDiaria(dados, hoje = new Date(), { dias = 90 } = {}) {
  const inicio = meiaNoite(hoje);
  const meses = Math.ceil(dias / 28) + 1;
  const p = projecaoMensal(dados, hoje, { meses });
  const lista = Array.from({ length: dias }, (_, i) => ({ data: new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i), entradas: [], saidas: [], muda: 0, considerado: false }));
  const por = (data, lado, nome, valor, extra = {}) => {
    const i = Math.max(0, diasEntre(inicio, data));
    if (i >= dias) return;
    lista[i][lado].push({ nome, valor, ...extra });
    lista[i].muda += lado === 'entradas' ? valor : -valor;
  };
  for (const m of p.meses) {
    const ultimo = new Date(m.ano, m.mes, diasNoMes(m.ano, m.mes));
    for (const d of lista) if (d.data.getFullYear() === m.ano && d.data.getMonth() === m.mes) d.considerado = m.considerado;
    for (const r of m.holerite) por(r.data, 'entradas', r.nome, r.valor);
    for (const l of m.receitas) por(lerDataBR(l.vencimento) || inicio, 'entradas', l.descricao, l.valor);
    for (const l of m.despesas) {
      if (l.reserva) {
        // uma fatia por dia que ainda falta no mês
        const de = m.atual ? inicio : new Date(m.ano, m.mes, 1);
        const quantos = diasEntre(de, ultimo) + 1;
        for (let k = 0; k < quantos; k++) por(new Date(m.ano, m.mes, de.getDate() + k), 'saidas', 'Reserva pessoal', l.valor / quantos, { reserva: true });
      } else if (l.meta) por(ultimo, 'saidas', l.descricao, l.valor, { meta: true });
      else por(lerDataBR(l.vencimento) || inicio, 'saidas', l.descricao, l.valor, { fixa: l.fixa, presa: l.presa, ...(l.deAntes && { venceu: lerDataBR(l.vencimento) }), ...(l.evento ? { evento: l.evento } : {}) });
    }
  }
  let saldo = p.hoje.livre;
  for (const d of lista) {
    // o saldo depois de cada movimento, na ordem em que a tela mostra: reserva, o que entra, o que sai
    let corrido = saldo;
    for (const e of [...d.saidas.filter((s) => s.reserva), ...d.entradas, ...d.saidas.filter((s) => !s.reserva)]) {
      corrido += d.entradas.includes(e) ? e.valor : -e.valor;
      e.depois = arredondar(corrido);
    }
    // arredonda só o que mostra: o centavo da reserva fatiada não se acumula
    saldo += d.muda; d.saldo = arredondar(saldo); delete d.muda;
  }
  const negativo = lista.find((d) => d.saldo < -0.005) || null;
  const minimo = lista.reduce((a, d) => (d.saldo < a.saldo ? d : a), lista[0]);
  const proximaEntrada = lista.slice(1).find((d) => d.entradas.length) || null;
  return { dias: lista, negativo, minimo, proximaEntrada, sugestao: negativo ? sugerirAjuste(lista, negativo, minimo) : null, projecao: p };
}

/** Antes do dia em que falta: a conta avulsa que, adiada, cobre o buraco; senão, quanto falta.
 *  Parcela, compra no cartão e fatura (`presa`) não dá para adiar: nunca são sugeridas. */
function sugerirAjuste(lista, negativo, minimo) {
  const i = lista.indexOf(negativo);
  const seguintes = lista.slice(i + 1);
  const entra = seguintes.find((d) => d.entradas.length) || null;
  const falta = arredondar(-Math.min(...lista.slice(i, entra ? lista.indexOf(entra) : lista.length).map((d) => d.saldo), negativo.saldo));
  const avulsas = lista.slice(0, i + 1).flatMap((d) => d.saidas.filter((s) => !s.reserva && !s.meta && !s.fixa && !s.presa && !s.evento).map((s) => ({ ...s, data: d.data })));
  const cobre = avulsas.filter((s) => s.valor >= falta).sort((a, b) => a.valor - b.valor)[0];
  return { falta, ate: negativo.data, adiar: cobre && entra ? { nome: cobre.nome, valor: cobre.valor, para: entra.data } : null };
}

/** As duas palavras do dinheiro, ditas sempre do mesmo jeito onde aparecem. */
export const O_QUE_E = {
  livre: 'Livre é o que está nas suas contas hoje, sem cofrinhos e sem o que você separou para metas.',
  gastar: 'Pode gastar é o livre menos as contas, as faturas e os eventos marcados que vêm pela frente: gastando até ali, nada fica sem pagar.',
};

/**
 * "Pode gastar": o ÚNICO cálculo desse número (Carteira, assistente, IA e "qual cartão").
 * É o que dá para gastar agora sem nenhum dia nem nenhum mês ficar no vermelho, já
 * sem cofrinhos e o separado para metas, e com contas e faturas futuras descontadas.
 * A explicação tem um horizonte só (`ate`): o próximo dinheiro depois do ponto mais
 * apertado (`quando`). `livre + entradas − saídas` dá exatamente o resultado.
 */
export function possoGastar(dados, hoje = new Date()) {
  const maisApertado = (x) => { const vale = x.dias.filter((d) => d.considerado); return (vale.length ? vale : x.dias).reduce((a, d) => (d.saldo < a.saldo ? d : a)); };
  let f = previsaoDiaria(dados, hoje, { dias: 90 }), pior = maisApertado(f);
  const m = f.projecao.mesMaisApertado;
  // um mês além dos 90 dias fecha ainda mais apertado: a conta vai dia a dia até o fim dele,
  // porque antes do salário o dinheiro pode cair mais do que no último dia
  if (f.projecao.podeGastar < pior.saldo - 0.005) {
    f = previsaoDiaria(dados, hoje, { dias: diasEntre(hoje, new Date(m.ano, m.mes + 1, 0)) + 1 });
    pior = maisApertado(f);
  }
  const p = f.projecao, menor = pior.saldo, quando = pior.data;
  const entradas = [], saidas = [];
  for (const d of f.dias.slice(0, f.dias.indexOf(pior) + 1)) {
    entradas.push(...d.entradas.map((x) => ({ ...x, data: d.data })));
    saidas.push(...d.saidas.map((x) => ({ ...x, data: d.data })));
  }
  // a reserva pessoal, fatiada por dia, volta a ser uma linha só
  const reserva = saidas.filter((s) => s.reserva).reduce((t, s) => t + s.valor, 0);
  const contas = saidas.filter((s) => !s.reserva);
  if (reserva > 0.005) contas.push({ nome: 'Reserva pessoal', valor: arredondar(reserva), data: quando, reserva: true });
  const soma = (xs) => arredondar(xs.reduce((t, x) => t + x.valor, 0));

  const valor = Math.max(0, menor);
  const proxima = f.dias.find((d) => d.data > quando && d.entradas.length)?.data || null;
  const fimDoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
  const ate = proxima || (quando > fimDoMes ? quando : fimDoMes);
  const dias = Math.max(1, diasEntre(hoje, ate) + (proxima ? 0 : 1));
  return {
    valor, falta: menor < -0.005 ? -menor : 0, porDia: arredondar(valor / dias), dias, ate, quando, entraDinheiro: !!proxima,
    livre: p.hoje.livre, entradas, saidas: contas, totalEntradas: soma(entradas), totalSaidas: soma(contas), previsao: f,
  };
}

/**
 * O dia mais apertado de cada mês, para o "À frente". Parte do mesmo `possoGastar` da
 * Carteira: o pior destes dias é sempre o número de lá. Um mês que a conta só alcança em
 * parte fica de fora, a não ser que o pior dia esteja nele.
 * [{ ano, mes, dias, aperto, entra }]: `entra` é o próximo dia com dinheiro entrando.
 */
export function apertoPorMes(g) {
  const { dias } = g.previsao, meses = [];
  for (const d of dias) {
    if (!d.considerado && meses.length) continue;
    const a = d.data.getFullYear(), m = d.data.getMonth(), ultimo = meses.at(-1);
    if (ultimo?.ano === a && ultimo.mes === m) ultimo.dias.push(d); else meses.push({ ano: a, mes: m, dias: [d] });
  }
  return meses.filter((x, i) => i === 0 || x.dias.length === diasNoMes(x.ano, x.mes) || x.dias.some((d) => +d.data === +g.quando)).map((x) => {
    const aperto = x.dias.reduce((a, d) => (d.saldo < a.saldo ? d : a));
    return { ...x, aperto, entra: dias.find((d) => d.data > aperto.data && d.entradas.length)?.data || null };
  });
}

/**
 * Quanto custa um mês da pessoa: a média do que ela pagou nos 3 últimos meses ou o que está
 * lançado neste mês (com a reserva pessoal), o que for maior. Sem nenhum dos dois, a média
 * dos próximos. `de` diz qual foi a base, para a tela mostrar.
 */
export function custoDoMes(dados, hoje = new Date()) {
  const soma = (itens) => itens.reduce((s, l) => s + paraNumero(l.valor), 0);
  const passados = [1, 2, 3].map((k) => {
    const r = new Date(hoje.getFullYear(), hoje.getMonth() - k, 1);
    return soma(lancamentosDoMes(dados.lancamentos || [], r.getFullYear(), r.getMonth()).filter((l) => contaComoDespesa(l) && estaPagoNoMes(l, r.getFullYear(), r.getMonth())));
  }).filter((v) => v > 0.005);
  const media = (xs) => (xs.length ? arredondar(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const mediaPaga = media(passados);
  const deste = arredondar(soma(lancamentosDoMes(dados.lancamentos || [], hoje.getFullYear(), hoje.getMonth()).filter(contaComoDespesa)) + paraNumero(dados.reservaPessoal?.valor));
  if (deste > mediaPaga + 0.005) return { valor: deste, meses: 1, previsto: false, de: 'mes' };
  if (passados.length) return { valor: mediaPaga, meses: passados.length, previsto: false, de: 'pagos' };
  const frente = projecaoMensal(dados, hoje, { meses: 4 }).meses.slice(1).map((m) => m.saidasContas + m.reservaMes).filter((v) => v > 0.005);
  return { valor: media(frente), meses: frente.length, previsto: true, de: 'frente' };
}

/** "Sem renda, você aguenta 3,2 meses": todo o dinheiro nas contas dividido pelo custo de um mês. */
export function folegoEmMeses(dados, hoje = new Date()) {
  const s = saldosDeHoje(dados.contas || [], dados.lancamentos || []);
  const custo = custoDoMes(dados, hoje);
  if (!(custo.valor > 0.005)) return null;
  const de = (v) => Math.max(0, Math.floor((v / custo.valor) * 10) / 10);
  return { meses: de(s.total), guardado: s.guardado, mesesGuardado: de(s.guardado), total: s.total, custo };
}

/** A compra nova deixa algum mês (ou o que sobraria nele) no vermelho? Devolve o primeiro, ou null. */
export function mesQueQuebra(dados, docs, hoje = new Date()) {
  const ultimo = docs.map((d) => lerDataBR(d.vencimento || d.vencimentoOriginal)).filter(Boolean).sort((a, b) => b - a)[0] || hoje;
  const meses = Math.min(36, Math.max(12, (ultimo.getFullYear() - hoje.getFullYear()) * 12 + ultimo.getMonth() - hoje.getMonth() + 1));
  const antes = projecaoMensal(dados, hoje, { meses }).meses;
  const depois = projecaoMensal({ ...dados, lancamentos: [...dados.lancamentos, ...docs] }, hoje, { meses }).meses;
  for (let i = 0; i < depois.length; i++) {
    if (depois[i].considerado && antes[i].fim >= -0.005 && depois[i].fim < -0.005) return { ano: depois[i].ano, mes: depois[i].mes, falta: -depois[i].fim, sobrava: antes[i].fim };
  }
  return null;
}
