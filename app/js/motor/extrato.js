// Extrato do mês do Norte, separado do jeito que o Mauro pediu (dez/2026):
// saídas e entradas não se misturam, e cada lado tem duas listas, o que falta
// ("A pagar" / "A receber") e o que já foi ("Já pago" / "Já recebido").
// O que falta vem do vencimento mais próximo para o mais distante (atrasados
// primeiro); o que já foi vem do mais recente para o mais antigo. Nada some
// para o fim da lista quando é pago: muda de lista, com a marca de pago.
// Sem DOM e sem alterar os dados.

import { lancamentosDoMes } from './mes.js';
import { estaPagoNoMes, ehReceita } from './saldos.js';
import { lerDataBR } from './datas.js';
import { paraNumero } from './dinheiro.js';

const UM_DIA = 86400000;
const transfPropria = (l) => !!l.isTransferencia && !l.isTerceiro;
const inicioDoDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Dias entre hoje e a data (negativo = já passou). */
export const diasAte = (data, hoje) => Math.round((inicioDoDia(data) - inicioDoDia(hoje)) / UM_DIA);

/** Item como o extrato mostra (cópia com campos de tela). */
export function item(l, ano, mes, hoje) {
  const data = lerDataBR(l.vencimento || l.dataLancamento);
  const pago = estaPagoNoMes(l, ano, mes) || !!l.isAjuste;
  const dias = data ? diasAte(data, hoje) : null;
  return {
    ...l,
    _data: data,
    _pago: pago,
    _receita: ehReceita(l),
    _valor: paraNumero(l.valor),
    _dias: pago ? null : dias,
    _atrasado: !pago && dias !== null && dias < 0,
    _transferencia: transfPropria(l),
  };
}

const porData = (dir) => (a, b) => dir * ((a._data || 0) - (b._data || 0)) || String(a.descricao || '').localeCompare(String(b.descricao || ''), 'pt-BR');
const soma = (lista) => lista.filter((l) => !l.isAjuste && !l._transferencia).reduce((s, l) => s + l._valor, 0);

/** Entrada calculada pelo simulador, ainda sem lançamento, como item do extrato. */
const itemCalculado = (r, hoje) => ({
  id: `trabalho-${r.tipo}`, descricao: r.nome, _calculado: true, _tipo: r.tipo, _data: r.data, _pago: r.recebido, _receita: true,
  _valor: r.valor, _dias: r.recebido ? null : diasAte(r.data, hoje), _atrasado: false, _editado: r.editado,
});

/**
 * Extrato do mês (`mes` 0–11): { saidas, entradas, totais }. `previstas` são as
 * entradas do simulador que ainda não têm lançamento (motor/recebimentos.js).
 * saidas = { pendentes, feitos }, entradas = { pendentes, feitos }.
 * Transferências entre as próprias contas aparecem (com a marca), mas ficam
 * fora dos totais, como no resumo do app.
 */
export function extratoDoMes(lancamentos, ano, mes, hoje = new Date(), previstas = []) {
  const itens = lancamentosDoMes(lancamentos, ano, mes)
    .filter((l) => !l.ocultoExtrato)
    .map((l) => item(l, ano, mes, hoje))
    .concat(previstas.map((r) => itemCalculado(r, hoje)));
  const lado = (receita) => {
    const doLado = itens.filter((l) => l._receita === receita);
    return {
      pendentes: doLado.filter((l) => !l._pago).sort(porData(1)),
      feitos: doLado.filter((l) => l._pago).sort(porData(-1)),
    };
  };
  const saidas = lado(false);
  const entradas = lado(true);
  const totais = {
    aPagar: soma(saidas.pendentes),
    pago: soma(saidas.feitos),
    aReceber: soma(entradas.pendentes),
    recebido: soma(entradas.feitos),
    atrasado: soma(saidas.pendentes.filter((l) => l._atrasado)),
  };
  totais.saidas = totais.aPagar + totais.pago;
  totais.entradas = totais.aReceber + totais.recebido;
  totais.saldo = totais.entradas - totais.saidas;
  return { saidas, entradas, totais };
}

/** Frase curta do prazo de um item pendente: "Vence hoje", "Vence em 3 dias", "Atrasado há 2 dias". */
export function prazo(dias, receita = false) {
  if (dias === null || dias === undefined) return '';
  const verbo = receita ? 'Entra' : 'Vence';
  if (dias === 0) return `${verbo} hoje`;
  if (dias === 1) return `${verbo} amanhã`;
  if (dias > 1) return `${verbo} em ${dias} dias`;
  const n = -dias;
  return `Atrasado há ${n} ${n === 1 ? 'dia' : 'dias'}`;
}
