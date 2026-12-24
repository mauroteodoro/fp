// Por que o que sobra no mês não é igual ao que há nas contas hoje (pedido do
// Mauro, 24/dez/2026). A sobra do mês é só o que entra menos o que sai nele, pago
// ou não; o saldo das contas é tudo o que já aconteceu, de qualquer mês. Aqui a
// diferença é aberta em partes que sempre fecham no centavo. Sem DOM.
import { paraNumero, arredondar } from './dinheiro.js';
import { extratoDoMes } from './extrato.js';
import { lancamentosDoMes } from './mes.js';
import { previstasDoMes } from './recebimentos.js';
import { saldosDeHoje } from './projecao.js';
import { valorEfetivado, ehReceita, estaPagoNoMes, CONTA_PADRAO } from './saldos.js';

/**
 * Da sobra do mês de `hoje` até o saldo das contas:
 * sobra − aReceber + aPagar + deFora = total.
 * `deFora` é o dinheiro que não é deste mês, e `partes` diz do que ele é feito
 * (só o que não é zero): saldo inicial das contas, outros meses, ajustes de
 * saldo, o que foi marcado como "já está no saldo" (sai, para não contar duas
 * vezes) e o resto.
 */
export function daSobraAoSaldo(dados, hoje = new Date()) {
  const ano = hoje.getFullYear(), mes = hoje.getMonth();
  const { contas = [], lancamentos = [] } = dados;
  const { total } = saldosDeHoje(contas, lancamentos);
  const previstas = previstasDoMes(dados, ano, mes);
  const { totais: t } = extratoDoMes(lancamentos, ano, mes, hoje, previstas);
  const existe = new Set(contas.map((c) => c.id));
  const naConta = lancamentos.filter((l) => existe.has(l.contaId || CONTA_PADRAO));
  const soma = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
  const noMes = lancamentosDoMes(naConta, ano, mes).filter((l) => estaPagoNoMes(l, ano, mes));
  const comSinal = (l) => (ehReceita(l) ? 1 : -1) * paraNumero(l.valor);

  const inicial = arredondar(soma(contas, (c) => paraNumero(c.saldoInicial)));
  const outrosMeses = arredondar(soma(naConta, valorEfetivado) - soma(noMes, comSinal));
  const ajustes = arredondar(soma(noMes.filter((l) => l.isAjuste), comSinal));
  const marcados = arredondar(-soma(previstas.filter((r) => r.recebido), (r) => r.valor));
  const sobra = arredondar(t.saldo), aReceber = arredondar(t.aReceber), aPagar = arredondar(t.aPagar);
  const deFora = arredondar(total - (sobra - aReceber + aPagar));
  const resto = arredondar(deFora - inicial - outrosMeses - ajustes - marcados);
  const partes = Object.entries({ inicial, outrosMeses, ajustes, marcados, resto })
    .filter(([, v]) => Math.abs(v) > 0.005).map(([tipo, valor]) => ({ tipo, valor }));
  return { ano, mes, total, sobra, aReceber, aPagar, deFora, partes, diferenca: arredondar(total - sobra) };
}
