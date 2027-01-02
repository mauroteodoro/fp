// "Fique de olho" e "Gastos recentes", na Carteira: o que vem por aí num carrossel (as
// faturas com o cartão de verdade na capa, as contas com o logo de quem cobra) e as
// últimas compras. Desenho inspirado no app da PlayStation (aprovado em 01/jan/2027).
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { cartaoVisual, fundoDoCartao } from '../ui/cartao-visual.js';
import { logoDoLancamento, fundoDaMarca } from '../ui/logo-marca.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { faturaDoMes, faturaAtual, contaDoCartao } from '../motor/cartoes.js';
import { aVencer, quandoVence } from '../motor/vencimentos.js';
import { extratoDoMes } from '../motor/extrato.js';
import { docsDaDivisao, inteiro } from '../motor/dividir.js';
import { lerDataBR, nomeMesCurto } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { parcelasEmAberto } from './painel-resumo.js';
import { avisosIgnorados } from './vencendo.js';

const centavos = (n) => Math.round(n * 100) / 100;
const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const diasAte = (d, hoje) => Math.round((dia(d) - dia(hoje)) / 864e5);
const Maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Até quantos dias à frente uma conta aparece aqui. */
const ADIANTE = 15;
const ADIANTE_FATURA = 15;

/** A fatura que pede atenção: a anterior ainda não paga, senão a que está aberta. */
function faturaEmFoco(dados, cartao, hoje) {
  const ref = faturaAtual(cartao, hoje);
  const ant = new Date(ref.ano, ref.mes - 1, 1);
  const anterior = faturaDoMes(dados.lancamentos, cartao, ant.getFullYear(), ant.getMonth(), hoje);
  return anterior.aberto > 0 ? anterior : faturaDoMes(dados.lancamentos, cartao, ref.ano, ref.mes, hoje);
}

/** Um aviso: a capa com duas etiquetas e a frase embaixo. */
const aviso = ({ toque, fundo = '', capa, quando, atrasado, nome, quanto }) => html`<li><button type="button" class="olho" ${toque}>
    <span class="olho__capa ${fundo ? '' : 'olho__capa--lisa'}" ${fundo ? html`style="background:${fundo}"` : ''}>${capa}${quando ? html`<span class="olho__etq ${atrasado ? 'olho__etq--atraso' : ''}">${quando}</span>` : ''}</span>
    <span class="olho__pe"><span class="olho__nome">${nome}</span><b>${valor(quanto)}</b></span></button></li>`;

export function blocoOlho(dados, livre, hoje) {
  const categorias = listaDeCategorias(dados);
  const faturas = (dados.cartoes || []).filter((c) => c.tipo === 'credito' && dados.contas.some((x) => x.id === c.contaId))
    .map((c) => ({ c, f: faturaEmFoco(dados, c, hoje) })).filter(({ f }) => f.aberto > 0.005)
    .map(({ c, f }) => ({ data: f.vencimento, valor: f.aberto, c }));
  const contas = aVencer(dados, hoje, { antes: ADIANTE, ignorados: avisosIgnorados() }).filter((a) => !a.cartaoId);
  const todos = [...faturas, ...contas].sort((a, b) => a.data - b.data);
  const parcelas = parcelasEmAberto(dados);
  if (!todos.length && !parcelas.length) return '';
  const avisos = todos.map((x) => {
    const dias = diasAte(x.data, hoje), atrasado = dias < 0;
    const quando = atrasado ? Maiuscula(quandoVence(dias)) : dias === 0 ? 'Hoje' : dias === 1 ? 'Amanhã' : `Vence em ${dias} dias`;
    // a conta atrasada vem antes de tudo; depois, a fatura dos próximos 15 dias passa na frente das contas
    const lugar = atrasado ? dias - 1000 : x.c && dias <= ADIANTE_FATURA ? dias - ADIANTE_FATURA - 1 : dias;
    if (x.c) {
      const conta = contaDoCartao(dados, x.c);
      return { lugar, peca: aviso({
        toque: html`data-cartao="${x.c.id}"`, fundo: fundoDoCartao(x.c, conta), capa: cartaoVisual(x.c, conta, { classe: 'cc--parado olho__cartao' }),
        quando, atrasado, nome: `Fatura ${x.c.apelido || conta?.nome || ''}`.trim(), quanto: x.valor,
      }) };
    }
    const l = dados.lancamentos.find((y) => String(y.id) === String(x.id)) || {};
    const logo = logoDoLancamento(l, dados, categorias);
    return { lugar, peca: aviso({
      toque: html`data-aviso-de="${x.id}" data-mes-de="${x.data.getFullYear() * 12 + x.data.getMonth()}"`, fundo: fundoDaMarca(l), capa: html`<span class="capa capa--g">${logo}</span>`,
      quando, atrasado, nome: x.nome, quanto: x.valor,
    }) };
  });
  const itens = avisos.sort((a, b) => a.lugar - b.lugar).map((a) => a.peca);
  if (parcelas.length) {
    itens.push(aviso({
      toque: html`data-parcelas`, capa: html`<span class="capa capa--g"><span class="logo-item logo-item--sem"><span class="logo-item__reserva">${icone('repetir', 30)}</span></span></span>`,
      quando: `${parcelas.length} a pagar`, nome: 'Parcelas', quanto: centavos(parcelas.reduce((s, l) => s + paraNumero(l.valor), 0)),
    }));
  }
  return html`
  <section class="ini-secao ini-olho">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Fique de olho</h2></header>
    <ul class="olho-fila" ${itens.length === 1 ? html`data-um` : ''}>${itens}</ul>
  </section>`;
}

/** O lançamento no mês `k` (ano x 12 + mês), pronto para a janela de detalhe. */
export function itemNoMes(dados, id, k, hoje = new Date()) {
  const { saidas, entradas } = extratoDoMes(dados.lancamentos, Math.floor(k / 12), k % 12, hoje, []);
  return [...saidas.pendentes, ...saidas.feitos, ...entradas.pendentes, ...entradas.feitos].find((l) => String(l.id) === String(id));
}

const quandoFoi = (d, hoje) => {
  const n = -diasAte(d, hoje);
  return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : `${d.getDate()} ${nomeMesCurto(d.getMonth())}`;
};

/** As últimas compras, das mais novas para as mais antigas (o mês atual e o passado). */
export function blocoRecentes(dados, hoje, quantas = 3) {
  const fim = dia(hoje);
  const mes = (d) => { const m = new Date(hoje.getFullYear(), hoje.getMonth() + d, 1); return extratoDoMes(dados.lancamentos, m.getFullYear(), m.getMonth(), hoje, []).saidas; };
  const vistos = new Set();
  const lista = [0, 1, -1].flatMap((d) => { const s = mes(d); return [...s.feitos, ...s.pendentes]; })
    // no cartão, o dia que conta é o da compra; conta a pagar ainda não é gasto
    // paga de mais de um jeito: uma linha só, com a compra inteira
    .map((l) => (l.divisaoId ? { ...l, _valor: paraNumero(inteiro(docsDaDivisao(l, dados.lancamentos)).valor) } : l))
    .map((l) => ({ l, d: l.forma === 'credito' ? lerDataBR(l.dataLancamento || '') : l._pago ? l._data : null }))
    .filter(({ l, d }) => d && dia(d) <= fim && !l._transferencia && !l.isTransferencia && !l.isAjuste && !vistos.has(l.divisaoId || l.id) && vistos.add(l.divisaoId || l.id))
    .sort((a, b) => b.d - a.d).slice(0, quantas);
  if (!lista.length) return '';
  const categorias = listaDeCategorias(dados);
  return html`
  <section class="ini-secao ini-recentes">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Gastos recentes</h2></header>
    <ul class="recentes">${lista.map(({ l, d }) => {
      return html`<li><button type="button" class="recente" data-aviso-de="${l.id}" data-mes-de="${l._data.getFullYear() * 12 + l._data.getMonth()}"><span class="capa">${logoDoLancamento(l, dados, categorias)}</span>
          <span class="recente__nome">${l.descricao || 'Sem descrição'}<small>${quandoFoi(d, hoje)}</small></span><b>${valor(Math.abs(l._valor))}</b></button></li>`;
    })}</ul>
  </section>`;
}

