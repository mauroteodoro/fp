// O que é cada linha do extrato: gasto, entrada, transferência entre contas da pessoa,
// dinheiro guardado, pagamento de fatura ou algo que não se lança. E, do gasto e da
// entrada, a categoria. O que a pessoa já fez no Vard vale mais que qualquer lista. Sem DOM.
import { simples } from './valores.js';
import { ESTABELECIMENTOS, DO_BANCO, pareceGente } from './estabelecimentos.js';
import { ehPagamentoDaFatura } from './ler.js';
import { sugerirCategoria } from '../categorizar.js';
import { listaDeCategorias, subcategoriaParecida } from '../../dados/categorias.js';
import { acharMarca } from '../marcas.js';
import { ehReceita } from '../saldos.js';

// [como o banco escreve, o que é, como se chama quando não há mais nada escrito]
const OPERACOES = [
  [/\b(?:pix|qr ?code|qrs)\b/, 'pix'], [/\bted\b|\bdoc\b|\btef\b|\btransf|\btrf\b/, 'transferencia'], [/\bsaque|\bsaq\b|banco ?24|24 ?horas/, 'saque'], [/\bboleto|\bcobranca|\btitulo|\bpag(?:to|amento)? (?:de )?(?:conta|tit)|\bconvenio|\bint pag/, 'boleto'],
  [/\bdep(?:osito)?\b/, 'deposito'], [/\bdeb(?:ito)?\.? ?(?:aut|automatico)|\bda\b (?=\w)/, 'debito-automatico'], [/\bcompra|\bcartao|\brshop|\bvisa ?electron|\bmaestro|\bdebito\b|\bpos\b/, 'debito'],
];
const SEM_NOME = { pix: ['Pix recebido', 'Pix enviado'], transferencia: ['Transferência recebida', 'Transferência enviada'], saque: ['Saque', 'Saque'], deposito: ['Depósito em dinheiro', 'Depósito'], boleto: ['Boleto recebido', 'Boleto pago'], 'debito-automatico': ['Crédito', 'Débito automático'], debito: ['Crédito no cartão', 'Compra no débito'], '': ['Entrada', 'Saída'] };

// o que se corta do começo até sobrar quem recebeu ou onde foi
const COMECO = new RegExp(`^(?:${[
  'transfer[êe]ncia (?:enviada|recebida|realizada|efetuada|pix)(?: (?:pelo|via|por) pix)?', 'transfer[êe]ncia', 'transf\\.? ?(?:enviada|recebida|pix|cc|eletr?\\.?)?', 'trf\\.?', 'ted\\b[ -]*(?:enviad[oa]|recebid[oa]|\\d+)?', 'doc\\b(?: \\d+)?', 'tef\\b',
  '(?:envio|cred(?:ito)?|deb(?:ito)?|receb(?:imento)?|devolu[çc][ãa]o|dev|pagamento|pagto|pgto|compra)\\.?(?: de| do| com| via)? pix', 'pix[ -]*(?:enviad[oa]|recebid[oa]|transf|qr ?code|qrs|qr|est[áa]tico|din[âa]mico|realizado|efetuado|agendado|pagamento)?(?: (?:interno|outra if|mesma if|para|de))?',
  'compra (?:n[oa] |com |de |por )?(?:cart[ãa]o|d[ée]bito|cr[ée]dito|visa|mastercard|master|elo)(?: (?:de )?(?:d[ée]bito|cr[ée]dito))?(?: (?:nacional|internacional|visa|mastercard|master|elo|virtual))?', 'compra', 'cart[ãa]o de d[ée]bito', 'cart[ãa]o', 'd[ée]bito visa electron', 'visa electron', 'maestro', 'rshop', 'deb mc', 'deb(?:ito)? (?:aut(?:om[áa]tico|om|\\.)?)', 'da (?=\\S)', 'int\\b', 'sispag', 'mastercard',
  'pag(?:amento|to|\\.)? (?:de |do )?(?:boletos?|t[íi]tulos?|tit|contas?|cobran[çc]a|conv[êe]nio|eletr[ôo]nico|eletron)(?: (?:banco|efetuado|cobran[çc]a|outros bancos|de cobran[çc]a|\\d{1,3}\\b))?', 'pagamento efetuado', 'pagamento', 'pagto', 'pgto', 'boleto(?: pago)?', 'cobran[çc]a',
  'dep(?:[óo]sito)?\\b(?: (?:em )?(?:dinheiro|cheque|atm|envelope|identificado))*', 'atm\\b', 'no estabelecimento', 'estabelecimento', 'favorecido', 'recebido de', 'enviado para', 'enviado', 'recebido', 'recebida', 'enviada', 'des', 'rem', 'deb', 'para', 'de', 'cp', 'cpf', 'cnpj',
].join('|')})(?=$|[\\s:*"'\\-–.])[\\s:*"'\\-–.]*`, 'i');
const LIXO = [
  /(?<=\S)\s+-\s*(?:[•*xX]{2,}[.,]|\d{2,3}\.\d{3}\.\d{3}).*$/, // "FULANO - •••.123.456-•• - BANCO…": depois do CPF nada interessa
  /[•*xX]{2,}[.,]?[\d•*xX]{2,}[.,][\d•*xX]{2,}[-/]?[\d•*xX]*(?:-\s?[•*xX\d]{2})?/g, /\b\d{2,3}\.?\d{3}\.?\d{3}(?:\/\d{4})?-?\d{2}\b/g, /\bag[êe]ncia:?\s*\d+.*$/i, /\bconta:\s*[\d-]+.*$/i,
  /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?:\s+(?:[àa]s\s+)?\d{1,2}[:h]\d{2}(?::\d{2})?)?/g, /\b\d{1,2}:\d{2}(?::\d{2})?\b/g, /\b\d{6,}\b-?/g, /\s-\s[^-]*\((?:0\d{3}|\d{3,4})\)\s*$/, /(?<=\S)\s+(?:(?:s[ãa]o|santo|santa|rio|belo|porto|campo|ribeir[ãa]o|novo|nova|jo[ãa]o) (?:de |do )?[a-zà-ú]+|[a-zà-ú]+)\s+bra?$/i, /(?<=\S)\s+bra?$/i, /\s-\s*(?:nu pagamentos|banco [\w .]+|bco [\w .]+|ita[úu] unibanco[\w .]*|mercado pago[\w .]*|pagseguro[\w .]*|picpay[\w .]*|caixa econ[ôo]mica[\w .]*|neon[\w .]*|stone[\w .]*|cc [\w .]+|coop[\w .]+)(?:\s-\sip)?\s*(?:\(\d+\))?\s*$/i,
];
const MAQUININHA = /^(?:pag|mp|mercadopago|mercado pago|pagseguro|pg|ec|dl|sumup|stone|ton|izettle|cielo|getnet|rede|iugu|asaas|picpay|ebn|ebw|zp|zig|htm|hotmart|kiwify|paypal|pp|sp|abc|asa|c6)\s?\*\s?/i;
const MINUSCULAS = /^(?:de|da|do|das|dos|e|em|com|para)$/i, SIGLAS = /^(?:bb|sa|cpfl|edp|cvc|bk|ccr|tv|uol|dhl|sus|rh|pj|cdb|rdb|ipva|iptu|das|darf|gps|iof|tim|brt)$/i;
const emTitulo = (n) => (n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().split(' ').map((p, i) => (SIGLAS.test(p) ? p.toUpperCase() : i && MINUSCULAS.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ') : n);

/** O texto do banco sem o que não interessa: { nome, operacao }. `nome` vazio: o banco não disse. */
export function lerDescricao(original) {
  const s = simples(original);
  const operacao = OPERACOES.find(([re]) => re.test(s))?.[1] || '';
  // ( "FULANO03/12", do Itaú, cola a data no nome )
  let n = String(original).replace(/[“”]/g, '"').replace(/([a-zà-ú.])(\d{2}\/\d{2})(?!\d)/gi, '$1 $2').replace(/\bcp ?:\s*\d+-/gi, '');
  n = n.replace(/["']/g, ' ').trim();
  const cortar = (t, lixo) => {
    for (const re of lixo) t = t.replace(re, ' ').trim();
    t = t.replace(/\s+/g, ' ');
    for (let i = 0; i < 6; i++) { const antes = t; t = t.replace(/^[\s\-–:.*,|/()]+/, '').replace(COMECO, ''); if (t === antes) break; }
    return t;
  };
  // "AMAZON BR": o que parecia a cidade era o nome
  n = cortar(n, LIXO) || cortar(n, LIXO.filter((re) => !/bra\?/.test(re.source)));
  n = n.replace(MAQUININHA, '').replace(/^(?:\d+[.\s]+)+(?=\D)/, '').replace(/\*+/g, ' ').replace(/\s+(?:ltda|me|eireli|s\/?a|epp|s\.a)\.?(?:\s+me)?$/i, '').replace(/[\s\-–:.,|/(]+$/, '').replace(/^[\s\-–:.,|/)]+/, '').replace(/\s*-\s*(?:-\s*)+/g, ' - ').replace(/\s+/g, ' ').trim();
  return { nome: /[a-zà-ú]{2}|[a-z]&[a-z]/i.test(n) ? emTitulo(n) : '', operacao };
}

/** O mesmo nome, ainda que um dos bancos tenha cortado o fim ("SUPERMERCADO CONF"). */
const letras = new Map(); // o mesmo nome é comparado com todos os lançamentos, muitas vezes
const soLetras = (t) => {
  if (!letras.has(t)) { if (letras.size > 5000) letras.clear(); letras.set(t, simples(t).replace(/[^a-z0-9]/g, '')); }
  return letras.get(t);
};
const mesmaLoja = (a, b) => {
  const [x, y] = [soLetras(a || ''), soLetras(b || '')], [curto, longo] = x.length < y.length ? [x, y] : [y, x];
  return x === y || (curto.length >= 9 && longo.startsWith(curto));
};
/** O nome é o da própria pessoa? O banco corta ("MAURO TEOD"), então vale o começo do 2º nome. */
export const ehDaPessoa = (nome, perfil = {}) => [perfil?.nome, ...(perfil?.nomes || [])].some((n) => temONome(nome, n));
function temONome(nome, meu) {
  const eu = simples(meu).split(' ').filter((p) => p.length > 2), x = simples(nome).split(/[^a-z]+/).filter((p) => p.length > 1 && !/^(?:de|da|do|dos|das)$/.test(p));
  return eu.length > 1 && x.length > 1 && x[0] === eu[0] && eu.slice(1).some((p) => x.slice(1).some((q) => q.length > 2 && (p.startsWith(q) || q === p)));
}

const TRABALHO = [[/\b13 ?[oº]?\b.*sal|decimo terceiro/, '13º', '13º salário'], [/\bferias\b/, 'Férias', 'Férias'], [/adiant(?:amento|\.)?(?: de)? sal|\badiantamento\b/, 'Adiantamento', 'Adiantamento salarial'], [/\bplr\b|participacao nos lucros/, 'PLR', 'PLR'], [/salario|\bsal\b|folha de pag|\bpagto? func|proventos|\bvencimentos?\b(?! d)|remuneracao (?!apl)/, 'Salário', 'Salário']];

/**
 * Classifica um movimento já normalizado (saída negativa). Devolve
 * { oque: 'gasto'|'entrada'|'propria'|'guardado'|'saque'|'fatura'|'pagamento'|'estorno'|'fora',
 *   natureza, descricao, categoria, subcategoria, certo, forma, chave, motivo }.
 * `certo`: dá para confiar na categoria. `chave`: linhas com a mesma chave são a mesma coisa.
 */
export function classificar(m, dados, { cartao = false } = {}) {
  const s = simples(m.descricao), entra = m.valor > 0;
  const { nome, operacao } = lerDescricao(m.descricao);
  const cats = listaDeCategorias(dados);
  const achar = (nomes, sub = '') => { const c = nomes.map((n) => cats.find((x) => simples(x.nome) === simples(n))).find(Boolean); return c ? { categoria: c.nome, subcategoria: subcategoriaParecida(c, sub) } : null; };
  const outros = () => achar(['Outros']) || { categoria: cats[0]?.nome || 'Outros', subcategoria: '' };
  const forma = cartao ? 'credito' : entra ? '' : operacao === 'pix' ? 'pix' : operacao === 'debito' ? 'debito' : '';
  const base = { natureza: entra ? 'Receita' : 'Despesa', descricao: nome || (cartao ? 'Compra no cartão' : SEM_NOME[operacao][entra ? 0 : 1]), forma, operacao, chave: `${entra ? '+' : '-'}${simples(nome || operacao || m.descricao)}`, certo: true, motivo: '' };
  const com = (oque, x = {}) => ({ ...base, oque, ...outros(), ...x });
  const estorno = /\bestorn|\bcancelad|\breembols|\bdevoluc|\bchargeback|\bdev\b/.test(s);

  if (cartao) {
    if (ehPagamentoDaFatura(m.descricao) && !/juros|multa|encargo|\biof\b/.test(s)) return com('pagamento', { descricao: 'Pagamento da fatura', motivo: 'Pagamento da fatura anterior' });
    if (entra) return com('estorno', { ...(achar(['Renda Extra', 'Outros'], 'Reembolso') || {}), descricao: /desconto|cashback/.test(s) ? emTitulo(m.descricao) : `Estorno ${nome.replace(/^(?:estorno|cancelamento)(?: de| da| do| compra)*\s*/i, '')}`.trim(), forma: '' });
  } else {
    // o rendimento antes: "REND PAGO APLIC AUT MAIS" não é aplicação
    if (entra && /\brend(?:imento|imentos|\.)?\b|\bremuneracao (?:apl|basica|da)|\bjuros s\/? ?capital|\bdividendos?\b|\bcred(?:ito)?(?: de)? juros/.test(s)) return com('entrada', { ...(achar(['Renda Extra'], 'Rendimentos') || {}), descricao: 'Rendimento da conta', chave: '+rendimento' });
    if (/aplic(?:acao|\.)? ?aut|\bapl(?:ic)? aut|res(?:gate|g|\.)? ?(?:aplic )?aut|rende facil|invest ?facil|contamax|aut mais|\bbb rf\b|poupanca auto|aplicacao rdb auto/.test(s)) return com('fora', { descricao: 'Aplicação automática', motivo: 'O banco aplicou e resgatou sozinho: o dinheiro não saiu da conta' });
    if (/pag(?:amento|to|\.)? (?:da |de |do )?(?:sua )?fatura|\bfatura (?:paga|de cartao|do cartao|cartao)|pag(?:amento|to)? (?:de |do )?cart(?:ao)?(?: de)? cred|\bcartao (?:de )?credito\b.*\bpag|pagto? cartao(?! de deb)|\bgastos? (?:com )?cartao de credito|\bfatura (?:nubank|itau|inter|bradesco|santander)/.test(s) && !entra) return com('fatura', { ...(achar(['Pagto. Dívida', 'Outros'], 'Cartão de Crédito') || {}), descricao: 'Pagamento da fatura do cartão', forma: '', chave: '-fatura' });
    if (/\baplic(?:acao|\.)?\b|\brdb\b|\bcdb\b|\blci\b|\blca\b|\bcofrinho|\bcaixinha|\bporquinho|dinheiro (?:guardado|retirado|resgatado)|\bresgate\b|\bguardad[oa]\b|\bpoupanca\b|\btesouro (?:direto|selic)|\binvestimento|\breserva (?:de|retirada|criada)|meta (?:guardada|resgatada)/.test(s) && !/\bpix\b|\bboleto\b/.test(s)) return com('guardado', { descricao: entra ? 'Dinheiro resgatado' : 'Dinheiro guardado', forma: '', chave: 'guardado' });
    if (operacao === 'saque' && !entra && !/tarifa/.test(s)) return com('saque', { descricao: 'Saque', forma: '', chave: 'saque' });
    if (/mesma titularidade|entre contas (?:propria|suas)|\btransf.* propria/.test(s) || ((operacao === 'pix' || operacao === 'transferencia') && ehDaPessoa(nome, dados.perfil))) return com('propria', { forma: '', chave: `propria:${simples(m.descricao).match(/\((0?\d{3,4})\)|\b(nu pagamentos|itau|inter\b|santander|bradesco|caixa|mercado pago|picpay|c6|pagseguro|neon|brasil)/)?.slice(1).find(Boolean) || ''}` });
    if (entra) {
      const t = TRABALHO.find(([re]) => re.test(s));
      if (t && !estorno) return com('entrada', { ...(achar(['Salário', 'Renda Extra'], t[1]) || {}), descricao: t[2], chave: `+${simples(t[2])}` });
      if (estorno) return com('entrada', { ...(achar(['Renda Extra', 'Outros'], 'Reembolso') || {}), descricao: nome && !/^(?:estorno|devoluc)/i.test(simples(nome)) ? `Estorno ${nome}` : 'Estorno' });
    }
  }
  if (!entra && /^(?:tarifa|tar\b|taxa|cesta|pacote de serv|manutencao de conta|anuidade|encargos?|juros|multa|mora\b|\biof\b)|\btarifa\b|\biof\b|\banuidade|\bjuros\b|cesta (?:de )?(?:serv|b\.|exp)|^seg(?:uro)?\.? ?(?:do |de )?(?:cartao|conta|prestam)|\blis\/enc|encargos? (?:de|limite|rotativ)|cheque especial/.test(s)) {
    const oq = /\biof\b/.test(s) ? 'IOF' : /anuidade/.test(s) ? 'Anuidade do cartão' : /juros|encargo|mora\b|rotativ|cheque esp/.test(s) ? 'Juros do banco' : /^multa/.test(s) ? 'Multa por atraso' : 'Tarifa do banco';
    return com('gasto', { ...(achar(['Impostos e taxas', 'Outros'], 'Taxas Bancárias') || {}), descricao: oq, forma: cartao ? 'credito' : '', chave: `-${simples(oq)}` });
  }
  if (!entra && /emprestimo|consignado|\bfinanciamento|\bparc(?:ela)? (?:emp|cred|fin)|\brenegoc|\bacordo\b|\bconsorcio|credito pessoal/.test(s)) return com('gasto', { ...(achar(['Pagto. Dívida', 'Outros'], /financ/.test(s) ? 'Financiamento' : /renegoc|acordo/.test(s) ? 'Renegociação' : 'Empréstimo') || {}), descricao: nome || 'Empréstimo' });

  // o que a pessoa já fez com este nome vale mais que tudo
  const antes = nome && (dados.lancamentos || []).findLast((l) => ehReceita(l) === entra && !l.isTransferencia && !l.isAjuste && l.categoria && simples(l.categoria) !== 'outros' && !l.importado?.duvida && (mesmaLoja(l.descricao, nome) || mesmaLoja(l.importado?.nome || '', nome)) && cats.some((c) => c.nome === l.categoria));
  // sem subcategoria no que já existe, vale a da loja, se for da mesma categoria
  const daLoja = antes && !antes.subcategoria && !entra ? ESTABELECIMENTOS.find(([re]) => re.test(simples(nome))) : null;
  const sub = daLoja && achar(daLoja[1], daLoja[2]);
  if (antes) return com(entra ? 'entrada' : 'gasto', { categoria: antes.categoria, subcategoria: antes.subcategoria || (sub?.categoria === antes.categoria ? sub.subcategoria : ''), descricao: mesmaLoja(antes.importado?.nome || '', nome) ? antes.descricao : base.descricao });

  const gente = !cartao && (operacao === 'pix' || operacao === 'transferencia' || !operacao) && (pareceGente(nome) || (/[•*x]{3}\.?\d{3}\.\d{3}/i.test(m.descricao) && !/ltda|\bs\.?a\b|\bme\b/i.test(m.descricao)));
  if (!nome || gente) return com(entra ? 'entrada' : 'gasto', { certo: false });
  if (entra) {
    const c = sugerirCategoria(nome, { categorias: cats, receita: true });
    return com('entrada', { ...(c || {}), certo: !!c });
  }
  const chaves = `${simples(m.descricao).replace(/^.*?(?=ifd ?\*|uber|99 ?\*)/, '')} ${simples(nome)}`;
  const loja = ESTABELECIMENTOS.find(([re]) => re.test(simples(nome)) || re.test(simples(nome.replace(/\s/g, ''))) || re.test(chaves));
  const marca = acharMarca(nome, { tipo: 'empresa' });
  const descricao = loja?.[3] || (marca && nome.length < marca.nome.length + 22 ? marca.nome : nome);
  // a loja diz mais que a palavra solta; a lista do app vem depois, e a categoria do banco por último
  const c = (loja && achar(loja[1], loja[2])) || sugerirCategoria(descricao, { categorias: cats })
    || (m.categoria && DO_BANCO.filter(([re]) => re.test(simples(m.categoria))).map(([, n, sub]) => achar(n, sub)).find(Boolean));
  return com('gasto', { descricao, ...(c || {}), certo: !!c });
}
