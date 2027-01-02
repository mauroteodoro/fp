// O calendário do Vard: o que entrou e saiu (e o que ainda vai) em cada dia do
// mês, e o resumo dos doze meses do ano. Usa a mesma separação do Extrato,
// então os totais das duas telas sempre batem. Sem DOM e sem alterar os dados.

import { extratoDoMes } from './extrato.js';
import { juntarPartes } from './dividir.js';
import { previstasDoMes } from './recebimentos.js';
import { diasNoMes } from './datas.js';
import { situacaoDoEvento, dataDoEvento } from './eventos.js';

const extratoDe = (dados, ano, mes, hoje) => extratoDoMes(dados.lancamentos, ano, mes, hoje, previstasDoMes(dados, ano, mes));
const vazio = () => ({ entrou: 0, vaiEntrar: 0, saiu: 0, vaiSair: 0, atrasado: false, itens: [], eventos: [], reservado: 0 });

/** `mes` 0–11. { dias: [1..n] → { entrou, vaiEntrar, saiu, vaiSair, atrasado, itens, eventos, reservado }, totais }.
 *  Evento não entra em `totais`: a sobra do mês é a do Extrato, só com o que foi lançado. */
export function agendaDoMes(dados, ano, mes, hoje = new Date()) {
  const ex = extratoDe(dados, ano, mes, hoje);
  const total = diasNoMes(ano, mes);
  const dias = [null, ...Array.from({ length: total }, vazio)];
  const por = (lista, campo) => {
    for (const l of juntarPartes(lista)) {
      const dia = dias[Math.min(total, l._data?.getDate() || 1)];
      dia.itens.push(l);
      // transferência entre as próprias contas e ajuste de saldo não são gasto nem renda
      if (!l._transferencia && !l.isAjuste) dia[campo] += l._valor;
      if (l._atrasado && !l._receita) dia.atrasado = true;
    }
  };
  por(ex.entradas.feitos, 'entrou');
  por(ex.entradas.pendentes, 'vaiEntrar');
  por(ex.saidas.feitos, 'saiu');
  por(ex.saidas.pendentes, 'vaiSair');
  let reservado = 0;
  for (const e of dados.eventos || []) {
    const d = dataDoEvento(e);
    if (!d || d.getFullYear() !== ano || d.getMonth() !== mes) continue;
    const s = situacaoDoEvento(dados, e, hoje);
    dias[d.getDate()].eventos.push(s);
    dias[d.getDate()].reservado += s.reserva;
    reservado += s.reserva;
  }
  return { dias, totais: ex.totais, reservado };
}

/** Totais de cada mês do ano (os mesmos do Extrato). */
export const agendaDoAno = (dados, ano, hoje = new Date()) =>
  Array.from({ length: 12 }, (_, mes) => ({ mes, ...extratoDe(dados, ano, mes, hoje).totais }));
