// Contas: criar, editar, apagar, reordenar e reajustar saldo, como funções
// puras no MESMO formato do app atual. Portado de js/features/contas.js
// (salvarEdicaoConta, apagarContaAtual, finalizarDrag) e de
// js/features/ajuste-saldo.js (btnSalvarAjuste, alvo "Conta|id").
import { BANCOS } from '../dados/bancos.js';
import { carimboAgora } from './acoes.js';

const dois = (n) => String(n).padStart(2, '0');

/** Nova conta (sem `id`) ou edição (com `id`). Devolve { erro } ou { doc }. */
export function salvarConta({ id, nome, banco, saldoInicial }, contas, { agora = Date.now() } = {}) {
  const bancoId = banco || 'carteira';
  const nomeFinal = (nome || '').trim() || BANCOS[bancoId]?.nome || 'Conta';
  const saldo = Number.isNaN(Number(saldoInicial)) ? 0 : Number(saldoInicial) || 0;
  if (id) {
    const orig = contas.find((c) => c.id === id);
    if (!orig) return { erro: 'Esta conta não existe mais.' };
    return { doc: { ...structuredClone(orig), nome: nomeFinal, saldoInicial: saldo, banco: bancoId } };
  }
  let maxOrdem = -1;
  contas.forEach((c) => { if ((c.ordem ?? -1) > maxOrdem) maxOrdem = c.ordem; });
  return { doc: { id: `conta_${agora}`, nome: nomeFinal, saldoInicial: saldo, banco: bancoId, ordem: maxOrdem + 1 } };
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
