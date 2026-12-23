// Os cartões do meio do Painel: gastos por categoria, gastos até hoje, a fatura
// de cada cartão de crédito e o que ainda falta de parcelamentos. Só lê os dados.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { selo, bancoValido } from '../ui/selo.js';
import { resumoDoMes, porCategoria } from '../motor/analise.js';
import { faturaDoMes, faturaAtual } from '../motor/cartoes.js';
import { lerDataBR, nomeMes } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';

const centavos = (n) => Math.round(n * 100) / 100;
const seta = () => html`<span class="ini-vidro__seta" aria-hidden="true">${icone('seta', 16)}</span>`;

function porCategoriaDoMes(saidas, total) {
  const grupos = porCategoria(saidas);
  if (!grupos.length) return '';
  const fatias = grupos.slice(0, 3).map((g) => g.parte);
  if (grupos.length > 3) fatias.push(grupos.slice(3).reduce((s, g) => s + g.parte, 0));
  return html`<a class="ini-vidro ini-gastos" href="#/analise">
    <span class="ini-vidro__rotulo">Gastos por categoria · este mês</span>${seta()}
    <b class="ini-vidro__total">${valorGrande(total)}</b>
    <span class="ini-fatias" aria-hidden="true">${fatias.map((p, i) => html`<i class="ini-fatias__${i}" style="flex-grow:${p.toFixed(4)}"></i>`)}</span>
    <small class="ini-gastos__quantas">${grupos.length} ${grupos.length === 1 ? 'categoria' : 'categorias'}</small>
  </a>`;
}

/** A linha do que já saiu no mês, somando dia a dia até hoje. */
function ateHoje(saidas, hoje) {
  const dias = Array.from({ length: hoje.getDate() }, () => 0);
  for (const l of saidas) {
    const d = lerDataBR(l.vencimento || '');
    const dia = d ? d.getDate() : 1;
    if (dia <= dias.length) dias[dia - 1] += l._valor;
  }
  let soma = 0;
  const acumulado = [0, ...dias.map((v) => (soma += v))];
  const total = centavos(soma);
  if (total <= 0) return '';
  const x = (i) => (i / (acumulado.length - 1)) * 300;
  const y = (v) => 86 - (v / total) * 76;
  const linha = acumulado.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return html`<a class="ini-vidro ini-linha-mes" href="#/analise">
    <span class="ini-vidro__rotulo">Gastos até hoje</span>${seta()}
    <b class="ini-vidro__total ini-vidro__total--p">${valorGrande(total)}</b>
    <span class="ini-grafico" aria-hidden="true">
      <svg viewBox="0 0 300 90" preserveAspectRatio="none"><defs><linearGradient id="ini-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
        <path d="${linha}L300 90L0 90Z" fill="url(#ini-area)"/><path d="${linha}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>
      <i class="ini-grafico__ponto" style="top:${((y(total) / 90) * 100).toFixed(1)}%"></i>
    </span>
  </a>`;
}

const SITUACAO = { fechada: 'Fatura fechada', atrasada: 'Fatura atrasada' };

/** A fatura que pede atenção: a anterior ainda não paga, senão a que está aberta. */
function faturaEmFoco(dados, cartao, hoje) {
  const ref = faturaAtual(cartao, hoje);
  const ant = new Date(ref.ano, ref.mes - 1, 1);
  const anterior = faturaDoMes(dados.lancamentos, cartao, ant.getFullYear(), ant.getMonth(), hoje);
  return anterior.aberto > 0 ? anterior : faturaDoMes(dados.lancamentos, cartao, ref.ano, ref.mes, hoje);
}

function cartaoDaFatura(dados, c, hoje) {
  const conta = dados.contas.find((x) => x.id === c.contaId);
  const f = faturaEmFoco(dados, c, hoje);
  return html`<button type="button" class="ini-vidro ini-fatura" data-cartao="${c.id}">
    <span class="ini-fatura__topo">${selo(conta ? bancoValido(conta) : 'outros')}<b>•••• ${c.final}</b></span>${seta()}
    <span class="ini-vidro__rotulo">${SITUACAO[f.situacao] || 'Fatura atual'}</span>
    <b class="ini-fatura__valor">${valor(f.aberto)}</b>
    <small>Vence ${f.vencimento.getDate()} de ${nomeMes(f.vencimento.getMonth())}</small>
  </button>`;
}

/** Compras parceladas ainda em aberto, da próxima parcela em diante. */
export function parcelasEmAberto(dados) {
  return dados.lancamentos
    .filter((l) => l.totalParcelas > 1 && !l.pago && !l.isRecorrente && l.natureza !== 'Receita' && l.tipo !== 'Receita')
    .sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
}

function cartaoDeParcelas(abertas) {
  const total = centavos(abertas.reduce((s, l) => s + paraNumero(l.valor), 0));
  return html`<button type="button" class="ini-vidro ini-fatura" data-parcelas>
    <span class="ini-fatura__topo"><span class="selo selo--icone">${icone('repetir', 18)}</span></span>${seta()}
    <span class="ini-vidro__rotulo">Parcelamentos</span>
    <b class="ini-fatura__valor">${valor(total)}</b>
    <small>${abertas.length} ${abertas.length === 1 ? 'parcela' : 'parcelas'} a pagar</small>
  </button>`;
}

export function blocoResumo(dados, hoje) {
  const mes = resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje);
  const creditos = (dados.cartoes || []).filter((c) => c.tipo === 'credito' && dados.contas.some((x) => x.id === c.contaId));
  const parcelas = parcelasEmAberto(dados);
  const tiles = [...creditos.map((c) => cartaoDaFatura(dados, c, hoje)), ...(parcelas.length ? [cartaoDeParcelas(parcelas)] : [])];
  if (!mes.saidas.length && !tiles.length) return '';
  return html`<div class="ini-resumo">
    ${porCategoriaDoMes(mes.saidas, mes.gasto)}
    ${ateHoje(mes.saidas, hoje)}
    ${tiles.length ? html`<div class="ini-faturas">${tiles}</div>` : ''}
  </div>`;
}
