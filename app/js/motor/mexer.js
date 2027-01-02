// Mudar e apagar lançamentos conversando: "o valor é 600", "não é fixa, vai só até
// outubro", "apaga o Uber de ontem". Daqui sai só a proposta, com o antes e o depois;
// nada é gravado sem a pessoa confirmar na tela (telas/assistente.js). Sem DOM.
import { docsDaDivisao, inteiro, partesDe, nomesDasFormas } from './dividir.js';
import { soODito } from './pagamento.js';
import { semAcento, lerValor, lerDia, lerBanco, rascunho, dinheiro, categoriaDita, numerosFalados, separar } from './assistente.js';
import { lerIntervalo, semIntervalo } from './intervalo.js';
import { arrumarDescricao, limparFala } from './escrita.js';
import { nomeDito, pedeLancamento } from './pedido.js';
import { buscarLancamentos } from './busca.js';
import { criarLancamento, editarLancamento, apagarLancamento, criarTransferencia, encerrarFixa, mesDoFim, grupo, TERCEIRO, TIPOS } from './lancamentos.js';
import { CONTA_FORA } from './importar/pares.js';
import { alternarPago, carimboAgora } from './acoes.js';
import { entenderTransferencia, pareceTransferencia } from './transferir.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { ehCofrinho } from './contas.js';
import { lerDataBR, dataBR, nomeMes, chaveMesCompacta } from './datas.js';
import { paraNumero } from './dinheiro.js';
import { ehReceita } from './saldos.js';
import { FORMAS } from './cartoes.js';

const todosDe = (dados) => (dados.brutos?.despesas ? [...dados.brutos.despesas.values()] : dados.lancamentos);
const docDe = (dados, id) => dados.brutos?.despesas?.get(String(id)) || todosDe(dados).find((d) => String(d.id) === String(id));
const valorDe = (d) => paraNumero(d.valor);
const zero = (h) => new Date(h.getFullYear(), h.getMonth(), h.getDate());

// ---------- O que a pessoa quer mudar ----------

const PERGUNTA = /\?\s*$|^\W*(?:e )?(?:quanto|quantos|quantas|quais|qual|onde|quando|como|por ?que|posso|devo|sera que)\b/;
const NOVO = /\b(?:gastei|comprei|torrei|recebi|ganhei)\b|^\W*(?:lanca|lancar|anota|anotar|registra|registrar|adiciona|cria|criar)\b/;
const CORRIGE = /\bnao (?:e|era|esta|ta|foi|seria|vai|quero)\b|\berrad[oa]s?\b|\berro\b|incorret|\bcorre(?:t|ç|c|j)|\bcorrig|\bna verdade\b|\bera (?:pra|para|so|ate)\b|\bso (?:ate|de|em|vai)\b|\bapenas\b|\bsomente\b|\bdeveria\b|\bdevia\b|\b(?:o )?certo (?:e|era|seria)\b|\beram? (?:de )?(?:r\$ ?)?\d|\bfaltou\b|\besqueci (?:de |que )?(?:dizer|falar|colocar|por|avisar|era|e)\b|\bquer dizer\b/;
const MUDAR = /\b(?:mud(?:a|ar|e|o)|troc(?:a|ar|que)|alter(?:a|ar|e)|ajust(?:a|ar|e)|edit(?:a|ar|e)|atualiz(?:a|ar|e)|corrig(?:e|ir|a)|corrija|renome(?:ia|ar|ie)|marc(?:a|ar|que)|coloc(?:a|ar|que)|coloque|poe|por(?! )|ponha|bot(?:a|ar|e)|deix(?:a|ar|e))\b/;
const CAMPO = /\b(?:descricao|nome|subcategoria|categoria|observac(?:ao|oes)|valor|preco|data|vencimento|conta|banco)\b/;
// não é do lançamento que se fala: despedida, saldo, conta a pagar, a resposta que não serviu
const OUTRO_ASSUNTO = /\bate (?:amanha|logo|mais|breve|ja|a proxima)\W*$|\bso isso\b|\brespost|\bsaldo\b|\bquant[oa]s?\b|\bposso\b|\bcompar\w+|\bque contas?\b|\btem contas?\b/;
const LIGA = '(?:[ ,:]*(?:(?:dele|dela|desse|dessa|principal|certa?o?|corret[ao]|e|era|eh|para|pra|como|por|deve ser|deveria ser|tem que ser|precisa ser|seria|sera|fica|ser|esta|ta)(?![a-z0-9])))*[ ,:]*';
const ATE_OUTRO = /[;\n]|\.(?=\s|$)|,?\s+e\s+(?=(?:a|o|na|no)\s+(?:sub)?(?:categoria|valor|data|conta|observa|descri|vencimento))|,\s*(?=(?:e )?(?:(?:a|o|na|no|com|em) )*(?:sub)?(?:categoria|valor|data|conta|observa|descri|vencimento|pre[çc]o)(?![\p{L}]))/iu;

/** A subcategoria com esse nome: primeiro na categoria de agora, depois nas outras. */
function subcategoriaDita(t, dados, categoria) {
  const x = t.match(new RegExp(`\\bsubcategoria\\b${LIGA}`));
  if (!x) return null;
  const resto = t.slice(x.index + x[0].length);
  const cats = listaDeCategorias(dados);
  for (const c of [...cats.filter((y) => y.nome === categoria), ...cats.filter((y) => y.nome !== categoria)]) {
    const sub = [...(c.subcategorias || [])].sort((a, b) => b.length - a.length).find((s) => resto.startsWith(semAcento(s)));
    if (sub) return { categoria: c.nome, subcategoria: sub };
  }
  return null;
}

/**
 * Os campos ditos numa correção, ou null. `atual`: o lançamento de que se fala.
 * { descricao, valor, categoria, subcategoria, contaId, forma, data, vencimento, de, ate, fixa, pago, observacao }
 */
export function lerMudancas(fala, dados, hoje, atual = {}) {
  const { resto, observacao } = separar(limparFala(fala), dados);
  let o = numerosFalados(resto), t = semAcento(o);
  const mud = {};
  if (observacao) mud.observacao = observacao;
  const p = lerIntervalo(t, hoje, { solto: true });
  if (p) {
    // "de março até outubro": o dia continua o que já era
    const dia = p.de?.getDate() === 1 && !/\b(?:dia )?(?:0?1|primeiro)[ºo°]?(?: de |\/)|\bdia (?:0?1|primeiro)\b/.test(t) && lerDataBR(atual.vencimentoOriginal || atual.vencimento)?.getDate();
    if (dia) p.de = new Date(p.de.getFullYear(), p.de.getMonth(), Math.min(dia, new Date(p.de.getFullYear(), p.de.getMonth() + 1, 0).getDate()));
    if (p.de) mud.de = dataBR(p.de); mud.ate = dataBR(p.ate); o = semIntervalo(o, p); t = semAcento(o); }
  const d = o.match(new RegExp('(?<![\\p{L}])(?:descri[çc][ãa]o|nome)(?![\\p{L}])(?:[ ,:]*(?:(?:dele|dela|desse|dessa|do lan[çc]amento|certa?o?|corret[ao]|é|e|era|para|pra|como|por|deve ser|deveria ser|tem que ser|precisa ser|seria|ser[áa]|fica|ser|est[áa])(?![\\p{L}])))*[ ,:]*(.+)$', 'iu'));
  if (d) {
    const dito = d[1].split(ATE_OUTRO)[0].replace(/^["“']|["”']$/g, '');
    if (dito.trim()) { mud.descricao = arrumarDescricao(dito); o = o.slice(0, d.index) + d[1].slice(dito.length); t = semAcento(o); }
  }
  const sub = subcategoriaDita(t, dados, atual.categoria);
  const cat = categoriaDita(t.replace(/\bsubcategoria\b/g, ' ').replace(new RegExp(`\\bcategoria\\b${LIGA}`, 'g'), 'categoria '), dados);
  if (sub) Object.assign(mud, sub);
  else if (cat) Object.assign(mud, { categoria: cat.categoria, ...(cat.subcategoria ? { subcategoria: cat.subcategoria } : {}) });
  if (/\bnao (?:e|era|seja|quero|deveria ser|tem que ser)(?: como| que seja)?(?: uma?)?(?: (?:conta|despesa|gasto|entrada))? (?:fix[oa]|mensal|todo mes|etern[oa])/.test(t)) { if (!mud.ate) mud.fixa = false; }
  else if (/\b(?:e|era|seja|fica|deixa|como|repete) (?:uma? )?(?:(?:conta|despesa|gasto|entrada) )?(?:fix[oa]|mensal|todo mes)\b/.test(t)) mud.fixa = true;
  const v = lerValor(t);
  if (v && (/[.,]|r\$|reais|real|mil|conto|pila/.test(`${v.trecho}`) || /\b(?:valor|preco|custou|custa|foi|e|para|pra|sao|era) *$/.test(t.slice(0, v.de)))) mud.valor = v.valor;
  const quando = !p && lerDia(t, hoje);
  if (quando && /\d|hoje|ontem|amanha/.test(t)) mud[/\bvenc/.test(t) && !/\bdata d[ae] (?:compra|lancamento)\b/.test(t) ? 'vencimento' : 'data'] = dataBR(quando);
  const banco = lerBanco(t, dados);
  if (banco) mud.contaId = banco.ids.find((id) => !ehCofrinho(dados.contas.find((c) => c.id === id))) || banco.ids[0];
  const forma = /\bpix\b/.test(t) ? 'pix' : /\bdebito\b/.test(t) ? 'debito' : /\bcredito\b/.test(t) ? 'credito' : /\b(?:em|no) dinheiro\b/.test(t) ? 'dinheiro' : '';
  if (forma) mud.forma = forma;
  if (/\bnao (?:paguei|recebi|(?:foi|esta|ta) pag[oa])\b|\bpendente\b|\bcomo nao pag[oa]\b|\bem aberto\b/.test(t)) mud.pago = false;
  else if (/\bja (?:paguei|recebi|foi pag[oa]|esta pag[oa])\b|\bcomo (?:pag[oa]|recebid[oa])\b|\besta pag[oa]\b/.test(t)) mud.pago = true;
  return Object.keys(mud).length ? mud : null;
}

// ---------- De qual lançamento se fala ----------

const E_ESSE = /^(?:(?:o|a|esse|essa|este|esta|isso|isto|aquele|aquela|ele|ela|dele|dela|desse|dessa|ultimo|ultima|que|voce|vc|eu|acabou|acabei|de|lancar|lancou|lancei|fazer|fez|fiz|criar|criou|agora|mesmo|ai|la|ja)\b\s*)*$/;
const LIXO = /\b(?:os?|as?|um|uma|de|do|da|dos|das|no|na|meu|minha|esse|essa|este|esta|aquele|aquela|que|lancamentos?|gastos?|despesas?|entradas?|receitas?|transferencias?|compras?|extrato|movimentac(?:ao|oes)|chamad[oa]|com|nome|valor|reais|real|r\$|por favor|pra mim|para mim|ai|la|eu|fiz|lancei|dia|em|pelo|pela|todas?|todos?|parcelas?|foi)\b/g;

/**
 * Os lançamentos que combinam com o que foi dito ("o uber de 25 reais de ontem"):
 * o nome, e o valor e o dia ou o mês se vieram juntos. Cada um diz o mês em que está.
 */
export function acharLancamentos(texto, dados, hoje) {
  let t = semAcento(numerosFalados(limparFala(texto)));
  const v = lerValor(t), dia = /\d|hoje|ontem/.test(t) ? lerDia(t, hoje) : null;
  if (v) t = t.replace(v.trecho, ' ');
  const mes = t.match(/\b(?:em|de|do mes de) (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?: de (\d{4}))?\b/);
  t = t.replace(/\b(?:dia )?\d{1,2}(?: de [a-z]+(?: de \d{4})?|\/\d{1,2}(?:\/\d{2,4})?)|\b(?:hoje|ontem|anteontem)\b|\bdia \d+/g, ' ');
  if (mes) t = t.replace(mes[0], ' ');
  const termo = t.replace(/[^a-z0-9$ ]/g, ' ').replace(LIXO, ' ').replace(/\s+/g, ' ').trim();
  let achados = termo.length > 1 ? buscarLancamentos(dados.lancamentos, termo, hoje)
    : v || dia ? dados.lancamentos.filter((l) => !l.ocultoExtrato && !l.isAjuste && !l.isRecorrente).map((l) => { const x = lerDataBR(l.vencimento || l.dataLancamento); return x && { id: l.id, descricao: l.descricao, valor: valorDe(l), data: x, ano: x.getFullYear(), mes: x.getMonth(), receita: ehReceita(l) }; }).filter(Boolean) : [];
  // o nome vale mais que a categoria: "o mercado" não traz tudo o que é da categoria
  const peloNome = achados.filter((a) => termo.split(' ').every((p) => semAcento(a.descricao).includes(p)));
  if (termo && peloNome.length) achados = peloNome;
  const filtrar = (passa) => { const x = achados.filter(passa); if (x.length) achados = x; else achados = []; };
  if (v) filtrar((a) => Math.abs(a.valor - v.valor) < 0.005);
  if (dia) filtrar((a) => a.data && zero(a.data).getTime() === zero(dia).getTime());
  if (mes) {
    const m = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'].indexOf(mes[1]);
    filtrar((a) => a.fixa || a.parcelas || (a.mes === m && (!mes[2] || a.ano === Number(mes[2]))));
  }
  return achados;
}

/** O último que entrou no extrato (o id é a hora em que foi criado). */
const ultimo = (dados) => todosDe(dados).filter((d) => !d.ocultoExtrato && !d.isAjuste && Number(d.id) > 1e12).sort((a, b) => Number(b.transacaoId || b.id) - Number(a.transacaoId || a.id) || (a.parcelaAtual || 0) - (b.parcelaAtual || 0))[0];

// ---------- A mudança pronta: o que gravar e o que mostrar ----------

const quandoE = (d) => d.vencimento || d.vencimentoOriginal || d.dataLancamento;
const nomeDaConta = (dados, id) => dados.contas.find((c) => c.id === id)?.nome || 'Carteira';
const seguros = ['descricao', 'categoria', 'subcategoria', 'observacao'];

/** O lançamento guardado, nos campos que se mostram e se comparam. */
function campos(dados, d) {
  const ate = d.isRecorrente && d.encerradoEm ? dataBR(new Date(Math.floor(d.encerradoEm / 100), (d.encerradoEm % 100) - 1, 0)) : '';
  return {
    Descrição: d.descricao || '', Valor: dinheiro(valorDe(d)), Categoria: [d.categoria, d.subcategoria].filter(Boolean).join(' · '),
    Conta: nomeDaConta(dados, d.contaId || 'c_padrao'), Forma: FORMAS[d.forma] || '',
    ...(d.isRecorrente ? { 'Começa em': d.vencimentoOriginal, 'Vai até': ate ? `${nomeMes(lerDataBR(ate).getMonth())} de ${ate.slice(6)}` : 'Sem data para acabar' } : { Data: d.dataLancamento, Vencimento: quandoE(d) }),
    Repete: d.isRecorrente ? 'Todo mês' : d.totalParcelas > 1 ? `${d.totalParcelas} parcelas` : 'Uma vez',
    Situação: d.isRecorrente ? '' : d.pago ? (ehReceita(d) ? 'Recebido' : 'Pago') : 'A pagar', Observação: d.observacao || '',
  };
}

/** O que muda, [campo, antes, depois]. */
const comparar = (a, b) => Object.keys({ ...a, ...b }).filter((k) => (a[k] || '') !== (b[k] || '')).map((k) => [k, a[k] || '', b[k] || '']);

function mudarTransferencia(dados, item, mud) {
  const lados = todosDe(dados).filter((d) => d.transferenciaId === item.transferenciaId);
  const sai = lados.find((d) => d.direcao === 'saida'), entra = lados.find((d) => d.direcao === 'entrada');
  const f = {
    origemId: sai?.contaId || TERCEIRO, destinoId: entra?.contaId || TERCEIRO, terceiroNome: item.terceiroNome || (item.contaFora ? CONTA_FORA : ''), valor: valorDe(item),
    data: quandoE(item), pago: !!item.pago, observacao: item.observacao || '', dataEfetivacao: item.dataEfetivacao || undefined,
    ...Object.fromEntries(['origemId', 'destinoId', 'terceiroNome', 'valor', 'pago', 'observacao'].filter((k) => mud[k] !== undefined).map((k) => [k, mud[k]])),
  };
  if (mud.data || mud.vencimento) Object.assign(f, { data: mud.data || mud.vencimento, dataEfetivacao: undefined });
  const id = Number((sai || item).id);
  const r = criarTransferencia(f, { contas: dados.contas, perfil: dados.perfil, transId: item.transferenciaId, ...(id ? { idBase: id } : {}) });
  if (r.erro) return r;
  // o que veio do banco continua sabendo de onde veio, e a conta própria fora do Vard não vira gasto
  r.docs = r.docs.map((d) => { const l = lados.find((x) => String(x.id) === String(d.id)); return { ...d, ...(l?.importado ? { importado: l.importado } : {}), ...(item.contaFora && d.isTerceiro ? { isTerceiro: false, contaFora: true } : {}) }; });
  const ficam = new Set(r.docs.map((d) => String(d.id)));
  const ver = (d) => ({ De: d.origemId === TERCEIRO ? d.terceiroNome : nomeDaConta(dados, d.origemId), Para: d.destinoId === TERCEIRO ? d.terceiroNome : nomeDaConta(dados, d.destinoId), Valor: dinheiro(d.valor), Data: d.data, Situação: d.pago ? 'Feita' : 'A fazer', Observação: d.observacao });
  const antes = { origemId: sai?.contaId || TERCEIRO, destinoId: entra?.contaId || TERCEIRO, terceiroNome: item.terceiroNome, valor: valorDe(item), data: quandoE(item), pago: item.pago, observacao: item.observacao };
  return { docs: r.docs, apagar: lados.filter((d) => !ficam.has(String(d.id))).map((d) => d.id), linhas: comparar(ver(antes), ver(f)), nota: '' };
}

/** Refaz o lançamento quando muda o jeito de repetir (fixa, parcelada, uma vez só). */
function refazer(dados, item, g, mud, base) {
  if (!item.isRecorrente && g.some((d) => d.pago) && g.length > 1) return { erro: 'Esta compra já tem parcela paga. Mude pelo Extrato, para não perder o que foi pago.' };
  const venc = mud.de || mud.vencimento || mud.data || quandoE(g[0]);
  const parcelas = Number(mud.parcelas) || 1;
  const repete = mud.ate || mud.fixa === true;
  const r = criarLancamento({
    ...base, vencimento: venc, dataLancamento: repete || mud.data || mud.de ? venc : base.dataLancamento, parcelas, ate: mud.ate || '',
    tipo: repete ? TIPOS.fixa : parcelas > 1 ? TIPOS.parcelado : TIPOS.avista, tipoValor: mud.valorTotal ? 'total' : 'parcela', pago: !repete && parcelas < 2 && !!(mud.pago ?? false),
  }, { perfil: dados.perfil, ...(Number(g[0].id) ? { idBase: Number(item.transacaoId || g[0].id) } : {}) });
  if (r.erro) return r;
  const ficam = new Set(r.docs.map((d) => String(d.id)));
  return { docs: r.docs, apagar: g.filter((d) => !ficam.has(String(d.id))).map((d) => d.id) };
}

/**
 * Aplica `mud` ao lançamento `id`. Devolve { erro } ou { docs, apagar, linhas, nota, titulo }:
 * o que gravar e o antes e depois para a pessoa conferir.
 */
export function prepararEdicao(dados, id, mud, hoje = new Date()) {
  let item = docDe(dados, id);
  if (!item) return { erro: 'Não achei esse lançamento. Ele pode ter sido apagado.' };
  const titulo = `${item.descricao || 'Lançamento'}, ${dinheiro(valorDe(item))}`;
  if (item.isTransferencia) { const r = mudarTransferencia(dados, item, mud); return r.erro || r.linhas.length ? { titulo, ...r } : { erro: 'Já está assim. Nada para mudar.' }; }
  mud = { ...mud };
  if (item.divisaoId) {
    // paga de mais de um jeito: nome, categoria e observação valem para as partes todas; o dinheiro de cada uma se acerta no formulário
    const comuns = Object.fromEntries(seguros.filter((k) => mud[k] !== undefined).map((k) => [k, mud[k]]));
    if (Object.keys(mud).some((k) => mud[k] !== undefined && !(k in comuns))) return { erro: 'Esta compra foi paga de mais de um jeito. Abra ela no Extrato e toque em Editar para acertar cada parte.' };
    if (comuns.categoria && comuns.categoria !== item.categoria && comuns.subcategoria === undefined) comuns.subcategoria = '';
    const docs = docsDaDivisao(item, todosDe(dados)).map((d) => ({ ...structuredClone(d), ...comuns, ...(comuns.descricao ? { descricaoOriginal: comuns.descricao } : {}) }));
    const linhas = comparar(campos(dados, item), campos(dados, docs.find((d) => String(d.id) === String(item.id))));
    return linhas.length ? { titulo: `${item.descricao || 'Lançamento'}, ${dinheiro(valorDe(inteiro(docs)))}`, docs, apagar: [], linhas, nota: 'Vale para a compra inteira.' } : { erro: 'Já está assim. Nada para mudar.' };
  }
  const g = todosDe(dados).filter((d) => grupo(d) === grupo(item)).sort((a, b) => (a.parcelaAtual || 0) - (b.parcelaAtual || 0));
  // nas parcelas, a mudança vale da primeira em aberto em diante
  if (g.length > 1) item = g.find((d) => !d.pago) || g.at(-1);
  if (mud.categoria && mud.categoria !== item.categoria && mud.subcategoria === undefined) mud.subcategoria = rascunho(dados, { descricao: mud.descricao || item.descricao, categoria: mud.categoria, valor: 1, natureza: ehReceita(item) ? 'Receita' : 'Despesa' }, '', hoje).subcategoria;
  if (mud.forma || mud.contaId) {
    const cartao = (dados.cartoes || []).filter((c) => c.tipo === (mud.forma || item.forma)).find((c, _, l) => c.contaId === (mud.contaId || item.contaId) || l.length === 1);
    mud.forma = mud.forma || item.forma; mud.cartaoId = cartao?.id || '';
    if (cartao) mud.contaId = cartao.contaId;
  }
  const campo = (k) => mud[k] ?? item[k] ?? '';
  const natureza = mud.natureza || (ehReceita(item) ? 'Receita' : 'Despesa');
  const base = {
    natureza, descricao: campo('descricao'), valor: mud.valor ?? valorDe(item), categoria: campo('categoria'), subcategoria: campo('subcategoria'), contaId: campo('contaId') || 'c_padrao',
    forma: natureza === 'Receita' ? '' : campo('forma'), cartaoId: campo('cartaoId'), observacao: campo('observacao'), compoeResumo: item.compoeResumo ?? natureza === 'Receita', anexos: item.anexos, anexo: item.anexo,
    dataLancamento: mud.data || item.dataLancamento || quandoE(item), dataEfetivacao: item.dataEfetivacao,
  };
  const temFim = mud.ate !== undefined || mud.de !== undefined;
  const estrutura = item.isRecorrente ? mud.fixa === false || mud.parcelas > 1 : temFim || mud.fixa === true || (mud.parcelas && Number(mud.parcelas) !== (item.totalParcelas || 1)) || natureza !== (ehReceita(item) ? 'Receita' : 'Despesa');
  let r, nota = '';
  const antes = campos(dados, item);
  if (estrutura) {
    if (item.isRecorrente && Object.values(item.pagamentos || {}).some(Boolean)) return { erro: 'Esta conta já tem mês pago. Para não perder isso, diga até que mês ela vai, ou peça para apagar daqui para a frente.' };
    if (item.isRecorrente && mud.fixa === false && !mud.data) mud.data = item.vencimentoOriginal;
    r = refazer(dados, item, g, mud, base);
  } else if (item.isRecorrente) {
    const d = structuredClone(item);
    for (const k of [...seguros, 'contaId', 'forma', 'cartaoId']) if (mud[k] !== undefined) d[k] = mud[k];
    if (mud.descricao) d.descricaoOriginal = mud.descricao;
    if (mud.valor) { d.valor = mud.valor.toFixed(2); d.valorCompraOriginal = mud.valor; nota = 'O valor novo vale em todos os meses desta conta.'; }
    const comeco = mud.de || mud.data || mud.vencimento;
    if (comeco) {
      const pagou = Object.values(d.pagamentos || {}).some(Boolean);
      const [dd, mm, aa] = d.vencimentoOriginal.split('/');
      // já tem mês pago: muda só o dia, para o começo não apagar o que passou
      d.vencimentoOriginal = pagou && !mud.de ? [comeco.slice(0, 2), mm, aa].join('/') : comeco;
      if (!pagou) d.dataLancamento = comeco; else if (d.vencimentoOriginal !== [dd, mm, aa].join('/')) nota = 'O dia muda em todos os meses.';
    }
    if (mud.ate !== undefined) {
      if (mud.ate && lerDataBR(mud.ate) < lerDataBR(d.vencimentoOriginal)) return { erro: 'A última vez não pode ser antes da primeira.' };
      d.encerradoEm = mesDoFim(mud.ate, d.vencimentoOriginal);
    }
    r = { docs: [d], apagar: [] };
    if (mud.pago !== undefined) {
      const chave = chaveMesCompacta(hoje.getFullYear(), hoje.getMonth());
      if (!!d.pagamentos?.[chave] !== mud.pago) { r.docs = alternarPago(d, [d], chave); nota = `Marca ${nomeMes(hoje.getMonth())} como ${mud.pago ? 'pago' : 'não pago'}.`; }
    }
  } else {
    const venc = mud.vencimento || (mud.data && g.length < 2 ? mud.data : quandoE(item));
    const v = lerDataBR(venc);
    if (!v) return { erro: 'Não entendi a data.' };
    let compra = g.length > 1 ? item.dataLancamento : base.dataLancamento;
    if (lerDataBR(compra) > v) compra = venc;
    const e = editarLancamento(item, todosDe(dados), { ...base, vencimento: venc, dataLancamento: compra, dataEfetivacao: item.dataEfetivacao || '', anexos: undefined }, { escopo: g.length > 1 ? 'seguintes' : 'unica', ano: v.getFullYear(), mes: v.getMonth(), perfil: dados.perfil });
    if (e.erro) return e;
    r = { docs: e.docs, apagar: [] };
    if (venc === quandoE(item)) r.docs.forEach((d) => { d.origem = docDe(dados, d.id)?.origem ?? d.origem; });
    if (g.length > 1) {
      // o nome e a categoria valem também para as que já foram pagas
      const novos = new Set(r.docs.map((d) => String(d.id)));
      if (seguros.some((k) => mud[k] !== undefined)) for (const d of g) if (!novos.has(String(d.id))) r.docs.push({ ...structuredClone(d), ...Object.fromEntries(seguros.filter((k) => mud[k] !== undefined).map((k) => [k, mud[k]])), ...(mud.descricao ? { descricaoOriginal: mud.descricao } : {}) });
      nota = item.parcelaAtual > 1 ? `Vale da parcela ${item.parcelaAtual} em diante.` : 'Vale para todas as parcelas.';
    }
    const principal = r.docs.find((d) => String(d.id) === String(item.id));
    const pago = mud.pago ?? (item.pago && lerDataBR(principal.vencimento) <= zero(hoje));
    if (pago !== !!principal.pago) Object.assign(principal, { pago, dataPagamento: pago ? carimboAgora() : null, dataEfetivacao: pago ? principal.vencimento : null });
  }
  if (r.erro) return r;
  const depois = campos(dados, r.docs.find((d) => String(d.id) === String(item.id)) || r.docs[0]);
  const linhas = comparar(antes, depois).filter(([k], _, l) => k !== 'Data' || !l.some(([x]) => x === 'Vencimento') || mud.data);
  if (!linhas.length && !nota) return { erro: 'Já está assim. Nada para mudar.' };
  return { ...r, linhas, nota, titulo };
}

/** Os jeitos de apagar: [[escopo, rótulo]]. Um só quando não há o que escolher. */
export function escoposDeApagar(dados, id, onde) {
  const d = docDe(dados, id);
  if (d?.isRecorrente) return [['todas', 'Todos os meses'], ['daqui', `Depois de ${nomeMes(onde.mes)}`], ['unica', `Só em ${nomeMes(onde.mes)}`]];
  if (d?.divisaoId) return [['todas', 'A compra inteira']];
  if (d?.totalParcelas > 1) return [['todas', 'A compra inteira'], ['unica', `Só a parcela ${d.parcelaAtual}`]];
  return [['todas', d?.isTransferencia ? 'A transferência' : 'Este lançamento']];
}

/** O que apagar. `onde`: { ano, mes } do mês de que se fala. Devolve { erro } ou { docs, apagar, linhas, titulo }. */
export function prepararExclusao(dados, id, escopo, onde) {
  const d = docDe(dados, id);
  if (!d) return { erro: 'Não achei esse lançamento. Ele pode já ter sido apagado.' };
  const r = escopo === 'daqui' ? { apagar: [], docs: encerrarFixa(d, todosDe(dados), onde) } : apagarLancamento(d, todosDe(dados), { escopo, ...onde });
  const c = campos(dados, d.divisaoId ? inteiro(docsDaDivisao(d, todosDe(dados))) : d);
  const linhas = [['Valor', c.Valor], d.isRecorrente ? ['Repete', 'Todo mês'] : ['Data', quandoE(d)], ...(d.isTransferencia ? [] : [['Categoria', c.Categoria], [d.divisaoId ? 'Formas' : 'Conta', d.divisaoId ? nomesDasFormas(partesDe(docsDaDivisao(d, todosDe(dados))).map((p) => p.forma)) : c.Conta]])];
  const pagas = escopo === 'todas' && !d.isTransferencia && (d.isRecorrente ? Object.values(d.pagamentos || {}).filter(Boolean).length : d.totalParcelas > 1 ? todosDe(dados).filter((x) => grupo(x) === grupo(d) && x.pago).length : 0);
  return { ...r, titulo: d.descricao || 'Lançamento', linhas, nota: pagas ? `Inclui ${pagas === 1 ? 'uma que já foi paga' : `${pagas} que já foram pagas`}.` : '' };
}

// ---------- O lançamento que ainda espera a confirmação ----------

/** O rascunho na tela, com o que a pessoa corrigiu. */
export function mudarRascunho(dados, f, mud, hoje = new Date()) {
  f = soODito(f);
  const data = mud.de || mud.data || mud.vencimento;
  const futuro = data && lerDataBR(data) > zero(hoje);
  const repete = mud.ate || mud.fixa === true || (f.tipo === 'Recorrente' && mud.fixa !== false);
  return rascunho(dados, {
    ...f, ...mud,
    subcategoria: mud.subcategoria ?? (mud.categoria && mud.categoria !== f.categoria ? '' : f.subcategoria), sugestao: f.sugestao && !mud.categoria,
    data: mud.de || mud.data || (repete && mud.vencimento) || f.dataLancamento, vencimento: mud.vencimento || mud.de || mud.data || f.vencimento,
    fixa: repete, ate: repete ? mud.ate ?? f.ate ?? '' : '', parcelas: mud.parcelas ?? (repete ? 1 : f.parcelas),
    pago: mud.pago ?? (futuro ? false : f.pago), pagoDito: mud.pago ?? f.pagoDito ?? null, forma: mud.forma || f.forma, cartaoId: mud.forma || mud.contaId ? '' : f.cartaoId,
  }, '', hoje);
}

/** Linhas da transferência para conferir. */
export const descreverTransferencia = (dados, f) => [
  ['De', f.origemId === TERCEIRO ? f.terceiroNome : nomeDaConta(dados, f.origemId)], ['Para', f.destinoId === TERCEIRO ? f.terceiroNome : nomeDaConta(dados, f.destinoId)],
  ['Valor', dinheiro(f.valor)], ['Data', f.data], ['Situação', f.pago ? 'Feita' : 'A fazer'], ...(f.observacao ? [['Observação', f.observacao]] : []),
];

// ---------- O pedido inteiro ----------

const EDUCADO = '(?:(?:por favor|oi|ola|agora|entao|bom|ok|e|voce|vc|pode|poderia|consegue|quero|queria|preciso|gostaria de|eu|que|da pra|da para|tem como|so|me|ai|nao,|sim)[ ,]+)*';
const APAGAR = new RegExp(`^\\W*${EDUCADO}(?:apag(?:a|ar|ue)|exclu(?:i|ir|a)|delet(?:a|ar|e)|remov(?:e|er|a)|elimin(?:a|ar|e)|desfaz(?:er)?|cancel(?:a|ar|e)|(?:tir(?:a|ar|e))(?=.*\\b(?:extrato|lancamento|gasto|despesa|entrada|isso|esse|essa)\\b))\\b(.*)$`);
const NAO_E_LANCAMENTO = /^\s*(?:o|a|os|as|meu|minha|meus|minhas|esse|essa)?\s*(?:cartao|cartoes|conta(?! de)|contas(?! de)|categoria|subcategoria|meta|metas|perfil|cofrinho|cofrinhos|foto|dados|historico|conversa|comprovante|salario|vale|ferias|pin|app)\b/;
const PEDE_MUDANCA = new RegExp(`^\\W*${EDUCADO}${MUDAR.source}(.*)$`);
const PERGUNTAS = { valor: 'Qual é o valor da transferência?', contas: 'De qual conta sai e para qual vai?', origem: 'De qual conta sai o dinheiro?', destino: 'Para qual conta ou pessoa vai?' };

const opcao = (a) => ({ id: a.id, ano: a.ano, mes: a.mes, texto: `${a.descricao}, ${dinheiro(a.valor)}`, detalhe: a.fixa ? 'Todo mês' : a.parcelas ? `${a.parcelas} parcelas` : a.data ? dataBR(a.data) : '' });

/** Um só: a proposta. Vários: a pessoa escolhe. Nenhum: diz que não achou. */
function propor(achados, termo, fazer) {
  if (!achados.length) return { texto: `Não achei esse lançamento${termo.trim() ? ' no extrato' : ''}. Me diga o nome dele, e o valor ou o dia se houver mais de um parecido.` };
  if (achados.length === 1) return fazer(achados[0]);
  return { texto: `Achei ${achados.length}. Qual deles?`, escolher: { opcoes: achados.slice(0, 6).map(opcao), acao: fazer(achados[0]).proposta } };
}

/**
 * Transferência, mudança ou exclusão pedida na conversa; null se a frase não é nada disso.
 * `sobre` é o assunto que está na mesa: { rascunho }, { transferencia } ou { id } do que já foi salvo.
 * Devolve { texto, proposta?, rascunho?, escolher?, desistir?, transferindo?, duvida? }. `duvida`: é
 * sobre o lançamento da mesa, mas o app não soube o que mudar (aí é com a IA).
 */
export function lerPedidoDeMudanca(fala, dados, { hoje = new Date(), sobre = null, transferindo = null } = {}) {
  const o = limparFala(fala), t = semAcento(o).trim();
  if (!t) return null;
  // respondendo "de qual conta sai?"
  if (transferindo) {
    if (/^(?:nao|deixa|cancela|esquece|nada)\b/.test(t)) return { texto: 'Tudo bem, não lancei nada.' };
    const f = entenderTransferencia(fala, dados, hoje, transferindo);
    if (f) return f.falta ? { texto: PERGUNTAS[f.falta], transferindo: f } : { texto: 'Confere antes de eu salvar:', proposta: { acao: 'transferir', f } };
  }
  const pergunta = PERGUNTA.test(t);
  const x = t.match(APAGAR);
  if (x && !NAO_E_LANCAMENTO.test(x[1])) {
    const alvo = x[1].replace(/[?!.]/g, ' ').replace(/\b(?:por favor|pra mim|para mim|do extrato|no extrato|do meu extrato|lancamento|lancamentos|gasto|despesa|entrada|transferencia)\b/g, ' ').trim();
    if (/^(?:algum|qualquer|um|uns)\b/.test(alvo)) return { texto: 'Consigo, sim. Diga qual lançamento você quer apagar, por exemplo: “apaga o Uber de ontem”. Eu mostro e só apago depois que você confirmar.' };
    if (E_ESSE.test(alvo)) {
      if (!/ultim/.test(alvo) && (sobre?.rascunho || sobre?.transferencia)) return { texto: 'Certo, não lancei nada.', desistir: true };
      const d = (!/ultim/.test(alvo) && sobre?.id && docDe(dados, sobre.id)) || (/ultim|lancei|lancou|acab/.test(alvo) && ultimo(dados));
      if (!d) return { texto: 'Qual lançamento você quer apagar? Diga o nome dele, e o valor ou o dia se houver mais de um parecido.' };
      return { texto: 'Apago este lançamento? Só some depois que você confirmar.', proposta: { acao: 'apagar', id: d.id, onde: ondeEsta(d, hoje) } };
    }
    return propor(acharLancamentos(x[1], dados, hoje), x[1], (a) => ({ texto: 'Apago este lançamento? Só some depois que você confirmar.', proposta: { acao: 'apagar', id: a.id, onde: { ano: a.ano, mes: a.mes } } }));
  }
  if (!sobre && !pergunta && pareceTransferencia(fala, dados) || (/^\W*(?:quero |queria |vou |pode )?(?:transfer|faz(?:er)? uma transferencia|lanca(?:r)? uma transferencia|anota(?:r)? uma transferencia|registra(?:r)? uma transferencia)/.test(t) && !pergunta)) {
    const f = entenderTransferencia(fala, dados, hoje);
    if (f) return f.falta ? { texto: PERGUNTAS[f.falta], transferindo: f } : { texto: 'Confere antes de eu salvar:', proposta: { acao: 'transferir', f } };
    return { texto: PERGUNTAS.contas, transferindo: { valor: 0, origemId: '', destinoId: '', terceiroNome: '', data: dataBR(hoje), pago: true, observacao: '', falta: 'contas' } };
  }
  if (pergunta) return null;
  const muda = t.match(PEDE_MUDANCA);
  // "muda o valor do aluguel para 1.500": o que muda, de quem, e para quê
  if (muda && !NAO_E_LANCAMENTO.test(muda[1])) {
    const y = t.match(/^(.*?\b(?:mud\w*|troc\w*|alter\w*|ajust\w*|edit\w*|atualiz\w*|corrig\w*|corrija|renome\w*|marc\w*|coloc\w*|coloque|poe|ponha|bot\w*|deix\w*)\b)(.*?)(?<![a-z0-9])(para|pra|por|como|de volta para)(?![a-z0-9])(.*)$/);
    const nome = (y ? y[2] : muda[1]).replace(new RegExp(`${CAMPO.source}|\\b(?:data de|data da|compra|vencimento)\\b`, 'g'), ' ');
    const alvo = nome.replace(/[?!.,]/g, ' ').replace(/\b(?:o|a|os|as|do|da|de|dos|das|no|na|em|lancamento|gasto|despesa|entrada|transferencia|para|pra|tambem|ai|ja)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (y && alvo && !E_ESSE.test(alvo) && !/^\d/.test(alvo)) {
      const achados = acharLancamentos(nome, dados, hoje);
      const campo = y[2].match(CAMPO)?.[0] || (/renome/.test(y[1]) ? 'descricao' : '');
      const dito = o.slice(o.length - y[4].length).trim();
      if (achados.length) {
        const mud = lerMudancas(`${campo || ''} ${y[3] === 'como' ? 'como' : 'para'} ${dito}`, dados, hoje, docDe(dados, achados[0].id) || {});
        if (mud) return propor(achados, nome, (a) => ({ texto: 'Vou mudar assim. Confere?', proposta: { acao: 'editar', id: a.id, mud } }));
      }
    }
  }
  // disse tudo de novo, do nome ao valor e à conta: é um lançamento inteiro, não a correção de um campo
  if (sobre && !CORRIGE.test(t) && !/\b(?:mud|troc|alter|corrig|corrij|edit)/.test(t) && pedeLancamento(o) && nomeDito(o) && lerValor(semAcento(numerosFalados(o))) && [/\b(?:pix|debito|credito|dinheiro)\b/, /\b(?:conta|banco)\b/, /\b(?:periodo|data|dia \d|a partir)\b/].filter((r) => r.test(t)).length > 1) return null;
  if (!sobre || OUTRO_ASSUNTO.test(t) || (NOVO.test(t) && !CORRIGE.test(t))) return null;
  const deQue = sobre.rascunho || (sobre.id && docDe(dados, sobre.id)) || {};
  // passou um tempo: só se a frase disser de que lançamento fala
  if (sobre.longe && !/\blanc(?:amentos?|ou|ei|ado|ada)\b/.test(t) && !semAcento(sobre.transferencia ? 'transferencia' : deQue.descricao).split(/[^a-z0-9]+/).some((p) => p.length > 3 && t.includes(p))) return null;
  const corrige = CORRIGE.test(t), campo = CAMPO.test(t) || !!muda;
  if (!corrige && !campo && !/^\W*(?:e |mas |so )?(?:ate|de|do dia|desde|a partir)\b/.test(t)) return null;
  if (sobre.transferencia || deQue.isTransferencia) {
    const f = sobre.transferencia || {};
    const n = entenderTransferencia(fala, dados, hoje, null) || {};
    const mud = lerMudancas(fala, dados, hoje) || {};
    const novo = { ...(n.origemId ? { origemId: n.origemId } : {}), ...(n.destinoId ? { destinoId: n.destinoId } : {}), ...(n.terceiroNome ? { terceiroNome: n.terceiroNome } : {}), ...(mud.valor ? { valor: mud.valor } : {}), ...(mud.data ? { data: mud.data } : {}), ...(mud.pago !== undefined ? { pago: mud.pago } : {}), ...(mud.observacao ? { observacao: mud.observacao } : {}) };
    if (!Object.keys(novo).length) return corrige ? { duvida: true } : null;
    return sobre.transferencia ? { texto: 'Mudei. Confere agora:', proposta: { acao: 'transferir', f: { ...f, ...novo } } } : { texto: 'Vou mudar assim. Confere?', proposta: { acao: 'editar', id: sobre.id, mud: novo } };
  }
  const mud = lerMudancas(fala, dados, hoje, deQue);
  if (!mud) return corrige ? { duvida: true } : null;
  if (sobre.rascunho) return { texto: 'Mudei. Confere agora:', rascunho: mudarRascunho(dados, sobre.rascunho, mud, hoje) };
  if (!docDe(dados, sobre.id)) return null;
  return { texto: 'Vou corrigir o que já está no extrato. Confere?', proposta: { acao: 'editar', id: sobre.id, mud } };
}

/** O mês de que se fala ao apagar uma fixa ou parcela. */
function ondeEsta(d, hoje) {
  const v = lerDataBR(d.isRecorrente ? d.vencimentoOriginal : quandoE(d)) || hoje;
  const q = d.isRecorrente && v < hoje ? hoje : v;
  return { ano: q.getFullYear(), mes: q.getMonth() };
}

/** O que gravar para uma proposta: { erro } ou { docs, apagar, linhas, nota, titulo }. */
export function resolverProposta(dados, p, hoje = new Date()) {
  if (p.acao === 'editar') return prepararEdicao(dados, p.id, p.mud, hoje);
  if (p.acao === 'apagar') return prepararExclusao(dados, p.id, p.escopo || 'todas', p.onde);
  const r = criarTransferencia(p.f, { contas: dados.contas, perfil: dados.perfil });
  return r.erro ? r : { ...r, apagar: [], linhas: descreverTransferencia(dados, p.f) };
}
