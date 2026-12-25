// O meio da Carteira: os gastos do mês (por categoria ou pelo ritmo contra o mês
// passado), as faturas em aberto e os parcelamentos. Só lê os dados.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { selo, bancoValido } from '../ui/selo.js';
import { CORES } from '../ui/cores-categorias.js';
import { resumoDoMes, porCategoria, ritmoDoMes } from '../motor/analise.js';
import { faturaDoMes, faturaAtual } from '../motor/cartoes.js';
import { lerDataBR, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';

const centavos = (n) => Math.round(n * 100) / 100;
const seta = () => html`<span class="ini-vidro__seta" aria-hidden="true">${icone('seta', 16)}</span>`;

function porCategoriaDoMes(saidas, total, porVir) {
  const grupos = porCategoria(saidas);
  if (!grupos.length) return '';
  // as três maiores com nome; o resto junto, em cor neutra. Os valores estão na Análise, a um toque
  const resto = grupos.slice(3);
  const fatias = grupos.slice(0, 3).map((g, i) => ({ ...g, cor: CORES[i] }));
  if (resto.length === 1) fatias.push({ ...resto[0], cor: CORES[3] });
  else if (resto.length) fatias.push({ nome: 'Outras', valor: centavos(resto.reduce((t, g) => t + g.valor, 0)), parte: resto.reduce((t, g) => t + g.parte, 0), cor: 'var(--fatia-resto)' });
  return html`<a class="ini-vidro ini-gastos" href="#/analise/mes">
    <span class="ini-vidro__rotulo">Por categoria · mês inteiro</span>${seta()}
    <b class="ini-vidro__total">${valorGrande(total)}</b>
    <span class="ini-fatias" aria-hidden="true">${fatias.map((f) => html`<i style="flex-grow:${f.parte.toFixed(4)};--cor:${f.cor}"></i>`)}</span>
    <span class="ini-legenda">${fatias.map((f) => html`<span style="--cor:${f.cor}"><i aria-hidden="true"></i><span>${f.nome}</span></span>`)}</span>
    ${porVir > 0.005 ? html`<small class="ini-gastos__pe">${valor(porVir)} ainda a vencer</small>` : ''}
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
    <span class="ini-vidro__rotulo">Ritmo · até hoje</span>${seta()}
    <b class="ini-vidro__total ini-vidro__total--p">${valorGrande(r.gasto)}</b>
    ${seloRitmo(r)}
    ${graficoRitmo(r, hoje)}
  </a>`;
}

/** A fatura que pede atenção: a anterior ainda não paga, senão a que está aberta. */
function faturaEmFoco(dados, cartao, hoje) {
  const ref = faturaAtual(cartao, hoje);
  const ant = new Date(ref.ano, ref.mes - 1, 1);
  const anterior = faturaDoMes(dados.lancamentos, cartao, ant.getFullYear(), ant.getMonth(), hoje);
  return anterior.aberto > 0 ? anterior : faturaDoMes(dados.lancamentos, cartao, ref.ano, ref.mes, hoje);
}

function linhaDaFatura(dados, c, f) {
  const conta = dados.contas.find((x) => x.id === c.contaId);
  const atrasada = f.situacao === 'atrasada';
  return html`<li><button type="button" class="ini-fatura" data-cartao="${c.id}">
    ${selo(conta ? bancoValido(conta) : 'outros')}
    <span class="ini-fatura__texto"><b>${c.apelido || `•••• ${c.final}`}</b><small class="${atrasada ? 'sai' : ''}">${atrasada ? 'Atrasada, venceu' : 'Vence'} ${f.vencimento.getDate()} ${nomeMesCurto(f.vencimento.getMonth())}</small></span>
    <b class="ini-fatura__valor">${valor(f.aberto)}</b>
  </button></li>`;
}

/** Compras parceladas ainda em aberto, da próxima parcela em diante. */
export function parcelasEmAberto(dados) {
  return dados.lancamentos
    .filter((l) => l.totalParcelas > 1 && !l.pago && !l.isRecorrente && l.natureza !== 'Receita' && l.tipo !== 'Receita')
    .sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
}

function linhaDeParcelas(abertas) {
  const total = centavos(abertas.reduce((s, l) => s + paraNumero(l.valor), 0));
  return html`<li><button type="button" class="ini-fatura" data-parcelas>
    <span class="selo selo--icone">${icone('repetir', 18)}</span>
    <span class="ini-fatura__texto"><b>Parcelamentos</b><small>${abertas.length} ${abertas.length === 1 ? 'parcela' : 'parcelas'} a pagar</small></span>
    <b class="ini-fatura__valor">${valor(total)}</b>
  </button></li>`;
}

const VISOES = [['onde', 'Categorias'], ['ritmo', 'Ritmo']];
let visao = 'onde';

/** Troca o que o cartão de gastos mostra, sem redesenhar o resto da tela. */
export function verGastos(raiz, qual) {
  visao = qual;
  const secao = raiz.querySelector('[data-visao-atual]');
  secao.dataset.visaoAtual = qual;
  secao.querySelectorAll('[data-visao]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.visao === qual)));
}

/** Os gastos do mês num lugar só: onde foram ou o ritmo contra o mês passado. No computador cabem os dois. */
export function blocoGastos(dados, hoje) {
  const mes = resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje);
  const r = ritmoDoMes(dados, hoje);
  const onde = porCategoriaDoMes(mes.saidas, mes.gasto, r.porVir.valor);
  const cartaoRitmo = ritmo(r, hoje);
  if (!onde && !cartaoRitmo) return '';
  const atual = !onde ? 'ritmo' : !cartaoRitmo ? 'onde' : visao;
  return html`
  <section class="ini-secao" data-visao-atual="${atual}">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Gastos</h2>
      ${onde && cartaoRitmo ? html`<div class="ini-visoes" role="group" aria-label="Ver gastos por">${VISOES.map(([id, nome]) => html`<button type="button" data-visao="${id}" aria-pressed="${String(id === atual)}">${nome}</button>`)}</div>` : ''}</header>
    <div class="ini-resumo">${onde}${cartaoRitmo}</div>
  </section>`;
}

/** Só as faturas com algo a pagar: cartão zerado não ocupa lugar aqui. */
export function blocoCartoes(dados, hoje) {
  const faturas = (dados.cartoes || []).filter((c) => c.tipo === 'credito' && dados.contas.some((x) => x.id === c.contaId))
    .map((c) => [c, faturaEmFoco(dados, c, hoje)]).filter(([, f]) => f.aberto > 0.005);
  const parcelas = parcelasEmAberto(dados);
  if (!faturas.length && !parcelas.length) return '';
  return html`
  <section class="ini-secao">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>${faturas.length ? 'Cartões' : 'Parcelas'}</h2></header>
    <ul class="ini-faturas">${faturas.map(([c, f]) => linhaDaFatura(dados, c, f))}${parcelas.length ? linhaDeParcelas(parcelas) : ''}</ul>
  </section>`;
}
