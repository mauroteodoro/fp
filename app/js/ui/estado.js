// Estado de navegação compartilhado entre as telas (só em memória).
const hoje = new Date();
export const estado = { ano: hoje.getFullYear(), mes: hoje.getMonth() };

/** Avança ou volta `delta` meses no mês que as telas mostram. */
export function mudarMes(delta) {
  const d = new Date(estado.ano, estado.mes + delta, 1);
  estado.ano = d.getFullYear();
  estado.mes = d.getMonth();
}

export function voltarParaHoje() {
  const d = new Date();
  estado.ano = d.getFullYear();
  estado.mes = d.getMonth();
}

/** Lançamento que Movimentos deve mostrar e abrir ao entrar (vindo do Início). */
export const focoMov = { id: null };

/** Lançamento que o Extrato deve abrir ao entrar (vindo da lupa). */
export const focoExtrato = { id: null, aba: null };

/** Filtros da tela Movimentos (ficam enquanto o app está aberto). */
export const filtrosMov = { busca: '', status: 'todos', conta: '' };

/** Banco que o cadastro de cartão pediu para virar conta: Contas abre o formulário nele. */
export const pedidoDeConta = { banco: null, cartao: null };

/** Aba aberta no Simulador ('mes', 'decimo' ou 'ano'): continua a mesma ao passar de um regime para o outro. */
export const simulador = { aba: 'mes' };
