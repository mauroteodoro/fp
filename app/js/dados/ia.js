// A parte inteligente do assistente: a IA da Cloudflare (servidor/app.js), no
// plano grátis. O app manda a conversa e um resumo em números feito aqui no
// aparelho; o que faltar, a IA pede por ferramentas, que também rodam aqui.
// Nunca saem o nome, o e-mail nem o banco de dados inteiro, e gravar continua
// exigindo a confirmação da pessoa na tela.
import { usuarioAtual } from '../firebase.js';
import { totais, rascunho, descreverRascunho, dinheiro, semAcento } from '../motor/assistente.js';
import { porCategoria, resumoDoMes } from '../motor/analise.js';
import { projecaoMensal } from '../motor/projecao.js';
import { projecaoPorDinheiro, ganhoPorHora } from '../motor/consultas.js';
import { saldosDoMes } from '../motor/recebimentos.js';
import { faturaAtual, faturaDoMes, limiteUsado } from '../motor/cartoes.js';
import { contasPorBanco } from '../motor/contas.js';
import { listaDeCategorias } from './categorias.js';
import { BANCOS } from './bancos.js';
import { lerDataBR, dataBR, dataISO, nomeMes } from '../motor/datas.js';

const ENDERECO = '/ia';
const ESPERA = 30000;

const deISO = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d); };
const linha = (l) => ({ descricao: l.descricao, valor: l._valor, data: dataISO(l._quando), categoria: l.categoria || '' });

/** As ferramentas que o modelo pode pedir. */
export function ferramentas(dados, hoje, guardarRascunho) {
  return {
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

/** O retrato da vida financeira de agora, em poucas linhas: é o que a IA lê antes de responder. */
export function contextoFinanceiro(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  const ano = hoje.getFullYear(), mes = hoje.getMonth();
  const passado = new Date(ano, mes - 1, 1);
  const atual = resumoDoMes(dados, ano, mes, hoje), antes = resumoDoMes(dados, passado.getFullYear(), passado.getMonth(), hoje);
  const categorias = (r) => lista(porCategoria(r.saidas).slice(0, 8).map((g) => `${g.nome} ${dinheiro(g.valor)}`));
  const mesDe = (m) => `${nomeMes(m.mes)}: entra ${dinheiro(m.entradas)}, sai ${dinheiro(m.saidas)}, resultado só do mês ${dinheiro(m.resultado)}, acumulado no fim ${dinheiro(m.fim)}`;
  const faturas = (dados.cartoes || []).filter((c) => c.tipo === 'credito').map((c) => {
    const ref = faturaAtual(c, hoje), f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes, hoje);
    const banco = BANCOS[dados.contas.find((x) => x.id === c.contaId)?.banco]?.nome || 'Cartão';
    return `${banco}${c.apelido ? ` (${c.apelido})` : ''} final ${c.final}: em aberto ${dinheiro(f.aberto)}, vence ${dataBR(f.vencimento)}${c.limite > 0 ? `, limite disponível ${dinheiro(Math.max(0, c.limite - limiteUsado(dados.lancamentos, c)))}` : ''}`;
  });
  const pagar = p.meses[0].despesas.filter((x) => !x.reserva && !x.meta).slice(0, 12).map((x) => `${x.descricao} ${dinheiro(x.valor)} (${x.vencimento || 'sem data'})`);
  return [
    `Saldo total: ${dinheiro(p.hoje.total)}. Guardado em cofrinhos: ${dinheiro(p.hoje.guardado)}. Separado para metas: ${dinheiro(p.hoje.paraMetas)}.`,
    `Pode gastar agora sem nenhum mês ficar no vermelho: ${dinheiro(p.podeGastar)} (mês mais apertado: ${nomeMes(p.mesMaisApertado.mes)}).`,
    `Por banco: ${lista(contasPorBanco(dados.contas, p.hoje.saldos).map((g) => `${BANCOS[g.banco]?.nome || 'Outras'} ${dinheiro(g.total)}`))}.`,
    `Este mês (${nomeMes(mes)}), contando o que ainda vai cair: entradas ${dinheiro(atual.entradas)}, saídas ${dinheiro(atual.gasto)}. Por categoria: ${categorias(atual)}.`,
    `Mês passado (${nomeMes(passado.getMonth())}): entradas ${dinheiro(antes.entradas)}, saídas ${dinheiro(antes.gasto)}. Por categoria: ${categorias(antes)}.`,
    `Falta pagar este mês: ${lista(pagar)}.`,
    `Quanto sobra de cada dinheiro (projeção: conta as despesas do extrato, pagas ou não): ${lista(projecaoPorDinheiro(dados, hoje), 'salário não cadastrado')}.`,
    ganhoPorHora(dados, hoje) > 0 ? `Uma hora de trabalho rende ${dinheiro(ganhoPorHora(dados, hoje))} líquidos (um dia tem 7h20).` : '',
    `Próximos meses (o acumulado soma a sobra dos meses anteriores): ${p.meses.slice(1, 5).map(mesDe).join('; ')}.`,
    `Faturas: ${lista(faturas, 'sem cartão de crédito cadastrado')}.`,
    `Metas: ${lista(p.metas.map((m) => `${m.nome}, ${dinheiro(m.guardado)} de ${dinheiro(m.valor)} até ${nomeMes(m.mesAlvo)} de ${m.ano}${m.chega ? ', no ritmo' : `, faltariam ${dinheiro(m.deficit)}`}`), 'nenhuma')}.`,
    `Reserva pessoal por mês: ${p.reserva > 0 ? dinheiro(p.reserva) : 'nenhuma'}.`,
    `Contas: ${dados.contas.map((c) => c.nome).join(', ')}. Categorias: ${listaDeCategorias(dados).map((c) => c.nome).join(', ')}.`,
  ].filter(Boolean).join('\n');
}

let conversa = null; // { dados, mensagens }

/** Guarda na conversa o que o próprio app respondeu, para a IA entender a sequência. */
export function lembrar(dados, pergunta, resposta) {
  if (!conversa || conversa.dados !== dados) conversa = { dados, mensagens: [] };
  conversa.mensagens = [...conversa.mensagens, { role: 'user', content: pergunta }, { role: 'assistant', content: resposta }].slice(-12);
}

async function pedir(corpo) {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(ENDERECO, {
    method: 'POST', signal: AbortSignal.timeout(ESPERA),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo),
  });
  const resposta = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('IA'), { code: resposta.erro || r.status });
  return resposta;
}

/** Devolve { texto, rascunho? }. Lança se a IA não responder. */
export async function perguntarIA(texto, { dados, tom, hoje = new Date() }) {
  if (!conversa || conversa.dados !== dados) conversa = { dados, mensagens: [] };
  const antes = [...conversa.mensagens];
  const mensagens = [...antes, { role: 'user', content: texto }];
  const base = { tom, hoje: `${dataISO(hoje)}, ${hoje.toLocaleDateString('pt-BR', { weekday: 'long' })}`, contexto: contextoFinanceiro(dados, hoje) };
  let novo = null;
  const fs = ferramentas(dados, hoje, (f) => { novo = f; });
  let r = await pedir({ ...base, conversa: mensagens });
  for (let i = 0; i < 3 && r.pedidos?.length; i++) {
    mensagens.push({ role: 'assistant', content: r.texto || '', tool_calls: r.pedidos.map((p) => ({ id: p.id, type: 'function', function: { name: p.nome, arguments: p.args } })) });
    for (const p of r.pedidos) {
      let saida;
      try { saida = Object.hasOwn(fs, p.nome) ? fs[p.nome](JSON.parse(p.args || '{}')) : { erro: 'Ferramenta desconhecida.' }; } catch { saida = { erro: 'Pedido inválido.' }; }
      mensagens.push({ role: 'tool', tool_call_id: p.id, content: JSON.stringify(saida) });
    }
    // com o lançamento na tela para confirmar, não precisa de outra volta
    if (novo) { r = { texto: r.texto }; break; }
    r = await pedir({ ...base, conversa: mensagens });
  }
  const resposta = (r.texto || '').replace(/\*\*/g, '') || (novo ? 'Confere antes de eu salvar:' : '');
  if (!resposta) throw new Error('sem resposta');
  // guarda só as falas: os números velhos das ferramentas não voltam na próxima pergunta
  conversa.mensagens = [...antes, { role: 'user', content: texto }, { role: 'assistant', content: resposta }].slice(-12);
  return { texto: resposta, rascunho: novo };
}
