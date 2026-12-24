// O assistente do norte: entende pedidos em português, faz as contas com os
// mesmos motores das telas e responde no tom escolhido. Tudo aqui roda no
// aparelho, sem DOM e sem gravar nada (o lançamento volta como rascunho para a
// pessoa confirmar).
import { extratoDoMes } from './extrato.js';
import { previstasDoMes } from './recebimentos.js';
import { porCategoria, habitos, habitoDe } from './analise.js';
import { projecaoMensal } from './projecao.js';
import { contasPorBanco, ehCofrinho } from './contas.js';
import { faturaDoMes, faturaAtual, faturaDaCompra, ultimaForma, FORMAS } from './cartoes.js';
import { lerDataBR, dataBR, nomeMes, diasNoMes } from './datas.js';
import { formatarMoeda, paraNumero } from './dinheiro.js';
import { sugerirCategoria } from './categorizar.js';
import { separarObservacao } from './observacao.js';
import { corrigirNomes } from './vocabulario.js';
import { BANCOS } from '../dados/bancos.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { falar, conversar } from './frases.js';
import { lerConversa } from './conversa.js';
import { consultar, cuidado, emTrabalho, mesDaPergunta } from './consultas.js';
import { lerPeriodoLongo } from './periodos.js';

export const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const centavos = (n) => Math.round(n * 100) / 100;
export const dinheiro = (n) => formatarMoeda(n);
const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const mais = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const curta = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const RE_MES = `(${MESES.join('|')})`;

// ---------- Período ----------

const mesInteiro = (ano, mes, nome) => ({ de: new Date(ano, mes, 1), ate: new Date(ano, mes, diasNoMes(ano, mes)), nome, tipo: 'mes' });
/** Mês sem ano: o deste ano, ou o do ano passado se ainda não chegou. */
const anoDoMes = (mes, hoje, futuro) => (mes > hoje.getMonth() && !futuro ? hoje.getFullYear() - 1 : hoje.getFullYear());
const nomeDe = (ano, mes, hoje) => `${nomeMes(mes)}${ano !== hoje.getFullYear() ? ` de ${ano}` : ''}`;

/** O período citado no texto (já sem acento), ou null. */
export function lerPeriodo(t, hoje = new Date()) {
  const h = dia(hoje);
  const a = h.getFullYear(), m = h.getMonth();
  const futuro = /\b(vou|vai|vao|proximo|que vem)\b/.test(t);
  const um = (d, nome) => ({ de: d, ate: d, nome, tipo: 'dias' });
  const faixa = (de, ate, nome) => ({ de, ate, nome: nome || `de ${curta(de)} a ${curta(ate)}`, tipo: 'dias' });
  const longo = lerPeriodoLongo(t, hoje);
  if (longo) return longo;
  let x;
  if (/\banteontem\b/.test(t)) return um(mais(h, -2), 'anteontem');
  if (/\bontem\b/.test(t)) return um(mais(h, -1), 'ontem');
  if (/\bamanha\b/.test(t)) return um(mais(h, 1), 'amanhã');
  const segunda = mais(h, -((h.getDay() + 6) % 7));
  if (/semana passada|ultima semana/.test(t)) return faixa(mais(segunda, -7), mais(segunda, -1), 'na semana passada');
  if (/(esta|essa|nesta|nessa|na|da) semana\b/.test(t)) return faixa(segunda, h, 'nesta semana');
  if ((x = t.match(/ultim[oa]s (\d+) (dias?|semanas?|mes(es)?)/))) {
    const n = Number(x[1]);
    const de = x[2].startsWith('dia') ? mais(h, 1 - n) : x[2].startsWith('semana') ? mais(h, 1 - 7 * n) : new Date(a, m - n, h.getDate() + 1);
    return faixa(de, h, `nos últimos ${n} ${x[2].replace('mes', 'mês').replace('mêses', 'meses')}`);
  }
  if ((x = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:a|ate|e)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))) {
    const ano = (v, mes) => (v ? (v.length === 2 ? 2000 + Number(v) : Number(v)) : anoDoMes(mes, h, futuro));
    const de = new Date(ano(x[3], x[2] - 1), x[2] - 1, Number(x[1]));
    const ate = new Date(ano(x[6], x[5] - 1), x[5] - 1, Number(x[4]));
    if (de > ate) de.setFullYear(de.getFullYear() - 1);
    return faixa(de, ate);
  }
  if ((x = t.match(new RegExp(`(?:de|do dia|entre(?: os dias| o dia)?) (\\d{1,2}) (?:a|ate|e)(?: o)?(?: dia)? (\\d{1,2})(?: de ${RE_MES})?`)))) {
    const mes = x[3] ? MESES.indexOf(x[3]) : m;
    const ano = x[3] ? anoDoMes(mes, h, futuro) : a;
    return faixa(new Date(ano, mes, Number(x[1])), new Date(ano, mes, Number(x[2])));
  }
  if ((x = t.match(new RegExp(`(?:de|entre|desde) ${RE_MES} (?:a|ate|e) ${RE_MES}(?: de (\\d{4}))?`)))) {
    const i = MESES.indexOf(x[1]), f = MESES.indexOf(x[2]);
    const anoF = x[3] ? Number(x[3]) : anoDoMes(f, h, futuro);
    const anoI = i > f ? anoF - 1 : anoF;
    return { de: new Date(anoI, i, 1), ate: new Date(anoF, f, diasNoMes(anoF, f)), nome: `de ${nomeDe(anoI, i, h)} a ${nomeDe(anoF, f, h)}`, tipo: 'mes' };
  }
  if ((x = t.match(new RegExp(`desde ${RE_MES}(?: de (\\d{4}))?`)))) {
    const i = MESES.indexOf(x[1]);
    const ano = x[2] ? Number(x[2]) : anoDoMes(i, h, false);
    return faixa(new Date(ano, i, 1), h, `desde ${nomeDe(ano, i, h)}`);
  }
  if ((x = t.match(new RegExp(`(?:dia )?(\\d{1,2}) de ${RE_MES}(?: de (\\d{4}))?`)))) {
    const mes = MESES.indexOf(x[2]);
    const d = new Date(x[3] ? Number(x[3]) : anoDoMes(mes, h, futuro), mes, Number(x[1]));
    return um(d, `em ${curta(d)}`);
  }
  if ((x = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/))) {
    const d = new Date(x[3] ? Number(x[3]) : anoDoMes(x[2] - 1, h, futuro), x[2] - 1, Number(x[1]));
    return um(d, `em ${curta(d)}`);
  }
  if ((x = t.match(/\bdia (\d{1,2})\b/))) {
    const n = Number(x[1]);
    const d = new Date(a, n > h.getDate() && !futuro ? m - 1 : n < h.getDate() && /\bvai (cair|entrar|vencer|sair)\b/.test(t) ? m + 1 : m, n);
    return um(d, `no dia ${curta(d)}`);
  }
  if (/\bhoje\b/.test(t) && !/ate hoje/.test(t)) return um(h, 'hoje');
  if (/mes passado|ultimo mes|mes anterior/.test(t)) { const d = new Date(a, m - 1, 1); return mesInteiro(d.getFullYear(), d.getMonth(), 'no mês passado'); }
  if (/mes que vem|proximo mes/.test(t)) { const d = new Date(a, m + 1, 1); return mesInteiro(d.getFullYear(), d.getMonth(), 'no mês que vem'); }
  if ((x = t.match(new RegExp(`\\b${RE_MES}(?: de (\\d{4}))?\\b`)))) {
    const mes = MESES.indexOf(x[1]);
    // em dezembro, "janeiro" é o que vem, a não ser que a frase fale do que já foi
    const logo = (mes - m + 12) % 12 <= 2 && !/\b(gastei|gastou|foi|foram|fui|recebi|entrou|entraram|paguei|saiu|comprei|ganhei|passado|sobrou|torrei)\b/.test(t);
    const ano = x[2] ? Number(x[2]) : logo ? a + (mes < m ? 1 : 0) : anoDoMes(mes, h, futuro);
    return mesInteiro(ano, mes, `em ${nomeDe(ano, mes, h)}`);
  }
  if (/(este|esse|neste|nesse|no) mes\b|mes atual/.test(t)) return mesInteiro(a, m, 'neste mês');
  if (/ano passado/.test(t)) return { de: new Date(a - 1, 0, 1), ate: new Date(a - 1, 11, 31), nome: 'no ano passado', tipo: 'mes' };
  if (/(este|esse|neste|nesse|no) ano\b/.test(t)) return { de: new Date(a, 0, 1), ate: new Date(a, 11, 31), nome: 'neste ano', tipo: 'mes' };
  if ((x = t.match(/\b(?:em|de) (20\d{2})\b/))) return { de: new Date(+x[1], 0, 1), ate: new Date(+x[1], 11, 31), nome: `em ${x[1]}`, tipo: 'mes' };
  return null;
}

// ---------- O que entrou e saiu ----------

/**
 * Saídas e entradas entre `de` e `ate`, sem transferências próprias nem
 * ajustes. Mês inteiro segue o vencimento, como na Análise; em dias soltos, a
 * compra no crédito à vista conta no dia em que foi feita.
 */
export function movimentos(dados, { de, ate }, hoje = new Date()) {
  const curto = (ate - de) / 864e5 < 27;
  const saidas = [], entradas = [], vistos = new Set();
  const mesHoje = hoje.getFullYear() * 12 + hoje.getMonth();
  const fim = ate.getFullYear() * 12 + ate.getMonth() + (curto ? 2 : 0);
  for (let k = de.getFullYear() * 12 + de.getMonth(), n = 0; k <= fim && n < 60; k++, n++) {
    const ano = Math.floor(k / 12), mes = k % 12;
    const e = extratoDoMes(dados.lancamentos, ano, mes, hoje, k < mesHoje ? [] : previstasDoMes(dados, ano, mes));
    for (const [lado, lista] of [[e.saidas, saidas], [e.entradas, entradas]]) {
      for (const l of [...lado.pendentes, ...lado.feitos]) {
        if (l.isAjuste || l._transferencia) continue;
        const compra = curto && l.forma === 'credito' && !(l.totalParcelas > 1) && !l.isRecorrente ? lerDataBR(l.dataLancamento) : null;
        const quando = compra || l._data;
        const chave = `${l.id}|${l._data?.getTime()}`;
        if (!quando || quando < de || quando > ate || vistos.has(chave)) continue;
        vistos.add(chave);
        lista.push({ ...l, _quando: quando });
      }
    }
  }
  return { saidas, entradas };
}

const soma = (l) => centavos(l.reduce((s, x) => s + x._valor, 0));

/** Totais do período: o que já foi até hoje e o que ainda está por vir. */
export function totais(dados, periodo, hoje = new Date(), filtro = null) {
  const m = movimentos(dados, periodo, hoje);
  const corte = dia(hoje);
  const passa = (l) => !filtro || filtro.passa(l);
  const saidas = m.saidas.filter(passa), entradas = m.entradas.filter(passa);
  const jaSaiu = saidas.filter((l) => l._quando <= corte), aSair = saidas.filter((l) => l._quando > corte);
  const jaEntrou = entradas.filter((l) => l._quando <= corte), aEntrar = entradas.filter((l) => l._quando > corte);
  return { saidas, entradas, jaSaiu, aSair, jaEntrou, aEntrar, gasto: soma(jaSaiu), vaiSair: soma(aSair), entrou: soma(jaEntrou), vaiEntrar: soma(aEntrar) };
}

/** O período anterior de mesmo tamanho (e, no mês corrente, até o mesmo dia). */
function anterior(periodo, hoje) {
  const h = dia(hoje);
  const emCurso = periodo.de <= h && periodo.ate >= h;
  const ate = emCurso ? h : periodo.ate;
  if (periodo.tipo === 'mes') {
    const meses = (periodo.ate.getFullYear() - periodo.de.getFullYear()) * 12 + periodo.ate.getMonth() - periodo.de.getMonth() + 1;
    const volta = (d) => new Date(d.getFullYear(), d.getMonth() - meses, Math.min(d.getDate(), diasNoMes(d.getFullYear(), d.getMonth() - meses)));
    const fimCheio = new Date(periodo.ate.getFullYear(), periodo.ate.getMonth() - meses + 1, 0);
    return { de: volta(periodo.de), ate: emCurso ? volta(ate) : fimCheio, tipo: 'mes' };
  }
  const n = Math.round((periodo.ate - periodo.de) / 864e5) + 1;
  return { de: mais(periodo.de, -n), ate: mais(ate, -n), tipo: 'dias' };
}

/** Quanto o gasto mudou contra o período anterior (0,2 = 20% a mais); null sem base. */
export function comparar(dados, periodo, hoje, filtro) {
  if (periodo.de > dia(hoje)) return null;
  const antes = totais(dados, anterior(periodo, hoje), hoje, filtro).gasto;
  const agora = totais(dados, periodo, hoje, filtro).gasto;
  return antes > 0.005 ? { antes, agora, v: (agora - antes) / antes, custo: emTrabalho(dados, agora - antes, hoje) } : null;
}

// ---------- Filtro ("com mercado", "no Itaú") ----------

const APELIDOS = { delivery: /delivery|ifood|i-food|lanche|rappi/, combustivel: /gasolina|combustivel|etanol|alcool|diesel|abastec\w*/, aplicativo: /\buber\b|\b99\b|aplicativo/, mercado: /\bmercado\b(?! pago)|supermercado/, assinaturas: /assinatura/ };
const NOME_HABITO = { delivery: 'delivery e lanches', combustivel: 'combustível', aplicativo: 'carro por aplicativo', mercado: 'mercado', assinaturas: 'assinaturas' };

export function lerFiltro(t, dados) {
  t = t.replace(/\bcomidas?\b/, 'alimentacao').replace(/\bremedios?\b/, 'saude').replace(/\b(roupas?|sapatos?|tenis)\b/, (x) => (listaDeCategorias(dados).some((c) => semAcento(c.nome) === 'vestuario') ? 'vestuario' : x));
  for (const [id, re] of Object.entries(APELIDOS)) if (re.test(t)) return { nome: NOME_HABITO[id], dito: t.match(re)[0], passa: (l) => habitoDe(l)?.id === id };
  const cats = listaDeCategorias(dados);
  for (const c of cats) for (const s of c.subcategorias || []) {
    const n = semAcento(s);
    if (n.length > 3 && t.includes(n)) return { nome: s.toLowerCase(), passa: (l) => semAcento(l.subcategoria) === n || (!l.subcategoria && semAcento(l.descricao).includes(n)) };
  }
  for (const c of cats) {
    const n = semAcento(c.nome);
    if (n !== 'outros' && t.includes(n)) return { nome: c.nome.toLowerCase(), passa: (l) => semAcento(l.categoria) === n };
  }
  const banco = lerBanco(t, dados);
  if (banco) return { nome: banco.nome, onde: true, passa: (l) => banco.ids.includes(l.contaId || 'c_padrao') };
  const pago = !/fatura|limite/.test(t) && t.match(/\b(?:no|em|via|por|pelo|com|de|cartao de) (pix|debito|credito|dinheiro vivo|especie)\b/);
  if (pago) { const id = { pix: 'pix', debito: 'debito', credito: 'credito' }[pago[1]] || 'dinheiro'; return { nome: { pix: 'Pix', debito: 'débito', credito: 'cartão de crédito', dinheiro: 'dinheiro vivo' }[id], onde: true, dito: pago[1], passa: (l) => l.forma === id }; }
  const vale = t.match(/\bvale[ -]?(refeicao|alimentacao|transporte|combustivel)\b/);
  if (vale) return { nome: `vale-${vale[1].replace('cao', 'ção')}`, passa: (l) => { const x = semAcento(`${l.descricao} ${l.subcategoria}`); return x.includes('vale') && x.includes(vale[1]); } };
  t = t.replace(/\b(com|no|na|em|de) (?:o|a|os|as|meu|minha|meus|minhas) /g, '$1 ');
  const x = t.match(/\b(?:com|no|na|em|de) ([a-z0-9][a-z0-9&'.-]{2,})/g) || [];
  for (const trecho of x) {
    const termo = trecho.split(' ')[1];
    if (NAO_E_TERMO.test(termo)) continue;
    return { nome: `“${termo}”`, passa: (l) => semAcento(`${l.descricao} ${l.categoria} ${l.subcategoria}`).includes(termo) };
  }
  return null;
}
const NAO_E_TERMO = new RegExp(`^(${MESES.join('|')}|bimestre|trimestre|quadrimestre|semestre|quinzena|(?:primeir|segund|terceir|quart|quint|sext)[oa]|fim|final|media|comparacao|relacao|anterior|retrasad[oa]|dinheiro|mes|meses|semana|ano|dia|dias|hoje|ontem|anteontem|total|geral|conta|casa|que|tudo|ultim[oa]s?|passad[oa]|esse|este|essa|esta|\\d+|quanto|meu|minha|resumo|compras?|gastos?|dinheiro|credito|debito|pix)$`);

/** O banco ou a conta citada: { nome, ids }. */
function lerBanco(t, dados) {
  for (const [id, b] of Object.entries(BANCOS)) {
    if (b.icone) continue;
    if (new RegExp(`\\b${semAcento(b.nome)}\\b`).test(t)) {
      const ids = dados.contas.filter((c) => c.banco === id).map((c) => c.id);
      if (ids.length) return { nome: b.nome, ids, banco: id };
    }
  }
  for (const c of dados.contas) {
    const n = semAcento(c.nome);
    if (n.length > 2 && new RegExp(`\\b(na|no|da|do|conta|cofrinho) ${n.replace(/[^a-z0-9 ]/g, '')}\\b`).test(t)) return { nome: c.nome, ids: [c.id] };
  }
  return null;
}

// ---------- Tom ----------

export { TONS, falar, frasesDoTom } from './frases.js';

/** Elogio ou puxão de orelha, conforme a comparação. */
export function reacao(tom, c) {
  if (!c) return '';
  if (c.v <= -0.1) return falar(tom, 'elogio', Math.round(-c.v * 100));
  if (c.v >= 0.15) return falar(tom, 'alerta', Math.round(c.v * 100)) + (tom === 'sincerao' && c.custo ? ` A diferença custou ${c.custo} seu${/dias|horas/.test(c.custo) ? 's' : ''}.` : '');
  return '';
}

// ---------- Respostas ----------

const listaTop = (itens, n = 4) => [...itens].sort((a, b) => b._valor - a._valor).slice(0, n)
  .map((l) => `• ${l.descricao}: ${dinheiro(l._valor)} (${curta(l._quando)})`);
const topCats = (itens, n = 4) => porCategoria(itens).slice(0, n).map((g) => `• ${g.nome}: ${dinheiro(g.valor)} (${Math.round(g.parte * 100)}%)`);
const juntar = (...p) => p.filter(Boolean).join('\n');
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const vezes = (n) => `${n} ${n === 1 ? 'lançamento' : 'lançamentos'}`;

function respostaGastos(dados, periodo, filtro, hoje, tom) {
  const t = totais(dados, periodo, hoje, filtro);
  const sobre = filtro ? (filtro.onde ? ` pelo ${filtro.nome}` : ` com ${filtro.nome}`) : '';
  if (!t.saidas.length) return juntar(`Nenhum gasto${sobre} ${periodo.nome}.`, filtro || periodo.de > hoje || periodo.tipo === 'dias' ? '' : falar(tom, 'nada'));
  const soFuturo = !t.jaSaiu.length;
  return juntar(
    soFuturo ? `${maiuscula(periodo.nome)} há ${dinheiro(t.vaiSair)} previstos${sobre}.`
      : `${maiuscula(periodo.nome)} você gastou ${dinheiro(t.gasto)}${sobre}, em ${vezes(t.jaSaiu.length)}.`,
    !soFuturo && t.vaiSair > 0 ? `Ainda vão sair ${dinheiro(t.vaiSair)} nesse período.` : '',
    '', ...(filtro || t.saidas.length < 4 ? listaTop(t.saidas) : topCats(t.saidas)), ' ',
    reacao(tom, comparar(dados, periodo, hoje, filtro)),
  ).trim();
}

function respostaEntradas(dados, periodo, filtro, hoje) {
  const t = totais(dados, periodo, hoje, filtro);
  if (!t.entradas.length) return `Nenhuma entrada registrada ${periodo.nome}.`;
  return juntar(
    t.jaEntrou.length ? `${maiuscula(periodo.nome)} entraram ${dinheiro(t.entrou)}.` : `${maiuscula(periodo.nome)} há ${dinheiro(t.vaiEntrar)} para entrar.`,
    t.jaEntrou.length && t.vaiEntrar > 0 ? `Ainda devem entrar ${dinheiro(t.vaiEntrar)}.` : '',
    '', ...listaTop(t.entradas),
  );
}

function respostaResumo(dados, periodo, hoje, tom) {
  const t = totais(dados, periodo, hoje);
  if (!t.saidas.length && !t.entradas.length) return `Não há nada registrado ${periodo.nome}.`;
  const sobra = centavos(t.entrou - t.gasto);
  return juntar(
    `Resumo ${periodo.nome}:`,
    `• Entrou: ${dinheiro(t.entrou)}${t.vaiEntrar > 0 ? ` (mais ${dinheiro(t.vaiEntrar)} a caminho)` : ''}`,
    `• Saiu: ${dinheiro(t.gasto)}${t.vaiSair > 0 ? ` (mais ${dinheiro(t.vaiSair)} a pagar)` : ''}`,
    `• ${sobra >= 0 ? 'Sobrou' : 'Faltou'}: ${dinheiro(Math.abs(sobra))}`,
    t.saidas.length ? '\nOnde mais foi:' : '', ...topCats(t.saidas, 3), ' ',
    reacao(tom, comparar(dados, periodo, hoje)),
  ).trim();
}

export function dicas(dados, hoje = new Date(), tom = 'acolhedor') {
  const h = dia(hoje);
  const periodo = mesInteiro(h.getFullYear(), h.getMonth(), 'neste mês');
  const t = totais(dados, periodo, hoje);
  const lista = [];
  const atrasadas = t.saidas.filter((l) => !l._pago && l._data < h);
  if (atrasadas.length) lista.push(`Pague primeiro o que está atrasado: ${vezes(atrasadas.length)}, ${dinheiro(soma(atrasadas))}. Atraso vira juros.`);
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  if (p.podeGastar < -0.005) lista.push(`${maiuscula(nomeMes(p.mesMaisApertado.mes))} não fecha (${dinheiro(p.podeGastar)}). Segure compras que podem esperar.`);
  const todos = [...t.jaSaiu, ...t.aSair];
  const total = soma(todos);
  for (const x of habitos(todos).filter((x) => ['delivery', 'aplicativo', 'assinaturas'].includes(x.id)).slice(0, 2)) {
    lista.push(`${x.nome}: ${dinheiro(x.valor)} neste mês. Cortando 30%, sobram ${dinheiro(x.valor * 0.3)} por mês, ${dinheiro(x.valor * 0.3 * 12)} no ano.`);
  }
  const [maior] = porCategoria(todos);
  if (maior && maior.parte > 0.3) lista.push(`${maior.nome} leva ${Math.round(maior.parte * 100)}% dos seus gastos (${dinheiro(maior.valor)}). Um teto para essa categoria ajuda.`);
  const parcelas = todos.filter((l) => l.totalParcelas > 1);
  if (total > 0 && soma(parcelas) / total > 0.25) lista.push('As parcelas passam de um quarto do mês. Evite parcelar coisas novas até algumas terminarem.');
  if (p.podeGastar > 0.005) lista.push(`Você tem folga de ${dinheiro(p.podeGastar)}. Separar uma parte assim que o salário cai é o jeito mais fácil de guardar.`);
  if (!lista.length) lista.push('Anote tudo por um mês inteiro. Com o quadro completo, eu acho onde dá para economizar.');
  return juntar(reacao(tom, comparar(dados, periodo, hoje)), ...lista.slice(0, 4).map((d) => `• ${d}`));
}

function respostaSaldo(dados, hoje, banco) {
  const p = projecaoMensal(dados, hoje, { meses: 1 });
  const grupos = contasPorBanco(dados.contas, p.hoje.saldos).filter((g) => !banco || g.banco === banco);
  const nome = (g) => BANCOS[g.banco]?.nome || 'Outras contas';
  return juntar(
    banco ? `No ${nome(grupos[0] || { banco })} você tem ${dinheiro(grupos[0]?.total || 0)}.` : `Você tem ${dinheiro(p.hoje.total)} hoje.`,
    ...(banco ? [] : grupos.map((g) => `• ${nome(g)}: ${dinheiro(g.total)}`)),
    !banco && p.hoje.guardado > 0.005 ? `Desse total, ${dinheiro(p.hoje.guardado)} estão em cofrinhos.` : '',
  );
}

function respostaPodeGastar(dados, hoje, tom) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  if (p.podeGastar >= 0.005) return juntar(`Dá para gastar até ${dinheiro(p.podeGastar)} sem deixar nenhum mês no vermelho.`, falar(tom, 'folga'));
  return juntar(`Agora não há folga: ${nomeMes(p.mesMaisApertado.mes)} fecha em ${dinheiro(p.podeGastar)}.`, falar(tom, 'negativo'));
}

function respostaFaturas(dados, hoje) {
  const cartoes = (dados.cartoes || []).filter((c) => c.tipo === 'credito');
  if (!cartoes.length) return 'Você ainda não cadastrou cartão de crédito. Dá para cadastrar em Mais, Cartões.';
  return juntar(...cartoes.map((c) => {
    const ref = faturaAtual(c, hoje);
    const ant = new Date(ref.ano, ref.mes - 1, 1);
    const a = faturaDoMes(dados.lancamentos, c, ant.getFullYear(), ant.getMonth(), hoje);
    const f = a.aberto > 0 ? a : faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes, hoje);
    const banco = BANCOS[dados.contas.find((x) => x.id === c.contaId)?.banco]?.nome || 'Cartão';
    return `• ${banco}${c.apelido ? ` (${c.apelido})` : ''} final ${c.final}: ${dinheiro(f.aberto)}, vence ${curta(f.vencimento)}`;
  }));
}

export const SUGESTOES = ['Quanto sobra do meu salário?', 'O que vence esta semana?', 'Resumo do mês', 'Quanto posso gastar?', 'Como ficam os próximos meses?', 'Onde estou gastando mais?', 'Quanto devo em parcelas?', 'Gastei 25 no mercado'];
const AJUDA = 'Eu respondo sobre o seu dinheiro de hoje e dos próximos meses, e anoto lançamentos.\nExemplos: “quanto sobra no vale de janeiro?”, “posso comprar um celular de 1.200 em 10 vezes?”, “o que vence esta semana?”, “quanto gastei com mercado em outubro?”, “como apago um lançamento?”, “gastei 40 de uber ontem no Itaú”.';

// ---------- Novo lançamento ----------

const RE_VALOR = /(?:r\$ ?)?\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)( ?mil\b)?(?: ?(?:reais|real|conto[s]?|pila[s]?))?/g;
const VERBO_SAIDA = /\b(gastei|paguei|comprei|torrei|gasto de|despesa de)\b/;
const VERBO_ENTRADA = /\b(recebi|ganhei|entrou|entrada de|caiu)\b/;
const VERBO_LANCA = /^\s*(?:por favor )?(lanca|lancar|anota|anotar|registra|registrar|adiciona|adicionar|coloca|colocar|bota|botar|cria|criar|novo)\b/;

/** Tira do texto o que é data, parcela ou número que não é o valor. */
const semDatas = (t) => t.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ').replace(/\bdia \d{1,2}\b/g, ' ')
  .replace(new RegExp(`\\b\\d{1,2} de ${RE_MES}`, 'g'), ' ').replace(/\b\d+ ?(x\b|vezes|parcelas)/g, ' ').replace(/\b99\b(?= |$)(?=.*\d)/g, ' ');

export function lerValor(t) {
  const limpo = semDatas(t);
  for (const x of limpo.matchAll(RE_VALOR)) {
    let n = x[1];
    n = n.includes(',') ? Number(n.replace(/\./g, '').replace(',', '.')) : /\.\d{3}$/.test(n) ? Number(n.replace(/\./g, '')) : Number(n);
    if (x[2]) n *= 1000;
    if (n > 0) return { valor: centavos(n), trecho: x[0] };
  }
  return null;
}

/**
 * Descrição: o que sobra do pedido sem verbo, valor, data, conta e forma de
 * pagamento (cada um tem o seu campo). "combustível 25 reais com a conta do
 * Mercado Pago no débito" → "Combustível". O que veio antes e depois do valor
 * se junta: "combustível 25 reais festa Artefacto" → "Combustível - Festa Artefacto".
 */
function descricaoDe(original, trechoValor, contas = [], categorias = []) {
  let t = ` ${original} `.replace(/[?!;]/g, ' ').replace(/[,.](?!\d)/g, ' ');
  const L = '(?<![\\p{L}\\p{N}])', R = '(?![\\p{L}\\p{N}])';
  const p = (s) => new RegExp(`${L}(?:${s})${R}`, 'giu');
  const tira = (re, por = ' ') => { t = t.replace(re, por); };
  if (trechoValor) { const i = semAcento(t).indexOf(trechoValor); if (i >= 0) t = `${t.slice(0, i)} | ${t.slice(i + trechoValor.length)}`; }

  // conta e forma viram "|", para depois levar junto as palavrinhas em volta
  const PREP = '(?:com|no|na|num|numa|pelo|pela|do|da|de|em|usando|via)';
  const DA = '(?:(?:a|o|minha|meu) )?';
  const ALVO = `${DA}(?:(?:conta|cart[ãa]o|banco)(?: corrente| poupan[çc]a)?(?: de (?:cr[ée]dito|d[ée]bito))?(?: (?:do|da|no|na|de))? )?`;
  const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const AMBIGUOS = /^(caixa|original|next|inter|neon|pan|carteira|outros?)$/i; // também são palavras comuns
  const nomes = [...new Set([...Object.values(BANCOS).filter((b) => !b.icone).map((b) => b.nome), 'C6', 'BTG Pactual', ...contas.map((c) => c.nome)])]
    .filter((n) => n && n.length > 1).sort((x, y) => y.length - x.length);
  for (const n of nomes) {
    const exige = AMBIGUOS.test(n) || !Object.values(BANCOS).some((b) => b.nome === n);
    tira(p(`${exige ? `(?:${PREP} ${ALVO}|(?:conta|cart[ãa]o|banco) )` : `(?:${PREP} )?${ALVO}`}${escapa(n)}`), ' | ');
  }
  tira(p(`(?:${PREP} )?${DA}(?:(?:cart[ãa]o|fun[çc][ãa]o|forma)(?: de)? )?(?:pix|d[ée]bito|cr[ée]dito)(?: autom[áa]tico)?`), ' | ');
  tira(p(`(?:${PREP}) ${DA}(?:dinheiro|cart[ãa]o)`), ' | ');
  tira(p('(?:a |na )?forma de pagamento(?: foi| era| [ée])?(?: (?:em )?dinheiro)?'), ' | ');
  tira(p(`(?:na |a )?categoria(?: de)? [\\p{L}]+`), ' | ');
  tira(p('(?:no )?valor(?: de)?'), ' | ');

  tira(p('por favor|(?:na |a |com a )?descri[çc][ãa]o'), ' | ');
  tira(p('(?:ainda )?n[ãa]o (?:paguei|recebi|(?:foi|est[áa]|t[áa]) pag[oa])|j[áa] (?:paguei|recebi|(?:foi |est[áa] |t[áa] )?pag[oa])|vou pagar|vou receber|(?:conta )?a (?:pagar|receber)|pendente|em aberto'), ' | ');
  tira(p('(?:eu )?(?:gastei|paguei|comprei|torrei|recebi|ganhei|entrou|caiu)'), ' | ');
  tira(new RegExp(`${L}(?:(?:que|com|o|a|e) )*venc(?:e|endo|imento)(?: (?:[ée]|no|para|pro|em|todo))*(?= (?:dia \\d|\\d|hoje|amanh[ãa]))`, 'giu'), ' | ');
  tira(p(`(?:no |em )?(?:dia )?\\d{1,2} de (?:${MESES.join('|').replace('marco', 'mar[çc]o')})(?: de \\d{4})?`), ' | ');
  tira(p('hoje|ontem|anteontem|amanh[ãa]|reais|real|contos?|pilas?|r\\$'), ' | ');
  tira(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' | ');
  tira(p('(?:no )?dia \\d{1,2}|(?:parcelad[oa] )?(?:em )?\\d+ ?(?:x|vezes|parcelas)|parcelad[oa]|(?:todo|por|ao) m[êe]s|mensal|fix[oa]'), ' | ');
  tira(p('(?:eu )?(?:vou|vai|terei|quero|preciso|tenho que|queria|pode)(?: ter| pagar| receber| lan[çc]ar| anotar| adicionar| colocar| registrar| incluir)*(?: com)?(?: (?:um|uma))?(?: mais)?(?: (?:um|uma))?(?: nov[oa])?(?: (?:gasto|despesa|conta|entrada|receita))?(?: nov[oa])?'), ' | ');

  // "com a conta |", "| que foi", "por |": sobras coladas no que saiu
  const SOBRA = '(?:com|no|na|em|de|do|da|por|para|pro|pra|pelo|pela|a|o|e|que|foi|era|[ée]|sendo|usando|via|minha|meu|conta|cart[ãa]o|banco|pagamento|pago)';
  const antes = new RegExp(`(?:${L}${SOBRA}${R} *)+(?=\\||$)`, 'giu');
  const depois = new RegExp(`(\\||^)(?: *${L}(?:que|foi|era|[ée]|sendo|e)${R})+`, 'giu');
  for (let i = 0; i < 3; i++) t = t.replace(/\s+/g, ' ').trim().replace(antes, '').replace(depois, '$1');

  // "anota aí uma despesa de…", "eu fui no…": abertura do pedido, não do gasto
  const abre = new RegExp(`^(?:(?:eu|ent[ãa]o|a[ií]|fui|quero|lan[çc](?:a|ar|e)|anot(?:a|ar|e)|registr(?:a|ar|e)|adicion(?:a|ar|e)|colo(?:ca|car|que)|bot(?:a|ar|e)|p[õo]e|cri(?:a|ar|e)|um|uma|nov[oa](?= (?:gasto|despesa|entrada|receita|lan[çc]amento))|gasto|despesa|entrada|receita|lan[çc]amento)${R}\\s*)+`, 'iu');
  const LIGA = /^(?:de|da|do|das|dos|no|na|nos|nas|em|com|para|pro|pra|por|e)\s+/iu;
  const partes = [];
  for (const bruta of t.split('|')) {
    let x = bruta.trim().replace(abre, '').replace(/^(?:[oa]s?|que)\s+/iu, '');
    if (!partes.length) for (let i = 0; i < 3; i++) x = x.replace(LIGA, '').replace(/^[oa]s?\s+/iu, '').replace(abre, '');
    for (let i = 0; i < 3; i++) x = x.replace(/(?:^|\s+)(?:de|da|do|no|na|em|com|para|pro|pra|por|o|a|e)$/iu, '');
    x = x.trim();
    if (!x || partes.some((y) => semAcento(y) === semAcento(x))) continue;
    // "almoço | no shopping" continua a frase; "combustível | festa" é outro assunto
    if (partes.length && LIGA.test(x)) partes[partes.length - 1] += ` ${x}`;
    else partes.push(x);
  }
  // dito de uma vez ("combustível festa Artefacto"): o evento também se separa
  const ev = partes[0]?.match(/^(\p{L}+) ((?:festa|casamento|anivers[áa]rio|formatura|viagem|evento|show)(?![\p{L}\p{N}]).*)$/iu);
  if (ev && !/^(?:festa|viagem|evento|show)$/i.test(ev[1]) && sugerirCategoria(ev[1], { categorias })) partes.splice(0, 1, ev[1], ev[2]);
  return partes.map(maiuscula).join(' - ');
}

/** "categoria lazer": a categoria (ou subcategoria) dita com todas as letras. */
function categoriaDita(t, dados) {
  const x = t.match(/\b(?:(?:na|a|com a|em) )?(?:sub)?categoria(?: de| e| como|:)? /);
  if (!x) return null;
  const resto = t.slice(x.index + x[0].length);
  const comeca = (nome) => { const n = semAcento(nome); return resto.startsWith(n) && !/[a-z0-9]/.test(resto[n.length] || '') ? n.length : 0; };
  let melhor = null;
  for (const c of listaDeCategorias(dados)) for (const [nome, sub] of [[c.nome, ''], ...(c.subcategorias || []).map((s) => [s, s])]) {
    const n = comeca(nome);
    if (n > (melhor?.n || 0)) melhor = { n, categoria: c.nome, subcategoria: sub };
  }
  return melhor && { categoria: melhor.categoria, subcategoria: melhor.subcategoria, de: x.index, ate: x.index + x[0].length + melhor.n };
}

function categoriaDe(dados, descricao, texto, receita) {
  const categorias = listaDeCategorias(dados);
  const opcoes = { categorias, lancamentos: dados.lancamentos, receita };
  const s = sugerirCategoria(descricao, opcoes) || sugerirCategoria(texto, opcoes);
  if (s) return s;
  const acha = (nome) => categorias.find((c) => c.nome === nome);
  return { categoria: (acha(receita ? 'Renda Extra' : 'Outros') || acha('Outros') || categorias[0])?.nome || 'Outros', subcategoria: '' };
}

/** Monta o rascunho de um lançamento (os mesmos campos do formulário). */
export function rascunho(dados, { natureza = 'Despesa', descricao, valor, categoria, subcategoria, contaId, data, vencimento, pago = null, observacao = '', forma, cartaoId, parcelas, fixa }, texto = '', hoje = new Date()) {
  const receita = natureza === 'Receita';
  // o "mercado" de Mercado Pago é banco, não compra
  const cat = categoria ? { categoria, subcategoria: subcategoria || '' } : categoriaDe(dados, descricao, semAcento(`${texto} ${descricao}`).replace(/mercado pago/g, ' '), receita);
  const quando = data || dataBR(dia(hoje));
  const citado = lerBanco(semAcento(texto), dados)?.ids;
  let conta = contaId || citado?.find((id) => !ehCofrinho(dados.contas.find((c) => c.id === id))) || citado?.[0];
  let f = receita ? '' : forma || '';
  if (f === 'dinheiro' && !conta) conta = dados.contas.find((c) => c.id === 'c_padrao' || c.banco === 'carteira')?.id;
  let cartao = null;
  if (f === 'credito' || f === 'debito') {
    const meus = (dados.cartoes || []).filter((c) => c.tipo === f);
    cartao = meus.find((c) => c.id === cartaoId) || (conta ? meus.find((c) => c.contaId === conta) : meus[0]) || null;
    if (cartao) conta = cartao.contaId;
  }
  if (!conta) {
    const usada = [...dados.lancamentos].reverse().find((l) => l.categoria === cat.categoria && l.contaId && dados.contas.some((c) => c.id === l.contaId));
    conta = usada?.contaId || dados.contas.find((c) => !ehCofrinho(c))?.id || 'c_padrao';
  }
  if (!receita && !forma) { const u = ultimaForma(dados.lancamentos, conta); if (u.forma === 'pix' || u.forma === 'debito') { f = u.forma; cartao = (dados.cartoes || []).find((c) => c.id === u.cartaoId) || null; } }
  const credito = f === 'credito' && !!cartao;
  const venc = credito ? dataBR(faturaDaCompra(cartao, lerDataBR(quando)).vencimento) : vencimento || quando;
  const n = parseInt(parcelas, 10) || 1;
  return {
    natureza, descricao: descricao || cat.subcategoria || cat.categoria, valor: centavos(Number(valor) || 0),
    ...cat, contaId: conta, dataLancamento: quando, vencimento: venc, forma: f, cartaoId: cartao?.id || '',
    tipo: fixa ? 'Recorrente' : n > 1 ? 'A Prazo' : 'À Vista', parcelas: n, tipoValor: 'total', periodicidade: 'Mensal',
    pago: !credito && n <= 1 && (pago ?? lerDataBR(venc) <= dia(hoje)), compoeResumo: receita, observacao,
  };
}

/** O que o rascunho diz, em linhas, para a pessoa conferir. */
export function descreverRascunho(dados, f) {
  const conta = dados.contas.find((c) => c.id === f.contaId);
  return [
    ['Descrição', f.descricao],
    ['Valor', `${dinheiro(f.valor)}${f.parcelas > 1 ? ` em ${f.parcelas}x` : ''}${f.tipo === 'Recorrente' ? ' todo mês' : ''}`],
    ['Categoria', f.subcategoria ? `${f.categoria} · ${f.subcategoria}` : f.categoria],
    [f.natureza === 'Receita' ? 'Entra em' : 'Sai de', conta?.nome || 'Carteira'],
    ...(f.forma ? [['Forma', FORMAS[f.forma]]] : []),
    ['Data', f.dataLancamento],
    ...(f.vencimento !== f.dataLancamento ? [['Vence', f.vencimento]] : []),
    ...(f.tipo === 'Recorrente' ? [] : [['Situação', f.pago ? (f.natureza === 'Receita' ? 'Recebido' : 'Pago') : 'A pagar']]),
    ...(f.observacao ? [['Observação', f.observacao]] : []),
  ];
}

// "vou ter uma despesa nova todo mês a partir de março"
const VEM_GASTO = /\b(?:vou ter|terei|vai ter|tenho|surgiu|(?:quero|preciso|tenho que|queria|vou|pode) (?:lancar|anotar|adicionar|incluir|colocar|registrar|cadastrar))\b (?:mais )?(?:um|uma|outr[oa])? ?(?:nov[oa] )?(?:gasto|despesa|conta|mensalidade|assinatura|entrada|receita|lancamento)\b/;
const RE_INICIO = /\b(?:a partir|a come[çc]ar|come[çc]ando|come[çc]a) (?:de|do|em|no)(?: m[êe]s de)? (janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|m[êe]s que vem|pr[óo]ximo m[êe]s)(?: de \d{4})?/i;

/** Pediu para lançar e não disse o valor: o que falta perguntar, sem mandar a pessoa para outra tela. */
function pedidoSemValor(t) {
  if (/\?|\b(quanto|quantos|quantas|quais|qual|onde|quando|como|posso|devo|apag|exclu|edit)/.test(t) || lerValor(t)) return false;
  return VEM_GASTO.test(t) || (VERBO_LANCA.test(t) && /\b(gasto|despesa|conta|compra|entrada|receita|lancamento|mensalidade|assinatura)\b/.test(t));
}

function lerLancamento(fala, dados, hoje) {
  const { resto: original, observacao } = separar(fala, dados);
  const t = semAcento(original);
  const entrada = VERBO_ENTRADA.test(t) && !VERBO_SAIDA.test(t);
  const pergunta = /\?|\b(quanto|quantos|quantas|quais|qual|onde|quando|como|posso|devo)\b/.test(t);
  if (pergunta || !(VERBO_SAIDA.test(t) || VERBO_ENTRADA.test(t) || VERBO_LANCA.test(t) || VEM_GASTO.test(t) || RE_INICIO.test(original))) return null;
  const v = lerValor(t);
  if (!v) return null;
  return montarFalado(t, original, v, entrada || /\b(entrada|receita)\b/.test(t), dados, hoje, observacao);
}

// ---------- Lançamento falado ----------

const UNIDADES = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };

/** "quinze reais e noventa" → "15,90 reais": o ditado nem sempre escreve em algarismos. */
export function numerosFalados(texto) {
  const partes = String(texto).split(/(\s+)/).filter((x) => x.trim());
  const saida = [];
  const limpo = (p) => semAcento(p || '').replace(/[.,!?]+$/, '');
  for (let i = 0; i < partes.length; i++) {
    const p = limpo(partes[i]);
    const artigo = (p === 'um' || p === 'uma') && !/^(mil|real|reais|vez|vezes)$/.test(limpo(partes[i + 1]));
    if (artigo || !(p in UNIDADES || p === 'mil')) { saida.push(partes[i]); continue; }
    let total = 0, grupo = 0, ordem = Infinity, j = i;
    for (; j < partes.length; j++) {
      let w = limpo(partes[j]), pulo = 0;
      if (w === 'e' && j > i) { w = limpo(partes[j + 1]); pulo = 1; }
      if (w === 'mil') { if (total) break; total = (grupo || 1) * 1000; grupo = 0; ordem = 1000; }
      else if (w in UNIDADES) {
        const n = UNIDADES[w], o = n >= 100 ? 1000 : n >= 20 ? 100 : n >= 10 ? 10 : 10;
        // só soma do maior para o menor ("vinte e cinco"); "quinze e noventa" são dois números
        if (n >= ordem || (grupo % 100 >= 10 && grupo % 100 < 20)) break;
        grupo += n; ordem = o === 1000 ? 100 : o === 100 ? 10 : 1;
      } else break;
      j += pulo;
    }
    saida.push(String(total + grupo));
    i = j - 1;
  }
  return saida.join(' ')
    .replace(/(\d+) (?:reais|real) e (\d{1,2})(?: centavos)?\b/gi, (_, r, c) => `${r},${c.padStart(2, '0')} reais`)
    .replace(/(\d+) e (\d{2})(?: reais| centavos)?(?![\d,]| ?(?:x\b|vezes|parcelas))/gi, (_, r, c) => `${r},${c} reais`)
    .replace(/(\d+) e meio\b/gi, '$1,50');
}

/** O pedido sem a observação, e a observação já resumida. */
const separar = (fala, dados) => separarObservacao(fala, {
  achaValor: (x) => { const v = lerValor(semAcento(numerosFalados(x))); if (!v) return -1; const i = semAcento(x).indexOf(v.trecho); return i < 0 ? 0 : i; },
  soDados: (x) => !descricaoDe(numerosFalados(x), lerValor(semAcento(numerosFalados(x)))?.trecho, dados.contas),
});

/**
 * O que foi falado ("combustível 15 reais hoje") vira um rascunho de lançamento;
 * sem valor, null. Com `parcial`, o que deu para entender volta com `falta`
 * dizendo o que perguntar ('valor' ou 'descricao'). `natureza` é a aba aberta:
 * vale quando a fala não diz se é gasto ou entrada.
 */
export function entenderFala(fala, dados, hoje = new Date(), { parcial = false, natureza = 'Despesa' } = {}) {
  const { resto, observacao } = separar(corrigirNomes(fala, dados), dados);
  const original = numerosFalados(resto);
  const t = semAcento(original);
  const v = lerValor(t);
  if (!v && !parcial) return null;
  const saida = VERBO_SAIDA.test(t);
  const receita = !saida && (natureza === 'Receita' || VERBO_ENTRADA.test(t) || /\b(entrada(?! d[oa]s? )|receita|salario|freela)\b/.test(t));
  const f = montarFalado(t, original, v, receita, dados, hoje, observacao);
  const falta = [...(v ? [] : ['valor']), ...(f.semDescricao ? ['descricao'] : [])];
  return falta.length > 1 ? null : { ...f, falta: falta[0] || '' };
}

/** "vence dia 10": a próxima vez que esse dia chega. Devolve { data, resto } ou null. */
function lerVencimento(t, hoje) {
  const x = t.match(new RegExp(`\\bvenc(?:e|endo|imento)(?: (?:e|no|para|pro|em|todo))* (hoje|amanha|(?:dia )?\\d{1,2} de ${RE_MES}(?: de \\d{4})?|dia \\d{1,2}|\\d{1,2}/\\d{1,2}(?:/\\d{4})?)`));
  const p = x && lerPeriodo(`vai ${x[1]}`, hoje);
  if (!p) return null;
  let d = p.de;
  if (d < dia(hoje)) d = /^dia \d+$/.test(x[1]) ? new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()) : /\d{4}/.test(x[1]) ? d : new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
  return { data: dataBR(d), resto: t.replace(x[0], ' ') };
}

function montarFalado(t, original, v, receita, dados, hoje, observacao = '') {
  const comeco_ = original.match(RE_INICIO);
  if (comeco_) {
    // "todo dia 10 a partir de março": a primeira vez é 10/03
    const m = mesDaPergunta(semAcento(comeco_[0]), hoje);
    const d = Math.min(Number(t.match(/\bdia (\d{1,2})\b/)?.[1]) || 1, diasNoMes(m.ano, m.mes));
    const semComeco = original.replace(comeco_[0], ' | ').replace(/\b(?:todo |no )?dia \d{1,2}\b/i, ' | ');
    const f = montarFalado(semAcento(semComeco), semComeco, v, receita, dados, hoje, observacao);
    const primeira = new Date(m.ano, m.mes, d);
    if (primeira <= dia(hoje)) return f;
    const data = dataBR(primeira);
    return { ...f, dataLancamento: data, vencimento: data, pago: false, ...(f.parcelas > 1 ? {} : { tipo: 'Recorrente' }) };
  }
  const venc = lerVencimento(t, hoje);
  const p = lerPeriodo(venc ? venc.resto : t, hoje);
  const parc = t.match(/\b(\d{1,3}) ?(x\b|vezes|parcelas)/);
  const forma = /\bpix\b/.test(t) ? 'pix' : /\bdebito\b/.test(t) ? 'debito' : /\bcredito\b/.test(t) ? 'credito' : /\bem dinheiro\b|\bno dinheiro\b/.test(t) ? 'dinheiro' : /\bcartao\b|parcelad/.test(t) ? 'credito' : '';
  const cat = categoriaDita(t, dados);
  const semCat = cat ? `${original.slice(0, cat.de)} | ${original.slice(cat.ate)}` : original;
  const descricao = descricaoDe(semCat, v?.trecho, dados.contas, listaDeCategorias(dados));
  const naoPago = /\bnao (paguei|recebi|(foi|esta|ta) pag[oa])\b|\ba (pagar|receber)\b|\bvou (pagar|receber)\b|\bpendente\b|\bem aberto\b/.test(t);
  // o começo da descrição é o gasto; o resto é companhia, lugar ou motivo ("almoço com a família")
  const comeco = descricao.split(/ - | (?:com|no|na|nos|nas|em|para|pra|pro) /i)[0];
  const principal = comeco !== descricao && sugerirCategoria(comeco, { categorias: listaDeCategorias(dados), lancamentos: dados.lancamentos, receita });
  const f = rascunho(dados, {
    natureza: receita ? 'Receita' : 'Despesa', descricao, valor: v?.valor, forma, observacao,
    ...(cat ? { categoria: cat.categoria, subcategoria: cat.subcategoria } : principal || {}),
    data: p && p.tipo === 'dias' && p.de.getTime() === p.ate.getTime() ? dataBR(p.de) : '',
    vencimento: venc?.data, pago: naoPago ? false : /\bja (paguei|recebi|(foi |esta |ta )?pag[oa])\b/.test(t) ? true : null,
    parcelas: parc?.[1], fixa: /todo mes|por mes|mensal|\bfix[oa]\b/.test(t),
  }, original, hoje);
  return descricao || cat ? f : { ...f, semDescricao: true };
}

// ---------- Entender ----------

const PERGUNTA_NOME = 'Do que é? Por exemplo: academia, aluguel, presente.';

/** Pedido de opinião, motivo ou plano: aí a conversa vale mais que o número. */
const pedeConversa = (t) => /por ?que\b|explic|\bacha\b|opini|conselho|ideia|planej|estrateg|me ajud|\be se\b(?! eu (comprar|gastar))|deveria|melhor (forma|jeito)|o que (eu )?(faco|devo)/.test(t);
const RE_QUANDO = new RegExp(`\\b(?:(?:em|de|do|no) )?(?:${RE_MES}(?: de \\d{4})?|mes que vem|proximo mes|mes passado|(?:este|esse|neste|nesse) mes)\\b`);
const CONHECIDAS = new RegExp(`^(${MESES.join('|')}|a|o|as|os|e|eu|me|meu|meus|minha|minhas|de|da|do|das|dos|em|no|na|nos|nas|ate|com|para|pra|por|pelo|pela|um|uma|que|qual|quais|quanto|quantos|quanta|onde|como|ja|ainda|so|mais|maior|maiores|total|geral|tudo|foi|foram|fui|esta|estou|to|ta|estao|tenho|tem|ha|hoje|ontem|anteontem|amanha|agora|dia|dias|semana|semanas|mes|meses|ano|bimestre|trimestre|quadrimestre|semestre|quinzena|primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|fim|final|passad[oa]|anterior|ultim[oa]s?|proxim[oa]s?|este|esse|neste|nesse|deste|desse|desta|dessa|essa|nesta|nessa|vem|entre|desde|gast[a-z]*|pag[a-z]*|compr[a-z]*|despesas?|saiu|sair|saida|saidas|entr[a-z]*|receb[a-z]*|ganh[a-z]*|receitas?|renda|resumo|balanco|panorama|saldo|contas?|banco|bancos|dinheiro|reais|fatura|faturas|cartao|cartoes|credito|debito|pix|limite|disponivel|posso|pode|folga|vou|vai|vao|voce|vc|diz|diga|mostra|mostre|ver|quero|saber|favor|anda|indo|lista|categoria|categorias|valor|\\d.*)$`);
/** Toda palavra do pedido foi entendida? Se sobrou alguma, a resposta pode não ser sobre ela. */
function conhece(t, filtro, dados) {
  const nomes = semAcento([filtro?.nome || '', ...dados.contas.map((c) => c.nome), ...Object.values(BANCOS).map((b) => b.nome)].join(' '));
  const filtrou = filtro && !/^“/.test(filtro.nome); // categoria ou banco conhecido, não uma palavra solta
  const sobrou = t.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !CONHECIDAS.test(w) && !nomes.includes(w));
  return sobrou.length <= (filtrou || filtro ? 1 : 0);
}

/**
 * Responde a `original`. `ctx` guarda o assunto para perguntas de sequência
 * ("e no mês passado?"). Devolve { texto, rascunho?, ctx, entendeu, certo }.
 * `certo` diz que a resposta é exata e completa: com a IA ligada, ela só é
 * chamada quando não é, e a cota grátis do dia rende muito mais.
 */
export function responder(original, dados, { hoje = new Date(), tom = 'acolhedor', ctx = {} } = {}) {
  const t = semAcento(original).trim();
  const feito = (texto, mais_ = {}) => ({ texto, entendeu: true, ctx, conversa: true, ...mais_ }); // `conversa`: não é resposta sobre números
  const triste = cuidado(t);
  if (triste) return feito(triste, { certo: true });
  // respondendo "Qual é o valor?": junta com o pedido de antes
  if (ctx.espera && t.length < 80 && !/\?|\b(quanto|quais|qual|como|onde|quando)\b/.test(t)) {
    if (/^(nao|deixa|cancela|esquece|nada)\b/.test(t)) return feito('Tudo bem, não lancei nada.', { certo: true, ctx: {} });
    const inteiro = `${ctx.espera} ${original}`;
    const f = entenderFala(inteiro, dados, hoje, { parcial: true });
    if (f?.falta === 'descricao') return feito(PERGUNTA_NOME, { certo: true, ctx: { espera: inteiro } });
    if (f && !f.falta) return feito('Confere antes de eu salvar:', { rascunho: f, certo: true, ctx: {} });
  }
  if (pedidoSemValor(t)) return feito('Qual é o valor? Me diga também do que é, se ainda não disse. Eu preparo e você só confirma.', { certo: true, ctx: { espera: original } });
  const novo = lerLancamento(original, dados, hoje);
  if (novo) return feito('Confere antes de eu salvar:', { rascunho: novo, certo: true });
  const papo = lerConversa(original.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), ctx.papo);
  if (papo) return feito(conversar(tom, papo, ctx.papo), { certo: true, papo, ctx: { ...ctx, papo } });
  if (/o que (voce |vc )?(faz|sabe|consegue)\b|como (voce |vc )?funciona|\bajuda\b$/.test(t)) return feito(AJUDA, { certo: true });
  if (/obrigad|\bvaleu\b(?! a pena)|\bshow\b$/.test(t) && t.length < 40 && !/\b(quant[oa]s?|qual|quais|onde|quando|posso)\b/.test(t)) return feito(falar(tom, 'obrigado'), { certo: true });

  const periodo = lerPeriodo(t, hoje);
  const filtro = lerFiltro(t, dados);
  // "e em fevereiro?" e "e do vale?" continuam a pergunta anterior
  const segue = ctx.pergunta && /^(e|mas e)\b/.test(t) && t.length < 40;
  const quando = t.match(RE_QUANDO)?.[0] || (segue && ctx.quando) || '';
  const pedido = segue ? `${t} ${ctx.quando && !RE_QUANDO.test(t) ? ctx.quando : ''}`.trim() : t;
  const c = consultar(pedido, dados, { hoje, tom, filtro }) || (segue ? consultar(`${ctx.pergunta} ${t}`, dados, { hoje, tom, filtro }) : null);
  if (c) {
    const guarda = /^dinheiro|^mes$|^pagar$/.test(c.assunto);
    return { texto: c.texto, entendeu: true, certo: c.certo && (c.assunto === 'conceito' || !pedeConversa(t)), assunto: c.assunto, ctx: { assunto: null, pergunta: guarda ? (segue && !/^e d/.test(t) ? ctx.pergunta : t.replace(RE_QUANDO, ' ')) : null, quando } };
  }
  const mesAtual = mesInteiro(hoje.getFullYear(), hoje.getMonth(), 'neste mês');
  let assunto = null;
  if (/\bdica|economiz|poupar|conselho|como melhorar|me ajuda a guardar/.test(t)) assunto = 'dicas';
  else if (/posso (gastar|comprar)|pode gastar|folga/.test(t)) assunto = 'pode';
  else if (/fatura|limite do cartao/.test(t)) assunto = 'fatura';
  else if (/resumo|balanco|panorama|como (eu )?(estou|to|ta|fui|foi|anda)/.test(t)) assunto = 'resumo';
  else if (/saldo|quanto (eu )?(tenho|tem)\b|quanto ha\b/.test(t)) assunto = 'saldo';
  else if (/\bgastei\b.*\b(ganhei|recebi)\b|\b(ganhei|recebi)\b.*\bgastei\b/.test(t)) assunto = 'resumo';
  else if (/entrou|recebi|ganhei|\b(vai|vao) cair\b|\bcaiu\b|entradas?\b|receitas?\b|renda\b|vou receber|vai entrar/.test(t)) assunto = 'entradas';
  else if (/maior(es)? (gasto|despesa|compra)|onde .*(gast|foi|indo)|em que .*gast|gastando mais/.test(t)) assunto = 'onde';
  else if (/gast|saiu|paguei|despesa|torrei|quanto foi|vou pagar|a pagar/.test(t)) assunto = 'gastos';
  else if (periodo && ctx.assunto && t.length < 40) assunto = ctx.assunto;
  else if (periodo || (filtro && ctx.assunto && t.length < 25)) assunto = ctx.assunto || (filtro ? 'gastos' : 'resumo');
  if (!assunto && !/\?|\b(quanto|quantos|quantas|quais|qual|onde|quando|como|quem|posso|devo|por ?que)\b/.test(t) && t.length < 80) {
    // "gasolina 50": sem verbo, mas é um gasto
    const f_ = entenderFala(original, dados, hoje);
    if (f_ && !f_.falta) return feito('Confere antes de eu salvar:', { rascunho: f_, certo: true });
  }
  if (!assunto) return { texto: `Essa eu não entendi.\n${AJUDA}`, entendeu: false, ctx };

  const p = periodo || (/^e\b/.test(t) && ctx.periodo) || mesAtual;
  const f = filtro || (/^e\b/.test(t) && !filtro && periodo ? ctx.filtro : null);
  ctx = { assunto, periodo: p, filtro: f };
  // "tô de boa em fevereiro?": uma palavra solta que não é gasto nenhum não vira "gastos com boa"
  const chute = f && /^“/.test(f.nome) && assunto === 'gastos' && !/gast|saiu|pag|despesa|torrei|compr/.test(t);
  const certo = !chute && assunto !== 'dicas' && !pedeConversa(t) && conhece(t, f, dados);
  const feitoCerto = (texto) => ({ texto, entendeu: true, certo, ctx });
  if (assunto === 'dicas') return feitoCerto(dicas(dados, hoje, tom));
  if (assunto === 'pode') return feitoCerto(respostaPodeGastar(dados, hoje, tom));
  if (assunto === 'fatura') return feitoCerto(respostaFaturas(dados, hoje));
  if (assunto === 'saldo') return feitoCerto(respostaSaldo(dados, hoje, lerBanco(t, dados)?.banco));
  if (assunto === 'resumo') return feitoCerto(respostaResumo(dados, p, hoje, tom));
  if (assunto === 'entradas') return feitoCerto(respostaEntradas(dados, p, f, hoje));
  if (assunto === 'onde') {
    const x = totais(dados, p, hoje, f);
    if (!x.saidas.length) return feitoCerto(falar(tom, 'nada'));
    return feitoCerto(juntar(`${maiuscula(p.nome)}, o dinheiro foi principalmente para:`, ...topCats(x.saidas), '\nOs maiores gastos:', ...listaTop(x.saidas, 3), ' ', reacao(tom, comparar(dados, p, hoje, f))).trim());
  }
  return feitoCerto(respostaGastos(dados, p, f, hoje, tom));
}
