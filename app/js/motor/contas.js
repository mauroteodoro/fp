// Contas: criar, editar, apagar, reordenar e reajustar saldo, como funções
// puras no MESMO formato do app atual. Portado de js/features/contas.js
// (salvarEdicaoConta, apagarContaAtual, finalizarDrag) e de
// js/features/ajuste-saldo.js (btnSalvarAjuste, alvo "Conta|id").
import { BANCOS } from '../dados/bancos.js';
import { carimboAgora } from './acoes.js';

const dois = (n) => String(n).padStart(2, '0');

/** A conta é um cofrinho (dinheiro guardado dentro de um banco)? Campo novo, que o app antigo ignora. */
export const ehCofrinho = (c) => !!c?.cofrinho;

/**
 * Nova conta (sem `id`) ou edição (com `id`). Devolve { erro } ou { doc }.
 * `cofrinho: true` marca a conta como cofrinho do banco; cofrinho precisa de
 * nome (um banco pode ter vários). Na edição, `saldoInicial` ou `cofrinho`
 * indefinidos mantêm o que estava. O app antigo vê o cofrinho como mais uma
 * conta do banco, com o nome dele.
 */
export function salvarConta({ id, nome, banco, saldoInicial, cofrinho, tipo }, contas, { agora = Date.now() } = {}) {
  if (tipo) cofrinho = tipo === 'cofrinho';
  const bancoId = banco || 'carteira';
  const nomeLimpo = (nome || '').trim();
  if (cofrinho && !nomeLimpo) return { erro: 'Dê um nome ao cofrinho (o mesmo que aparece no banco).' };
  const nomeFinal = nomeLimpo || BANCOS[bancoId]?.nome || 'Conta';
  const saldo = Number.isNaN(Number(saldoInicial)) ? 0 : Number(saldoInicial) || 0;
  const marcar = (doc) => {
    if (cofrinho) doc.cofrinho = true; else delete doc.cofrinho;
    if (tipo === 'poupanca' || tipo === 'corrente') doc.tipo = tipo; else if (tipo) delete doc.tipo;
    return doc;
  };
  if (id) {
    const orig = contas.find((c) => c.id === id);
    if (!orig) return { erro: 'Esta conta não existe mais.' };
    const doc = { ...structuredClone(orig), nome: nomeFinal, banco: bancoId };
    if (saldoInicial !== undefined) doc.saldoInicial = saldo;
    if (cofrinho !== undefined || tipo) marcar(doc);
    return { doc };
  }
  let maxOrdem = -1;
  contas.forEach((c) => { if ((c.ordem ?? -1) > maxOrdem) maxOrdem = c.ordem; });
  return { doc: marcar({ id: `conta_${agora}`, nome: nomeFinal, saldoInicial: saldo, banco: bancoId, ordem: maxOrdem + 1 }) };
}

/** Tipo da conta: 'cofrinho', 'poupanca' ou 'corrente' (padrão). Campo `tipo` novo, que o app antigo ignora. */
export const tipoDaConta = (c) => (ehCofrinho(c) ? 'cofrinho' : c?.tipo === 'poupanca' ? 'poupanca' : 'corrente');
export const TIPOS_CONTA = { corrente: 'Conta corrente', poupanca: 'Poupança', cofrinho: 'Cofrinho' };

/** Banco da conta, como o app atual decide (sem banco: Carteira Física para a padrão, "outros" para o resto). */
export const bancoDaConta = (c) => c.banco || (c.id === 'c_padrao' ? 'carteira' : 'outros');

/**
 * Contas agrupadas por banco, na ordem das contas: em cada banco, primeiro as
 * contas comuns e depois os cofrinhos. `saldos` é um Map id → saldo.
 * Devolve [{ banco, contas, cofrinhos, total, livre, guardado }].
 */
export function contasPorBanco(contas, saldos) {
  const grupos = new Map();
  for (const c of contas) {
    const b = bancoDaConta(c);
    if (!grupos.has(b)) grupos.set(b, { banco: b, contas: [], cofrinhos: [], total: 0, livre: 0, guardado: 0 });
    const g = grupos.get(b);
    const saldo = saldos.get(c.id) ?? 0;
    const item = { ...c, saldo };
    if (ehCofrinho(c)) { g.cofrinhos.push(item); g.guardado += saldo; } else { g.contas.push(item); g.livre += saldo; }
    g.total += saldo;
  }
  const r = (n) => Math.round(n * 100) / 100;
  return [...grupos.values()].map((g) => ({ ...g, total: r(g.total), livre: r(g.livre), guardado: r(g.guardado) }));
}

/** Os bancos na ordem da tela: do maior saldo para o menor, com os zerados no fim; ou na que a pessoa arrumou (`minha`, lista de bancos). */
export function ordenarBancos(grupos, minha) {
  const zerado = (g) => Math.abs(g.total) < 0.005;
  const sozinha = [...grupos].sort((a, b) => zerado(a) - zerado(b) || b.total - a.total);
  if (!minha?.length) return sozinha;
  const lugar = (g) => { const i = minha.indexOf(g.banco); return i < 0 ? Infinity : i; };
  return sozinha.sort((a, b) => (lugar(a) === lugar(b) ? 0 : lugar(a) - lugar(b)));
}

/** Apagar conta: os lançamentos dela continuam existindo. Precisa sobrar pelo menos uma. */
export function podeApagarConta(contas) {
  return contas.length > 1 ? null : 'Você precisa ter pelo menos uma conta.';
}

/** Nova ordem: grava `ordem` = posição em todas, como o app atual. */
export function reordenarContas(contasNaNovaOrdem) {
  return contasNaNovaOrdem.map((c, i) => ({ ...structuredClone(c), ordem: i }));
}

/**
 * Reajuste do saldo de uma conta: cria um lançamento de ajuste com a
 * diferença (nasce pago). `oculto` esconde do extrato. Devolve o doc ou null
 * se o saldo já é esse.
 */
export function ajusteDeConta({ contaId, saldoAtual, novoSaldo, descricao, oculto = true, ano, mes, hoje = new Date(), idBase = Date.now(), carimbo = carimboAgora() }) {
  const diferenca = novoSaldo - saldoAtual;
  if (Math.abs(diferenca) <= 0.001) return null;
  const receita = diferenca > 0;
  const valorAbsoluto = Math.abs(diferenca);
  const dia = Math.min(hoje.getDate(), new Date(ano, mes + 1, 0).getDate());
  const data = `${dois(dia)}/${dois(mes + 1)}/${ano}`;
  const desc = (descricao || '').trim() || 'Ajuste Manual da Conta';
  return {
    id: idBase, transacaoId: idBase, dataLancamento: data, descricaoOriginal: desc, descricao: desc,
    categoria: 'Ajuste', subcategoria: 'Ajuste Manual', valorCompraOriginal: valorAbsoluto, valor: valorAbsoluto.toFixed(2),
    tipo: receita ? 'Receita' : 'Despesa', origem: 'Caixa', alvoAjuste: `Conta|${contaId}`,
    vencimentoOriginal: data, vencimento: data, observacao: 'Lançamento gerado via Reajuste de Saldo', pago: true,
    dataPagamento: carimbo, dataEfetivacao: data, anexo: null, isAjuste: true, ocultoExtrato: !!oculto, contaId,
  };
}
