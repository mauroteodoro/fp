// Transferência falada: "200 reais do Itaú para o Nubank" vira os campos do
// formulário. De onde sai e para onde vai vêm da palavra antes da conta ("do",
// "para o"); o que não der para saber volta em `falta`, e nunca é chutado. Sem DOM.
import { BANCOS, bancosCitaveis } from '../dados/bancos.js';
import { semAcento, lerValor, numerosFalados, separar, lerDia } from './assistente.js';
import { ehCofrinho } from './contas.js';
import { corrigirNomes } from './vocabulario.js';
import { limparFala, capitalizar } from './escrita.js';
import { escreverObservacao } from './observacao.js';
import { dataBR } from './datas.js';
import { TERCEIRO } from './lancamentos.js';

const COFRE = /\b(?:cofrinhos?|caixinhas?|porquinhos?)\b/;
const VERBO = /\b(?:transfer\w*|pass(?:ei|ar|a|o|ando)|mov(?:i|er|e)|guard(?:ei|ar|a|o)|saquei|sacar|tirei|tirar|resgat(?:ei|ar)|deposit(?:ei|ar|o)|pix)\b/;
const GASTO = /\b(?:gastei|comprei|paguei|torrei)\b/;
const ENTRADA = /\b(?:recebi|ganhei|caiu|entrou)\b/;
const PARA = /^(?:para|pra|pro|no|na|num|numa|em|ao)\b/;
// da preposição até o nome: "para a minha conta do …"
const CAMINHO = /(?:^|[^a-z0-9])((?:para|pra|pro|no|na|num|numa|em|ao|desde|de|do|da)(?: (?:o|a|os|as|meu|minha|um|uma|conta|corrente|poupanca|banco|cofrinho|caixinha|porquinho|do|da|de|no|na))*) $/;
const PARENTE = 'mae|pai|irma|irmao|esposa|esposo|marido|mulher|namorad[oa]|noiv[oa]|filh[oa]|avo|ti[oa]|prim[oa]|sogr[oa]|cunhad[oa]|amig[oa]|vizinh[oa]|patrao|chefe';
const NAO_E_NOME = /^(?:hoje|ontem|amanha|anteontem|pix|conta|banco|reais|dia|cofrinho|caixinha|poupanca|carteira|dinheiro|transferencia|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)$/;

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const carteiraDe = (dados) => dados.contas.find((c) => c.id === 'c_padrao' || c.banco === 'carteira')?.id || '';
const bancosDele = (contas) => bancosCitaveis(contas).flatMap(([id, b]) => [[semAcento(b.nome), id], ...(id === 'c6' ? [['c6', id]] : id === 'bb' ? [['bb', id]] : [])]);

/** A conta do banco citado: o cofrinho, se foi dito; senão a conta comum. Na dúvida entre duas, ''. */
function doBanco(dados, banco, cofre) {
  const dele = dados.contas.filter((c) => c.banco === banco && ehCofrinho(c) === cofre);
  return cofre && dele.length > 1 ? '' : dele[0]?.id || '';
}

/** As contas citadas, na ordem: [{ id, de, ate, lado: 'origem' | 'destino' | '' }]. */
function citadas(t, dados) {
  const achados = [];
  const procurar = (nome, dados_) => {
    if (nome.length < 2) return;
    for (const x of t.matchAll(new RegExp(`(?<![a-z0-9])${escapar(nome)}(?![a-z0-9])`, 'g'))) achados.push({ de: x.index, ate: x.index + nome.length, ...dados_ });
  };
  for (const c of dados.contas) procurar(semAcento(c.nome).trim(), { conta: c });
  for (const [nome, banco] of bancosDele(dados.contas)) procurar(nome, { banco });
  procurar('carteira', { id: carteiraDe(dados) });
  // o nome mais longo vence; no mesmo trecho, o nome da conta vence o do banco
  achados.sort((a, b) => (b.ate - b.de) - (a.ate - a.de) || !!b.conta - !!a.conta);
  const ficam = [];
  for (const a of achados) if (!ficam.some((f) => a.de < f.ate && f.de < a.ate)) ficam.push(a);
  ficam.sort((a, b) => a.de - b.de);
  const saida = [];
  let usado = 0; // até onde o texto já foi explicado por uma conta
  for (const a of ficam) {
    const caminho = t.slice(usado, a.de).match(CAMINHO);
    const cofre = !!caminho && COFRE.test(caminho[1]);
    const dito = a.conta;
    let id = a.id ?? '';
    if (dito) id = cofre && !ehCofrinho(dito) && BANCOS[dito.banco] ? doBanco(dados, dito.banco, true) : dito.id;
    else if (a.banco) id = doBanco(dados, a.banco, cofre) || (cofre ? '' : dados.contas.find((c) => c.banco === a.banco)?.id || '');
    saida.push({ id, de: caminho ? a.de - caminho[1].length - 1 : a.de, ate: a.ate, lado: !caminho ? '' : PARA.test(caminho[1]) ? 'destino' : 'origem' });
    usado = a.ate;
  }
  // "guardei 100 no cofrinho", sem dizer qual: vale se só existe um
  const solto = t.match(new RegExp(`\\b(no|na|para o|para a|pro|pra|do|da) (?:meu |minha )?${COFRE.source.slice(2, -2)}(?![a-z])`));
  if (solto && !saida.some((s) => solto.index < s.ate && s.de < solto.index + solto[0].length)) {
    const cofres = dados.contas.filter(ehCofrinho);
    saida.push({ id: cofres.length === 1 ? cofres[0].id : '', de: solto.index, ate: solto.index + solto[0].length, lado: /^d/.test(solto[1]) ? 'origem' : 'destino' });
  }
  return saida;
}

/** O nome de quem não é conta: "para a Ana", "do João", "para minha mãe". O texto vem com maiúsculas. */
function pessoa(original, preposicoes) {
  const re = new RegExp(`(?<![\\p{L}])(?:${preposicoes}) ((?:(?:a|o|minha|meu) )*)([\\p{L}]+)((?: (?:d[aeo]s? )?\\p{Lu}[\\p{L}]+)*)`, 'gu');
  for (const x of original.matchAll(re)) {
    const nome = x[2], n = semAcento(nome);
    if (NAO_E_NOME.test(n) || bancosDele().some(([b]) => b.split(' ')[0] === n)) continue;
    const parente = new RegExp(`^(?:${PARENTE})$`).test(n);
    if (parente || /^\p{Lu}/u.test(nome)) return capitalizar(`${parente ? nome.toLowerCase() : nome}${x[3]}`.trim());
  }
  return '';
}

/** Dita na aba Gasto ou Entrada, a frase é transferência? Só com o verbo e as duas contas da pessoa. */
export function pareceTransferencia(fala, dados) {
  const t = semAcento(limparFala(fala));
  if (GASTO.test(t) || !VERBO.test(t)) return false;
  const f = entenderTransferencia(fala, dados);
  return !!f && !!f.origemId && !!f.destinoId && f.origemId !== TERCEIRO && f.destinoId !== TERCEIRO;
}

/**
 * { valor, origemId, destinoId, terceiroNome, data, pago, observacao, falta } ou
 * null, se a frase não fala de transferência. `falta`: 'valor', 'contas', 'origem',
 * 'destino' ou ''. `antes`: o que já se sabia, quando a fala responde a uma pergunta.
 */
export function entenderTransferencia(fala, dados, hoje = new Date(), antes = null) {
  const { resto, observacao } = separar(corrigirNomes(limparFala(fala), dados), dados);
  const original = numerosFalados(resto);
  const t = semAcento(original);
  if (GASTO.test(t)) return null; // é gasto, mesmo dito na aba Transferência
  const v = lerValor(t);
  const contas = citadas(t, dados);
  let origemId = contas.find((c) => c.lado === 'origem')?.id || '';
  let destinoId = contas.find((c) => c.lado === 'destino')?.id || '';
  let terceiroNome = '';
  const semLado = contas.filter((c) => !c.lado && c.id);
  if (antes) {
    // resposta curta ("no Itaú", "Ana"): completa só o lado que faltava
    origemId = antes.origemId || origemId;
    destinoId = antes.destinoId || destinoId;
    terceiroNome = antes.terceiroNome;
    const unica = contas.length === 1 ? contas[0].id : '';
    if (unica && antes.falta === 'origem' && unica !== destinoId) origemId = unica;
    if (unica && antes.falta === 'destino' && unica !== origemId) destinoId = unica;
  }
  for (const c of semLado) if (!origemId && c.id !== destinoId) origemId = c.id; else if (!destinoId && c.id !== origemId) destinoId = c.id;

  // pessoas: só no que as contas não explicaram
  if (!terceiroNome) {
    let livre = original;
    for (const c of [...contas].reverse()) livre = `${livre.slice(0, c.de)} | ${livre.slice(c.ate)}`;
    if (!destinoId) { terceiroNome = pessoa(livre, '[Pp]ara|[Pp]ra|[Pp]ro|[Aa]o|à'); if (terceiroNome) destinoId = TERCEIRO; }
    if (!origemId && !terceiroNome) {
      terceiroNome = pessoa(livre, '[Dd]o|[Dd]a|[Dd]e') || (livre.match(/(?:^|[^\p{L}])(\p{Lu}\p{L}+) (?:me )?(?:mandou|enviou|transferiu|passou)(?!\p{L})/u) || [])[1] || '';
      if (terceiroNome) origemId = TERCEIRO;
    }
    const sozinho = antes && !contas.length && !v && original.trim().replace(/[.!]$/, '');
    if (sozinho && !terceiroNome && antes.falta !== 'contas' && antes.falta !== 'valor' && /^\p{L}+(?: \p{L}+){0,2}$/u.test(sozinho) && !NAO_E_NOME.test(semAcento(sozinho)) && !bancosDele().some(([b]) => semAcento(sozinho).startsWith(b))) {
      terceiroNome = capitalizar(sozinho.replace(/^(?:a|o|para|pra|pro) /i, ''));
      if (!destinoId) destinoId = TERCEIRO; else if (!origemId) origemId = TERCEIRO;
    }
  }
  // dinheiro na mão é a Carteira
  const conta = (id) => dados.contas.find((c) => c.id === id);
  if (/\b(?:saquei|sacar|saque)\b/.test(t) && !destinoId) destinoId = carteiraDe(dados);
  if (/\b(?:deposit(?:ei|ar|o)|em dinheiro)\b/.test(t) && !origemId) origemId = carteiraDe(dados);
  // guardar num cofrinho (ou tirar dele) passa pela conta do mesmo banco
  const parDoCofre = (id) => (ehCofrinho(conta(id) || {}) && conta(id).banco ? doBanco(dados, conta(id).banco, false) : '');
  const naoSoube = (lado) => contas.some((c) => c.lado === lado && !c.id); // foi dito, mas não se sabe qual é
  if (!origemId && !naoSoube('origem')) origemId = parDoCofre(destinoId);
  if (!destinoId && !naoSoube('destino')) destinoId = parDoCofre(origemId);
  if (origemId && origemId === destinoId) destinoId = '';

  const valor = v?.valor || antes?.valor || 0;
  if (!antes && !valor && !origemId && !destinoId) return null;
  // "recebi 200 de freela": nenhuma conta de onde sair, é entrada
  if (!antes && ENTRADA.test(t) && !origemId) return null;
  const dia = lerDia(t, hoje);
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const quando = dia || base;
  const depois = quando > base || /\b(?:vou|nao (?:fiz|transferi|passei)|agendad[oa])\b/.test(t);
  return {
    valor, origemId, destinoId, terceiroNome,
    data: antes && !dia ? antes.data : dataBR(quando), pago: antes && !dia ? antes.pago : !depois,
    observacao: escreverObservacao(observacao) || antes?.observacao || '',
    falta: !origemId && !destinoId ? 'contas' : !origemId ? 'origem' : !destinoId ? 'destino' : !valor ? 'valor' : '',
  };
}
