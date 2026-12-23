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
import { BANCOS } from '../dados/bancos.js';
import { listaDeCategorias } from '../dados/categorias.js';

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
  let x;
  if (/\banteontem\b/.test(t)) return um(mais(h, -2), 'anteontem');
  if (/\bontem\b/.test(t)) return um(mais(h, -1), 'ontem');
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
    const d = new Date(a, Number(x[1]) > h.getDate() && !futuro ? m - 1 : m, Number(x[1]));
    return um(d, `no dia ${curta(d)}`);
  }
  if (/\bhoje\b/.test(t) && !/ate hoje/.test(t)) return um(h, 'hoje');
  if (/mes passado|ultimo mes|mes anterior/.test(t)) { const d = new Date(a, m - 1, 1); return mesInteiro(d.getFullYear(), d.getMonth(), 'no mês passado'); }
  if (/mes que vem|proximo mes/.test(t)) { const d = new Date(a, m + 1, 1); return mesInteiro(d.getFullYear(), d.getMonth(), 'no mês que vem'); }
  if ((x = t.match(new RegExp(`\\b${RE_MES}(?: de (\\d{4}))?\\b`)))) {
    const mes = MESES.indexOf(x[1]);
    const ano = x[2] ? Number(x[2]) : anoDoMes(mes, h, futuro);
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
  return antes > 0.005 ? { antes, agora, v: (agora - antes) / antes } : null;
}

// ---------- Filtro ("com mercado", "no Itaú") ----------

const APELIDOS = { delivery: /delivery|ifood|i-food|lanche|rappi/, combustivel: /gasolina|combustivel|etanol|alcool|diesel/, aplicativo: /\buber\b|\b99\b|aplicativo/, mercado: /\bmercado\b(?! pago)|supermercado/, assinaturas: /assinatura/ };
const NOME_HABITO = { delivery: 'delivery e lanches', combustivel: 'combustível', aplicativo: 'carro por aplicativo', mercado: 'mercado', assinaturas: 'assinaturas' };

export function lerFiltro(t, dados) {
  for (const [id, re] of Object.entries(APELIDOS)) if (re.test(t)) return { nome: NOME_HABITO[id], passa: (l) => habitoDe(l)?.id === id };
  const cats = listaDeCategorias(dados);
  for (const c of cats) for (const s of c.subcategorias || []) {
    const n = semAcento(s);
    if (n.length > 3 && t.includes(n)) return { nome: s.toLowerCase(), passa: (l) => semAcento(l.subcategoria) === n };
  }
  for (const c of cats) {
    const n = semAcento(c.nome);
    if (n !== 'outros' && t.includes(n)) return { nome: c.nome.toLowerCase(), passa: (l) => semAcento(l.categoria) === n };
  }
  const banco = lerBanco(t, dados);
  if (banco) return { nome: banco.nome, onde: true, passa: (l) => banco.ids.includes(l.contaId || 'c_padrao') };
  const x = t.match(/\b(?:com|no|na|em|de) ([a-z0-9][a-z0-9&'.-]{2,})/g) || [];
  for (const trecho of x) {
    const termo = trecho.split(' ')[1];
    if (NAO_E_TERMO.test(termo)) continue;
    return { nome: `“${termo}”`, passa: (l) => semAcento(`${l.descricao} ${l.categoria} ${l.subcategoria}`).includes(termo) };
  }
  return null;
}
const NAO_E_TERMO = new RegExp(`^(${MESES.join('|')}|mes|meses|semana|ano|dia|dias|hoje|ontem|anteontem|total|geral|conta|casa|que|tudo|ultim[oa]s?|passad[oa]|esse|este|essa|esta|\\d+|quanto|meu|minha|resumo|compras?|gastos?|dinheiro|credito|debito|pix)$`);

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

export const TONS = { acolhedor: 'Acolhedor', sincerao: 'Sincerão' };
const FRASES = {
  acolhedor: {
    oi: ['Oi! Estou aqui para ajudar com o seu dinheiro. O que você quer saber?', 'Oi! Pode perguntar sem pressa, a gente olha junto.'],
    elogio: ['Aí sim! Mandou bem demais, gastou {p}% menos que no período anterior. 👏', 'Que orgulho: {p}% a menos que antes. Segue assim!'],
    alerta: ['Só um toque, sem culpa: os gastos subiram {p}% em relação ao período anterior.', 'Vale olhar com carinho: {p}% a mais que antes. Dá para ajustar.'],
    lancado: ['Prontinho, anotado. Registrar é o que mais ajuda!', 'Feito! Cada anotação deixa o quadro mais claro.'],
    receita: ['Que bom, dinheiro entrando! Anotado.', 'Boa! Registrei essa entrada.'],
    negativo: ['Este mês está apertado. Vamos com calma: segure o que puder esperar.'],
    folga: ['Você está no azul, parabéns pelo cuidado.'],
    nada: ['Não achei nada aí. Se gastou e não anotou, me conta que eu lanço.'],
  },
  sincerao: {
    oi: ['Fala! Bora ver onde essa grana está indo parar?', 'E aí! Manda a pergunta que eu não vou passar pano.'],
    elogio: ['Aí sim, caralho! Mandou bem demais: {p}% menos que antes. 🔥', 'Porra, que orgulho! Cortou {p}% dos gastos. Tá jogando muito!'],
    alerta: ['Que porra é essa? Gastou {p}% a mais que antes. Segura essa mão!', 'Tá pisando na bola: {p}% acima do período anterior. Seu salário não é infinito, não.'],
    lancado: ['Anotado. Agora para de gastar, pelo menos até amanhã.', 'Lançado. Eu vi, hein.'],
    receita: ['Aí sim! Dinheiro pingando. Não torra tudo de uma vez.', 'Boa, caralho! Entrou grana. Guarda um pedaço.'],
    negativo: ['Deu ruim: o mês não fecha. Cartão na gaveta, agora.'],
    folga: ['Tá no azul. Mandou bem, só não se empolga.'],
    nada: ['Achei nada. Ou você não gastou (milagre) ou não anotou (mais provável).'],
  },
};
let giro = 0;
export function falar(tom, chave, p) {
  const l = (FRASES[tom] || FRASES.acolhedor)[chave];
  return l[giro++ % l.length].replace('{p}', p);
}

/** Elogio ou puxão de orelha, conforme a comparação. */
export function reacao(tom, c) {
  if (!c) return '';
  if (c.v <= -0.1) return falar(tom, 'elogio', Math.round(-c.v * 100));
  if (c.v >= 0.15) return falar(tom, 'alerta', Math.round(c.v * 100));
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
  if (!t.saidas.length) return juntar(`Nenhum gasto${sobre} ${periodo.nome}.`, falar(tom, 'nada'));
  const soFuturo = !t.jaSaiu.length;
  return juntar(
    soFuturo ? `${maiuscula(periodo.nome)} há ${dinheiro(t.vaiSair)} previstos${sobre}.`
      : `${maiuscula(periodo.nome)} você gastou ${dinheiro(t.gasto)}${sobre}, em ${vezes(t.jaSaiu.length)}.`,
    !soFuturo && t.vaiSair > 0 ? `Ainda vão sair ${dinheiro(t.vaiSair)} nesse período.` : '',
    '', ...(filtro || t.saidas.length < 4 ? listaTop(t.saidas) : topCats(t.saidas)), '',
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
    t.saidas.length ? '\nOnde mais foi:' : '', ...topCats(t.saidas, 3), '',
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
    return `• ${banco} final ${c.final}: ${dinheiro(f.aberto)}, vence ${curta(f.vencimento)}`;
  }));
}

export const SUGESTOES = ['Resumo do mês', 'Quanto gastei esta semana?', 'Onde estou gastando mais?', 'Me dá dicas', 'Gastei 25 no mercado', 'Quanto posso gastar?'];
const AJUDA = 'Posso responder quanto você gastou ou recebeu em qualquer período, fazer resumos, dar dicas e anotar lançamentos.\nExemplos: “quanto gastei com mercado em outubro?”, “quanto entrou de 1 a 15?”, “gastei 40 de uber ontem no Itaú”.';

// ---------- Novo lançamento ----------

const PISTAS = [
  [/ifood|i-food|rappi|delivery|lanche|pizza|hamburg/, 'Alimentação', 'Delivery'],
  [/restaurante|almoco|jantar|bar\b/, 'Alimentação', 'Restaurantes'],
  [/padaria|pao\b|cafe\b/, 'Alimentação', 'Padaria'],
  [/mercado|supermercado|atacad|feira|acougue/, 'Alimentação', 'Supermercado'],
  [/gasolina|etanol|combustivel|alcool|diesel|posto/, 'Transporte', 'Combustível'],
  [/uber|\b99\b|taxi|corrida/, 'Transporte', 'Aplicativo'],
  [/onibus|metro|passagem|trem/, 'Transporte', 'Transporte Público'],
  [/oficina|mecanico|pneu|lavagem/, 'Transporte', 'Manutenção'],
  [/farmacia|remedio/, 'Saúde', 'Farmácia'],
  [/medico|consulta|dentista/, 'Saúde', 'Consultas'],
  [/aluguel/, 'Moradia', 'Aluguel'], [/condominio/, 'Moradia', 'Condomínio'], [/\bluz\b|energia/, 'Moradia', 'Energia'], [/\bagua\b/, 'Moradia', 'Água'], [/internet/, 'Moradia', 'Internet'],
  [/netflix|spotify|prime|disney|hbo|assinatura/, 'Lazer', 'Assinaturas'],
  [/cinema|show\b|jogo|passeio|viagem/, 'Lazer', 'Saídas'],
  [/faculdade|curso|escola|livro/, 'Educação', ''],
  [/freela|venda|rendimento/, 'Renda Extra', ''],
];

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

/** Descrição: o que sobra do pedido sem verbo, valor, data e forma. */
function descricaoDe(original, trechoValor) {
  let t = ` ${original} `.replace(/[?!]/g, ' ');
  const tira = (re) => { t = t.replace(re, ' '); };
  const L = '(?<![\\p{L}\\p{N}])', R = '(?![\\p{L}\\p{N}])';
  const p = (s) => new RegExp(`${L}(?:${s})${R}`, 'giu');
  if (trechoValor) { const i = semAcento(t).indexOf(trechoValor); if (i >= 0) t = `${t.slice(0, i)} ${t.slice(i + trechoValor.length)}`; }
  tira(p('por favor|lan[çc]a(?:r)?|anota(?:r)?|registra(?:r)?|adiciona(?:r)?|coloca(?:r)?|bota(?:r)?|cria(?:r)?|um|uma|novo|nova'));
  tira(p('gastei|paguei|comprei|torrei|recebi|ganhei|entrou|caiu|gasto|despesa|entrada|receita|lan[çc]amento'));
  tira(p('hoje|ontem|anteontem|reais|real|contos?|pilas?|r\\$'));
  tira(p('(?:no|na|em|pelo|pela|com o|com a)? ?(?:cart[ãa]o(?: de)?)? ?(?:pix|d[ée]bito|cr[ée]dito|dinheiro)'));
  tira(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g);
  tira(p('dia \\d{1,2}|\\d+ ?x|em \\d+ (?:vezes|parcelas)|parcelad[oa]|todo m[êe]s|mensal|fix[oa]'));
  for (const b of Object.values(BANCOS)) if (!b.icone) tira(p(`(?:no|na|pelo|pela|do|da)? ?(?:cart[ãa]o )?(?:do |da )?${b.nome}`));
  t = t.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) t = t.replace(/^(de|da|do|no|na|em|com|para|pro|pra|o|a|e)\s+/i, '').replace(/\s+(de|da|do|no|na|em|com|para|pro|pra|o|a|e)$/i, '');
  return t ? maiuscula(t) : '';
}

function categoriaDe(dados, descricao, texto, receita) {
  const cats = listaDeCategorias(dados);
  const acha = (nome) => cats.find((c) => semAcento(c.nome) === semAcento(nome));
  // como a pessoa classificou da última vez
  const chave = semAcento(descricao);
  if (chave.length > 2) {
    const antes = [...dados.lancamentos].reverse().find((l) => semAcento(l.descricao) === chave && acha(l.categoria));
    if (antes) return { categoria: antes.categoria, subcategoria: antes.subcategoria || '' };
  }
  for (const [re, cat, sub] of PISTAS) {
    if (!re.test(texto)) continue;
    const c = acha(cat);
    if (c) return { categoria: c.nome, subcategoria: (c.subcategorias || []).find((s) => semAcento(s) === semAcento(sub)) || '' };
  }
  const resto = acha(receita ? 'Renda Extra' : 'Outros') || acha('Outros') || cats[0];
  return { categoria: resto?.nome || 'Outros', subcategoria: '' };
}

/** Monta o rascunho de um lançamento (os mesmos campos do formulário). */
export function rascunho(dados, { natureza = 'Despesa', descricao, valor, categoria, subcategoria, contaId, data, forma, cartaoId, parcelas, fixa }, texto = '', hoje = new Date()) {
  const receita = natureza === 'Receita';
  const cat = categoria ? { categoria, subcategoria: subcategoria || '' } : categoriaDe(dados, descricao, semAcento(`${texto} ${descricao}`), receita);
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
  const venc = credito ? dataBR(faturaDaCompra(cartao, lerDataBR(quando)).vencimento) : quando;
  const n = parseInt(parcelas, 10) || 1;
  return {
    natureza, descricao: descricao || cat.subcategoria || cat.categoria, valor: centavos(Number(valor) || 0),
    ...cat, contaId: conta, dataLancamento: quando, vencimento: venc, forma: f, cartaoId: cartao?.id || '',
    tipo: fixa ? 'Recorrente' : n > 1 ? 'A Prazo' : 'À Vista', parcelas: n, tipoValor: 'total', periodicidade: 'Mensal',
    pago: !credito && n <= 1 && lerDataBR(quando) <= dia(hoje), compoeResumo: receita,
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
  ];
}

function lerLancamento(t, original, dados, hoje) {
  const entrada = VERBO_ENTRADA.test(t) && !VERBO_SAIDA.test(t);
  const pergunta = /\?|\b(quanto|quantos|quais|qual|onde|quando|como|posso|devo)\b/.test(t);
  if (pergunta || !(VERBO_SAIDA.test(t) || VERBO_ENTRADA.test(t) || VERBO_LANCA.test(t))) return null;
  const v = lerValor(t);
  if (!v) return null;
  const receita = entrada || /\b(entrada|receita)\b/.test(t);
  const p = lerPeriodo(t, hoje);
  const parc = t.match(/\b(\d{1,3}) ?(x\b|vezes|parcelas)/);
  const forma = /\bpix\b/.test(t) ? 'pix' : /\bdebito\b/.test(t) ? 'debito' : /\bcredito\b/.test(t) ? 'credito' : /\bem dinheiro\b|\bno dinheiro\b/.test(t) ? 'dinheiro' : /\bcartao\b/.test(t) ? 'credito' : '';
  return rascunho(dados, {
    natureza: receita ? 'Receita' : 'Despesa', descricao: descricaoDe(original, v.trecho), valor: v.valor, forma,
    data: p && p.tipo === 'dias' && p.de.getTime() === p.ate.getTime() ? dataBR(p.de) : '',
    parcelas: parc?.[1], fixa: /todo mes|mensal|\bfix[oa]\b/.test(t),
  }, original, hoje);
}

// ---------- Entender ----------

/**
 * Responde a `original`. `ctx` guarda o assunto para perguntas de sequência
 * ("e no mês passado?"). Devolve { texto, rascunho?, ctx, entendeu }.
 */
export function responder(original, dados, { hoje = new Date(), tom = 'acolhedor', ctx = {} } = {}) {
  const t = semAcento(original).trim();
  const feito = (texto, mais_ = {}) => ({ texto, entendeu: true, ctx, ...mais_ });
  const novo = lerLancamento(t, original, dados, hoje);
  if (novo) return feito('Confere antes de eu salvar:', { rascunho: novo });
  if (/^(oi+|ola|eai|e ai|opa|fala|bom dia|boa tarde|boa noite|salve)\b[\s!.,]*(tudo bem)?[\s!?.]*$/.test(t)) return feito(falar(tom, 'oi'));
  if (/o que (voce |vc )?(faz|sabe|consegue)|como (voce |vc )?funciona|\bajuda\b$/.test(t)) return feito(AJUDA);
  if (/obrigad|\bvaleu\b|\bshow\b$/.test(t)) return feito(tom === 'sincerao' ? 'Tamo junto. Agora não vai gastar à toa, hein.' : 'Imagina! Conte comigo.');

  const periodo = lerPeriodo(t, hoje);
  const filtro = lerFiltro(t, dados);
  const mesAtual = mesInteiro(hoje.getFullYear(), hoje.getMonth(), 'neste mês');
  let assunto = null;
  if (/\bdica|economiz|poupar|conselho|como melhorar|me ajuda a guardar/.test(t)) assunto = 'dicas';
  else if (/posso (gastar|comprar)|pode gastar|folga/.test(t)) assunto = 'pode';
  else if (/fatura|limite do cartao/.test(t)) assunto = 'fatura';
  else if (/resumo|balanco|panorama|como (eu )?(estou|to|ta|fui|foi|anda)/.test(t)) assunto = 'resumo';
  else if (/saldo|quanto (eu )?(tenho|tem)\b|quanto ha\b/.test(t)) assunto = 'saldo';
  else if (/entrou|recebi|ganhei|entradas?\b|receitas?\b|renda\b|vou receber|vai entrar/.test(t)) assunto = 'entradas';
  else if (/maior(es)? (gasto|despesa|compra)|onde .*(gast|foi|indo)|em que .*gast|gastando mais/.test(t)) assunto = 'onde';
  else if (/gast|saiu|paguei|despesa|torrei|quanto foi|vou pagar|a pagar/.test(t)) assunto = 'gastos';
  else if (periodo && ctx.assunto) assunto = ctx.assunto;
  else if (periodo || (filtro && ctx.assunto)) assunto = ctx.assunto || (filtro ? 'gastos' : 'resumo');
  if (!assunto) return { texto: `Essa eu não entendi.\n${AJUDA}`, entendeu: false, ctx };

  const p = periodo || (/^e\b/.test(t) && ctx.periodo) || mesAtual;
  const f = filtro || (/^e\b/.test(t) && !filtro && periodo ? ctx.filtro : null);
  ctx = { assunto, periodo: p, filtro: f };
  if (assunto === 'dicas') return feito(dicas(dados, hoje, tom));
  if (assunto === 'pode') return feito(respostaPodeGastar(dados, hoje, tom));
  if (assunto === 'fatura') return feito(respostaFaturas(dados, hoje));
  if (assunto === 'saldo') return feito(respostaSaldo(dados, hoje, lerBanco(t, dados)?.banco));
  if (assunto === 'resumo') return feito(respostaResumo(dados, p, hoje, tom));
  if (assunto === 'entradas') return feito(respostaEntradas(dados, p, f, hoje));
  if (assunto === 'onde') {
    const x = totais(dados, p, hoje, f);
    if (!x.saidas.length) return feito(falar(tom, 'nada'));
    return feito(juntar(`${maiuscula(p.nome)}, o dinheiro foi principalmente para:`, ...topCats(x.saidas), '\nOs maiores gastos:', ...listaTop(x.saidas, 3), '', reacao(tom, comparar(dados, p, hoje, f))).trim());
  }
  return feito(respostaGastos(dados, p, f, hoje, tom));
}
