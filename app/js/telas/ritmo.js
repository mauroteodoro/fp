// Dia a dia: os gastos do mês até hoje, um dia embaixo do outro, com a mesma
// linha do cartão "Ritmo do mês" da Carteira. O que ainda vai vencer fica à
// parte, somado ao total do mês. Tocar num gasto abre o detalhe dele.
import { html, montar } from '../ui/dom.js';
import { valor, valorGrande } from '../ui/valores.js';
import { voltarParaHoje } from '../ui/estado.js';
import { ritmoDoMes } from '../motor/analise.js';
import { nomeMes } from '../motor/datas.js';
import { seloRitmo, graficoRitmo } from './painel-resumo.js';
import { linhaExtrato } from './extrato.js';
import { iconeDaCategoria, listaDeCategorias } from '../dados/categorias.js';
import { criarDetalhe } from './detalhe.js';

const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function nomeDoDia(dia, hoje) {
  if (dia === hoje.getDate()) return 'Hoje';
  if (dia === hoje.getDate() - 1) return 'Ontem';
  return `${SEMANA[new Date(hoje.getFullYear(), hoje.getMonth(), dia).getDay()]}, ${dia}`;
}

const grupo = (titulo, total, itens, dados, nota = '') => {
  const categorias = listaDeCategorias(dados);
  const desenho = (l) => iconeDaCategoria(categorias.find((c) => c.nome === l.categoria) || l.categoria);
  return html`
  <section class="ext-grupo">
    <header class="ext-grupo__topo"><h2><span class="rot">${titulo}</span></h2><span class="num">${valor(total)}</span></header>
    ${nota}
    <ul class="ext-lista">${itens.map((l) => linhaExtrato(l, dados.contas, desenho(l)))}</ul>
  </section>`;
};

export function telaRitmo(dados, hoje = new Date()) {
  const r = ritmoDoMes(dados, hoje);
  const comGasto = r.dias.filter((d) => d.itens.length).reverse();
  const mes = nomeMes(hoje.getMonth());
  return html`<section class="extrato ritmo">
    <header class="extrato__topo"><h1 class="extrato__titulo">Dia a dia</h1></header>
    <div class="col"><div class="ini-vidro ini-linha-mes">
      <span class="ini-vidro__rotulo">${maiuscula(mes)} · até hoje</span>
      <b class="ini-vidro__total">${valorGrande(r.gasto)}</b>
      ${seloRitmo(r)}
      ${graficoRitmo(r, hoje)}
    </div></div>
    <div class="col col--b">${comGasto.map((d) => grupo(nomeDoDia(d.dia, hoje), d.valor, d.itens, dados))}
    ${comGasto.length ? '' : html`<p class="ext-grupo__vazio">Nenhum gasto até hoje.</p>`}
    ${r.porVir.itens.length ? grupo('Ainda vão vencer', r.porVir.valor, r.porVir.itens, dados,
      html`<p class="suave pequeno ritmo__nota">Com eles, ${mes} fecha em ${valor(r.total)}.</p>`) : ''}</div>
  </section>`;
}

export function montarRitmo(alvo, dados) {
  voltarParaHoje(); // o detalhe marca pago e edita no mês de `estado`
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => montar(raiz, telaRitmo(dados, new Date()));
  const itemPorId = (id) => {
    const r = ritmoDoMes(dados, new Date());
    return [...r.dias.flatMap((d) => d.itens), ...r.porVir.itens].find((l) => String(l.id) === String(id));
  };
  const det = criarDetalhe(dados, { itemPorId, atualizar: renderizar, renderizar });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-abrir]');
    if (b) det.abrir(b.dataset.abrir);
  });
  renderizar();
}
