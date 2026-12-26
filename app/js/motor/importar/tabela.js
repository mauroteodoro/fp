// CSV, Excel e tabelas em geral: acha o cabeçalho, entende o que é cada coluna e lê as
// linhas. Os bancos põem de tudo antes da tabela (conta, período, saldo) e às vezes
// repetem o cabeçalho no meio. Sem DOM.
import { simples, lerData, lerValor, centavos, reais } from './valores.js';
import { ehSaldo } from './linhas.js';
import { bancoNoTexto } from './banco.js';

/** Texto → linhas de células, respeitando aspas. */
export function separar(texto, sep) {
  const linhas = [];
  let linha = [], cel = '', aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') { if (texto[i + 1] === '"') { cel += '"'; i++; } else aspas = false; } else cel += c;
    } else if (c === '"' && !cel.trim()) { aspas = true; cel = ''; }
    else if (c === sep) { linha.push(cel.trim()); cel = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(cel.trim()); linhas.push(linha); linha = []; cel = '';
    } else cel += c;
  }
  if (cel || linha.length) { linha.push(cel.trim()); linhas.push(linha); }
  return linhas.filter((l) => l.some(Boolean));
}

// papel da coluna: [papel, peso, nomes]. Com duas para o mesmo papel, vale o maior peso.
const PAPEIS = [
  ['data', 9, /^(?:data|dt) (?:d[ae] )?compra$/], ['data', 8, /^(?:data|dt)[ _](?:d[oe] )?(?:lancamento|lanc|mov|movimento|movimentacao)$|^data (?:da )?transacao$|^(?:transaction|release|settlement)[ _]date$/],
  ['data', 7, /^data$|^date$|^data (?:e )?hora$|^dia$/], ['data', 6, /^(?:completed|started) date$|^data (?:do )?pagamento$/],
  ['valor', 9, /^valor \(?(?:em )?r\$\)?$|^valor em reais$|^valor lancamento$|^transaction_net_amount$|^real_amount$/], ['valor', 8, /^valor$|^amount$|^quantia$|^montante$|^valor (?:da )?(?:transacao|compra|parcela|operacao|movimentacao)$/],
  ['entrada', 8, /^(?:valor )?(?:entradas?|creditos?|recebido)(?: ?\(?r\$\)?)?$/], ['saida', 8, /^(?:valor )?(?:saidas?|debitos?|enviado)(?: ?\(?r\$\)?)?$/],
  ['sinal', 8, /^(?:d\/c|c\/d|dc|deb[ _/]?cred|debito\/credito|credito\/debito|tipo lancamento|natureza|inf\.?|sinal)$/], ['sinal', 3, /^tipo(?: (?:de )?(?:transacao|operacao|movimentacao))?$|^type$/],
  ['saldo', 8, /^saldo(?: ?\(?r\$\)?| do dia| apos.*| final)?$|^balance$|^partial_balance$/],
  ['id', 9, /^identificador$|^id(?: da transacao)?$|^reference_id$|^source_id$|^codigo da transacao$/],
  ['categoria', 8, /^categoria$|^category$/], ['parcela', 8, /^parcelas?$/], ['final', 8, /^final do cartao$|^cartao$|^numero do cartao$/],
  ['estado', 8, /^(?:state|status|situacao)$/],
  // as que dizem o que foi: valem todas, juntas, nesta ordem
  ['texto', 9, /^historico$|^(?:tipo de )?lancamentos?$|^title$|^titulo$|^transaction_type$|^movimentacao$|^transacao$|^estabelecimento$|^operacao$/],
  ['texto', 8, /^descricao(?: .*)?$|^description$|^detalh.*|^favorecido$|^razao social$|^memo$|^complemento$|^nome(?!.*cartao).*|^origem ?\/ ?destino$|^local$/],
];

function mapear(celulas) {
  const nomes = celulas.map((c) => (typeof c === 'number' ? '' : simples(c).replace(/^["#*]+|[:*]+$/g, '').trim()));
  if (nomes.filter(Boolean).length < 2 || nomes.some((n) => n.length > 60)) return null;
  const mapa = { texto: [] }, peso = {};
  nomes.forEach((n, i) => {
    if (!n) return;
    const [papel, p] = PAPEIS.find(([, , re]) => re.test(n)) || [];
    if (!papel) return;
    if (papel === 'texto') mapa.texto.push(i);
    else if (!(peso[papel] >= p)) { mapa[papel] = i; peso[papel] = p; }
  });
  if (mapa.data === undefined || (mapa.valor === undefined && mapa.entrada === undefined && mapa.saida === undefined)) return null;
  return { ...mapa, nomes };
}

/** Sem cabeçalho (o TXT do Itaú): data, texto e valor pela cara de cada coluna. */
function adivinhar(linhas) {
  const boas = linhas.filter((l) => l.length >= 3 && lerData(l[0]));
  if (boas.length < 1 || boas.length < linhas.length * 0.5) return null;
  const colunas = boas[0].map((_, i) => i).slice(1);
  const numericas = colunas.filter((i) => boas.every((l) => l[i] === '' || (lerValor(l[i]) !== null && /[.,]\d{1,2}\D*$/.test(String(l[i])))));
  const valor = numericas.find((i) => boas.some((l) => l[i] !== ''));
  const texto = colunas.filter((i) => !numericas.includes(i) && boas.some((l) => /[a-z]/i.test(l[i])));
  if (valor === undefined || !texto.length) return null;
  const saldo = numericas.find((i) => i > valor);
  return { data: 0, valor, texto, ...(saldo !== undefined ? { saldo } : {}), nomes: [] };
}

const FUTURO = /^(?:lancamentos|saidas|entradas|compras)? ?futur[oa]s|^proximas faturas|^lancamentos futuros/;
const NAO_FOI = /^(?:declined|reverted|failed|pending|recusad|cancelad|negad|estornado|pendente|nao )/;

/** Lê as linhas (de CSV ou de planilha). `nome`: o nome do arquivo. Null se não há tabela de lançamentos. */
export function lerLinhas(linhas, { nome = '', formato = 'CSV' } = {}) {
  let mapa = null, sem = false;
  const antes = [], movimentos = [];
  let ignorados = 0, dataDeCima = null, cartaoAtual = '';
  if (!linhas.some((l) => mapear(l))) { mapa = adivinhar(linhas); sem = !!mapa; if (!mapa) return null; }
  let primeiro = null;
  for (const l of linhas) {
    const novo = sem ? null : mapear(l);
    if (novo) { mapa = novo; primeiro ||= novo; dataDeCima = null; continue; }
    const solto = l.filter((c) => c !== '').join(' ');
    if (mapa && FUTURO.test(simples(solto)) && !lerData(l[mapa.data])) break;
    const final = simples(solto).match(/\bfinal\D{0,12}(\d{4})\b|(?:\*{2,}|x{4,}|•{2,})[ .-]*(\d{4})\b/);
    if (!mapa || (mapa.data !== undefined && !l[mapa.data] && l.filter((c) => c !== '').length < 3)) { antes.push(solto); if (final) cartaoAtual = final[1] || final[2]; if (!mapa || !movimentos.length) continue; }
    const de = (k) => (mapa[k] === undefined ? '' : l[mapa[k]] ?? '');
    const descricao = [...new Set(mapa.texto.map((i) => String(l[i] ?? '').replace(/\s+/g, ' ').trim()).filter((x) => x && !/^[-–]$/.test(x)))].filter((x, i, xs) => !xs.some((y, k) => k !== i && y.length > x.length && simples(y).includes(simples(x)))).join(' - ');
    const data = lerData(de('data')) || (de('data') === '' && descricao ? dataDeCima : null);
    if (data) dataDeCima = data;
    let valor;
    if (mapa.valor !== undefined) valor = lerValor(de('valor'));
    else {
      const e = lerValor(de('entrada')), s = lerValor(de('saida'));
      valor = e === null && s === null ? null : reais(centavos(Math.abs(e || 0)) - centavos(Math.abs(s || 0)));
    }
    if (ehSaldo(descricao) || (!descricao && valor === null)) {
      if (data && ehSaldo(descricao)) { const q = lerValor(de('saldo')) ?? valor; if (q !== null && !/anterior|inicial|bloquead|limite/.test(simples(descricao))) antes.saldo = { valor: q, data }; }
      continue;
    }
    if (!data || valor === null) { if (data || (descricao && valor)) ignorados++; continue; }
    if (NAO_FOI.test(simples(de('estado')))) continue;
    const sinal = simples(de('sinal'));
    if (/^(?:d|debito|saida|deb|-)$/.test(sinal)) valor = -Math.abs(valor);
    else if (/^(?:c|credito|entrada|cred|\+)$/.test(sinal)) valor = Math.abs(valor);
    if (!valor) continue;
    const parcela = String(de('parcela')).match(/(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/) || (mapa.sinal !== undefined && String(de('sinal')).match(/parcela\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/i));
    movimentos.push({
      data, descricao: descricao || 'Sem descrição', valor, id: String(de('id')), categoria: String(de('categoria')),
      ...(parcela ? { parcela: Number(parcela[1]), parcelas: Number(parcela[2]) } : {}),
      ...(lerValor(de('saldo')) !== null && de('saldo') !== '' ? { saldo: lerValor(de('saldo')) } : {}),
      final: String(de('final')).match(/(\d{4})\D*$/)?.[1] || cartaoAtual,
    });
  }
  if (!primeiro) primeiro = mapa;
  const n = primeiro.nomes, tem = (x) => n.includes(x);
  const cabeca = antes.slice(0, 25).join('\n');
  const nubankCartao = tem('title') && tem('amount');
  const nubankConta = tem('identificador') && tem('valor') && tem('data');
  const cartao = nubankCartao || tem('final do cartao') || tem('parcela') || (tem('lancamento') && tem('categoria') && tem('tipo'))
    || /\bfatura/.test(simples(nome)) || (/\bfatura\b/.test(simples(cabeca)) && !/\bagencia\b|\bextrato\b/.test(simples(cabeca)));
  const banco = nubankCartao || nubankConta ? 'nubank' : bancoNoTexto(nome) || bancoNoTexto(cabeca)
    || (tem('nome no cartao') ? 'c6' : tem('transaction_net_amount') || tem('real_amount') ? 'mp' : tem('deb_cred') && tem('nr_doc') ? 'caixa' : tem('started date') ? 'revolut' : tem('data lancamento') && tem('entrada(r$)') ? 'c6' : '');
  const finais = [...new Set(movimentos.map((m) => m.final).filter(Boolean))];
  return { formato, tipo: cartao ? 'cartao' : 'conta', banco, numero: '', final: finais.length === 1 ? finais[0] : '', finais, saldo: cartao ? null : saldoFinal(movimentos, antes.saldo), vencimento: cartao ? vencimentoNoTexto(cabeca) || lerData(nome.match(/\d{4}-\d{2}-\d{2}|20\d{6}/)?.[0]) : null, movimentos, ignorados };
}

/** O saldo depois do último lançamento, qualquer que seja a ordem do arquivo. */
export function saldoFinal(movimentos, doTexto = null) {
  const com = movimentos.filter((m) => m.saldo !== undefined);
  if (com.length > 1) {
    const n = (d) => d.split('/').reverse().join('');
    const [a, z] = [com[0], com.at(-1)];
    // a conta fecha para baixo ou para cima? (no mesmo dia, a data não diz a ordem)
    const desce = com.slice(1).filter((m, i) => centavos(com[i].saldo) + centavos(m.valor) === centavos(m.saldo)).length;
    const sobe = com.slice(1).filter((m, i) => centavos(m.saldo) + centavos(com[i].valor) === centavos(com[i].saldo)).length;
    const ultimo = n(a.data) === n(z.data) ? (sobe > desce ? a : z) : n(a.data) > n(z.data) ? a : z;
    return { valor: ultimo.saldo, data: ultimo.data };
  }
  return com[0] ? { valor: com[0].saldo, data: com[0].data } : doTexto;
}

export const vencimentoNoTexto = (t) => {
  const m = String(t).match(/venc(?:imento|e|to)?\b[^\d]{0,40}(\d{1,2}(?:[/.-]\d{1,2}[/.-]\d{2,4}|\s+(?:de\s+)?[a-zç]{3,9}\.?\s+(?:de\s+)?\d{4}))/i);
  return m ? lerData(m[1]) : null;
};

/** CSV ou TXT: experimenta cada separador e fica com o que lê mais lançamentos. */
export function lerCsv(texto, opcoes) {
  let melhor = null;
  for (const sep of [';', ',', '\t', '|']) {
    if (!texto.includes(sep)) continue;
    const r = lerLinhas(separar(texto, sep), opcoes);
    if (r && (!melhor || r.movimentos.length > melhor.movimentos.length)) melhor = r;
  }
  return melhor;
}
