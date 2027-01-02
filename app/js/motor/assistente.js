// O assistente do norte: entende pedidos em português, faz as contas com os
// mesmos motores das telas e responde no tom escolhido. Tudo aqui roda no
// aparelho, sem DOM e sem gravar nada (o lançamento volta como rascunho para a
// pessoa confirmar).
import { lerDuvida, perguntaDaDuvida, responderDuvida } from './duvida.js';
import { possoGastar, O_QUE_E } from './caixa.js';
import { desgrudar } from './fala.js';
import { extratoDoMes } from './extrato.js';
import { previstasDoMes } from './recebimentos.js';
import { porCategoria, habitos, habitoDe } from './analise.js';
import { projecaoMensal } from './projecao.js';
import { contasPorBanco, ehCofrinho } from './contas.js';
import { faturaDoMes, faturaAtual, faturaDaCompra, FORMAS, limiteUsado, contaDoCartao } from './cartoes.js';
import { deduzirPagamento, pendencias, oQueFalta } from './pagamento.js';
import { lerDataBR, dataBR, nomeMes, diasNoMes } from './datas.js';
import { formatarMoeda, paraNumero } from './dinheiro.js';
import { sugerirCategoria, falaDeDivida } from './categorizar.js';
import { separarObservacao, escreverObservacao } from './observacao.js';
import { corrigirNomes } from './vocabulario.js';
import { escreverMarcas, marcasEm } from './marcas.js';
import { capitalizar, limparFala, semRecomeco, separarLugar } from './escrita.js';
import { lerRotulos, semConversaFiada, nomeDito, pedeLancamento } from './pedido.js';
import { lerIntervalo, semIntervalo, quantasVezes } from './intervalo.js';
import { BANCOS, bancosCitaveis } from '../dados/bancos.js';
import { nomesDaSubcategoria, listaDeCategorias } from '../dados/categorias.js';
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
  for (const c of cats) for (const s of c.subcategorias || []) for (const dito of nomesDaSubcategoria(s)) {
    const n = semAcento(dito);
    if (n.length > 3 && t.includes(n)) return { nome: s.toLowerCase(), passa: (l) => l.subcategoria === s || semAcento(l.subcategoria) === n || (!l.subcategoria && semAcento(l.descricao).includes(n)) };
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
export function lerBanco(t, dados) {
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
  const g = possoGastar(dados, hoje);
  if (g.falta > 0) lista.push(`Em ${dataCurta(g.quando)} faltariam ${dinheiro(g.falta)}. Segure compras que podem esperar.`);
  const todos = [...t.jaSaiu, ...t.aSair];
  const total = soma(todos);
  for (const x of habitos(todos).filter((x) => ['delivery', 'aplicativo', 'assinaturas'].includes(x.id)).slice(0, 2)) {
    lista.push(`${x.nome}: ${dinheiro(x.valor)} neste mês. Cortando 30%, sobram ${dinheiro(x.valor * 0.3)} por mês, ${dinheiro(x.valor * 0.3 * 12)} no ano.`);
  }
  // teto só ajuda no que dá para mudar no dia a dia: conta fixa, parcela e fatura já feita não são escolha de agora
  const [maior] = porCategoria(todos.filter((l) => l._isRecorrente !== true && !l.isRecorrente && !(l.totalParcelas > 1)));
  if (maior && maior.valor / (total || 1) > 0.3) lista.push(`${maior.nome} leva ${Math.round((maior.valor / total) * 100)}% dos seus gastos (${dinheiro(maior.valor)}). Um teto para essa categoria ajuda.`);
  const parcelas = todos.filter((l) => l.totalParcelas > 1);
  if (total > 0 && soma(parcelas) / total > 0.25) lista.push('As parcelas passam de um quarto do mês. Evite parcelar coisas novas até algumas terminarem.');
  if (g.valor > 0.005) lista.push(`Você tem folga de ${dinheiro(g.valor)}. Separar uma parte assim que o salário cai é o jeito mais fácil de guardar.`);
  if (!lista.length) lista.push('Anote tudo por um mês inteiro. Com o quadro completo, eu acho onde dá para economizar.');
  return juntar(reacao(tom, comparar(dados, periodo, hoje)), ...lista.slice(0, 4).map((d) => `• ${d}`));
}

function respostaSaldo(dados, hoje, banco) {
  const p = projecaoMensal(dados, hoje, { meses: 1 });
  const grupos = contasPorBanco(dados.contas, p.hoje.saldos).filter((g) => !banco || g.banco === banco);
  const nome = (g) => {
    const todas = [...(g.contas || []), ...(g.cofrinhos || [])];
    return todas.length === 1 ? todas[0].nome : g.banco !== 'outros' && BANCOS[g.banco]?.nome || 'Outras contas';
  };
  return juntar(
    banco ? `No ${nome(grupos[0] || { banco })} você tem ${dinheiro(grupos[0]?.total || 0)}.` : `Você tem ${dinheiro(p.hoje.total)} hoje.`,
    ...(banco ? [] : grupos.map((g) => `• ${nome(g)}: ${dinheiro(g.total)}`)),
    !banco && p.hoje.guardado > 0.005 ? `Desse total, ${dinheiro(p.hoje.guardado)} estão em cofrinhos.` : '',
  );
}

const dataCurta = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

function respostaPodeGastar(dados, hoje, tom) {
  const g = possoGastar(dados, hoje);
  if (g.valor >= 0.005) return juntar(`Você pode gastar ${dinheiro(g.valor)} até ${dataCurta(g.ate)}, o mesmo número da Carteira. São ${dinheiro(g.porDia)} por dia${g.entraDinheiro ? `; em ${dataCurta(g.ate)} deve entrar dinheiro (previsão)` : ''}.`,
    `A conta: ${dinheiro(g.livre)} livres${g.totalEntradas > 0 ? `, mais ${dinheiro(g.totalEntradas)} que devem entrar (previsão)` : ''}${g.totalSaidas > 0 ? `, menos ${dinheiro(g.totalSaidas)} de ${g.saidas.some((x) => x.evento) ? 'contas, faturas e eventos marcados' : 'contas e faturas'}` : ''}. O dia mais apertado é ${dataCurta(g.quando)}.`,
    'Cofrinhos e metas ficam de fora.', falar(tom, 'folga'));
  return juntar(g.falta > 0 ? `Agora não há folga: em ${dataCurta(g.quando)} faltariam ${dinheiro(g.falta)}.` : `Agora não há folga: o que você tem já está comprometido até ${dataCurta(g.quando)}.`, falar(tom, 'negativo'));
}

function respostaLivre(dados, hoje) {
  const g = possoGastar(dados, hoje);
  return juntar(`Livre hoje: ${dinheiro(g.livre)}. ${O_QUE_E.livre}`,
    g.valor >= 0.005 ? `Desse dinheiro, você pode gastar ${dinheiro(g.valor)} até ${dataCurta(g.ate)}${g.totalSaidas > 0 ? `, porque ${dinheiro(g.totalSaidas)} já têm dono` : ''}${g.totalEntradas > 0 ? ` e ${dinheiro(g.totalEntradas)} devem entrar (previsão)` : ''}.` : 'Mas tudo já está comprometido com o que vence.');
}

/** O limite de cada cartão, com a mesma conta da tela Cartões (limite menos o que está ocupado). */
function respostaLimites(dados, t, hoje) {
  const todos = (dados.cartoes || []).filter((c) => c.tipo === 'credito');
  if (!todos.length) return 'Você ainda não cadastrou cartão de crédito. Dá para cadastrar em Mais, Cartões.';
  const nomeDe = (c) => contaDoCartao(dados, c)?.nome || 'Cartão';
  const citados = todos.filter((c) => [c.apelido, nomeDe(c), BANCOS[contaDoCartao(dados, c)?.banco]?.nome, c.final]
    .some((n) => n && new RegExp(`(^|\\W)${semAcento(String(n)).replace(/[^a-z0-9 ]/g, '.')}(\\W|$)`).test(t)));
  return juntar(...(citados.length ? citados : todos).map((c) => {
    const nome = `${nomeDe(c)}${c.apelido ? ` (${c.apelido})` : ''} final ${c.final}`;
    const limite = Number(c.limite) || 0, usado = limiteUsado(dados.lancamentos, c, hoje);
    if (!(limite > 0)) return `• ${nome}: sem limite informado. Ocupado: ${dinheiro(usado)}.`;
    const livre = centavos(limite - usado);
    return `• ${nome}: ${livre < 0 ? `passou ${dinheiro(-livre)} do limite` : `disponível ${dinheiro(livre)}`} (limite ${dinheiro(limite)}, usado ${dinheiro(usado)}).`;
  }));
}

function respostaFaturas(dados, hoje) {
  const cartoes = (dados.cartoes || []).filter((c) => c.tipo === 'credito');
  if (!cartoes.length) return 'Você ainda não cadastrou cartão de crédito. Dá para cadastrar em Mais, Cartões.';
  return juntar(...cartoes.map((c) => {
    const ref = faturaAtual(c, hoje);
    const ant = new Date(ref.ano, ref.mes - 1, 1);
    const a = faturaDoMes(dados.lancamentos, c, ant.getFullYear(), ant.getMonth(), hoje);
    const f = a.aberto > 0 ? a : faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes, hoje);
    const banco = contaDoCartao(dados, c)?.nome || 'Cartão';
    return `• ${banco}${c.apelido ? ` (${c.apelido})` : ''} final ${c.final}: ${dinheiro(f.aberto)}, vence ${curta(f.vencimento)}`;
  }));
}

export const SUGESTOES = ['Quanto sobra do meu salário?', 'O que vence esta semana?', 'Resumo do mês', 'Quanto posso gastar?', 'Como ficam os próximos meses?', 'Onde estou gastando mais?', 'Quanto devo em parcelas?', 'Gastei 25 no mercado'];
const AJUDA = 'Eu respondo sobre o seu dinheiro de hoje e dos próximos meses, e anoto lançamentos.\nExemplos: “quanto sobra no vale de janeiro?”, “posso comprar um celular de 1.200 em 10 vezes?”, “o que vence esta semana?”, “quanto gastei com mercado em outubro?”, “como apago um lançamento?”, “gastei 40 de uber ontem no Itaú”.';

// ---------- Novo lançamento ----------

const RE_VALOR = /(?<![\w.,])(r\$ ?)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d]|[.,]\d)( ?mil\b)?( ?(?:reais|real|contos?|pilas?)\b)?(?![a-z])/g;
const VERBO_SAIDA = /\b(gastei|paguei|comprei|torrei|gasto de|despesa de)\b/;
const VERBO_ENTRADA = /\b(recebi|ganhei|entrou|entrada de|caiu)\b/;
const VERBO_LANCA = /^\s*(?:(?:por favor|entao|agora|oi|ola|e|eu|voce|vc|pode|poderia|consegue|quero|queria|preciso|gostaria|de|que|me|para mim),? )*(lanca|lancar|lance|faz(?:er)? (?:um|o) lancamento|faca (?:um|o) lancamento|anota|anotar|registra|registrar|adiciona|adicionar|coloca|colocar|bota|botar|cria|criar|novo)\b/;

const VEZES = '(?:x\\b|vezes\\b|parcelas?\\b|prestac(?:ao|oes)\\b)';
/** Cobre com espaços o que é data, parcela, cartão ou modelo ("99", "iPhone 15"): as posições não mudam. */
const semDatas = (t) => {
  const cobrir = (x, re) => x.replace(re, (tudo) => ' '.repeat(tudo.length));
  let x = [`\\b\\d{1,2}\\/\\d{1,2}(\\/\\d{2,4})?\\b`, `\\b\\d{1,2}[ºo°]? de ${RE_MES}(?: (?:de|do ano de) \\d{4})?\\b`, `\\b${RE_MES} (?:de|do ano de) \\d{4}\\b`, '\\bdia \\d{1,2}\\b', `\\b\\d+ ?${VEZES}`, '\\bfinal \\d{4}\\b', '\\b(?:casa|apartamento|apto|ap|lote|bloco|quadra|unidade|torre|sala|loja|box|numero) (?:n[ºo°.]* ?|numero )?(?:\\d{1,3} ?[a-z]?|\\d+[a-z])\\b(?! ?(?:reais|real|mil|conto|pila)|[.,]\\d)', '\\b99\\b(?= |$)(?=.*\\d)(?! ?(?:reais|real|conto|pila))']
    .reduce((y, re) => cobrir(y, new RegExp(re, 'g')), t);
  // o número faz parte do nome do modelo quando vem colado nele: "IdeaPad 3", "iPhone 15", "PS5"
  for (const m of marcasEm(t)) {
    const numero = m.marca.tipo === 'linha' ? t.slice(m.ate).match(/^ \d{1,3}(?![\d.,]|\.\d| ?(?:reais|real|mil|conto|pila))\b/)?.[0].length || 0 : 0;
    if (/\d/.test(t.slice(m.de, m.ate)) || numero) x = x.slice(0, m.de) + ' '.repeat(m.ate + numero - m.de) + x.slice(m.ate + numero);
  }
  return x;
};
// "50 polegadas", "2 portas", "500 ml": é medida ou quantidade, não preço
const MEDIDA = /^ ?(?:polegadas?|litros?|ml|kg|kilos?|quilos?|gramas?|gb|tb|giga(?:s|bytes?)?|tera(?:s|bytes?)?|mega(?:s|pixels?)?|watts?|w|volts?|v|btus?|cm|mm|metros?|m2|km|portas?|bocas?|lugares|gavetas?|pessoas|pacotes?|caixas?|unidades?|pares|pecas?|itens|kits?|meses|dias|anos|horas|minutos|quartos|canais|velocidades|marchas|%|por cento)(?![a-z])/;

/**
 * O valor dito: { valor, trecho, de, parcela }. Vale primeiro o que tem cara de dinheiro
 * (R$, reais, centavos, milhar com ponto); número solto só na falta dele, e nunca o do
 * modelo. `parcela`: "10 vezes de 430", o valor é de cada uma.
 */
export function lerValor(t) {
  const limpo = semDatas(t), achados = [];
  for (const x of limpo.matchAll(RE_VALOR)) {
    const [trecho, cifrao, cru, mil, moeda] = x, de = x.index, fim = de + trecho.length;
    let n = cru.includes(',') ? Number(cru.replace(/\./g, '').replace(',', '.')) : /\.\d{3}$/.test(cru) ? Number(cru.replace(/\./g, '')) : Number(cru);
    if (mil) n *= 1000;
    if (!(n > 0)) continue;
    const dinheiro = !!(cifrao || moeda || mil || /[.,]/.test(cru));
    if (!cifrao && !moeda && MEDIDA.test(t.slice(fim))) continue;
    const parcela = new RegExp(`\\b${VEZES}(?: (?:mensais|iguais|fixas))*(?: (?:sem|com) juros)? (?:de|por) $`).test(t.slice(0, de)) || /^,? ?(?:cada\b|(?:por|a|cada) (?:parcela|prestacao)\b)/.test(t.slice(fim));
    achados.push({ valor: centavos(n), trecho: trecho.trim(), de: de + trecho.length - trecho.trimStart().length, parcela, dinheiro });
  }
  const inteiros = achados.filter((a) => !a.parcela);
  const melhor = inteiros.find((a) => a.dinheiro) || achados.find((a) => a.parcela) || inteiros.sort((a, b) => b.valor - a.valor)[0];
  return melhor ? { valor: melhor.valor, trecho: melhor.trecho, de: melhor.de, parcela: melhor.parcela } : null;
}

/**
 * Descrição: o que sobra do pedido sem verbo, valor, data, conta e forma de
 * pagamento (cada um tem o seu campo). "combustível 25 reais com a conta do
 * Mercado Pago no débito" → "Combustível". O que veio antes e depois do valor
 * se junta: "combustível 25 reais festa Artefacto" → "Combustível - Festa Artefacto".
 */
function descricaoDe(original, contas = [], categorias = []) {
  let t = ` ${separarLugar(original)} `.replace(/ - (?=\p{L})/gu, ' | ').replace(/[?!;]/g, ' ').replace(/[,.](?!\d)/g, ' ');
  const L = '(?<![\\p{L}\\p{N}])', R = '(?![\\p{L}\\p{N}])';
  const p = (s) => new RegExp(`${L}(?:${s})${R}`, 'giu');
  const tira = (re, por = ' ') => { t = t.replace(re, por); };
  const v = lerValor(semAcento(t));
  if (v) t = `${t.slice(0, v.de)} | ${t.slice(v.de + v.trecho.length)}`;
  // o valor dito duas vezes, ou um "R$" solto com número, nunca vira nome
  tira(/(?<![\p{L}\p{N}])(r\$ ?)?(\d{1,3}(?:\.\d{3})+|\d+)(,\d{1,2})?(?![\p{L}\p{N}])/giu, (tudo, rs, inteiro, cents) => (rs || (v && Number(`${inteiro.replace(/\./g, '')}.${(cents || ',0').slice(1)}`) === v.valor && v.valor >= 100) ? ' | ' : tudo));
  tira(/(?<![\p{L}\p{N}])r\$/giu, ' | ');
  tira(p('(?:(?:e|j[áa]) )?(?:a )?(?:come[çc]ando|come[çc]a|a come[çc]ar|iniciando)(?: (?:no|na|em|de|do|pelo|pela))?(?= *(?:\\||$|(?:dia )?\\d|hoje|amanh[ãa]))'), ' | ');
  // "iPhone 15 Pro": este "pro" é do modelo, não "para o"
  for (const m of marcasEm(t).filter((x) => x.marca.tipo === 'linha').reverse()) t = t.slice(0, m.ate) + t.slice(m.ate).replace(/^( \d{1,3})? pro(?= )/i, '$1ººPro');
  tira(p('(?:(?:em|por|de) )?(?:at[ée] )?\\d+ ?(?:x|vezes|parcelas?|presta[çc](?:[ãa]o|[õo]es))(?: (?:mensais|iguais|fixas))*(?: (?:sem|com) juros)?(?: (?:de|por)(?: (?:r\\$ ?)?\\d[\\d.,]*)?(?: reais)?)?'), ' | ');
  tira(p('(?:(?:de |por )?cada(?: (?:parcela|uma|presta[çc][ãa]o))?|(?:por|a|na) (?:parcela|presta[çc][ãa]o))(?= *(?:\\||$))'), ' | ');
  // como se conta uma compra ("a compra foi feita no…", "data da compra…"): diz a data, não o item
  tira(p('(?:(?:a|o|na|no|com|e|sendo) )*(?:data|dia) (?:da |de |do |para )?(?:o |a )?(?:compra|lan[çc]amento|pagamento|vencimento)(?: (?:foi|[ée]|era|ser[áa]|para|no|em))*'), ' | ');
  tira(p('(?:(?:a|na|com|e) )*data(?: (?:de|do|da|[ée]|foi|ser[áa]))*(?= *(?:\\||$|(?:dia )?\\d|hoje|ontem|anteontem|amanh[ãa]))'), ' | ');
  tira(p('(?:(?:a|e|essa|esta|que) )*(?:compra )?(?:foi |foram |ser[áa] )(?:feit|realizad|efetuad|comprad|adquirid)[oa]s?'), ' | ');
  tira(p('(?:(?:a|e|essa|esta) )*compra (?:foi|[ée])|(?:que )?(?:eu )?(?:comprad|adquirid)[oa]s?|compra (?:feit|realizad|efetuad)a'), ' | ');
  tira(p('(?:que )?(?:custou|custa|saiu por|no total(?: de)?|ao todo|total de|(?:o )?pre[çc]o(?: (?:foi|[ée]))?(?: de)?)|(?:[àa] vista)|(?:sem|com) juros|dividid[oa]|(?:com )?(?:o )?(?:cart[ãa]o )?final \\d{4}'), ' | ');

  // conta e forma viram "|", para depois levar junto as palavrinhas em volta
  const PREP = '(?:com|no|na|num|numa|pelo|pela|do|da|de|em|usando|via)';
  const DA = '(?:(?:a|o|minha|meu) )?';
  const ALVO = `${DA}(?:(?:conta|cart[ãa]o|banco)(?: corrente| poupan[çc]a)?(?: de (?:cr[ée]dito|d[ée]bito))?(?: (?:do|da|no|na|de))? )?`;
  const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const AMBIGUOS = /^(caixa|original|next|inter|neon|pan|carteira|outros?)$/i; // também são palavras comuns
  const nomes = [...new Set([...bancosCitaveis(contas).map(([, b]) => b.nome), 'C6', 'BTG Pactual', ...contas.map((c) => c.nome)])]
    .filter((n) => n && n.length > 1).sort((x, y) => y.length - x.length);
  for (const n of nomes) {
    const exige = AMBIGUOS.test(n) || !Object.values(BANCOS).some((b) => b.nome === n && !b.comum);
    tira(p(`${exige ? `(?:${PREP} ${ALVO}|(?:conta|cart[ãa]o|banco) )` : `(?:${PREP} )?${ALVO}`}${escapa(n)}`), ' | ');
  }
  tira(p(`(?:${PREP} )?${DA}(?:(?:cart[ãa]o|fun[çc][ãa]o|forma)(?: de)? )?(?:pix|d[ée]bito|cr[ée]dito)(?: autom[áa]tico)?`), ' | ');
  tira(p(`(?:${PREP}) ${DA}(?:dinheiro|cart[ãa]o)`), ' | ');
  tira(p('(?:a |na )?forma de pagamento(?: foi| era| [ée])?(?: (?:em )?dinheiro)?'), ' | ');
  tira(p(`(?:na |a )?categoria(?: de)? [\\p{L}]+`), ' | ');
  tira(p('(?:(?:no|o|com|um) )*valor(?: total)?(?: (?:foi|[ée]))?(?: de)?'), ' | ');

  tira(p('por favor|(?:na |a |com a )?descri[çc][ãa]o'), ' | ');
  tira(p('(?:ainda )?n[ãa]o (?:paguei|recebi|(?:foi|est[áa]|t[áa]) pag[oa])|j[áa] (?:paguei|recebi|(?:foi |est[áa] |t[áa] )?pag[oa])|vou pagar|vou receber|(?:conta )?a (?:pagar|receber)|pendente|em aberto'), ' | ');
  tira(p('(?:eu )?(?:gastei|paguei|comprei|torrei|recebi|ganhei|entrou|caiu)'), ' | ');
  tira(new RegExp(`${L}(?:(?:que|com|o|a|e) )*venc(?:e|eu|endo|imento)(?: (?:[ée]|foi|ser[áa]|no|para|pro|em|todo))*(?= (?:dia \\d|\\d|hoje|amanh[ãa]))|${L}(?:(?:com|e|sendo|a|na) )*(?:(?:1[ªa]?|primeira) parcela|primeiro (?:vencimento|pagamento))(?: (?:[ée]|no|para|pro|em|vence|ser[áa]|cai|vai|ser))*(?= (?:dia \\d|\\d|hoje|amanh[ãa]))`, 'giu'), ' | ');
  tira(p(`(?:(?:no|em|na|para|pra) )?(?:dia )?\\d{1,2}[ºo°]? de (?:${MESES.join('|').replace('marco', 'mar[çc]o')})(?: (?:de|do ano de) \\d{4})?`), ' | ');
  tira(p('hoje|ontem|anteontem|amanh[ãa]|reais|real|contos?|pilas?|r\\$'), ' | ');
  tira(p('(?:(?:no|em|na|para|pra) )?(?:dia )?\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?'), ' | ');
  tira(p('(?:no )?dia \\d{1,2}|(?:parcelad[oa] )?(?:em )?\\d+ ?(?:x|vezes|parcelas)|parcelad[oa]|(?:todo|por|ao) m[êe]s|mensal|fix[oa]'), ' | ');
  tira(p('(?:eu )?(?:vou|vai|terei|quero|preciso|tenho que|queria|pode)(?: ter| pagar| receber| lan[çc]ar| anotar| adicionar| colocar| registrar| incluir)*(?: com)?(?: (?:um|uma))?(?: mais)?(?: (?:um|uma))?(?: nov[oa])?(?: (?:gasto|despesa|conta|entrada|receita))?(?: nov[oa])?'), ' | ');

  tira(p(`(?:(?:neste|nesse|este|esse|no|em) )?(?:m[êe]s de )?(?:${MESES.join('|').replace('marco', 'mar[çc]o')}) de \\d{4}`), ' | ');

  // "com a conta |", "| que foi", "por |": sobras coladas no que saiu
  const SOBRA = '(?:com|no|na|em|de|do|da|por|para|pro|pra|pelo|pela|a|o|e|que|foi|era|[ée]|sendo|usando|via|minha|meu|conta|cart[ãa]o|banco|pagamento|pago|ser[áa]|vai ser|est[áa])';
  const antes = new RegExp(`(?:${L}${SOBRA}${R} *)+(?=\\||$)`, 'giu');
  const depois = new RegExp(`(\\||^)(?: *${L}(?:que|foi|era|[ée]|sendo|e)${R})+`, 'giu');
  for (let i = 0; i < 3; i++) t = t.replace(/\s+/g, ' ').trim().replace(antes, '').replace(depois, '$1');

  // "anota aí uma despesa de…", "eu fui no…": abertura do pedido, não do gasto
  const abre = new RegExp(`^(?:(?:eu|ent[ãa]o|a[ií]|(?:para|pra) mim|me|voc[êe]|olha|agora|poderia|consegue|fa(?:z|zer|[çc]a)(?= (?:um|uma|o|a) )|fui|quero|lan[çc](?:a|ar|e|asse)|anot(?:a|ar|e)|registr(?:a|ar|e)|adicion(?:a|ar|e)|colo(?:ca|car|que)|bot(?:a|ar|e)|p[õo]e|cri(?:a|ar|e)|um|uma|nov[oa](?= (?:gasto|despesa|entrada|receita|lan[çc]amento))|gasto|despesa|entrada|receita|lan[çc]amento)${R}\\s*)+`, 'iu');
  const LIGA = /^(?:de|da|do|das|dos|no|na|nos|nas|em|com|para|pro|pra|por|e)\s+/iu;
  const partes = [];
  for (const bruta of t.split('|')) {
    let x = bruta.replace(/^[\s:–—-]+|[\s:–—-]+$/g, '').replace(abre, '').replace(/^(?:[oa]s?|que)\s+/iu, '');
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
  return capitalizar(partes.map(maiuscula).join(' - ').replace(/ººPro/g, ' Pro'));
}

/** "categoria lazer": a categoria (ou subcategoria) dita com todas as letras. */
export function categoriaDita(t, dados) {
  const x = t.match(/\b(?:(?:na|a|com a|em) )?(?:sub)?categoria(?: de| e| como|:)? /);
  if (!x) return null;
  const resto = t.slice(x.index + x[0].length);
  const comeca = (nome) => { const n = semAcento(nome); return resto.startsWith(n) && !/[a-z0-9]/.test(resto[n.length] || '') ? n.length : 0; };
  let melhor = null;
  for (const c of listaDeCategorias(dados)) for (const [nome, sub] of [[c.nome, ''], ...(c.subcategorias || []).flatMap((s) => nomesDaSubcategoria(s).map((n) => [n, s]))]) {
    const n = comeca(nome);
    if (n > (melhor?.n || 0)) melhor = { n, categoria: c.nome, subcategoria: sub };
  }
  return melhor && { categoria: melhor.categoria, subcategoria: melhor.subcategoria, de: x.index, ate: x.index + x[0].length + melhor.n };
}

/** Banco, cartão e parcela dizem como se pagou, nunca o que se comprou. */
const semPagamento = (t) => t.replace(/\b(?:(?:n?o|com o|pelo|do) )?cart(?:ao|oes)(?: de (?:credito|debito))?\b(?! final)|\b(?:no |em )?(?:credito|debito|pix)\b|\bparcel\w+|\bfinal \d{4}\b/g, ' ');

/** A categoria que parece combinar, ou null: sem pista, a pessoa escolhe. */
function categoriaDe(dados, descricao, texto, receita) {
  const opcoes = { categorias: listaDeCategorias(dados), lancamentos: dados.lancamentos, receita };
  return sugerirCategoria(descricao, opcoes) || sugerirCategoria(semPagamento(texto), opcoes);
}

/** A subcategoria que combina, dentro da categoria que a pessoa escolheu: só para sugerir. */
export const subDentro = (dados, categoria, descricao, receita) => sugerirCategoria(descricao, { categorias: listaDeCategorias(dados).filter((c) => c.nome === categoria), lancamentos: dados.lancamentos, receita })?.subcategoria || '';

/**
 * Monta o rascunho de um lançamento (os mesmos campos do formulário). Conta, forma e cartão
 * que a pessoa não disse saem do uso dela e vêm listados em `deduzido`; o que nem o uso diz
 * fica vazio (motor/pagamento.js). `deduzir: false` deixa só o que foi dito. Categoria deduzida vem com `sugestao`, e a
 * subcategoria que combina, em `subSugerida`.
 */
export function rascunho(dados, { sugestao = false, natureza = 'Despesa', descricao, valor, categoria, subcategoria, contaId, data, vencimento, pago = null, pagoDito = pago, observacao = '', forma, cartaoId, parcelas, fixa, ate = '', tipoValor = 'total', primeira = false, loja = '', parcelaAtual, pagas, deduzir = true }, texto = '', hoje = new Date()) {
  const receita = natureza === 'Receita';
  // o "mercado" de Mercado Pago é banco, não compra
  const achada = categoria ? null : categoriaDe(dados, descricao, semAcento(`${texto} ${descricao}`).replace(/mercado pago/g, ' '), receita);
  const cat = categoria ? { categoria, subcategoria: subcategoria || '', sugestao: !!sugestao } : { categoria: achada?.categoria || '', subcategoria: '', sugestao: !!achada };
  const subSugerida = cat.subcategoria || !cat.categoria ? '' : achada ? achada.subcategoria || '' : subDentro(dados, categoria, descricao, receita);
  const quando = data || dataBR(dia(hoje));
  const citado = lerBanco(semAcento(texto), dados)?.ids;
  let conta = contaId || citado?.find((id) => !ehCofrinho(dados.contas.find((c) => c.id === id))) || citado?.[0];
  let f = receita ? '' : forma || '';
  if (f === 'dinheiro' && !conta) conta = dados.contas.find((c) => c.id === 'c_padrao' || c.banco === 'carteira')?.id;
  let cartao = null;
  if (f === 'credito' || f === 'debito') {
    const meus = (dados.cartoes || []).filter((c) => c.tipo === f);
    const final = semAcento(texto).match(/\bfinal (\d{4})\b/)?.[1];
    // com mais de um que sirva, quem diz qual é a pessoa
    const servem = conta ? meus.filter((c) => c.contaId === conta) : meus;
    cartao = meus.find((c) => c.id === cartaoId) || (final && meus.find((c) => c.final === final)) || (servem.length === 1 ? servem[0] : null);
    if (cartao) conta = cartao.contaId;
  }
  const n = parseInt(parcelas, 10) || 1;
  const deduzido = [];
  if (deduzir) {
    // o que ainda vai ser pago não tem forma: ela só se deduz do que já aconteceu
    const semForma = pago === false || lerDataBR(quando) > dia(hoje) || (n <= 1 && !!vencimento && vencimento !== quando);
    const d = deduzirPagamento(dados, { natureza, tipo: fixa || ate ? 'Recorrente' : n > 1 ? 'A Prazo' : 'À Vista', descricao, loja, categoria: cat.categoria, subcategoria: cat.subcategoria || subSugerida, contaId: conta, forma: f, cartaoId: cartao?.id || '', semForma }, hoje);
    if (d.contaId && !conta) deduzido.push('contaId');
    if (d.forma && !f) deduzido.push('forma');
    if (d.cartaoId && !cartao) deduzido.push('cartaoId');
    conta = d.contaId; f = d.forma; cartao = (dados.cartoes || []).find((c) => c.id === d.cartaoId) || null;
  }
  const credito = f === 'credito' && !!cartao;
  // a pessoa disse quando cai a 1ª parcela, ou a compra ainda vai acontecer: vale essa data, e não a fatura de hoje
  const marcada = n > 1 && !!(vencimento || quando) && (primeira || lerDataBR(quando) > dia(hoje));
  const venc = credito && !marcada ? dataBR(faturaDaCompra(cartao, lerDataBR(quando)).vencimento) : vencimento || quando;
  return {
    natureza, descricao: descricao || cat.subcategoria || subSugerida || cat.categoria, valor: centavos(Number(valor) || 0),
    ...cat, ...(subSugerida ? { subSugerida } : {}), contaId: conta || '', dataLancamento: quando, vencimento: venc, forma: f, cartaoId: cartao?.id || '',
    ...(ate ? { ate } : {}), // a última vez de uma conta que se repete
    ...(loja ? { loja } : {}), ...(n > 1 && parcelaAtual ? { parcelaAtual } : {}), ...(n > 1 && pagas ? { pagas } : {}),
    tipo: fixa || ate ? 'Recorrente' : n > 1 ? 'A Prazo' : 'À Vista', parcelas: n, tipoValor: n > 1 ? tipoValor : 'total', periodicidade: 'Mensal', primeira: marcada,
    pago: !credito && n <= 1 && lerDataBR(quando) <= dia(hoje) && (pago ?? lerDataBR(venc) <= dia(hoje)), compoeResumo: receita, observacao,
    ...(pagoDito === null || pagoDito === undefined ? {} : { pagoDito }), ...(deduzido.length ? { deduzido } : {}),
  };
}

const vezesAte = (f) => { const n = quantasVezes(lerDataBR(f.vencimento), lerDataBR(f.ate)); return `${n} ${n === 1 ? 'vez' : 'vezes'}`; };
/** O que o rascunho diz, em linhas, para a pessoa conferir. O que falta aparece como pendente. */
export function descreverRascunho(dados, f) {
  const conta = dados.contas.find((c) => c.id === f.contaId);
  const cartao = f.cartaoId && (dados.cartoes || []).find((c) => c.id === f.cartaoId);
  const parcelada = f.tipo === 'A Prazo' && f.parcelas > 1;
  const cada = parcelada ? (f.tipoValor === 'parcela' ? f.valor : centavos(f.valor / f.parcelas)) : 0;
  let passa = 0;
  if (cartao?.tipo === 'credito' && cartao.limite > 0 && f.natureza !== 'Receita') {
    const falta = parcelada ? cada * (f.parcelas - (f.parcelaAtual || 1) + 1 - (f.pagas?.length || 0)) : f.valor;
    passa = centavos(limiteUsado(dados.lancamentos, cartao) + falta - cartao.limite);
  }
  return [
    ['Descrição', f.descricao],
    ...(f.loja ? [['Loja', f.loja]] : []),
    ['Valor', `${dinheiro(f.valor)}${f.parcelas > 1 ? (f.tipoValor === 'parcela' ? ` por parcela, em ${f.parcelas}x` : ` em ${f.parcelas}x`) : ''}${f.tipo === 'Recorrente' ? ' todo mês' : ''}`],
    [f.sugestao ? 'Categoria (sugestão)' : 'Categoria', f.subcategoria ? `${f.categoria} · ${f.subcategoria}` : f.categoria || 'Falta escolher'],
    [f.natureza === 'Receita' ? 'Entra em' : 'Sai de', conta?.nome || 'Falta escolher'],
    ...(f.natureza === 'Receita' ? [] : f.forma ? [['Forma', FORMAS[f.forma]]] : f.pago ? [['Forma', 'Falta escolher']] : []),
    ...(cartao ? [['Cartão', `${cartao.apelido || conta?.nome || 'Cartão'} •••• ${cartao.final}`]] : []),
    ...(parcelada ? [['Cada parcela', dinheiro(cada)]] : []),
    ...(f.tipo === 'Recorrente' ? [['Começa em', f.vencimento], ['Vai até', f.ate ? `${f.ate}, ${vezesAte(f)}` : 'Sem data para acabar']] : [['Data', f.dataLancamento]]),
    ...(f.tipo !== 'Recorrente' && (cartao?.tipo === 'credito' || f.vencimento !== f.dataLancamento) ? [[f.parcelas > 1 ? `${f.parcelaAtual || 1}ª parcela` : 'Vence', f.vencimento]] : []),
    ...(f.pagas?.length ? [['Já pagas', f.pagas.length === 1 ? 'A 1ª parcela' : `Da 1ª à ${f.pagas.at(-1)}ª`]] : f.parcelaAtual > 1 ? [['Começa na', `${f.parcelaAtual}ª parcela`]] : []),
    ...(f.tipo === 'Recorrente' ? [] : [['Situação', f.pago ? (f.natureza === 'Receita' ? 'Recebido' : 'Pago') : 'A pagar']]),
    ...(f.observacao ? [['Observação', f.observacao]] : []),
    ...(passa > 0 ? [['Atenção', `Passa do limite do cartão em ${dinheiro(passa)}`]] : []),
  ];
}

// "vou ter uma despesa nova todo mês a partir de março"
const VEM_GASTO = /\b(?:vou ter|terei|vai ter|tenho|surgiu|(?:quero|preciso|tenho que|queria|vou|pode) (?:lancar|anotar|adicionar|incluir|colocar|registrar|cadastrar))\b (?:mais )?(?:um|uma|outr[oa])? ?(?:nov[oa] )?(?:gasto|despesa|conta|mensalidade|assinatura|entrada|receita|lancamento)\b/;
const RE_INICIO = /\b(?:a partir|a come[çc]ar|come[çc]ando|come[çc]a) (?:de|do|em|no)(?: m[êe]s de)? (janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|m[êe]s que vem|pr[óo]ximo m[êe]s)(?: de \d{4})?/i;

/** Pediu para lançar e não disse o valor: o que falta perguntar, sem mandar a pessoa para outra tela. */
function pedidoSemValor(t) {
  if (/\?|\b(quanto|quantos|quantas|quais|qual|onde|quando|como|posso|devo|apag|exclu|edit)/.test(t) || lerValor(semAcento(numerosFalados(t)))) return false;
  return VEM_GASTO.test(t) || (VERBO_LANCA.test(t) && /\b(gasto|despesa|conta|compra|entrada|receita|lancamento|mensalidade|assinatura)\b/.test(t));
}

/** A fala limpa, com a observação à parte e os nomes dos campos já lidos. */
function lerPedido(fala, dados) {
  const { resto, observacao } = separar(escreverMarcas(corrigirNomes(limparFala(fala), dados)), dados);
  return { resto, observacao, original: juntarDatas(lerRotulos(semRecomeco(numerosFalados(resto)))) };
}

const PAGUEI = /^(?:eu )?(?:ja )?(?:paguei|comprei) /;
/** O convite do cartão: pede o que falta em vez de completar por conta própria. */
export const pedirConfirmacao = (f) => { const falta = pendencias(f); return falta.length ? `Anotei. Só falta ${oQueFalta(falta)}.` : 'Confere antes de eu salvar:'; };

function lerLancamento(fala, dados, hoje) {
  const { resto, observacao, original } = lerPedido(fala, dados);
  const t = semAcento(original);
  const pedido = pedeLancamento(resto);
  const entrada = VERBO_ENTRADA.test(t) && !VERBO_SAIDA.test(t);
  const pergunta = /\b(quanto|quantos|quantas|quais|qual|onde|quando|como|posso|devo)\b/.test(t);
  if ((!pedido && (pergunta || /\?/.test(semConversaFiada(fala)))) || !(pedido || VERBO_SAIDA.test(t) || VERBO_ENTRADA.test(t) || VERBO_LANCA.test(t) || VEM_GASTO.test(t) || RE_INICIO.test(original) || lerIntervalo(t, hoje))) return null;
  const v = lerValor(t);
  if (!v) return null;
  return semRepetir(montarFalado(t, original, v, entrada || /\b(entrada|receita)\b/.test(t), dados, hoje, observacao));
}

/** O valor e as parcelas têm campo próprio: ditos de novo na observação, saem dela. */
function semRepetir(f) {
  if (!f.observacao) return f;
  const cada = f.parcelas > 1 ? centavos(f.valor / f.parcelas) : f.valor;
  const observacao = f.observacao.split('\n').map((linha) => {
    let x = linha.replace(/(?:(?:no|com|de|em) )?(?:valor (?:total )?(?:de )?)?r\$ ?(\d[\d.]*(?:,\d{1,2})?)(?: reais)?/gi, (tudo, n) => { const v = paraNumero(n); return Math.abs(v - f.valor) < 0.005 || Math.abs(v - cada) < 0.005 ? ' ' : tudo; });
    if (f.parcelas > 1) x = x.replace(new RegExp(`(?:(?:dividid[oa] )?em )?\\b${f.parcelas} ?(?:x|vezes|parcelas)\\b(?: (?:de|sem juros))?`, 'gi'), ' ');
    if (x === linha) return linha;
    x = x.replace(/\s+/g, ' ').replace(/^[\s,.;:•-]+|[\s,;:-]+$/g, '').replace(/ ([,.;])/g, '$1');
    return x && `${/^•/.test(linha) ? '• ' : ''}${maiuscula(x)}`;
  }).filter(Boolean).join('\n');
  return { ...f, observacao };
}

// ---------- Lançamento falado ----------

const UNIDADES = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };

/** "quinze reais e noventa" → "15,90 reais": o ditado nem sempre escreve em algarismos. */
export function numerosFalados(texto) {
  const partes = String(texto).replace(/(?<![\d.,])(\d{1,3}) mil(?: (?:e )?(\d{1,3})(?![\d.,]| ?(?:x\b|vezes|parcelas)))?(?![\p{L}])/giu, (_, m, c) => String(m * 1000 + Number(c || 0))).split(/(\s+)/).filter((x) => x.trim());
  const saida = [];
  const limpo = (p) => semAcento(p || '').replace(/[.,!?]+$/, '');
  for (let i = 0; i < partes.length; i++) {
    const p = limpo(partes[i]);
    const artigo = (p === 'um' || p === 'uma') && !/^(mil|real|reais|vez|vezes)$/.test(limpo(partes[i + 1]));
    if (artigo || !(p in UNIDADES || p === 'mil')) { saida.push(partes[i]); continue; }
    // "duas portas", "três quartos": quantidade pequena de uma coisa fica por extenso
    if (UNIDADES[p] > 1 && UNIDADES[p] <= 10 && /s$/.test(limpo(partes[i + 1])) && !/^(reais|vezes|parcelas|prestacoes|centavos|contos|pilas|meses|dias|nas|nos|das|dos|tres|seis|\d.*)$/.test(limpo(partes[i + 1])) && !/[.,]$/.test(partes[i])) { saida.push(partes[i]); continue; }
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
    .replace(/\b(?:primeiro|1[ºo°]) de (?=\p{L})/giu, '1 de ').replace(/\bdia primeiro\b/gi, 'dia 1').replace(/\bdia (\d{1,2}) do (\d{1,2})(?: de (\d{4}))?\b/gi, (_, d, m, a) => `${d}/${m}${a ? `/${a}` : ''}`)
    .replace(/\b(\d{1,3}(?:\.\d{3})+) (\d{2})(?![\d.,]| ?(?:x\b|vezes|parcelas|de\b|polegadas|litros|portas))/g, '$1,$2')
    .replace(/(\d+) (?:reais|real) e (\d{1,2})(?: centavos)?\b/gi, (_, r, c) => `${r},${c.padStart(2, '0')} reais`)
    .replace(/(\d+) e (\d{2})(?: reais| centavos)?(?![\d,]| ?(?:x\b|vezes|parcelas))/gi, (_, r, c) => `${r},${c} reais`)
    .replace(/(\d+) e meio\b/gi, '$1,50');
}

/** O pedido sem a observação, e a observação já resumida. */
export const separar = (fala, dados) => separarObservacao(fala, {
  achaValor: (x) => { const v = lerValor(semAcento(numerosFalados(x))); if (!v) return -1; const i = lerValor(semAcento(x))?.de ?? semAcento(x).indexOf(v.trecho); return i < 0 ? 0 : i; },
  soDados: (x) => !descricaoDe(semConversaFiada(lerRotulos(numerosFalados(x))), dados.contas),
});

/**
 * O que foi falado ("combustível 15 reais hoje") vira um rascunho de lançamento;
 * sem valor, null. Com `parcial`, o que deu para entender volta com `falta`
 * dizendo o que perguntar ('valor' ou 'descricao'). `natureza` é a aba aberta:
 * vale quando a fala não diz se é gasto ou entrada.
 */
export function entenderFala(fala, dados, hoje = new Date(), { parcial = false, natureza = 'Despesa' } = {}) {
  const { observacao, original } = lerPedido(desgrudar(fala), dados);
  const t = semAcento(original);
  const v = lerValor(t);
  if (!v && !parcial) return null;
  const saida = VERBO_SAIDA.test(t);
  const receita = !saida && (natureza === 'Receita' || VERBO_ENTRADA.test(t) || /\b(entrada(?! d[oa]s? )|receita|salario|freela)\b/.test(t));
  const f = semRepetir(montarFalado(t, original, v, receita, dados, hoje, observacao));
  const falta = [...(v ? [] : ['valor']), ...(f.semDescricao ? ['descricao'] : [])];
  return falta.length > 1 ? null : { ...f, falta: falta[0] || '' };
}

/** "data de vencimento, 25 de dezembro": a pausa entre o nome da data e a data não separa as duas. */
const juntarDatas = (texto) => texto.replace(/((?<![\p{L}])(?:data|dia|venc(?:e|eu|endo|imento)|parcela|comprad[oa]|compra|pagamento)(?: (?:da|de|do|para|o|a|compra|pagamento|lan[çc]amento|vencimento|[ée]|foi|ser[áa]|em|no|na|dia))*)\s*[,:.]\s*(?=(?:(?:no |em |[ée] |foi |ser[áa] )?(?:dia )?\d{1,2}(?:[ºo°]? de \p{L}|\/\d)|(?:no )?dia \d|hoje|ontem|anteontem|amanh[ãa]))/giu, '$1 ');

const DATA_DITA = `(hoje|amanha|(?:dia )?\\d{1,2} de ${RE_MES}(?: (?:de|do ano de) \\d{4})?|dia \\d{1,2}|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)`;
const RE_VENCE = new RegExp(`\\b(?:(?:data|dia) (?:de |do |para )?(?:o )?pagamento|venc(?:e|eu|endo|imento)|((?:1[ªa]?|primeira) parcela|primeiro (?:vencimento|pagamento)))(?: (?:e|foi|no|na|para|pro|em|o|a|todo|vence|sera|cai|vai|ser|data|de))* ${DATA_DITA}`);
/** "vence dia 10", "primeira parcela em 5 de janeiro": a próxima vez que esse dia chega. Devolve { data, resto, primeira } ou null. */
function lerVencimento(t, hoje) {
  const x = t.match(RE_VENCE);
  const p = x && lerPeriodo(`vai ${x[2]}`, hoje);
  if (!p) return null;
  let d = p.de;
  // "vencimento 20 de dezembro", dito no dia 25: já venceu, não é do ano que vem
  if (d < dia(hoje) && (/^dia \d+$/.test(x[2]) || (dia(hoje) - d) / 864e5 > 45)) d = /^dia \d+$/.test(x[2]) ? new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()) : /\d{4}|\/\d+\//.test(x[2]) ? d : new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
  return { data: dataBR(d), resto: t.replace(x[0], ' '), primeira: !!x[1] };
}

const JA_FOI = /\b(comprei|comprad[oa]s?|paguei|gastei|foi|foram|recebi|ganhei|caiu|entrou|torrei|data da compra)\b/;
const VAI_SER = /\b(vou|vai|vao|agendad[oa]|programad[oa]|a (?:pagar|receber))\b/;
/**
 * O dia citado, ou null. Sem o ano, é a última vez que esse dia passou; só é a próxima se
 * a frase fala do que vem, ou se ele chega em até 45 dias e nada diz que a compra já foi
 * ("dia 5 de janeiro", dito em dezembro).
 */
export function lerDia(t, hoje) {
  const x = t.match(new RegExp(`\\b(\\d{1,2})[ºo°]? de ${RE_MES}(?: (?:de|do ano de) (\\d{4}))?`)) || t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (x) {
    const h = dia(hoje), d = Number(x[1]), m = /\d/.test(x[2]) ? x[2] - 1 : MESES.indexOf(x[2]);
    if (m < 0 || m > 11 || d < 1 || d > 31) return null;
    const em = (ano) => new Date(ano, m, Math.min(d, diasNoMes(ano, m)));
    if (x[3]) return em(x[3].length === 2 ? 2000 + Number(x[3]) : Number(x[3]));
    const passou = em(h.getFullYear()) <= h ? em(h.getFullYear()) : em(h.getFullYear() - 1);
    const vem = em(h.getFullYear()) > h ? em(h.getFullYear()) : em(h.getFullYear() + 1);
    return VAI_SER.test(t) || (!JA_FOI.test(t) && passou < h && (vem - h) / 864e5 <= 45) ? vem : passou;
  }
  const p = lerPeriodo(t, hoje);
  return p && p.tipo === 'dias' && p.de.getTime() === p.ate.getTime() ? p.de : null;
}

const ORDINAL = { primeir: 1, segund: 2, terceir: 3, quart: 4, quint: 5, sext: 6, setim: 7, oitav: 8, non: 9, decim: 10, vigesim: 20, trigesim: 30, quadragesim: 40 };
const NUM_DITO = `(?:\\d{1,3}(?:[ºªo°]|a(?![a-z]))?|(?:(?:${Object.keys(ORDINAL).join('|')})[ao]s? ?){1,2}|${Object.keys(UNIDADES).join('|')})`;
const numeroDito = (x) => (/\d/.test(x) ? parseInt(x, 10) : UNIDADES[x.trim()] ?? x.trim().split(/\s+/).reduce((s, w) => s + (ORDINAL[w.replace(/[ao]s?$/, '')] || 0), 0));
const PAGAS_DITAS = [
  new RegExp(`(?:\\bja )?\\b(?:paguei|pagamos|quitei|(?:foram|estao|tao) pagas?) (?:as )?(?:primeiras (${NUM_DITO})|(${NUM_DITO}) primeiras)(?: parcelas| prestacoes)?`),
  new RegExp(`(?:\\bja )?\\b(?:paguei|pagamos|quitei) (${NUM_DITO}) (?:parcelas|prestacoes)`),
  new RegExp(`\\b(?:as )?(?:primeiras (${NUM_DITO})|(${NUM_DITO}) primeiras)(?: parcelas| prestacoes)?(?: ja)? (?:foram|estao|tao) pagas?`),
];
const COMECA_NA = new RegExp(`(?:\\b(?:registr|lanc|anot|coloc)[a-z]* )?\\b(?:a partir|comecando|comeca|a comecar|iniciando|desde) (?:da |na |pela |de |a )?(${NUM_DITO}) (?:parcela|prestacao)`);
const VENCE_DIA = /(?:\bvenc[a-z]*,? )?\b(?:todo |no )?dia (\d{1,2})\b(?!\/| de [a-z])(?: (?:de cada mes|do mes|todo mes))?/;
const A_PARTIR = /\b(?:(?:venc[a-z]*|a partir)(?: (?:em|de|do|no|dia|data))*) (\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/;

/** "já paguei as nove primeiras, registra a partir da décima, todo dia 10 a partir de 10/01/2027". */
function lerParcelas(original) {
  let resto = original;
  const tira = (re) => {
    const x = semAcentoMesmoTamanho(resto).match(re);
    if (x) resto = `${resto.slice(0, x.index)} | ${resto.slice(x.index + x[0].length)}`;
    return x;
  };
  let pagas = 0, inicial = 0;
  for (const r of PAGAS_DITAS) { const x = !pagas && tira(r); if (x) pagas = numeroDito(x[1] || x[2]); }
  const c = tira(COMECA_NA);
  if (c) inicial = numeroDito(c[1]);
  if (!pagas && !inicial) return null;
  const d = tira(A_PARTIR), dia_ = tira(VENCE_DIA);
  if (d) tira(/\bvenc[a-z]*(?: (?:todo|sempre))?/);
  return { resto, pagas, inicial, data: d && { d: Number(d[1]), m: d[2] - 1, a: d[3] && (d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3])) }, diaDoMes: Number(dia_?.[1]) || 0 };
}
const semAcentoMesmoTamanho = (t) => [...String(t)].map((c) => { const s = semAcento(c); return s.length === c.length ? s : c; }).join('').toLowerCase();

/** A data dita é a da parcela que vem agora (a `k`); as já pagas ficam nos meses de antes. */
function comParcelas(f, p, dados, hoje) {
  const k = Math.min(f.parcelas, p.inicial || p.pagas + 1);
  const h = dia(hoje);
  const em = (a, m, d) => new Date(a, m, Math.min(d, diasNoMes(new Date(a, m, 1).getFullYear(), new Date(a, m, 1).getMonth())));
  let vez;
  if (p.data) vez = em(p.data.a || h.getFullYear() + (em(h.getFullYear(), p.data.m, p.data.d) < h ? 1 : 0), p.data.m, p.data.d);
  else if (p.diaDoMes) { vez = em(h.getFullYear(), h.getMonth(), p.diaDoMes); if (vez < h) vez = em(h.getFullYear(), h.getMonth() + 1, p.diaDoMes); } else vez = lerDataBR(f.vencimento) || h;
  // sem "já paguei", o lançamento começa na parcela dita; com, entram todas desde a primeira
  const pagas = Math.min(f.parcelas, p.pagas);
  const primeira = pagas ? em(vez.getFullYear(), vez.getMonth() - (k - 1), p.data?.d || p.diaDoMes || vez.getDate()) : vez;
  const data = dataBR(primeira);
  return { ...f, dataLancamento: data, vencimento: data, primeira: true, pago: false, parcelaAtual: pagas ? 1 : k, ...(pagas ? { pagas: Array.from({ length: pagas }, (_, i) => i + 1) } : {}) };
}

/** Lojas que vendem de tudo: ditas junto do produto, são a loja, com ou sem "na". */
const VAREJO = /^(amazon|mercado livre|casas bahia|magazine luiza|magalu|americanas|shopee|aliexpress|shein|fast shop|kabum|ponto|ponto frio|leroy merlin)$/;
const varejoEm = (texto) => marcasEm(texto).find((x) => VAREJO.test(semAcento(x.marca.nome)));
/** A loja citada na observação, para o campo Loja que ficou vazio. */
export const lojaNaObservacao = (texto) => varejoEm(String(texto || ''))?.escrita || '';

/** "na Amazon", "pela Magazine Luiza": a loja tem campo próprio e sai do nome. */
function separarLoja(texto, contas) {
  const bancos = new Set(bancosCitaveis(contas).map(([, b]) => semAcento(b.nome)));
  for (const x of marcasEm(texto)) {
    if (x.marca.tipo !== 'empresa' || bancos.has(semAcento(x.escrita))) continue;
    const antes = texto.slice(0, x.de).match(/(?<![\p{L}\p{N}])(?:n[ao]s?|pel[ao]|da loja|do site|na loja|no site)\s+$/iu);
    if (antes) return { loja: x.escrita, resto: `${texto.slice(0, antes.index)} | ${texto.slice(x.ate)}` };
  }
  // "PS5 Amazon", "geladeira 2000 Casas Bahia": sobrando o produto, o produto é o nome
  const x = varejoEm(texto);
  if (x && !bancos.has(semAcento(x.escrita))) {
    const resto = `${texto.slice(0, x.de)} | ${texto.slice(x.ate)}`;
    if (descricaoDe(semConversaFiada(resto), contas)) return { loja: x.escrita, resto };
  }
  return { loja: '', resto: texto };
}

function montarFalado(t, original, v, receita, dados, hoje, observacao = '') {
  if (/\b\d{1,3} ?(x\b|vezes|parcelas|prestacoes)/.test(t)) {
    const p = lerParcelas(original);
    if (p) {
      const f = montarFalado(semAcento(p.resto), p.resto, v, receita, dados, hoje, observacao);
      if (f.parcelas > 1) return comParcelas(f, p, dados, hoje);
    }
  }
  // "de 20 de março a 20 de outubro de 2027": repete todo mês e tem fim
  const periodo = lerIntervalo(t, hoje);
  if (periodo) {
    const resto = semIntervalo(original, periodo).replace(/(?<![\p{L}])(?:todos? (?:os )?m[êe]s(?:es)?|cada m[êe]s|por m[êe]s|mensa(?:l|is)|mensalmente)(?![\p{L}])/giu, ' | ');
    const data = dataBR(periodo.de);
    return { ...montarFalado(semAcento(resto), resto, v, receita, dados, hoje, observacao), dataLancamento: data, vencimento: data, ate: dataBR(periodo.ate), pago: false, tipo: 'Recorrente', parcelas: 1, tipoValor: 'total', primeira: false };
  }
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
    return { ...f, dataLancamento: data, vencimento: data, pago: false, ...(f.parcelas > 1 ? { primeira: true } : { tipo: 'Recorrente' }) };
  }
  const venc = lerVencimento(t, hoje);
  const quando = lerDia(venc ? venc.resto : t, hoje);
  const parc = t.match(/\b(\d{1,3}) ?(x\b|vezes|parcelas|prestacoes)/);
  const divida = !receita && falaDeDivida(t);
  let forma = /\bpix\b/.test(t) ? 'pix' : /\bdebito\b/.test(t) ? 'debito' : /\bcredito\b/.test(t) ? 'credito' : /\bem dinheiro\b|\bno dinheiro\b/.test(t) ? 'dinheiro' : /\bcartao\b|parcelad/.test(t) ? 'credito' : '';
  // "no cartão", com cartão de crédito e de débito cadastrados: qual dos dois, quem diz é a pessoa
  if (forma === 'credito' && !/\bcredito\b|parcelad/.test(t) && !(parc?.[1] > 1) && ['credito', 'debito'].every((x) => (dados.cartoes || []).some((c) => c.tipo === x)) && !/\bfinal \d{4}\b/.test(t)) forma = '';
  const cat = categoriaDita(t, dados);
  // "PS5" é o PlayStation 5: o nome inteiro traz a categoria e o logo certos
  const semCat = (cat ? `${original.slice(0, cat.de)} | ${original.slice(cat.ate)}` : original).replace(/(?<![\p{L}\p{N}])ps ?([45])(?![\p{L}\p{N}])/giu, 'PlayStation $1');
  // pagar a fatura não é comprar no crédito: o dinheiro sai da conta
  if (divida && forma === 'credito') forma = '';
  // "em 12 vezes no Nubank": parcelou no banco em que tem cartão
  if (!forma && !receita && !divida && parc?.[1] > 1 && (dados.cartoes || []).some((c) => c.tipo === 'credito' && lerBanco(t, dados)?.ids.includes(c.contaId))) forma = 'credito';
  // o nome dito com todas as letras vale mais que o que sobra da frase
  const nomear = (x) => descricaoDe(x, dados.contas, listaDeCategorias(dados));
  const dito = nomeDito(semCat);
  const { loja, resto: semLoja } = receita ? { loja: '', resto: semCat } : separarLoja(semCat, dados.contas);
  let descricao = (dito && nomear(dito)) || nomear(semConversaFiada(semLoja)) || loja;
  // "cadeira para o trabalho": a categoria é a que a pessoa apontou
  const trabalho = !receita && !cat && /\b(?:para|pra|pro) (?:o |meu )?(?:trabalho|servico)\b/.test(t) && listaDeCategorias(dados).find((c) => c.nome === 'Trabalho');
  // "paguei o cartão do Itaú": aí, sim, o cartão é o assunto
  if (divida && (!descricao || /^fatura$/i.test(descricao))) descricao = 'Fatura do cartão';
  const naoPago = /\bnao (paguei|recebi|(foi|esta|ta) pag[oa])\b|\ba (pagar|receber)\b|\bvou (pagar|receber)\b|\bpendente\b|\bem aberto\b/.test(t);
  // o começo da descrição é o gasto; o resto é companhia, lugar ou motivo ("almoço com a família")
  const comeco = descricao.split(/ - | (?:com|no|na|nos|nas|em|para|pra|pro) /i)[0];
  const principal = comeco !== descricao && sugerirCategoria(comeco, { categorias: listaDeCategorias(dados), lancamentos: dados.lancamentos, receita });
  const f = rascunho(dados, {
    natureza: receita ? 'Receita' : 'Despesa', descricao, valor: v?.valor, forma, observacao: escreverObservacao(observacao),
    ...(cat ? { categoria: cat.categoria, subcategoria: cat.subcategoria } : trabalho ? { categoria: 'Trabalho', subcategoria: '' } : principal ? { categoria: principal.categoria, sugestao: true } : {}), loja: loja || (receita ? '' : lojaNaObservacao(observacao)),
    data: quando ? dataBR(quando) : '', primeira: !!venc?.primeira, tipoValor: v?.parcela ? 'parcela' : 'total',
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
  const nomes = semAcento([filtro?.nome || '', ...dados.contas.map((c) => c.nome), ...bancosCitaveis(dados.contas).map(([, b]) => b.nome)].join(' '));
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
  original = desgrudar(original);
  const t = semAcento(original).trim();
  const feito = (texto, mais_ = {}) => ({ texto, entendeu: true, ctx, conversa: true, ...mais_ }); // `conversa`: não é resposta sobre números
  const triste = cuidado(t);
  if (triste) return feito(triste, { certo: true });
  // respondendo "foi 50 ou 60?": só agora o lançamento fica pronto
  const outroGasto = ctx.duvida && ((f) => f && !f.semDescricao)(lerLancamento(original, dados, hoje));
  if (ctx.duvida && outroGasto) ctx = {};
  if (ctx.duvida && t.length < 80) {
    if (/^(nao|deixa|cancela|esquece|nada)\b(?! foi)/.test(t) && !/\d/.test(t)) return feito('Tudo bem, não lancei nada.', { certo: true, ctx: {} });
    const d = responderDuvida(ctx.duvida, original);
    const outra = d && perguntaDaDuvida(d);
    if (outra) return feito(outra, { certo: true, ctx: { espera: d.base, duvida: d } });
    const f = d && entenderFala(d.base, dados, hoje, { parcial: true });
    if (f && !f.falta) return feito(pedirConfirmacao(f), { rascunho: f, certo: true, ctx: {} });
    if (f?.falta === 'descricao') return feito(PERGUNTA_NOME, { certo: true, ctx: { espera: d.base } });
    if (!d && !/\?|\b(quanto|quais|qual|como|onde|quando)\b/.test(t) && t.split(/\s+/).length < 5) return feito(perguntaDaDuvida(ctx.duvida), { certo: true, ctx });
    ctx = {};
  }
  // respondendo "Qual é o valor?": junta com o pedido de antes
  if (ctx.espera && t.length < 80 && !/\?|\b(quanto|quais|qual|como|onde|quando)\b/.test(t)) {
    if (/^(nao|deixa|cancela|esquece|nada)\b/.test(t)) return feito('Tudo bem, não lancei nada.', { certo: true, ctx: {} });
    const inteiro = `${ctx.espera} ${original}`;
    const f = entenderFala(inteiro, dados, hoje, { parcial: true });
    if (f?.falta === 'descricao') return feito(PERGUNTA_NOME, { certo: true, ctx: { espera: inteiro } });
    if (f && !f.falta) return feito(pedirConfirmacao(f), { rascunho: f, certo: true, ctx: {} });
  }
  // "paguei a luz": já é um gasto; o cartão pede o valor junto com o resto
  if (!ctx.espera && PAGUEI.test(t) && t.split(/\s+/).length <= 7 && !/\?|\d|\b(quanto|quais|qual|quando|como|tudo|contas|caro|nada)\b/.test(t) && !lerValor(semAcento(numerosFalados(t)))) {
    const f = entenderFala(original, dados, hoje, { parcial: true });
    if (f?.falta === 'valor' && f.categoria) return feito(pedirConfirmacao(f), { rascunho: f, certo: true, ctx: {} });
  }
  if (pedidoSemValor(t)) return feito('Qual é o valor? Me diga também do que é, se ainda não disse. Eu preparo e você só confirma.', { certo: true, ctx: { espera: original } });
  let novo = lerLancamento(original, dados, hoje);
  const incerto = novo && lerDuvida(semRecomeco(original));
  if (incerto) {
    const pergunta = perguntaDaDuvida(incerto);
    if (pergunta) return feito(pergunta, { certo: true, ctx: incerto.dois.length ? {} : { espera: original, duvida: incerto } });
    novo = lerLancamento(incerto.base, dados, hoje) || entenderFala(incerto.base, dados, hoje) || novo;
  }
  if (novo) return feito(pedirConfirmacao(novo), { rascunho: novo, certo: true });
  const papo = lerConversa(original.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), ctx.papo);
  if (papo) return feito(conversar(tom, papo, ctx.papo), { certo: true, papo, ctx: { ...ctx, papo } });
  if (/o que (voce |vc )?(faz|sabe|consegue)\b|como (voce |vc )?funciona|\bajuda\b$/.test(t)) return feito(AJUDA, { certo: true });
  if (/obrigad|\bvaleu\b(?! a pena)|\bshow\b$/.test(t) && t.length < 40 && !/\b(quant[oa]s?|qual|quais|onde|quando|posso)\b/.test(t)) return feito(falar(tom, 'obrigado'), { certo: true });

  // "quanto de limite tem o Itaú?": sai da conta dos cartões, nunca da IA
  if (/\blimite\b/.test(t) && !/categoria|teto|orcamento|por mes|aument|definir|como |gast|\bdia|diari/.test(t)
    && (/cart|disponivel|livre|sobr|resta|quanto|qual/.test(t))) return feito(respostaLimites(dados, t, hoje), { certo: true, assunto: 'fatura' });

  if (/\blivres?\b/.test(t) && /quanto|qual|meu|saldo|dinheiro/.test(t) && !RE_QUANDO.test(t)) return { texto: respostaLivre(dados, hoje), entendeu: true, certo: true, assunto: 'livre', ctx: {} };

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
    const d = lerDuvida(semRecomeco(original)), pergunta = d && entenderFala(original, dados, hoje) && perguntaDaDuvida(d);
    if (pergunta) return feito(pergunta, { certo: true, ctx: d.dois.length ? {} : { espera: original, duvida: d } });
    const f_ = entenderFala(d ? d.base : original, dados, hoje);
    if (f_ && !f_.falta) return feito(pedirConfirmacao(f_), { rascunho: f_, certo: true });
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
