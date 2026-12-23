// O calendário do Vard: o que entrou e saiu (e o que ainda vai) em cada dia do
// mês, e o resumo dos doze meses do ano. Usa a mesma separação do Extrato,
// então os totais das duas telas sempre batem. Sem DOM e sem alterar os dados.

import { extratoDoMes } from './extrato.js';
import { previstasDoMes } from './recebimentos.js';
import { diasNoMes } from './datas.js';

const extratoDe = (dados, ano, mes, hoje) => extratoDoMes(dados.lancamentos, ano, mes, hoje, previstasDoMes(dados, ano, mes));
const vazio = () => ({ entrou: 0, vaiEntrar: 0, saiu: 0, vaiSair: 0, atrasado: false, itens: [] });

/** `mes` 0–11. { dias: [1..n] → { entrou, vaiEntrar, saiu, vaiSair, atrasado, itens }, totais }. */
export function agendaDoMes(dados, ano, mes, hoje = new Date()) {
  const ex = extratoDe(dados, ano, mes, hoje);
  const total = diasNoMes(ano, mes);
  const dias = [null, ...Array.from({ length: total }, vazio)];
  const por = (lista, campo) => {
    for (const l of lista) {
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
  return { dias, totais: ex.totais };
}

/** Totais de cada mês do ano (os mesmos do Extrato). */
export const agendaDoAno = (dados, ano, hoje = new Date()) =>
  Array.from({ length: 12 }, (_, mes) => ({ mes, ...extratoDe(dados, ano, mes, hoje).totais }));

/** Valor curto para caber num dia: 950, 1,2k, 15k. */
export function curto(n) {
  const v = Math.abs(n);
  if (v < 999.5) return String(Math.max(1, Math.round(v)));
  if (v < 9950) return `${(Math.round(v / 100) / 10).toLocaleString('pt-BR')}k`;
  if (v < 999500) return `${Math.round(v / 1000)}k`;
  return `${(Math.round(v / 100000) / 10).toLocaleString('pt-BR')}M`;
}
