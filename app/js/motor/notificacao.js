// Lê a notificação que o banco mandou ("Compra de R$ 17,00 em PADARIA SOL") e
// monta um rascunho de lançamento para a pessoa confirmar. O texto chega do app
// Atalhos como "App | Título | Mensagem". Sem DOM e sem gravar nada.
import { BANCOS } from '../dados/bancos.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { semAcento, rascunho } from './assistente.js';
import { sugerirCategoria } from './categorizar.js';
import { ehCofrinho } from './contas.js';
import { dataBR, lerDataBR } from './datas.js';
import { paraNumero } from './dinheiro.js';

const GASTO = /\bcompra|\bcomprou|\bgastou|\bpagou|\bpagamento|\bdebito|\bpix (?:foi )?(?:enviado|realizado|feito)|\b(?:enviou|transferiu)\b|\btransferencia (?:via |por )?(?:pix )?(?:foi )?(?:enviada|realizada|feita)|\bsaque|\btransacao/;
const ENTRADA = /\brecebeu|\brecebid[oa]|\brecebemos|\bte (?:enviou|mandou|transferiu)|\benviou (?:um pix )?para voce|\bcaiu na (?:sua )?conta|\bdeposito|\bcreditad[oa]|\bestorn|\breembols/;
const NAO_FOI = /\brecusad|\bnegad|\bnao (?:foi )?(?:autorizad|aprovad|realizad|concluid)|\bfalhou|\bcancelad|\bagendad|\bsaldo insuficiente|\bfatura\b|\bcodigo\b|\bemprestimo|\boferta|\bpre-?aprovad|\bate r\$|\bcupom|\blimite (?:de|do) .*(?:aument|dispon)|\bpeca (?:ja|agora)|\baproveite/;

const DINHEIRO = /(?:R\$|BRL)\s*(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d+(?:[.,]\d{2})?)/gi;
const numero = (t) => (/^\d+\.\d{2}$/.test(t) ? Number(t) : paraNumero(t));

/** O valor da compra: o primeiro que não seja saldo nem limite. */
function acharValor(texto) {
  for (const m of texto.matchAll(DINHEIRO)) {
    if (/(?:saldo|limite|dispon[íi]vel)[^.;|]{0,24}$/i.test(texto.slice(0, m.index))) continue;
    const valor = numero(m[1]);
    if (valor > 0) return { valor, fim: m.index + m[0].length };
  }
  return null;
}

const FIM_DO_NOME = '(?=\\s*(?:$|[|;!\\n]|\\.(?:\\s|$)|,|\\s[-–]\\s|\\s(?:no valor|no cart[ãa]o|no d[ée]bito|no cr[ée]dito|na fun[çc][ãa]o|no dia|na sua|com (?:o |seu |o seu )?cart[ãa]o|cart[ãa]o|final \\d|em \\d|[àa]s \\d|dia \\d|\\d{1,2}/\\d|foi |via |pelo pix|por pix|por R\\$|de R\\$|R\\$|usando|aprovad|realizad|com sucesso|para voc[êe]|para o (?:seu )?cart|com pix|creditad|no seu|devolvid)))';
const NAO_E_NOME = /^(?:\d|cart[ãa]o|d[ée]bito|cr[ée]dito|valor|pix|conta|sua|seu|fun[çc][ãa]o|dia|hoje|voc[êe]|r\$|compra|voce)/i;

function acharNome(texto, receita) {
  const preps = receita ? ['(?:recebid[oa] )?de', 'por'] : ['em', 'para', 'pra', 'no estabelecimento', 'na loja', 'at', 'no', 'na', 'a', 'de'];
  for (const p of preps) {
    for (const m of texto.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${p}:?\\s+(.{2,60}?)${FIM_DO_NOME}`, 'giu'))) {
      if (!NAO_E_NOME.test(m[1])) return arrumar(m[1]);
    }
  }
  // "Maria Souza te enviou um Pix"
  const quem = receita && texto.match(/(?:^|[|.!]\s*)([\p{L}][\p{L} .]{2,50}?) (?:te )?(?:enviou|mandou|transferiu)/iu);
  return quem ? arrumar(quem[1]) : '';
}

const MINUSCULAS = /^(?:de|da|do|das|dos|e)$/i;
/** "PAG*PADARIA SOL LTDA" → "Padaria Sol". */
function arrumar(nome) {
  let n = nome.replace(/^(?:[a-z0-9]{2,4})\s?\*\s?/i, '').replace(/\*/g, ' ').replace(/\s+(?:ltda|me|eireli|s\/?a|epp)\.?$/i, '').replace(/\s+/g, ' ').trim();
  if (n === n.toUpperCase() || n === n.toLowerCase()) n = n.toLowerCase().split(' ').map((p, i) => (i && MINUSCULAS.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ');
  return n;
}

function acharBanco(app, texto) {
  const noIphone = { bb: 'bb', investimentos: 'xp', agi: 'agibank' }[semAcento(app).trim()]; // o nome do app não é o do banco
  if (noIphone) return noIphone;
  for (const onde of [semAcento(app), semAcento(texto)]) {
    for (const [id, b] of Object.entries(BANCOS)) {
      if (!b.icone && new RegExp(`\\b${semAcento(b.nome).replace(' bank', '')}\\b`).test(onde)) return id;
    }
  }
  return '';
}

/**
 * Devolve null quando a notificação não tem valor ou não é um movimento
 * (propaganda, compra recusada, aviso de fatura), ou { f, banco, texto, avisos }. `f` é o
 * rascunho; `avisos` diz o que conferir antes de lançar.
 */
export function lerNotificacao(bruto, dados, quando = new Date()) {
  const partes = String(bruto || '').normalize('NFC').split(/\s*\|\s*/).map((p) => p.trim());
  const app = partes.length > 1 ? partes[0] : '';
  const texto = (partes.length > 1 ? partes.slice(1) : partes).filter(Boolean).join(' | ');
  const t = semAcento(texto);
  const achado = acharValor(texto);
  if (!achado || NAO_FOI.test(t)) return null;
  const receita = ENTRADA.test(t) && !/\bcompra\b.*\baprovad/.test(t);

  const avisos = !receita && !GASTO.test(t) ? ['Não reconheci esta notificação'] : [];
  const banco = acharBanco(app, texto);
  const contas = dados.contas.filter((c) => c.banco === banco && !ehCofrinho(c));
  const final = t.match(/(?:final|terminado em|\*{2,}|•+)\s*(\d{4})\b/)?.[1];
  const cartao = final && (dados.cartoes || []).find((c) => c.final === final);
  const parcelas = t.match(/\b(?:em )?(\d{1,2}) ?(?:x\b|vezes|parcelas)/)?.[1];
  let forma = /\bpix\b/.test(t) ? 'pix' : cartao ? cartao.tipo : /\bcredito\b/.test(t) || parcelas > 1 ? 'credito' : /\bdebito\b/.test(t) ? 'debito' : '';
  if (receita) forma = '';
  else if (!forma && /\bcompr|\bgastou|\bcartao\b|\bpagou\b/.test(t)) {
    // compra sem dizer como: o único cartão que o banco tem, ou débito, e avisa
    const tipos = new Set((dados.cartoes || []).filter((c) => contas.some((x) => x.id === c.contaId)).map((c) => c.tipo));
    forma = tipos.size === 1 ? [...tipos][0] : 'debito';
    if (tipos.size !== 1) avisos.push('Confira se foi débito ou crédito');
  }
  const contaId = cartao?.contaId || contas[0]?.id;
  if (!contaId) avisos.push('Confira a conta');
  const doBanco = (dados.cartoes || []).filter((c) => c.tipo === forma && contas.some((x) => x.id === c.contaId));
  const usado = cartao || (doBanco.length === 1 ? doBanco[0] : null);
  if (forma === 'credito' && !usado) avisos.push(doBanco.length ? 'Escolha o cartão' : 'Cadastre este cartão para cair na fatura');

  // sem "em" nem "para", o que vem logo depois do valor costuma ser a loja ("R$ 19,90 NETFLIX")
  const solto = texto.slice(achado.fim).match(/^[\s:–-]*([\p{L}\p{N}*][^|.;,]{1,39}?)\s*(?:[|.;,]|$)/u)?.[1] || '';
  const nome = acharNome(texto.slice(achado.fim), receita) || acharNome(texto, receita) || (NAO_E_NOME.test(solto) || /\b(?:foi|em|para|de|aprovad|realizad)/i.test(solto) ? '' : arrumar(solto));
  if (!nome) avisos.push('Confira a descrição');
  const eu = semAcento(dados.perfil?.nome).split(' ').filter(Boolean);
  if (eu.length > 1 && semAcento(nome).startsWith(`${eu[0]} ${eu[1]}`)) avisos.push('Parece transferência entre contas suas');
  // o Itaú manda só o primeiro nome: pode ser a própria pessoa ou um xará
  else if (eu.length && semAcento(nome) === eu[0]) avisos.push('Se foi você, é transferência entre contas suas');

  const cat = nome && sugerirCategoria(nome, { categorias: listaDeCategorias(dados), lancamentos: dados.lancamentos, receita });
  const f = rascunho(dados, {
    natureza: receita ? 'Receita' : 'Despesa', descricao: nome || (receita ? 'Pix recebido' : forma === 'pix' ? 'Pix enviado' : 'Compra'),
    valor: achado.valor, ...(cat || {}), contaId, forma, cartaoId: usado?.id, parcelas, data: dataBR(quando),
  }, '', quando);
  return { f, banco, texto, avisos };
}

const DIA = 24 * 60 * 60 * 1000;
/** Já existe um lançamento com o mesmo valor e conta em até 2 dias? */
export function jaLancado(f, dados) {
  const dia = lerDataBR(f.dataLancamento);
  return dados.lancamentos.some((l) => {
    const d = lerDataBR(l.dataLancamento);
    return d && Math.abs(paraNumero(l.valor) - f.valor) < 0.005 && l.contaId === f.contaId
      && (l.natureza === 'Receita' || l.tipo === 'Receita') === (f.natureza === 'Receita') && Math.abs(d - dia) <= 2 * DIA;
  });
}

/**
 * As notificações guardadas ({ id, texto, quando: Date }) viram a lista para
 * conferir, da mais nova para a mais antiga. `descartar`: as que não são gasto
 * nem entrada.
 */
export function prepararChegadas(itens, dados) {
  const lista = [], descartar = [];
  for (const item of [...itens].sort((a, b) => a.quando - b.quando)) {
    const r = lerNotificacao(item.texto, dados, item.quando);
    if (!r) { descartar.push(item.id); continue; }
    if (jaLancado(r.f, dados)) r.avisos.unshift('Parece que já foi lançado');
    // o banco e a Carteira do iPhone podem avisar da mesma compra
    else if (lista.some((x) => x.f.valor === r.f.valor && x.f.natureza === r.f.natureza && item.quando - x.quando < 10 * 60 * 1000)) r.avisos.unshift('Pode ser repetida');
    lista.unshift({ ...r, id: item.id, quando: item.quando });
  }
  return { lista, descartar };
}
