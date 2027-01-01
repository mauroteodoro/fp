// O meio da Carteira: os gastos do mês (por categoria ou pelo ritmo contra o mês
// passado). Só lê os dados.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { CORES } from '../ui/cores-categorias.js';
import { listaDeCategorias, iconeDaCategoria } from '../dados/categorias.js';
import { resumoDoMes, porCategoria, ritmoDoMes } from '../motor/analise.js';
import { lerDataBR, nomeMes } from '../motor/datas.js';

const centavos = (n) => Math.round(n * 100) / 100;
const seta = () => html`<span class="ini-vidro__seta" aria-hidden="true">${icone('seta', 16)}</span>`;

/** Os gastos do mês em cartões coloridos: as três maiores categorias e o resto. */
export function blocoCategorias(dados, hoje) {
  const mes = resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje);
  const grupos = porCategoria(mes.saidas), categorias = listaDeCategorias(dados);
  if (!grupos.length) return '';
  const quantas = grupos.length > 4 ? 3 : 4, resto = grupos.slice(quantas);
  const pecas = grupos.slice(0, quantas).map((g, i) => ({ nome: g.nome, valor: g.valor, cor: CORES[i], ic: iconeDaCategoria(categorias.find((c) => c.nome === g.nome) || g.nome) }));
  if (resto.length) pecas.push({ nome: 'Outras', valor: centavos(resto.reduce((t, g) => t + g.valor, 0)), cor: '#5B6270', ic: 'l-tag' });
  return html`
  <section class="ini-secao ini-cats">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Gastos de ${nomeMes(hoje.getMonth())}</h2><b class="ini-cats__total">${valor(mes.gasto)}</b></header>
    <ul class="cats">${pecas.map((p) => html`<li><a class="cat" href="#/analise/mes" style="--cor:${p.cor}">${icone(p.ic, 30)}<span>${p.nome}</span><b>${valor(p.valor)}</b></a></li>`)}</ul>
  </section>`;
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

/** Compras parceladas ainda em aberto, da próxima parcela em diante. */
export function parcelasEmAberto(dados) {
  return dados.lancamentos
    .filter((l) => l.totalParcelas > 1 && !l.pago && !l.isRecorrente && l.natureza !== 'Receita' && l.tipo !== 'Receita')
    .sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
}
