// A parte inteligente do assistente: a IA da Cloudflare (servidor/app.js), no
// plano grátis. O app manda a conversa e um resumo em números feito aqui no
// aparelho; o que faltar, a IA pede por ferramentas, que também rodam aqui.
// Nunca saem o nome, o e-mail nem o banco de dados inteiro, e gravar continua
// exigindo a confirmação da pessoa na tela.
import { escolheu } from '../ui/escolha.js';
import { usuarioAtual } from '../firebase.js';
import { responder, totais, rascunho, descreverRascunho, dinheiro, semAcento } from '../motor/assistente.js';
import { porCategoria, resumoDoMes } from '../motor/analise.js';
import { projecaoMensal } from '../motor/projecao.js';
import { projecaoPorDinheiro, ganhoPorHora, mesDaPergunta } from '../motor/consultas.js';
import { saldosDoMes } from '../motor/recebimentos.js';
import { recebeVariado } from '../motor/trabalho.js';
import { perfilEm, fasesDe } from '../motor/fases.js';
import { faturaAtual, faturaDoMes, limiteUsado } from '../motor/cartoes.js';
import { contasPorBanco } from '../motor/contas.js';
import { listaDeCategorias } from './categorias.js';
import { BANCOS } from './bancos.js';
import { aprender } from './memoria.js';
import { lerDataBR, dataBR, dataISO, nomeMes } from '../motor/datas.js';

const ESPERA = 30000;
const FALAS = 8;        // o que volta da conversa
const FALA = 600;       // e quanto de cada resposta
const CHAVE = 'norte:ia';

/** A IA entra sozinha no que o app não sabe; quem não quiser, desliga em Ajustes. */
export const iaLigada = () => { try { return localStorage.getItem(CHAVE) !== '0'; } catch { return true; } };
export const ligarIA = (sim) => { try { localStorage.setItem(CHAVE, sim ? '1' : '0'); } catch { /* sem armazenamento */ } escolheu('ia'); };

// a cota grátis da Cloudflare volta à meia-noite UTC; até lá não adianta insistir
let semCotaAte = 0;
/** A hora em que a IA volta ("21h"), ou '' se ela não parou. */
export const voltaDaIA = () => (Date.now() < semCotaAte ? `${new Date(semCotaAte).getHours()}h` : '');

const deISO = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d); };
const linha = (l) => ({ descricao: l.descricao, valor: l._valor, data: dataISO(l._quando), categoria: l.categoria || '' });

/** As ferramentas que o modelo pode pedir. */
export function ferramentas(dados, hoje, guardarRascunho, { tom, responderPeloApp = () => {} } = {}) {
  return {
    perguntar_ao_app({ pergunta }) {
      const r = responder(String(pergunta || ''), dados, { hoje, tom });
      if (!r.certo || r.rascunho) return { erro: 'O app não responde isso sozinho. Responda você, com a situação ou as outras ferramentas.' };
      responderPeloApp(r, String(pergunta));
      return { mostrado: true };
    },
    consultar_periodo({ de, ate, termo }) {
      const d = deISO(de), a = deISO(ate);
      if (Number.isNaN(d.getTime()) || Number.isNaN(a.getTime()) || d > a) return { erro: 'Período inválido.' };
      const q = semAcento(termo);
      const filtro = q ? { passa: (l) => semAcento(`${l.descricao} ${l.categoria} ${l.subcategoria}`).includes(q) } : null;
      const inteiro = d.getDate() === 1 && new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1).getDate() === 1;
      const t = totais(dados, { de: d, ate: a, tipo: inteiro ? 'mes' : 'dias' }, hoje, filtro);
      return {
        gasto_ate_hoje: t.gasto, ainda_vai_sair: t.vaiSair, entrou_ate_hoje: t.entrou, ainda_vai_entrar: t.vaiEntrar,
        por_categoria: porCategoria(t.saidas).map((g) => ({ categoria: g.nome, valor: g.valor })),
        maiores_gastos: [...t.saidas].sort((x, y) => y._valor - x._valor).slice(0, 8).map(linha),
        entradas: t.entradas.slice(0, 8).map(linha),
      };
    },
    projetar_mes({ mes }) {
      const [a, m] = String(mes || '').split('-').map(Number);
      const k = a * 12 + m - 1 - (hoje.getFullYear() * 12 + hoje.getMonth());
      if (!(m >= 1 && m <= 12) || k < 0 || k > 35) return { erro: 'Só do mês atual até 3 anos à frente. Para o passado, use consultar_periodo.' };
      const p = projecaoMensal(dados, hoje, { meses: k + 1 }).meses[k];
      return {
        so_do_mes: { entra: p.entradas, sai: p.saidas, resultado: p.resultado }, veio_do_mes_anterior: p.inicio, termina_acumulado: p.fim,
        por_dinheiro: saldosDoMes(dados, a, m - 1).map((s) => ({ nome: s.nome, recebe: s.valor + s.extras, dia: s.data ? dataISO(s.data) : '', despesas: s.gasto, guardado: s.guardado, sobra: s.saldo, itens: s.itens.slice(0, 12).map((x) => `${x.descricao} ${dinheiro(x.valor)}${x.pago ? ' (pago)' : ''}`) })),
      };
    },
    preparar_lancamento({ natureza, descricao, valor, categoria, conta, data, forma, parcelas, fixa }) {
      if (!(Number(valor) > 0)) return { erro: 'Falta o valor.' };
      const cat = listaDeCategorias(dados).find((c) => semAcento(c.nome) === semAcento(categoria));
      const c = dados.contas.find((x) => semAcento(x.nome) === semAcento(conta)) || dados.contas.find((x) => semAcento(BANCOS[x.banco]?.nome) === semAcento(conta) && !x.cofrinho);
      const dt = data && !Number.isNaN(deISO(data).getTime()) ? dataBR(deISO(data)) : '';
      const f = rascunho(dados, {
        natureza: natureza === 'Receita' ? 'Receita' : 'Despesa', descricao: String(descricao || '').slice(0, 80), valor: Number(valor), categoria: cat?.nome,
        contaId: c?.id, data: lerDataBR(dt) ? dt : '', forma: ['pix', 'debito', 'credito', 'dinheiro'].includes(forma) ? forma : '', parcelas, fixa: !!fixa,
      }, descricao, hoje);
      guardarRascunho(f);
      return { mostrado_para_confirmar: Object.fromEntries(descreverRascunho(dados, f)), ainda_nao_salvo: true };
    },
  };
}

const lista = (itens, vazio = 'nada') => itens.join('; ') || vazio;

const RE_LANCAR = /\d|\b(lanc|anot|registr|adicion|inclu|coloc)|\b(gastei|paguei|comprei|recebi|ganhei|vou (ter|pagar|receber)|nov[oa])\b/;
const RE_DINHEIROS = /salario|\bvale\b|ferias|13|decimo|bonus|receb|ganh|holerite/;
/** Fala de como usar o app? Só aí as instruções de uso vão junto. */
export const falaDoApp = (t) => /\b(app|aplicativo|varde?|tela|botao|menu|aba|onde|configur\w*|cadastr\w*|como (eu )?(faco|mudo|vejo|troco|uso|coloco|apago|edito|\w+(ar|er|ir))|tem como|da (pra|para)|consigo)\b/.test(semAcento(t));

const rotuloMes = (m, hoje) => `${nomeMes(m.mes)}${m.ano !== hoje.getFullYear() ? ` de ${m.ano}` : ''}`;
/** Um mês aberto: por que o resultado do mês e o acumulado são diferentes, e o que há nele. */
function mesAberto(dados, m, hoje) {
  const itens = [...m.despesas].filter((x) => !x.reserva && !x.meta).sort((a, b) => b.valor - a.valor);
  const saldos = saldosDoMes(dados, m.ano, m.mes).map((s) => `${s.nome} ${dinheiro(s.valor + s.extras)} − ${dinheiro(s.gasto + s.guardado)} = ${dinheiro(s.saldo)}`);
  return `Conta de ${rotuloMes(m, hoje)}: ${m.atual ? `livre hoje ${dinheiro(m.inicio)}` : `vem dos meses anteriores ${dinheiro(m.inicio)}`}; entra ${dinheiro(m.entradas)}; contas ${dinheiro(m.saidasContas)}; metas ${dinheiro(m.metasMes)}; reserva pessoal ${dinheiro(m.reservaMes)}; termina (acumulado) em ${dinheiro(m.fim)}. Por dinheiro: ${lista(saldos)}. Despesas: ${lista(itens.slice(0, 12).map((x) => `${x.descricao} ${dinheiro(x.valor)}`))}${itens.length > 12 ? ` e mais ${itens.length - 12}` : ''}.`;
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
    const banco = BANCOS[dados.contas.find((x) => x.id === c.contaId)?.banco]?.nome || 'Cartão';
    return `${banco}${c.apelido ? ` (${c.apelido})` : ''} final ${c.final}: em aberto ${dinheiro(f.aberto)}, vence ${dataBR(f.vencimento)}${c.limite > 0 ? `, limite disponível ${dinheiro(Math.max(0, c.limite - limiteUsado(dados.lancamentos, c)))}` : ''}`;
  });
  const pagar = p.meses[0].despesas.filter((x) => !x.reserva && !x.meta);
  const hora = ganhoPorHora(dados, hoje);
  const trabalho = perfilEm(dados.perfil, ano, mes);
  const pj = trabalho?.regime === 'PJ', profissao = pj ? String(trabalho.norte?.profissao || '').replace(/\s+/g, ' ').slice(0, 40) : '';
  return [
    pj ? `Trabalha como PJ ou autônomo${profissao ? ` (${profissao})` : ''}: não tem salário CLT, vale, férias nem 13º${recebeVariado(trabalho) ? '; recebe em dias e valores variados' : ''}.` : '',
    ...fasesDe(dados.perfil).map((f, i, l) => `Até ${nomeMes(Number(f.ate.slice(5)) - 1)} de ${f.ate.slice(0, 4)} ${f.perfil.regime === 'PJ' ? 'era PJ ou autônomo' : 'era CLT'}; depois passou a ${(l[i + 1]?.perfil || dados.perfil).regime === 'PJ' ? 'PJ ou autônomo' : 'CLT'}.`),
    `Saldo total: ${dinheiro(p.hoje.total)}. Guardado em cofrinhos: ${dinheiro(p.hoje.guardado)}. Separado para metas: ${dinheiro(p.hoje.paraMetas)}.`,
    `Pode gastar agora sem nenhum mês ficar no vermelho: ${dinheiro(p.podeGastar)} (mês mais apertado: ${nomeMes(p.mesMaisApertado.mes)}).`,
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
    p.reserva > 0 ? `Reserva pessoal por mês: ${dinheiro(p.reserva)}.` : '',
    RE_LANCAR.test(q) ? `Contas: ${dados.contas.map((c) => c.nome).join(', ')}. Categorias: ${listaDeCategorias(dados).map((c) => c.nome).join(', ')}.` : '',
  ].filter(Boolean).join('\n');
}

let conversa = null; // { dados, mensagens }

/** Guarda na conversa o que o próprio app respondeu, para a IA entender a sequência. */
export function lembrar(dados, pergunta, resposta) {
  if (!conversa || conversa.dados !== dados) conversa = { dados, mensagens: [] };
  conversa.mensagens = [...conversa.mensagens, { role: 'user', content: pergunta }, { role: 'assistant', content: resposta.slice(0, FALA) }].slice(-FALAS);
}

/** Uma porta do servidor do app, com o crachá de quem está na conta. */
export async function chamar(endereco, corpo, tipo) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(endereco, {
    method: 'POST', signal: AbortSignal.timeout(ESPERA),
    headers: { 'Content-Type': tipo, Authorization: `Bearer ${token}` }, body: corpo,
  });
  const resposta = await r.json().catch(() => ({}));
  if (resposta.erro === 'cota') semCotaAte = Math.ceil(Date.now() / 864e5) * 864e5;
  if (!r.ok) throw Object.assign(new Error('IA'), { code: resposta.erro || r.status });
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

/** Devolve { texto, rascunho?, ctx? }. Lança se a IA não responder. O que der para aprender fica guardado. */
export async function perguntarIA(texto, { dados, tom, hoje = new Date() }) {
  if (!conversa || conversa.dados !== dados) conversa = { dados, mensagens: [] };
  const antes = [...conversa.mensagens];
  const mensagens = [...antes, { role: 'user', content: texto }];
  // "e em fevereiro?": o assunto está na pergunta de antes
  const segue = texto.length < 25 || /^\s*(e|mas|ent[ãa]o)\b|\b(isso|disso|nisso)\b/i.test(texto);
  const assunto = [segue && antes.findLast((m) => m.role === 'user')?.content, texto].filter(Boolean).join(' ');
  const base = { tom, app: falaDoApp(assunto), hoje: `${dataISO(hoje)}, ${hoje.toLocaleDateString('pt-BR', { weekday: 'long' })}`, contexto: contextoFinanceiro(dados, hoje, mesDaPergunta(semAcento(texto), hoje).citado ? texto : assunto) };
  let novo = null, doApp = null, forma = '';
  const fs = ferramentas(dados, hoje, (f) => { novo = f; }, { tom, responderPeloApp: (x, q) => { doApp = x; forma = q; } });
  let r = await pedir({ ...base, conversa: mensagens });
  for (let i = 0; i < 3 && r.pedidos?.length; i++) {
    mensagens.push({ role: 'assistant', content: r.texto || '', tool_calls: r.pedidos.map((p) => ({ id: p.id, type: 'function', function: { name: p.nome, arguments: p.args } })) });
    for (const p of r.pedidos) {
      let saida;
      try { saida = Object.hasOwn(fs, p.nome) ? fs[p.nome](JSON.parse(p.args || '{}')) : { erro: 'Ferramenta desconhecida.' }; } catch { saida = { erro: 'Pedido inválido.' }; }
      mensagens.push({ role: 'tool', tool_call_id: p.id, content: JSON.stringify(saida) });
    }
    // com o lançamento para confirmar, ou a conta do app na tela, não precisa de outra volta
    if (novo) { r = { texto: r.texto }; break; }
    if (doApp) { r = { texto: doApp.texto }; break; }
    r = await pedir({ ...base, conversa: mensagens });
  }
  const resposta = (r.texto || '').replace(/\*\*/g, '') || (novo ? 'Confere antes de eu salvar:' : '');
  if (!resposta) throw new Error('sem resposta');
  if (doApp && !novo) aprender(texto, { forma }, hoje);
  else if (r.geral && !novo) aprender(texto, { texto: resposta, tom }, hoje);
  // guarda só as falas: os números velhos das ferramentas não voltam na próxima pergunta
  conversa.mensagens = [...antes, { role: 'user', content: texto }, { role: 'assistant', content: resposta.slice(0, FALA) }].slice(-FALAS);
  return { texto: resposta, rascunho: novo, ctx: doApp?.ctx };
}
