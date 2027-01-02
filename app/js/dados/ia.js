// A parte inteligente do assistente: a IA da Cloudflare (servidor/app.js), no
// plano grátis. O app manda a conversa e um resumo em números feito aqui no
// aparelho; o que faltar, a IA pede por ferramentas, que também rodam aqui.
// Nunca saem o nome, o e-mail nem o banco de dados inteiro, e gravar continua
// exigindo a confirmação da pessoa na tela.
import { possoGastar } from '../motor/caixa.js';
import { reservasDeEventos } from '../motor/eventos.js';
import { escolheu } from '../ui/escolha.js';
import { usuarioAtual } from '../firebase.js';
import { ferramentas } from '../motor/ferramentas-ia.js';
import { dinheiro, semAcento, pedirConfirmacao } from '../motor/assistente.js';
import { porCategoria, resumoDoMes } from '../motor/analise.js';
import { projecaoMensal } from '../motor/projecao.js';
import { projecaoPorDinheiro, ganhoPorHora, mesDaPergunta } from '../motor/consultas.js';
import { saldosDoMes } from '../motor/recebimentos.js';
import { recebeVariado } from '../motor/trabalho.js';
import { perfilEm, fasesDe } from '../motor/fases.js';
import { faturaAtual, faturaDoMes, limiteUsado, contaDoCartao } from '../motor/cartoes.js';
import { contasPorBanco } from '../motor/contas.js';
import { listaDeCategorias } from './categorias.js';
import { BANCOS } from './bancos.js';
import { aprender } from './memoria.js';
import { dataBR, dataISO, nomeMes } from '../motor/datas.js';

const ESPERA = 30000;
const ESPERA_NOTA = 75000; // a foto demora mais
const CHAVE = 'norte:ia';

/** A IA entra sozinha no que o app não sabe; quem não quiser, desliga em Ajustes. */
export const iaLigada = () => { try { return localStorage.getItem(CHAVE) !== '0'; } catch { return true; } };
export const ligarIA = (sim) => { try { localStorage.setItem(CHAVE, sim ? '1' : '0'); } catch { /* sem armazenamento */ } escolheu('ia'); };

// a cota grátis da Cloudflare volta à meia-noite UTC; até lá não adianta insistir
let semCotaAte = 0, porque = '';
const viraODia = () => (Math.floor(Date.now() / 864e5) + 1) * 864e5;
/** A hora em que a IA volta ("21h"), ou '' se ela não parou. */
export const voltaDaIA = () => (Date.now() < semCotaAte ? `${new Date(semCotaAte).getHours()}h` : '');
/** Por que a IA parou, em uma frase: a parte da pessoa acabou, ou a de todo mundo. */
export const motivoDaCota = () => `${porque === 'parte' ? 'Sua parte da IA de hoje acabou' : 'A IA de hoje acabou para todos'} e volta às ${voltaDaIA()}.`;

// ---------- Quanto resta hoje (servidor/cota.js) ----------

let resto = null; // { resta, geral, dia }, em porcento
const hojeUTC = () => Math.floor(Date.now() / 864e5);
/** { resta, geral } de hoje, em porcento (é uma estimativa), ou null se ainda não se sabe. */
export const quantoResta = () => (resto?.dia === hojeUTC() ? resto : null);
/** A hora em que a parte de cada um volta ao cheio ("21h"). */
export const horaDaVirada = () => `${new Date(viraODia()).getHours()}h`;
const MUDOU = 'varde:cota';
/** Avisa quando o número muda, enquanto `el` estiver na tela. */
export function aoMudarCota(el, fn) {
  const ouvir = () => { if (el.isConnected) fn(); else document.removeEventListener(MUDOU, ouvir); };
  document.addEventListener(MUDOU, ouvir);
}
function anotar(cota) {
  if (typeof cota?.resta !== 'number') return;
  resto = { resta: cota.resta, geral: cota.geral, dia: hojeUTC() };
  if (cota.resta <= 0) { semCotaAte = viraODia(); porque = cota.geral > 0 ? 'parte' : 'geral'; } else semCotaAte = 0;
  document.dispatchEvent(new Event(MUDOU));
}
/** Pergunta ao servidor quanto resta. Também conta esta pessoa na divisão da cota do dia. */
export async function verCota(metodo = 'GET') {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch('/cota', { method: metodo, cache: 'no-store', signal: AbortSignal.timeout(ESPERA), headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`cota ${r.status}`);
  anotar(await r.json());
}

const lista = (itens, vazio = 'nada') => itens.join('; ') || vazio;

const RE_LANCAR = /\d|\b(mud|troc|edit|corrig|corrij|alter|apag|exclu|transfer|errad|certo|lanc|anot|registr|adicion|inclu|coloc)|\b(gastei|paguei|comprei|recebi|ganhei|vou (ter|pagar|receber)|nov[oa])\b/;
const RE_DINHEIROS = /salario|\bvale\b|ferias|13|decimo|bonus|receb|ganh|holerite/;
/** Fala de como usar o app? Só aí as instruções de uso vão junto. */
export const falaDoApp = (t) => /\b(app|aplicativo|varde?|tela|botao|menu|aba|onde|configur\w*|cadastr\w*|como (eu )?(faco|mudo|vejo|troco|uso|coloco|apago|edito|\w+(ar|er|ir))|tem como|da (pra|para)|consigo)\b/.test(semAcento(t));

const rotuloMes = (m, hoje) => `${nomeMes(m.mes)}${m.ano !== hoje.getFullYear() ? ` de ${m.ano}` : ''}`;
/** Um mês aberto: por que o resultado do mês e o acumulado são diferentes, e o que há nele. */
function mesAberto(dados, m, hoje) {
  const itens = [...m.despesas].filter((x) => !x.reserva && !x.meta && !x.evento).sort((a, b) => b.valor - a.valor);
  const saldos = saldosDoMes(dados, m.ano, m.mes).map((s) => `${s.nome} ${dinheiro(s.valor + s.extras)} − ${dinheiro(s.gasto + s.guardado)} = ${dinheiro(s.saldo)}`);
  return `Conta de ${rotuloMes(m, hoje)}: ${m.atual ? `livre hoje ${dinheiro(m.inicio)}` : `vem dos meses anteriores ${dinheiro(m.inicio)}`}; entra ${dinheiro(m.entradas)}; contas ${dinheiro(m.saidasContas)}; metas ${dinheiro(m.metasMes)}; reserva pessoal ${dinheiro(m.reservaMes)}${m.eventosMes > 0 ? `; eventos marcados ${dinheiro(m.eventosMes)}` : ''}; termina (acumulado) em ${dinheiro(m.fim)}. Por dinheiro: ${lista(saldos)}. Despesas: ${lista(itens.slice(0, 12).map((x) => `${x.descricao} ${dinheiro(x.valor)}`))}${itens.length > 12 ? ` e mais ${itens.length - 12}` : ''}.`;
}

/**
 * O retrato da vida financeira de agora, em poucas linhas: é o que a IA lê antes
 * de responder. Sai sob medida para a `pergunta` (o mês citado vai aberto; o que
 * não tem a ver fica de fora): menos texto rende mais perguntas por dia e poupa
 * uma segunda volta para buscar o detalhe.
 */
export function contextoFinanceiro(dados, hoje = new Date(), pergunta = '') {
  const q = semAcento(pergunta);
  const ano = hoje.getFullYear(), mes = hoje.getMonth();
  const citado = mesDaPergunta(q, hoje);
  const k = citado.citado ? citado.ano * 12 + citado.mes - (ano * 12 + mes) : -1;
  const p = projecaoMensal(dados, hoje, { meses: Math.max(12, k <= 35 ? k + 1 : 0) });
  const passado = new Date(ano, mes - 1, 1);
  const atual = resumoDoMes(dados, ano, mes, hoje), antes = resumoDoMes(dados, passado.getFullYear(), passado.getMonth(), hoje);
  const categorias = (r, n) => lista(porCategoria(r.saidas).slice(0, n).map((g) => `${g.nome} ${dinheiro(g.valor)}`));
  const mesDe = (m) => `${rotuloMes(m, hoje)}: só o mês ${dinheiro(m.resultado)}, acumulado ${dinheiro(m.fim)}`;
  const faturas = (dados.cartoes || []).filter((c) => c.tipo === 'credito').map((c) => {
    const ref = faturaAtual(c, hoje), f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes, hoje);
    const banco = BANCOS[contaDoCartao(dados, c)?.banco]?.nome || 'Cartão';
    return `${banco}${c.apelido ? ` (${c.apelido})` : ''} final ${c.final}: em aberto ${dinheiro(f.aberto)}, vence ${dataBR(f.vencimento)}${c.limite > 0 ? `, limite ${dinheiro(c.limite)}, ${c.limite - limiteUsado(dados.lancamentos, c) < 0 ? `passou do limite em ${dinheiro(limiteUsado(dados.lancamentos, c) - c.limite)}` : `disponível ${dinheiro(c.limite - limiteUsado(dados.lancamentos, c))}`}` : ''}`;
  });
  const pagar = p.meses[0].despesas.filter((x) => !x.reserva && !x.meta && !x.evento);
  const roles = reservasDeEventos(dados, hoje);
  const hora = ganhoPorHora(dados, hoje);
  const trabalho = perfilEm(dados.perfil, ano, mes);
  const pj = trabalho?.regime === 'PJ', profissao = pj ? String(trabalho.norte?.profissao || '').replace(/\s+/g, ' ').slice(0, 40) : '';
  return [
    pj ? `Trabalha como PJ ou autônomo${profissao ? ` (${profissao})` : ''}: não tem salário CLT, vale, férias nem 13º${recebeVariado(trabalho) ? '; recebe em dias e valores variados' : ''}.` : '',
    ...fasesDe(dados.perfil).map((f, i, l) => `Até ${nomeMes(Number(f.ate.slice(5)) - 1)} de ${f.ate.slice(0, 4)} ${f.perfil.regime === 'PJ' ? 'era PJ ou autônomo' : 'era CLT'}; depois passou a ${(l[i + 1]?.perfil || dados.perfil).regime === 'PJ' ? 'PJ ou autônomo' : 'CLT'}.`),
    `Saldo total: ${dinheiro(p.hoje.total)}. Guardado em cofrinhos: ${dinheiro(p.hoje.guardado)}. Separado para metas: ${dinheiro(p.hoje.paraMetas)}.`,
    ((g) => `Pode gastar agora: ${dinheiro(g.valor)}${g.falta > 0 ? ` (faltam ${dinheiro(g.falta)} em ${dataBR(g.quando)})` : `, ${dinheiro(g.porDia)} por dia até ${dataBR(g.ate)}`}. É o número da Carteira, já sem cofrinhos, metas, contas, faturas futuras e eventos marcados: use este, nunca recalcule nem autorize mais que isso.`)(possoGastar(dados, hoje)),
    `Por banco: ${lista(contasPorBanco(dados.contas, p.hoje.saldos).map((g) => `${BANCOS[g.banco]?.nome || 'Outras'} ${dinheiro(g.total)}`))}.`,
    `Este mês (${nomeMes(mes)}), contando o que ainda vai cair: entradas ${dinheiro(atual.entradas)}, saídas ${dinheiro(atual.gasto)}. Por categoria: ${categorias(atual, 8)}.`,
    `Mês passado (${nomeMes(passado.getMonth())}): entradas ${dinheiro(antes.entradas)}, saídas ${dinheiro(antes.gasto)}. Por categoria: ${categorias(antes, 6)}.`,
    `Falta pagar este mês: ${lista(pagar.slice(0, 10).map((x) => `${x.descricao} ${dinheiro(x.valor)} (${x.vencimento || 'sem data'})`))}${pagar.length > 10 ? ` e mais ${pagar.length - 10}` : ''}.`,
    `Quanto sobra de cada dinheiro (projeção: conta as despesas do extrato, pagas ou não): ${lista(projecaoPorDinheiro(dados, hoje, RE_DINHEIROS.test(q) ? 5 : 2), 'salário não cadastrado')}.`,
    hora > 0 ? `Uma hora de trabalho rende ${dinheiro(hora)} líquidos (um dia tem 7h20).` : '',
    `Próximos meses ("só o mês" já desconta a meta e a reserva dele; "acumulado" soma os anteriores): ${p.meses.slice(1, 6).map(mesDe).join('; ')}.`,
    k >= 0 && k <= 35 ? mesAberto(dados, p.meses[k], hoje) : '',
    faturas.length ? `Faturas: ${lista(faturas)}.` : '',
    `Metas: ${lista(p.metas.map((m) => `${m.nome}, ${dinheiro(m.guardado)} de ${dinheiro(m.valor)} até ${nomeMes(m.mesAlvo)} de ${m.ano}${m.chega ? ', no ritmo' : `, faltariam ${dinheiro(m.deficit)}`}`), 'nenhuma')}.`,
    roles.length ? `Eventos marcados no Calendário: ${lista(roles.slice(0, 8).map((s) => `${s.titulo} em ${dataBR(s.data)}, previsto ${dinheiro(s.previsto)}, ainda separado ${dinheiro(s.reserva)}`))}.` : '',
    p.reserva > 0 ? `Reserva pessoal por mês: ${dinheiro(p.reserva)}.` : '',
    RE_LANCAR.test(q) ? `Contas: ${dados.contas.map((c) => c.nome).join(', ')}. Categorias: ${listaDeCategorias(dados).map((c) => c.nome).join(', ')}.` : '',
  ].filter(Boolean).join('\n');
}

/** Uma porta do servidor do app, com o crachá de quem está na conta. */
export async function chamar(endereco, corpo, tipo, espera = ESPERA) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(endereco, {
    method: 'POST', signal: AbortSignal.timeout(espera),
    headers: { 'Content-Type': tipo, Authorization: `Bearer ${token}` }, body: corpo,
  });
  const resposta = await r.json().catch(() => ({}));
  anotar(resposta.cota);
  const parou = ['cota', 'parte'].includes(resposta.erro);
  if (parou) { semCotaAte = viraODia(); porque = resposta.erro === 'parte' ? 'parte' : 'geral'; }
  if (!r.ok) throw Object.assign(new Error('IA'), { code: parou ? 'cota' : resposta.erro || r.status });
  return resposta;
}

const pedir = (corpo) => chamar('/ia', JSON.stringify(corpo), 'application/json');

/** A fala gravada (WAV em base64) volta em texto, com pontuação. Lança se não der. `lancamento`: ouve esperando marcas, valores e parcelas. */
export async function transcrever(audio, { lancamento = false } = {}) {
  const r = await chamar(lancamento ? '/ouvir?para=lancamento' : '/ouvir', audio, 'text/plain');
  return (lancamento && r.pausas) || r.texto || ''; // com ¶ nas pausas: quem lê é motor/observacao.js
}

/** Um lançamento dito de um jeito que o app não soube limpar sozinho: { descricao, observacao, categoria, subcategoria }. */
export const lapidar = (texto) => chamar('/lancar', JSON.stringify({ texto: texto.slice(0, 600) }), 'application/json');

/** As fotos de uma nota (data URL em JPEG) lidas pela IA. Só chame depois de a pessoa deixar a foto sair do aparelho. */
export const lerNotaPelaIA = async (fotos) => (await chamar('/nota', JSON.stringify({ fotos }), 'application/json', ESPERA_NOTA)).nota;

/** Devolve { texto, rascunho?, proposta?, ctx? }. `antes`: as falas até aqui (motor/conversas.js). Lança se a IA não responder. O que der para aprender fica guardado. */
export async function perguntarIA(texto, { dados, tom, antes = [], hoje = new Date() }) {
  const mensagens = [...antes, { role: 'user', content: texto }];
  // "e em fevereiro?": o assunto está na pergunta de antes
  const segue = texto.length < 25 || /^\s*(e|mas|ent[ãa]o)\b|\b(isso|disso|nisso)\b/i.test(texto);
  const assunto = [segue && antes.findLast((m) => m.role === 'user')?.content, texto].filter(Boolean).join(' ');
  const base = { tom, app: falaDoApp(assunto), hoje: `${dataISO(hoje)}, ${hoje.toLocaleDateString('pt-BR', { weekday: 'long' })}`, contexto: contextoFinanceiro(dados, hoje, mesDaPergunta(semAcento(texto), hoje).citado ? texto : assunto) };
  let novo = null, proposta = null, doApp = null, forma = '';
  const fs = ferramentas(dados, hoje, (f) => { novo = f; }, { tom, dito: mensagens.filter((m) => m.role === 'user').map((m) => m.content).join(' \n '), guardarProposta: (p) => { proposta = p; }, responderPeloApp: (x, q) => { doApp = x; forma = q; } });
  let r = await pedir({ ...base, conversa: mensagens });
  for (let i = 0; i < 3 && r.pedidos?.length; i++) {
    mensagens.push({ role: 'assistant', content: r.texto || '', tool_calls: r.pedidos.map((p) => ({ id: p.id, type: 'function', function: { name: p.nome, arguments: p.args } })) });
    for (const p of r.pedidos) {
      let saida;
      try { saida = Object.hasOwn(fs, p.nome) ? fs[p.nome](JSON.parse(p.args || '{}')) : { erro: 'Ferramenta desconhecida.' }; } catch { saida = { erro: 'Pedido inválido.' }; }
      mensagens.push({ role: 'tool', tool_call_id: p.id, content: JSON.stringify(saida) });
    }
    // com o lançamento para confirmar, ou a conta do app na tela, não precisa de outra volta
    if (novo || proposta) { r = { texto: r.texto }; break; }
    if (doApp) { r = { texto: doApp.texto }; break; }
    r = await pedir({ ...base, conversa: mensagens });
  }
  const resposta = (r.texto || '').replace(/\*\*/g, '') || (novo || proposta ? proposta?.acao === 'apagar' ? 'Apago este lançamento? Só some depois que você confirmar.' : novo ? pedirConfirmacao(novo) : 'Confere antes de eu salvar:' : '');
  if (!resposta) throw new Error('sem resposta');
  if (doApp && !novo && !proposta) aprender(texto, { forma }, hoje);
  else if (r.geral && !novo && !proposta) aprender(texto, { texto: resposta, tom }, hoje);
  return { texto: resposta, rascunho: novo, proposta: novo ? null : proposta, ctx: doApp?.ctx };
}
