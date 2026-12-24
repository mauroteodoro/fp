// Os cartões do meio da Carteira: gastos por categoria (onde), o ritmo do mês
// contra o mês passado (quanto mais ou menos), a fatura
// de cada cartão de crédito e o que ainda falta de parcelamentos. Só lê os dados.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { selo, bancoValido } from '../ui/selo.js';
import { CORES } from '../ui/cores-categorias.js';
import { resumoDoMes, porCategoria, ritmoDoMes } from '../motor/analise.js';
import { faturaDoMes, faturaAtual } from '../motor/cartoes.js';
import { lerDataBR, nomeMes } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';

const centavos = (n) => Math.round(n * 100) / 100;
const seta = () => html`<span class="ini-vidro__seta" aria-hidden="true">${icone('seta', 16)}</span>`;

function porCategoriaDoMes(saidas, total, porVir) {
  const grupos = porCategoria(saidas);
  if (!grupos.length) return '';
  // as três maiores com nome; o resto junto, em cor neutra, dizendo quantas são
  const resto = grupos.slice(3);
  const fatias = grupos.slice(0, 3).map((g, i) => ({ ...g, cor: CORES[i] }));
  if (resto.length === 1) fatias.push({ ...resto[0], cor: CORES[3] });
  else if (resto.length) fatias.push({ nome: `Outras ${resto.length}`, valor: centavos(resto.reduce((t, g) => t + g.valor, 0)), parte: resto.reduce((t, g) => t + g.parte, 0), cor: 'var(--fatia-resto)' });
  return html`<a class="ini-vidro ini-gastos" href="#/analise/mes">
    <span class="ini-vidro__rotulo">Gastos por categoria · este mês</span>${seta()}
    <b class="ini-vidro__total">${valorGrande(total)}</b>
    <span class="ini-fatias" aria-hidden="true">${fatias.map((f) => html`<i style="flex-grow:${f.parte.toFixed(4)};--cor:${f.cor}"></i>`)}</span>
    <span class="ini-legenda">${fatias.map((f) => html`<span style="--cor:${f.cor}"><i aria-hidden="true"></i><span>${f.nome}</span>${valor(f.valor)}</span>`)}</span>
    <small class="ini-gastos__pe">${porVir > 0.005 ? html`<span>${valor(porVir)} ainda a vencer</span>` : ''}<span class="ini-gastos__quantas">${grupos.length} ${grupos.length === 1 ? 'categoria' : 'categorias'}</span></small>
  </a>`;
}

/** "R$ 120,00 a menos que em novembro": verde para menos, vermelho para mais. */
export function seloRitmo(r) {
  if (r.antes.gasto < 0.005) return '';
  const dif = centavos(r.gasto - r.antes.gasto);
  if (Math.abs(dif) < 0.005) return html`<span class="ana-selo ini-ritmo__selo">Igual a ${nomeMes(r.antes.mes)}</span>`;
  return html`<span class="ana-selo ini-ritmo__selo ${dif > 0 ? 'ana-selo--mais' : 'ana-selo--menos'}">${icone(dif > 0 ? 'cima' : 'baixo', 14)}<span class="rot">${valor(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'} que em ${nomeMes(r.antes.mes)}</span></span>`;
}

/** Linha cheia: este mês até hoje. Tracejada: o mês passado até o mesmo dia. */
export function graficoRitmo(r, hoje) {
  const teto = Math.max(r.gasto, r.antes.gasto, 0.01);
  const y = (v) => 86 - (v / teto) * 76;
  const linha = (pontos) => pontos.map((v, i) => `${i ? 'L' : 'M'}${((i / (pontos.length - 1)) * 300).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const atual = linha(r.acumulado);
  const compara = r.antes.gasto >= 0.005;
  return html`<span class="ini-grafico" aria-hidden="true">
      <svg viewBox="0 0 300 90" preserveAspectRatio="none"><defs><linearGradient id="ini-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
        <path d="${atual}L300 90L0 90Z" fill="url(#ini-area)"/>
        ${compara ? html`<path class="ini-grafico__antes" d="${linha(r.acumuladoAntes)}" vector-effect="non-scaling-stroke"/>` : ''}
        <path d="${atual}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>
      <i class="ini-grafico__ponto" style="top:${((y(r.gasto) / 90) * 100).toFixed(1)}%"></i>
    </span>
    ${compara ? html`<span class="ini-ritmo__legenda"><span><i></i>${nomeMes(hoje.getMonth())}</span><span><i class="antes"></i>${nomeMes(r.antes.mes)} até o dia ${r.antes.dia}</span></span>` : ''}`;
}

/** Estou gastando mais ou menos que no mês passado? */
function ritmo(r, hoje) {
  if (r.gasto < 0.005 && r.antes.gasto < 0.005) return '';
  return html`<a class="ini-vidro ini-linha-mes" href="#/ritmo">
    <span class="ini-vidro__rotulo">Ritmo do mês · até hoje</span>${seta()}
    <b class="ini-vidro__total ini-vidro__total--p">${valorGrande(r.gasto)}</b>
    ${seloRitmo(r)}
    ${graficoRitmo(r, hoje)}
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
    <span class="ini-vidro__rotulo">${c.apelido ? `${c.apelido} · ` : ''}${SITUACAO[f.situacao] || 'Fatura atual'}</span>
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
  return html`<button type="button" class="ini-vidro ini-fatura ini-fatura--parcelas" data-parcelas>
    <span class="ini-fatura__topo"><span class="selo selo--icone">${icone('repetir', 18)}</span></span>${seta()}
    <span class="ini-vidro__rotulo">Parcelamentos</span>
    <b class="ini-fatura__valor">${valor(total)}</b>
    <small>${abertas.length} ${abertas.length === 1 ? 'parcela' : 'parcelas'} a pagar</small>
  </button>`;
}

export function blocoResumo(dados, hoje) {
  const mes = resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje);
  const r = ritmoDoMes(dados, hoje);
  const creditos = (dados.cartoes || []).filter((c) => c.tipo === 'credito' && dados.contas.some((x) => x.id === c.contaId));
  const parcelas = parcelasEmAberto(dados);
  const tiles = [...creditos.map((c) => cartaoDaFatura(dados, c, hoje)), ...(parcelas.length ? [cartaoDeParcelas(parcelas)] : [])];
  if (!mes.saidas.length && !tiles.length && r.antes.gasto < 0.005) return '';
  return html`<div class="ini-resumo">
    ${porCategoriaDoMes(mes.saidas, mes.gasto, r.porVir.valor)}
    ${ritmo(r, hoje)}
    ${tiles.length ? html`<div class="ini-faturas">${tiles}</div>` : ''}
  </div>`;
}
