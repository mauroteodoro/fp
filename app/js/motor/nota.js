// Lê uma nota (cupom fiscal, NF-e em PDF, recibo de restaurante, comprovante de cartão)
// a partir das linhas de texto que o leitor do aparelho achou: loja, data, cada item,
// desconto, pagamento e total. Nada é inventado: o que não deu para ler fica vazio ou
// marcado com `duvida`, e quem confere é a pessoa. Sem DOM.
import { lerValor, lerData, simples, semNumeros } from './importar/valores.js';
import { rascunho } from './assistente.js';
import { lerDataBR } from './datas.js';
import { paraNumero } from './dinheiro.js';

const cent = (n) => Math.round((Number(n) || 0) * 100);
const V = '\\d{1,3}(?:\\.\\d{3})+,\\d{2}|\\d+[.,]\\d{2}'; // 1.234,56 · 12,90 · 12.90
const Q = '\\d+(?:[.,]\\d{1,4})?';
const UN = 'UNID(?:ADE)?|UND|UNI|UN|UM|U|KG|KL|K6|G|GR|PCT|PC|PÇ|CX|LT|L|ML|MT|M2|M|FD|BD|BJ|DZ|GF|GL|PT|SC|RL|PAR|PR|CJ|KIT|VD|TB|EA|CT|CJT|JG|MC|SV|POR|BT|SH|RO|RS|FR|TU|EV|AM|HR|DS|PÇS|PCS';
const re = (t, f = 'i') => new RegExp(t, f);

const GRUDADAS = re(`(?<![\\d.,])(\\d+[.,]\\d{2,4})\\s?(${UN})(\\d+[.,]\\d{2})(?!\\d)`, 'gi'); // 1,00UN5,18
/** Letras e números que o leitor confunde, só dentro de pedaços que são número; e "3 , 49" vira "3,49". */
export function arrumarLinha(t) {
  return String(t || '').replace(/(\s{3,}\d{1,4}) (\d{2})\s*$/, '$1,$2') // vírgula apagada na coluna do preço
    .replace(/[|¦]/g, ' ').replace(/[–—−]/g, '-').replace(/[“”„]/g, '"').replace(/×/g, 'x')
    .replace(/(\d)\s*([,])\s+(\d{2,3})(?!\d)/g, '$1$2$3').replace(/(\d)\s+([,.])(\d{2})(?!\d)/g, '$1$2$3')
    .replace(GRUDADAS, '$1 $2 $3')
    .replace(/(?<![\p{L}\d])(?=[\p{L}0]*\p{L}{2}|\p{L}0\b|\p{L}0\p{L}(?![\p{L}\d]))[\p{L}0]{2,}(?![\p{L}\d])/gu, (x) => x.replace(/0/g, x === x.toLowerCase() ? 'o' : 'O')) // zero no meio de uma palavra: PA0, 0MO
    .replace(/(?<![\p{L}\d])[\dOoQlIS]{1,4}[,.][\dOoQlISB]{2}(?![\p{L}\d])/gu, (x) => (/\d/.test(x) ? x.replace(/[OoQ]/g, '0').replace(/[lI]/g, '1').replace(/S/g, '5').replace(/B/g, '8') : x))
    .replace(/(?<![\p{L}\d])[lI1|]ota([lI1])(?![\p{L}\d])/gu, 'Total').replace(/R\s?[$S8]\s?(?=\d)/g, 'R$ ').replace(/\s+/g, ' ').trim();
}

const ultimoValor = (t) => { const m = [...t.matchAll(re(`(?<![\\d.,/])(${V})(?![\\d/]|[.,]\\d)`, 'g'))]; return m.length ? lerValor(m.at(-1)[1]) : null; };
const letras = (t) => (t.match(/\p{L}/gu) || []).length;

// ---------- Chave de acesso e QR Code ----------

/** Os 44 números da nota fiscal têm um dígito que confere os outros (módulo 11). */
export function chaveValida(c) {
  if (!/^\d{44}$/.test(c)) return false;
  let s = 0;
  for (let i = 42, p = 2; i >= 0; i--, p = p === 9 ? 2 : p + 1) s += Number(c[i]) * p;
  const r = s % 11;
  return Number(c[43]) === (r < 2 ? 0 : 11 - r);
}

/**
 * O que o QR Code do cupom traz. Nunca traz os itens: traz a chave (estado, mês e CNPJ da loja)
 * e, no SAT e na nota feita sem internet, também a data e o total. O CPF de quem comprou, que
 * alguns trazem, é jogado fora aqui.
 */
export function lerQr(texto) {
  const t = String(texto || '').trim();
  const sat = t.match(/^(?:CFe)?(\d{44})\|(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})\d{2}\|(\d+(?:[.,]\d{1,2})?)\|/);
  if (sat) return { chave: sat[1], data: `${sat[4]}/${sat[3]}/${sat[2]}`, hora: `${sat[5]}:${sat[6]}`, total: lerValor(sat[7]) };
  const dentro = decodeURIComponent(t.replace(/%(?![\dA-F]{2})/gi, '%25'));
  const chave = dentro.match(/(?<!\d)\d{44}(?!\d)/)?.[0];
  if (!chave || !chaveValida(chave)) return null;
  const r = { chave };
  const campos = dentro.slice(dentro.indexOf(chave)).split('|');
  const mes = `${chave.slice(4, 6)}/20${chave.slice(2, 4)}`;
  const antigo = dentro.match(/[?&]vNF=([\d.]+)/i);
  if (antigo) r.total = lerValor(antigo[1]);
  // feita sem internet: chave|versão|ambiente|dia|valor|...
  else if (campos.length >= 7 && /^\d{1,2}$/.test(campos[3]) && /^\d+[.,]\d{2}$/.test(campos[4])) {
    r.total = lerValor(campos[4]);
    r.data = `${campos[3].padStart(2, '0')}/${mes}`;
  }
  if (/^https:\/\/[\w.-]+\.(?:gov|org)\.br\//i.test(t)) r.site = t.replace(/^(https:\/\/[^/]+)[\s\S]*$/, '$1');
  return r;
}

// ---------- Cabeçalho ----------

const NAO_E_LOJA = /cnpj|cpf|\bie\b|insc|danfe|nfc-?e|nf-?e\b|documento|auxiliar|cupom|extrato|fiscal|\brua\b|\bav\b|avenida|rodovia|\bcep\b|telefone|\bfone\b|\btel\b|consumidor|bem.?vindo|volte sempre|via (?:do )?(?:cliente|estabelecimento)|pedido|mesa\b|comanda|emissao|\bdata\b|recibo|www\.|http|@|nao (?:e|tem) |\bitem\b|descri|codigo|^\W*$|recebemos|operador|caixa\b|^sat\b|homologa|visa|mastercard|\belo\b|credito|debito|secretaria|governo|consulta|eletronic|\bendereco\b|\bbairro\b|scanner|protocolo|autorizacao|^dados |^emitente|^entrega\b|^cliente\b|\bref:|preferencia|99 ?food|ifood|rappi|^camera$|voltar|^nfc?$|volte\b|^numero/;
const titulo = (t) => t.toLocaleLowerCase('pt-BR').replace(/(^|[\s/&.(-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('pt-BR')).replace(/ (De|Da|Do|Das|Dos|E|Com|Para|Em)(?= )/g, (x) => x.toLowerCase());

export function limparLoja(t) {
  const s = String(t || '').replace(/^(?:\p{L}{1,2}\)|[^\p{L}\d])+|[^\p{L}\d.)]+$/gu, '').replace(/\b(?:CNPJ|CPF)\b.*$/i, '')
    .replace(/[\s,.-]*\b(?:LTDA|EIRELI|EPP|ME|MEI|S\s?[./]\s?A\.?|S\.A\.?|SA(?=\s*$)|LT(?=\s*$)|CIA)\b\.?(?:\s*[-.]?\s*(?:ME|EPP))?\.?/gi, '').replace(/\s{2,}/g, ' ').trim();
  return s === s.toUpperCase() ? titulo(s).replace(/\p{L}{8,}/gu, palavraConhecida) : s;
}
/** Papel falhado: "Supermercadds" só pode ser Supermercados. */
const RAMOS = ['Supermercados', 'Supermercado', 'Hipermercado', 'Mercearia', 'Drogaria', 'Restaurante', 'Lanchonete', 'Panificadora', 'Confeitaria', 'Hortifruti', 'Churrascaria', 'Distribuidora', 'Alimentos'];
function palavraConhecida(p) {
  const perto = RAMOS.map((r) => [letrasTrocadas(simples(p), simples(r)), r]).sort((a, b) => a[0] - b[0])[0];
  return perto[0] <= 2 ? perto[1] : p;
}

/** Quantas letras é preciso trocar, pôr ou tirar para um texto virar o outro. */
function letrasTrocadas(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const l = [i]; for (let j = 1; j <= b.length; j++) l[j] = Math.min(ant[j] + 1, l[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = l; }
  return ant[b.length];
}
/** Duas leituras da mesma linha do papel. */
const parecidas = (a, b) => Math.min(a.length, b.length) >= 8 && Math.abs(a.length - b.length) <= 5 && letrasTrocadas(a, b) <= Math.max(a.length, b.length) * 0.25;

function acharLoja(linhas, ateItem) {
  for (const l of linhas) {
    const m = l.t.match(/recebemos de\s+(.+?)\s+os?\s+produtos/i);
    if (m) return { nome: limparLoja(m[1]), conf: l.conf };
  }
  // a página da Fazenda diz com todas as letras: o bloco do emitente vem antes do do consumidor
  const fim = linhas.findIndex((l) => /^destinat/.test(simples(l.t)));
  const dito = linhas.slice(0, fim < 0 ? 0 : fim).map((l) => l.t.match(/^Nome(?: Fantasia| \/ Raz[ãa]o Social):\s*(.{3,})$/i)?.[1]).filter((x) => x && !/^(?:n[ãa]o informado|x+)$/i.test(x));
  if (dito.length) return { nome: limparLoja(dito.at(-1)), conf: 100 };
  // comanda de entrega: "Loja: Nome"
  const loja = linhas.find((l) => /^(?:loja|restaurante|estabelecimento)\s*:\s*\p{L}{3}/iu.test(l.t));
  if (loja) return { nome: limparLoja(loja.t.replace(/^[^:]*:\s*/, '')), conf: loja.conf };
  const topo = linhas.slice(0, Math.min(linhas.length, ateItem > 0 ? ateItem : 12, 14));
  const serve = (l) => letras(l.t) >= 3 && letras(l.t) > l.t.replace(/\s/g, '').length * 0.55 && !NAO_E_LOJA.test(simples(l.t));
  const iCnpj = topo.findIndex((l) => /cnpj|\d{2}\.\d{3}\.\d{3}\/\d{4}/i.test(l.t));
  const antes = topo.slice(0, iCnpj < 0 ? topo.length : iCnpj).filter(serve);
  // a primeira linha costuma ser o nome da fachada; linha lida pela metade perde para a seguinte
  const primeira = antes.find((l) => l.conf >= 60 && letras(l.t) >= 4) || antes[0] || topo.slice(iCnpj + 1).find(serve);
  // a página da Fazenda no celular: antes do nome da loja há o relógio e os botões do navegador
  const iTitulo = topo.findIndex((l) => /documento auxiliar/.test(simples(l.t)));
  const boa = (iTitulo >= 0 && iTitulo < iCnpj && antes.find((l) => topo.indexOf(l) > iTitulo)) || primeira;
  // o nome costuma se repetir no comprovante do cartão: vale a cópia mais nítida
  const igual = boa && linhas.filter((l) => l !== boa && l.conf > boa.conf && parecidas(simples(l.t), simples(boa.t))).sort((a, b) => b.conf - a.conf)[0];
  if (igual) return { nome: limparLoja(igual.t), conf: igual.conf };
  return boa ? { nome: limparLoja(boa.t), conf: boa.conf } : { nome: '', conf: 0 };
}

function acharData(linhas, hoje) {
  const limite = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const achadas = [];
  for (const l of linhas) {
    for (const m of l.t.matchAll(/(?<!\d)(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})(?!\d)(?:\D{1,12}?(\d{2})[:h](\d{2}))?/g)) {
      const data = lerData(`${m[1]}/${m[2]}/${m[3]}`), d = lerDataBR(data);
      if (!d || d > limite || d.getFullYear() < 2000) continue;
      const s = simples(l.t), antiga = d.getFullYear() < hoje.getFullYear() - 6;
      if (antiga && !(m[4] && /emiss|emitid|autoriza/.test(s))) continue; // nota antiga: só com a emissão escrita, e a pessoa confere
      const hora = m[4] && Number(m[4]) < 24 && Number(m[5]) < 60 ? `${m[4]}:${m[5]}` : '';
      achadas.push({ data, hora, conf: antiga ? 0 : l.conf, peso: (/emiss|emitid|autoriza/.test(s) ? 3 : 0) + (hora ? 2 : 0) - (/valid|vencim|garantia|fabric|\blei\b|nasc/.test(s) ? 6 : 0) - (/^data ?\/ ?hora ?:/.test(s) ? 1 : 0) });
    }
  }
  // 2024-06-25 14:47:50, na página da Fazenda
  for (const l of linhas) for (const m of l.t.matchAll(/(?<!\d)(20\d{2})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/g)) {
    const data = lerData(`${m[3]}/${m[2]}/${m[1]}`), d = lerDataBR(data);
    if (d && d <= limite) achadas.push({ data, hora: m[4], conf: l.conf, peso: /emiss/.test(simples(l.t)) ? 6 : 2 });
  }
  achadas.sort((a, b) => b.peso - a.peso);
  return achadas[0]?.peso > -4 ? achadas[0] : null;
}

function acharPagamento(linhas) {
  const t = linhas.map((l) => simples(l.t)).join('\n');
  const final = t.match(/(?:\*{2,}|x{4,}|final|•{2,})[\s*x.-]*(\d{4})(?!\d)/)?.[1] || '';
  const JEITOS = [['pix', /\bpix\b/], ['debito', /(?:cart\w{0,4}\.?) (?:de )?debit[oa]|^\W*debito(?: a vista)?\b(?!.*automatico)/m],
    ['credito', /(?:cart\w{0,4}\.?) (?:de )?credit[oa]|^\W*credito(?: a vista)?\b(?! (?:de icms|presumido|tribut))/m], ['dinheiro', /\b[dbo]inheir[o0]\b/]];
  // pago com mais de uma forma: nenhuma delas é "a" forma
  const comValor = JEITOS.filter(([, j]) => linhas.some((l) => j.test(simples(l.t)) && ultimoValor(l.t) > 0));
  const forma = comValor.length > 1 ? '' : (comValor[0] || JEITOS.find(([, j]) => j.test(t)))?.[0] || '';
  return { forma, final };
}

// ---------- Totais ----------

const TRIBUTO = /tribut|ibpt|\blei 12|icms|\bpis\b|cofins|\biss\b|\bipi\b|imposto|\bibs\b|\bcbs\b|base de calc/;
const DESC_ITEM = /^(?:\W*(?:\d{1,3}\s+)?)(?:desc(?:onto)?s?\b)/;

/** `aPartir`: a primeira linha depois dos itens; `taxas`: a primeira depois do último item lido. */
function acharTotais(linhas, aPartir, taxas = aPartir) {
  const r = { total: null, bruto: null, desconto: 0, acrescimo: 0, troco: 0, pago: null, conf: 0, linha: -1, taxas: new Map() };
  let peso = 0;
  linhas.forEach((l, i) => {
    const s = simples(l.t);
    if (TRIBUTO.test(s) && !/total da nota|a pagar/.test(s)) return;
    let v = ultimoValor(l.t), conf = l.conf;
    const rotulo = /total|a pagar|troco|descont|acresc|servico|entrega|frete|gorjeta|^\W*taxa (?:de |adic|extra|embal|conven)|valor pago|valor da (?:compra|venda|nota)/.test(s);
    if (!rotulo) return;
    // o valor pode ter ido parar na linha de baixo
    if (v === null && linhas[i + 1] && letras(linhas[i + 1].t) < 4) { v = ultimoValor(linhas[i + 1].t); conf = Math.min(conf, linhas[i + 1].conf); }
    if (v === null) return;
    const por = (p, campo = 'total') => { if (p >= peso || (campo === 'bruto' && r.bruto === null)) { if (campo === 'total') { peso = p; r.total = v; r.conf = conf; r.linha = i; } else r[campo] = v; } };
    if (/troco/.test(s)) r.troco = v;
    else if (/qtd|quantidade|itens|volumes/.test(s) && !/r\$|valor/.test(s)) return;
    else if (/a pagar|total da nota|total pago|total geral|total da (?:compra|conta)|valor da (?:compra|venda|nota)|total com servico/.test(s)) por(4);
    else if (/descont/.test(s)) { if (i >= aPartir && !/total (?:bruto|liquido)/.test(s)) r.desconto = Math.max(r.desconto, v); else if (/liquido/.test(s)) por(3); } else if (/acresc|servico|gorjeta|entrega|frete|^\W*taxa (?:de |adic|extra|embal|conven)/.test(s) && !/produtos|total dos servicos/.test(s)) { if (i >= taxas) { r.acrescimo = Math.max(r.acrescimo, v); r.taxas.set(s.replace(/[^a-z ]/g, '').trim(), v); } } else if (/sub ?-?total|total bruto|total dos? (?:produtos|itens)|valor dos produtos/.test(s)) { r.bruto = v; if (peso < 1) por(1); } else if (/valor total|total r?\$|^\W*total\b|total$/.test(s)) por(3);
    else if (/valor pago/.test(s)) r.pago = v;
  });
  return r;
}

// ---------- Itens ----------

const CABECA = /(?:^|\b)(?:item|cod\w*|#)\b.*\b(?:desc\w*|produto)|\bdesc(?:ricao|r)?\b.*\b(?:qtd\w*|vl|valor|unit|total|preco)|\bqtd\w*\b.*\b(?:un\w*|vl|valor|preco)\b.*\b(?:total|vl|valor)|^produto\b.*(?:total|valor)/;
const FIM = /^\W*(?:qtd\.?e?|quantidade)\.? (?:total|de itens)|^\W*(?:valor )?(?:sub ?-?)?total\b|total (?:bruto|geral|de itens|da nota|dos produtos|r\$)|valor a pagar|forma (?:de )?pagamento|^\W*(?:valor )?total\b|calculo do iss|dados adicionais/;
const NAO_E_ITEM = /^\W*(?:valor|vl|total|cartao|credito|debito|pix|dinheiro|troco|voucher|vale|saldo|parcela|aprovad|aut|nsu|doc|visa|master|elo)\b/;
const TAXA = /^\W*(?:(?:valor d[aoe] )?(?:taxa (?:de )?(?:servico|entrega)|frete|gorjeta|acrescimo)\b|(?:servico|entrega)\W*(?:\(?\d{1,2} ?%\)?\W*)?(?:r\$\s*)?\d)/;
const LIXO = /rateio de|comete crime|criado no scanner|cnpj|cpf|consumidor|inscr|danfe|documento auxiliar|protocolo|chave de acesso|consulte|www|http|tributos|^\W*(?:item|cod)\b|operador|\bcaixa\b:|mesa\b|comanda|garcom|atendente|pessoas|permanencia|\bvia\b (?:cliente|loja)/;

const limparNome = (t) => semNumeros(t.replace(/^[^\p{L}\d]+/u, '').replace(/(?<=\p{L}{2})(?:1(?=\p{L}{2})|10(?=\p{L}{2}))/gu, (x) => (x === '1' ? 'I' : 'IO')) // NAC10NAL, LE1TE
  .replace(/^(?:0\d{1,2}\s+\d{1,14}|(?:\d{1,3}\s+)?\d{4,14})\s+(?=.*\p{L}{2})/u, '') // nº do item e código
  .replace(/^(?=(?:\w*?\d){9})[\dOoIlBSZ]{11,14}\s+(?=\p{L}{2})/u, '') // código de barras com um número lido como letra
  .replace(/^\d{5,14}(?=\p{L}{4})/u, '') // código grudado no nome: 25897ACUCAR
  .replace(/^(?:0\d{1,2}|[0Oon]{2}[\dIl])\s+(?=\p{L}{3})/u, '')
  .replace(/^#?\d{1,3}\s*[-.)]\s+/u, '').replace(/\(c[oó]d(?:igo)?\.?:?\s*[\w.-]+\s*\)/i, '').replace(/\(c[^\s)]{1,5}\s+\d+\s*[)\]]/i, '')
  .replace(/\s+V(?:[lI1]|alor)\.? ?Total\s*$/i, '').replace(/\s+(?:F|T|I|N|S|ST)\d{0,2}(?:\s*T?\d{1,2}[.,]\d{2}%)?$/u, '') // letra do imposto
  .replace(/[\s.:;,_*=-]+$/u, '').replace(/\s{2,}/g, ' ')).trim().slice(0, 80);

const nomeDoItem = (t, temConta = false, vez = 0) => { if (temConta && vez) t = t.replace(new RegExp(`^\\s*0{0,2}${vez}\\s+(?:[a-z]?\\d{1,14}\\s+)?(?=\\S*\\p{L})`, 'iu'), ''); if (temConta) t = t.replace(/^\s*(?=\S*\d)(?:[\dOoIlncC()]{2,14}\s+){1,2}(?=\p{L}{4})/u, ''); const n = limparNome(temConta ? t.replace(/^\s*\d{1,3}\s+(?=\p{L}{3})/u, '') : t); return n && n === n.toUpperCase() ? n[0] + n.slice(1).toLocaleLowerCase('pt-BR') : n; };
const num = (t) => lerValor(String(t).replace(/^(\d+)\.(\d{3,4})$/, '$1,$2').replace(/^(\d{1,2})0000$/, '$1')); // quantidade: 1.236 é 1,236 kg

/** Letra miúda: "I UN", "1 IN", "0.134 XG" e "D,462 K6" só podem ser quantidade e unidade, porque vêm antes do x e do preço. */
const arrumarConta = (t) => t.replace(/(^|\s)([IlTDO\d]?[\d.,]*)\s?(UN|[I1l][NM]|[O0]N|UH|UM|[KX][G6C])\s*([xXK*])\s*(?=(?:R\$\s*)?\d+[.,]\d{2})/, (tudo, a, q, u) => {
  const n = q.replace(/^[IlT]/, '1').replace(/^[DO](?=[.,])/, '0');
  return /^\d+(?:[.,]\d{1,4})?$/.test(n) ? `${a}${n} ${/[G6C]$/.test(u) ? 'KG' : 'UN'} x ` : tudo;
});

/** Cada jeito de escrever a linha do item; devolve { antes, qtd, un, preco, valor } ou null. */
function contaDoItem(t) {
  t = arrumarConta(t);
  const P = '\\d+[.,]\\d{2,4}';
  const extra = '(?:\\s*\\([\\d.,]+\\))?'; // tributo entre parênteses, no SAT
  const jeitos = [
    // 2 UN x 9,99 (3,10) 19,98 · 1,236 KG X 6,98 8,63 · 2 x 7,50 = 15,00
    re(`^(?<a>.*?)(?<![\\d.,])(?<q>${Q})\\s*(?<u>${UN})?\\.?\\s*[xX*]\\s*(?:R\\$\\s*)?(?<p>${P})${extra}(?:\\s*[=:]?\\s*(?:R\\$\\s*)?(?<v>${V}))?${extra}\\s*\\S{0,3}$`),
    // site da Fazenda: Qtde.:2 UN: UN Vl. Unit.: 3,49 Vl. Total 6,98
    re(`^(?<a>.*?)[QR][a-z]{1,4}\\.?\\s*:\\s*(?<q>${Q})(?:\\s0000)?[\\s(]*UN\\s*:?\\s*(?<u>${UN})?[\\s_]*V(?:[lI1]|alor)?[.,]?\\s*Unit\\.?\\s*:?\\s*(?:R\\$\\s*)?(?<p>\\d+(?:[.,]\\d{1,4})?)(?:\\s.*?(?<v>${V}))?\\s*$`),
    // 2 UN 9,99 19,98
    re(`^(?<a>.*?)(?<![\\d.,])(?<q>${Q})\\s*(?<u>${UN})\\.?(?:\\s*[:;%kK])?\\s+(?:R\\$\\s*)?(?<p>${P})\\s+(?:R\\$\\s*)?(?<v>${V})\\s*\\S{0,3}$`), // o x às vezes sai como dois pontos
  ];
  for (const j of jeitos) {
    const g = t.match(j)?.groups;
    if (g) return { antes: g.a, qtd: num(g.q), un: (g.u || '').toUpperCase().replace('K6', 'KG').replace(/^(?:UNID\w*|UND|UNI|UM|U)$/, 'UN'), preco: lerValor(g.p), valor: g.v ? lerValor(g.v) : null };
  }
  // a quantidade se perdeu na leitura (UN X 32,90 65,80): o total diz qual era
  const s = t.match(re(`^\\W*(?<u>${UN})\\s*[xX*]\\s*(?:R\\$\\s*)?(?<p>${P})(?:\\s+(?:R\\$\\s*)?(?<v>${V}))?\\s*\\S{0,3}$`))?.groups;
  if (s) { const p = lerValor(s.p), v = s.v ? lerValor(s.v) : null, q = v && p ? Math.round((v / p) * 1000) / 1000 : 1; return { antes: '', qtd: q, un: s.u.toUpperCase(), preco: p, valor: v, duvida: !v || !Number.isInteger(q) }; }
  // COCA ZERO 2 7,50 15,00: só vale se a conta fechar
  const g = t.match(re(`^(?<a>.*\\p{L}.*?)\\s+(?<q>${Q})\\s+(?:R\\$\\s*)?(?<p>${P})\\s+(?:R\\$\\s*)?(?<v>${V})\\s*\\S{0,3}$`, 'iu'))?.groups;
  if (g) { const [q, p, v] = [num(g.q), lerValor(g.p), lerValor(g.v)]; if (Math.abs(cent(q * p) - cent(v)) <= 1) return { antes: g.a, qtd: q, un: '', preco: p, valor: v }; }
  return null;
}

/** Linha da tabela da NF-e: código, descrição, NCM, CST, CFOP, unidade, quantidade, unitário, total e impostos. */
function itemDaNfe(t) {
  const g = t.match(re(`^(?:(?<c>\\S*\\d\\S*)\\s+)?(?<d>.*?\\p{L}.*?)\\s+(?:\\d{8}|\\d{4}\\.\\d{2}\\.\\d{2})\\s+(?:(?:\\d\\s?)?\\d{2,3}\\s+)?\\d[.,]?\\d{3}\\s+(?<u>\\p{L}{1,6}\\d?)\\s+(?<q>[\\d.,]+)\\s+(?<p>[\\d.,]+)\\s+(?<v>[\\d.,]+)`, 'iu'))?.groups;
  if (!g) return null;
  const casas = (x) => Number(x.replace(/[.,](?=.*[.,])/g, '').replace(',', '.'));
  return { nome: nomeDoItem(g.d), qtd: casas(g.q), un: g.u.toUpperCase(), preco: casas(g.p), valor: lerValor(g.v) };
}

/** O posto escreve "44,5110 L" numa linha e "4,2700 190,06" na outra: viram uma só. */
const juntarConta = (linhas) => linhas.reduce((feitas, l) => {
  const a = feitas.at(-1), q = a?.t.match(re(`^(.*?)(?<![\\d.,])(${Q})\\s*(${UN})\\s*[xX]?$`));
  if (q && /^\W*\d+[.,]\d{2,4}\s+\d[\d.]*,\d{2}\W*$/.test(l.t)) feitas[feitas.length - 1] = { t: `${a.t} ${l.t}`, conf: Math.min(a.conf, l.conf) }; else feitas.push(l);
  return feitas;
}, []);

/**
 * Papel curvado: o preço da direita pode cair na linha de cima ou de baixo. Se a conta do item
 * ficou sem total e o vizinho termina justo com quantidade x preço, o valor volta para ela.
 */
function devolverPreco(linhas) {
  const ls = linhas.map((l) => ({ ...l }));
  let contas = 0, desceram = 0, ultima = -1;
  ls.forEach((l, i) => {
    const c = contaDoItem(l.t);
    if (c) { contas++; ultima = i; }
    if (!c || c.valor !== null || !c.qtd || !c.preco) return;
    for (const v of [ls[i + 1], ls[i - 1]]) {
      const fim = v && !contaDoItem(v.t) && v.t.match(re(`^(.*?)\\s*(?:R\\$\\s*)?(${V})$`));
      if (!fim || Math.abs(cent(c.qtd * c.preco) - cent(lerValor(fim[2]))) > 1 || TOTAIS.test(simples(fim[1]))) continue;
      l.t = `${l.t} ${fim[2]}`; v.t = fim[1];
      if (v === ls[i + 1]) desceram++;
      return;
    }
  });
  // a coluna inteira desceu uma linha: o total, o desconto e o resto sobem junto com ela
  if (desceram >= 3 && desceram > contas * 0.6) {
    const NO_FIM = /^(.*?)\s*(?<![\d.,/:])(\d[\d.]*(?:,\d{2})?)$/;
    for (let i = ultima + 1, m; i < ls.length - 1 && ((m = ls[i + 1].t.match(NO_FIM)) || letras(ls[i].t) < 3); i++) if (m) { ls[i].t = `${ls[i].t} ${m[2]}`; [, ls[i + 1].t] = m; }
  }
  return ls.filter((l) => l.t);
}
const TOTAIS = /total|pagar|pago|cartao|credito|debito|pix|dinheiro|descont|troco/;

function acharItens(linhas) {
  const cab = linhas.findIndex((l) => CABECA.test(simples(l.t)));
  const primeiro = linhas.findIndex((l) => contaDoItem(l.t) || itemDaNfe(l.t));
  let de = cab >= 0 && (primeiro < 0 || cab < primeiro) ? cab + 1 : primeiro >= 0 ? Math.max(0, primeiro - 1) : -1;
  const semCabeca = de < 0;
  if (semCabeca) de = 1;
  const itens = [];
  let solto = null; // descrição à espera da linha com a conta
  let nfe = false, i = de, ultimo = -1;
  const pedido = linhas.some((l) => /itens do pedido|^pedido\b|delivery/.test(simples(l.t)));
  /** "2 Coca-cola Zero" embaixo do combo, sem preço: faz parte dele. */
  const juntarAoCombo = () => {
    if (pedido && solto && itens.length && /^\W*\d{1,2}\s*x?\s+\p{L}{3}/iu.test(solto.t)) itens.at(-1).nome = `${itens.at(-1).nome} + ${nomeDoItem(solto.t).toLocaleLowerCase('pt-BR')}`.slice(0, 80);
  };
  const por = (x, conf) => {
    if (/^(?:gorjeta|taxa de)/.test(simples(x.nome)) && x.preco === 1) Object.assign(x, { qtd: 1, preco: x.valor }); // 44,07 x 1,00
    const valor = x.valor ?? null;
    const fecha = x.qtd && x.preco && valor !== null ? Math.abs(cent(x.qtd * x.preco) - cent(valor)) <= Math.max(1, Math.ceil(x.qtd * 0.6)) : true;
    ultimo = i;
    itens.push({ nome: x.nome, qtd: x.qtd || 1, un: x.un || '', preco: x.preco ?? (valor !== null ? Math.round((valor / (x.qtd || 1)) * 100) / 100 : null), valor, duvida: !!x.duvida || conf < 70 || !fecha || valor === null || letras(x.nome) < 3, ...(!x.duvida && conf >= 70 && letras(x.nome) >= 3 ? { nitido: true } : {}) });
    solto = null;
  };
  for (; i < linhas.length; i++) {
    const { t, conf } = linhas[i], s = simples(t);
    if (FIM.test(s) && (itens.length || !semCabeca)) break;
    if (FIM.test(s)) continue;
    const n = itemDaNfe(t);
    if (n) { nfe = true; por(n, conf); continue; }
    if (nfe) {
      // o nome comprido continua na linha de baixo
      if (letras(t) >= 3 && ultimoValor(t) === null && !LIXO.test(s) && t.length < 60) { const ant = itens.at(-1); ant.nome = `${ant.nome} ${nomeDoItem(t).toLocaleLowerCase('pt-BR')}`.slice(0, 80); } else if (LIXO.test(s)) break;
      continue;
    }
    if (DESC_ITEM.test(s) || /^\W*-\s*\d+[.,]\d{2}$/.test(t)) {
      // desconto do item de cima: o valor dele já sai com o desconto
      const v = Math.abs(ultimoValor(t) ?? 0), ant = itens.at(-1);
      if (ant?.valor && v && v < ant.valor) { ant.valor = Math.round((ant.valor - v) * 100) / 100; ant.desconto = Math.round(((ant.desconto || 0) + v) * 100) / 100; }
      solto = null; continue;
    }
    if (LIXO.test(s) || (TAXA.test(s) && ultimoValor(t) !== null)) { solto = null; continue; }
    const c = contaDoItem(t);
    if (c) {
      const nome = nomeDoItem(c.antes, true, itens.length + 1);
      const usa = letras(nome) >= 3 ? nome : solto ? nomeDoItem(solto.t, true) : nome;
      // o valor pode ter ficado sozinho na linha de baixo
      if (c.valor === null && linhas[i + 1] && letras(linhas[i + 1].t) < 3 && !contaDoItem(linhas[i + 1].t)) { const v = ultimoValor(linhas[i + 1].t); if (v !== null) { c.valor = v; i++; } }
      if (!usa && !itens.length && !solto) continue;
      // o nome quebrou em duas linhas e o valor foi com a primeira: é o mesmo item
      const ant = itens.at(-1);
      if (c.valor === null && ant?.valor && ant.qtd === 1 && !ant.un && cent(c.qtd * c.preco) === cent(ant.valor)) { Object.assign(ant, { nome: `${ant.nome} ${nomeDoItem(c.antes, true, itens.length).toLocaleLowerCase('pt-BR')}`.trim().slice(0, 80), qtd: c.qtd, un: c.un, preco: c.preco, duvida: conf < 70 }); continue; }
      por({ ...c, nome: usa }, Math.min(conf, letras(nome) >= 3 ? 100 : solto?.conf ?? 0));
      continue;
    }
    const v = ultimoValor(t);
    if (v !== null && letras(t) >= 3) {
      const m = t.match(re(`^(?:(\\d{1,2})\\s*[xX]?\\s+)?(.*?)\\s*(?:R\\$\\s*)?(?:${V})\\s*\\S{0,3}$`));
      if (m && !NAO_E_ITEM.test(s) && !/\d{2}\/\d{2}\/\d{2}|\d{2}:\d{2}/.test(t)) {
        const q = Number(m[1]) || 0;
        // número na frente que só conta as linhas não é quantidade
        const contador = q === itens.length + 1;
        juntarAoCombo();
        por({ nome: nomeDoItem(m[2]), qtd: q && !contador ? q : 1, preco: null, valor: v }, conf);
        if (contador && q > 1) itens.at(-1).duvida ||= itens.some((x) => x.qtd > 1);
        continue;
      }
    }
    if (letras(t) >= 3) {
      // valor que sobrou sem linha: nome em duas linhas
      solto = solto && !/^\d{1,3}\s/.test(t) && solto.t.length < 50 ? { t: `${solto.t} ${t}`, conf: Math.min(solto.conf, conf) } : { t, conf };
    } else if (v !== null && solto) por({ nome: nomeDoItem(solto.t), qtd: 1, valor: v }, Math.min(conf, solto.conf));
  }
  juntarAoCombo();
  return { itens: itens.filter((x) => (x.nome || x.valor !== null) && !(x.duvida && !x.valor && x.valor !== null)), de: semCabeca ? -1 : cab >= 0 ? cab : de, ate: itens.length ? i : 0, depois: ultimo + 1 };
}

/**
 * Cada valor está escrito duas vezes no papel: na coluna do total e na conta (quantidade x preço).
 * Se uma das duas sumiu ou saiu diferente, vale a combinação que fecha com o total da nota. Se
 * ainda faltar, um número só que se confunde (6 e 8, 0 e 8…) pode ser trocado, quando há um jeito
 * único de fechar. O que saiu diferente da coluna fica marcado. Nada fecha: a conta preenche o valor que faltou, com a marca.
 */
const CONFUNDE = { 0: '869', 1: '7', 2: '7', 3: '89', 4: '9', 5: '6', 6: '580', 7: '12', 8: '0369', 9: '8034' };
function fecharPeloTotal(itens, alvo) {
  const contas = itens.map((x) => (!x.desconto && x.qtd && x.preco ? cent(x.qtd * x.preco) : null));
  const fracos = itens.map((x, k) => k).filter((k) => contas[k] !== null && (itens[k].valor === null || Math.abs(contas[k] - cent(itens[k].valor)) > Math.max(1, Math.ceil(itens[k].qtd * 0.6))));
  const jeitos = fracos.length && fracos.length <= 40 && alvo > 0 && itens.every((x, k) => x.valor !== null || contas[k] !== null) ? combinar() : null;
  for (const k of fracos) {
    const x = itens[k], escolha = jeitos?.get(k);
    if (escolha) { x.valor = escolha.v / 100; if (Math.abs(contas[k] - escolha.v) > 1) x.preco = Math.round(escolha.v / x.qtd) / 100; x.duvida = escolha.custo > 0 || !x.nitido; } else if (x.valor === null) { x.valor = contas[k] / 100; x.duvida = true; }
  }
  for (const x of itens) delete x.nitido;

  function combinar() {
    const falta = alvo - itens.reduce((s, x, k) => s + (fracos.includes(k) ? 0 : cent(x.valor)), 0);
    const opcoes = fracos.map((k) => {
      const base = [...new Set([itens[k].valor === null ? contas[k] : cent(itens[k].valor), contas[k]])].map((v, i) => ({ k, v, custo: i }));
      const trocas = base.flatMap(({ v }) => [...String(v)].flatMap((c, i) => [...CONFUNDE[c]].map((n) => ({ k, v: Number(String(v).slice(0, i) + n + String(v).slice(i + 1)), custo: 1.5, trocado: true }))));
      return [base, trocas.filter((t, i) => t.v > 0 && !base.some((b) => b.v === t.v) && trocas.findIndex((o) => o.v === t.v) === i)];
    });
    // soma parcial e se já houve troca -> o jeito mais barato e quantos empatam nele
    let fila = new Map([['0|0', { soma: 0, troca: 0, custo: 0, n: 1, feito: null }]]);
    for (const [base, trocas] of opcoes) {
      const nova = new Map();
      for (const e of fila.values()) for (const o of e.troca ? base : [...base, ...trocas]) {
        const soma = e.soma + o.v, troca = e.troca || (o.trocado ? 1 : 0), custo = e.custo + o.custo;
        if (soma > falta) continue;
        const ch = `${soma}|${troca}`, ja = nova.get(ch);
        if (!ja || custo < ja.custo) nova.set(ch, { soma, troca, custo, n: e.n, feito: { o, antes: e.feito } }); else if (custo === ja.custo) ja.n += e.n;
      }
      if (nova.size > 60000) return null;
      fila = nova;
    }
    const fim = fila.get(`${falta}|0`) || fila.get(`${falta}|1`);
    if (!fim || fim.n > 1) return null;
    const escolhidos = new Map();
    for (let f = fim.feito; f; f = f.antes) escolhidos.set(f.o.k, f.o);
    return escolhidos;
  }
}

// ---------- A nota inteira ----------

/** O cabeçalho e o rodapé que o navegador põe na página impressa: a data ali é a da impressão. */
const DO_NAVEGADOR = /^\d{2}\/\d{2}\/\d{4},? ?\d{2}:\d{2} .*(?:secretaria|fazenda|about:blank|consulta|https?:)|^(?:about:blank|https?:\/\/\S+) \d+\/\d+$/i;

/**
 * `linhas`: [{ t, conf }] (ou textos), de cima para baixo. `qr`: o texto do QR Code, se foi achado.
 * Devolve { loja, data, hora, itens, total, desconto, acrescimo, troco, forma, final, chave, duvidas, leu }.
 * `leu` é false quando não deu para aproveitar nada.
 */
export function lerNota(linhas, { qr = '', hoje = new Date() } = {}) {
  const ls = devolverPreco(juntarConta(linhas.map((l) => (typeof l === 'string' ? { t: l, conf: 100 } : l)).map((l) => ({ t: arrumarLinha(l.t), conf: l.conf ?? 100 })).filter((l) => l.t && !DO_NAVEGADOR.test(l.t))));
  const doQr = qr ? lerQr(qr) : null;
  const { itens, de, ate, depois } = acharItens(ls);
  const tot = acharTotais(ls, ate, depois);
  // taxa de entrega, taxa adicional, embalagem: somadas, se é a soma que fecha a conta
  const somaDe = (x) => x.reduce((a, v) => a + cent(v), 0), todas = somaDe([...tot.taxas.values()]);
  if (tot.taxas.size > 1 && somaDe(itens.map((x) => x.valor)) - cent(tot.desconto) + todas === cent(tot.total)) tot.acrescimo = todas / 100;
  // campos do quadro de impostos da NF-e: os valores ficam na linha de baixo, na mesma ordem
  const iNota = ls.findIndex((l) => /total da nota/.test(simples(l.t)));
  if (iNota >= 0 && ultimoValor(ls[iNota].t) === null && ls[iNota + 1]) {
    const vs = [...ls[iNota + 1].t.matchAll(re(`(?<![\\d.,])(${V})(?![\\d.,])`, 'g'))].map((m) => lerValor(m[1]));
    if (vs.length) { tot.total = vs.at(-1); tot.conf = ls[iNota + 1].conf; }
    if (vs.length >= 6) { tot.acrescimo = Math.round((vs[0] + vs[1] + vs[3] + vs[4]) * 100) / 100; [, , tot.desconto] = vs; }
  }
  fecharPeloTotal(itens, tot.total === null ? 0 : cent(tot.total) + cent(tot.desconto) - cent(tot.acrescimo));
  const loja = acharLoja(ls, de);
  const quando = acharData(ls, hoje);
  const chave = doQr?.chave || [...ls.map((l) => l.t.replace(/[\s.]/g, '')), ls.map((l) => (letras(l.t) ? ' ' : l.t.replace(/[\s.]/g, ''))).join('')]
    .flatMap((t) => t.match(/(?<!\d)\d{44}(?!\d)/g) || []).find(chaveValida) || '';
  let { total } = tot;
  // com desconto e sem "a pagar" escrito, o total da nota é o de antes do desconto
  const soma = itens.reduce((s, x) => s + cent(x.valor), 0);
  if (total !== null && tot.desconto && soma && Math.abs(soma - cent(total)) <= 2 && !ls.some((l) => /a pagar|total da nota|liquido/.test(simples(l.t)))) {
    const pago = ls.slice(ate).map((l) => (/credito|debito|pix|dinheiro|valor pago/.test(simples(l.t)) ? cent(ultimoValor(l.t)) : 0));
    if (pago.includes(cent(total) - cent(tot.desconto))) total = (cent(total) - cent(tot.desconto)) / 100;
  }
  if (total === null && tot.pago !== null) total = tot.pago - (tot.troco || 0);
  // comprovante de maquininha: um valor só, sem a palavra total
  if (total === null && !itens.length) { const l = ls.find((x) => /valor|r\$/.test(simples(x.t)) && ultimoValor(x.t)); if (l) { total = ultimoValor(l.t); tot.conf = l.conf; } }
  // o que foi pago no cartão ou no Pix confere o total; sem o total, vale ele, para a pessoa conferir
  const noCartao = ls.slice(ate).filter((l) => /^\W*(?:cart\w{2,3}|pix|debito|credito)\b/.test(simples(l.t))).map((l) => ultimoValor(l.t)).filter((v) => v > 0);
  let duvidoso = false;
  if (noCartao.length === 1) { duvidoso = total === null || cent(total) !== cent(noCartao[0]); total ??= noCartao[0]; }
  // parte paga com cupom do aplicativo: só avisa, porque um vale também pode ser dinheiro da pessoa
  const pagos = ls.slice(ate).filter((l) => /\(?pago\)?\s*(?:r\$)?\s*\d/.test(simples(l.t)) && !/valor|total|troco/.test(simples(l.t))).map((l) => ({ v: ultimoValor(l.t), cupom: /voucher|cupom|cashback/.test(simples(l.t)) }));
  const comCupom = somaDe(pagos.filter((p) => p.cupom).map((p) => p.v));
  const voucher = comCupom && comCupom < cent(total) && somaDe(pagos.map((p) => p.v)) === cent(total) ? comCupom / 100 : 0;
  const totalDoQr = doQr?.total ?? null;
  const data = doQr?.data || quando?.data || '';
  return {
    loja: loja.nome, data, hora: doQr?.hora || quando?.hora || '', itens,
    total: totalDoQr ?? total, desconto: tot.desconto || 0, acrescimo: tot.acrescimo || 0, troco: tot.troco || 0, voucher,
    ...acharPagamento(ls.slice(ate)), chave,
    duvidas: { loja: !loja.nome || loja.conf < 65, data: !data || (!doQr?.data && (quando?.conf ?? 0) < 65), total: totalDoQr === null && (total === null || duvidoso || tot.conf < 65) },
    leu: !!(itens.length || (totalDoQr ?? total)),
  };
}

/** Vale a pena oferecer a leitura pela IA? Faltou o total ou a data, a soma não bate ou há muita linha em dúvida. */
export function leituraRuim(n) {
  if (!n.leu || !n.total || !n.itens.length || conferirNota(n).tipo === 'difere') return true;
  return n.itens.filter((x) => x.duvida).length > n.itens.length * 0.3;
}

/** O que a IA leu da foto, no mesmo formato e com a mesma desconfiança: conta que não fecha vem marcada. O QR Code lido no aparelho manda. */
export function notaDaIA(r, antes = {}) {
  const itens = (r?.itens || []).filter((x) => x.nome || x.valor).map((x) => {
    const qtd = x.qtd > 0 ? x.qtd : 1, valor = x.valor ?? null;
    const fecha = x.preco && valor !== null ? Math.abs(cent(qtd * x.preco) - cent(valor)) <= Math.max(1, Math.ceil(qtd * 0.6)) : valor !== null;
    return { nome: nomeDoItem(x.nome || ''), qtd, un: String(x.un || '').toUpperCase().slice(0, 4), preco: x.preco ?? null, valor, duvida: !fecha || !x.nome, ...(x.nome ? { nitido: true } : {}) };
  });
  const data = antes.chave && antes.data ? antes.data : lerData(r?.data) || antes.data || '';
  const total = r?.total ?? antes.total ?? null;
  fecharPeloTotal(itens, total === null ? 0 : cent(total) + cent(Math.abs(r?.desconto || 0)) - cent(Math.abs(r?.acrescimo || 0)));
  return {
    loja: limparLoja(r?.loja) || antes.loja || '', data, hora: r?.hora || antes.hora || '', itens, total,
    desconto: Math.abs(r?.desconto || 0), acrescimo: Math.abs(r?.acrescimo || 0), troco: 0, voucher: antes.voucher || 0, forma: r?.forma || antes.forma || '', final: r?.final || antes.final || '', chave: antes.chave || '',
    duvidas: { loja: !r?.loja, data: !lerData(r?.data), total: r?.total === null || r?.total === undefined }, leu: !!(itens.length || total), pelaIA: true,
  };
}

// ---------- Conferência ----------

/**
 * A soma dos itens contra o total. `diferenca` em reais (positiva: faltam itens; negativa: sobram).
 * `tipo`: 'certo', 'centavos' (arredondamento), 'difere' ou 'sem' (não há itens ou total).
 */
export function conferirNota({ itens = [], total, desconto = 0, acrescimo = 0 }) {
  const soma = itens.reduce((s, x) => s + cent(x.valor), 0);
  const esperado = soma - cent(desconto) + cent(acrescimo);
  const dif = cent(total) - esperado;
  const tipo = !itens.length || !total ? 'sem' : dif === 0 ? 'certo' : Math.abs(dif) <= Math.min(9, itens.length) ? 'centavos' : 'difere';
  return { soma: soma / 100, esperado: esperado / 100, diferenca: dif / 100, tipo };
}

/** O lançamento que já tem esta nota: pela chave ou, sem ela, pela loja, pela data e pelo total. */
export function notaRepetida(nota, lancamentos = []) {
  const nome = simples(nota.loja);
  return lancamentos.find((l) => {
    if (l.ocultoExtrato || l.isAjuste || l.isTransferencia) return false;
    if (nota.chave && l.nota?.chave) return l.nota.chave === nota.chave;
    if (!nota.total || (l.dataLancamento !== nota.data)) return false;
    const valor = l.divisaoId ? lancamentos.filter((x) => x.divisaoId === l.divisaoId).reduce((s, x) => s + paraNumero(x.valor), 0) : l.totalParcelas > 1 ? paraNumero(l.valorCompraOriginal) : paraNumero(l.valor);
    if (cent(valor) !== cent(nota.total)) return false;
    const dele = simples(`${l.loja || ''} ${l.descricao || ''}`);
    return !nome || nome.split(' ').some((p) => p.length > 3 && dele.includes(p));
  }) || null;
}

/** Como os itens ficam no lançamento: só o que a pessoa conferiu, sem marca de dúvida. */
export const itensParaGuardar = (itens = []) => itens.filter((x) => String(x.nome || '').trim() || x.valor).slice(0, 200).map((x) => ({
  nome: semNumeros(String(x.nome || 'Item').trim()).slice(0, 80) || 'Item', qtd: Number(x.qtd) || 1, ...(x.un ? { un: x.un } : {}),
  ...(x.preco ? { preco: Math.round(x.preco * 100) / 100 } : {}), valor: cent(x.valor) / 100,
}));

/** A nota conferida vira o rascunho que o formulário já sabe receber. A forma e o cartão são os escritos na nota; o que ela não diz sai do uso da pessoa. */
export function rascunhoDaNota(dados, nota, { forma = '', cartaoId = '', hoje = new Date() } = {}) {
  const nomes = nota.itens.map((x) => x.nome).join(' ');
  const base = rascunho(dados, { descricao: nota.loja || (nota.itens.length === 1 ? nota.itens[0].nome : 'Compra'), valor: nota.total, data: nota.data || undefined, forma, cartaoId, loja: nota.loja }, '', hoje);
  // a loja não diz o ramo: os itens dizem
  if (!base.categoria && nomes) {
    const votos = new Map();
    for (const x of nota.itens) { const r = rascunho(dados, { descricao: x.nome, valor: 1 }, '', hoje); if (r.categoria) votos.set(r.categoria, (votos.get(r.categoria) || 0) + cent(x.valor)); }
    const melhor = [...votos].sort((a, b) => b[1] - a[1])[0];
    if (melhor) Object.assign(base, { categoria: melhor[0], sugestao: true });
  }
  return {
    ...base, itens: itensParaGuardar(nota.itens),
    nota: { data: nota.data || '', hora: nota.hora || '', desconto: nota.desconto || 0, acrescimo: nota.acrescimo || 0, chave: nota.chave || '' },
  };
}
