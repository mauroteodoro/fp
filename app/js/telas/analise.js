// Análise: visual do mês e do ano. Rosca e barras por categoria (cada uma com seu
// ícone), hábitos que pesam (delivery, combustível…), maiores gastos, colunas do
// ano e o andamento das metas. Toque numa categoria para ver os gastos dela.
import { html, montar, seguro, avisar } from '../ui/dom.js';
import { vazio as desenhoVazio } from '../ui/vazio.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, folhaForm, campoMoeda, campoLista } from '../ui/campos.js';
import { statusOrcamentos, definirTeto } from '../motor/mes.js';
import { formatarNumero, paraNumero } from '../motor/dinheiro.js';
import { gravarRaiz } from '../dados/gravacao.js';
import { resumoDoMes, resumoDoAno, porCategoria, porTipo, habitos, variacao, ritmoDoMes } from '../motor/analise.js';
import { iconeDaCategoria, listaDeCategorias } from '../dados/categorias.js';
import { CORES } from '../ui/cores-categorias.js';
import { projecaoMensal } from '../motor/projecao.js';
import { telaFrente, ligarFrente, faixaPodeGastar } from './frente.js';
import { quantosSemCategoria } from '../motor/importar/pares.js';
import { seloRitmo, graficoRitmo } from './painel-resumo.js';
import { montarSobra } from './painel.js';
import { irArrumar } from './importar.js';
import { nomeMes, nomeMesCurto } from '../motor/datas.js';

/** Onde a pessoa estava na Análise (vale enquanto o app está aberto). */
const visao = { modo: 'mes', ano: null, mes: null, colunaDoAno: null, prazo: 90 };

/** Categorias da pessoa, para usar o ícone que ela escolheu. */
let categorias = [];
const iconeDe = (nome) => iconeDaCategoria(categorias.find((c) => c.nome === nome) || nome);
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const pct = (p) => (p > 0 && p < 0.01 ? '<1%' : `${Math.round(p * 100)}%`);

function comparacao(agora, antes, nomeAntes) {
  const v = variacao(agora, antes);
  if (v === null) return '';
  if (Math.abs(v) < 0.005) return html`<span class="ana-selo">Igual a ${nomeAntes}</span>`;
  return html`<span class="ana-selo ${v > 0 ? 'ana-selo--mais' : 'ana-selo--menos'}">${icone(v > 0 ? 'cima' : 'baixo', 14)}<span class="rot">${Math.round(Math.abs(v) * 100)}% ${v > 0 ? 'a mais' : 'a menos'} que ${nomeAntes}</span></span>`;
}

/** Rosca: um arco por categoria, que se desenha ao entrar. */
function rosca(cats) {
  const R = 52, C = 2 * Math.PI * R;
  let antes = 0;
  const arcos = cats.map((c, i) => {
    const tam = c.parte * C;
    const vao = cats.length > 1 ? Math.min(2.5, tam * 0.4) : 0;
    const arco = `<circle class="ana-arco" r="${R}" cx="64" cy="64" stroke="${CORES[i % CORES.length]}" style="--tam:${(tam - vao).toFixed(2)};--c:${C.toFixed(2)};--atraso:${i * 70}ms" stroke-dashoffset="${(-antes).toFixed(2)}"/>`;
    antes += tam;
    return arco;
  }).join('');
  return html`<div class="ana-rosca">
    ${seguro(`<svg viewBox="0 0 128 128" aria-hidden="true"><g transform="rotate(-90 64 64)">${arcos}</g></svg>`)}
    <div class="ana-rosca__meio"><span class="ana-ic" style="--cor:${CORES[0]}">${icone(iconeDe(cats[0].nome), 30)}</span><b>${pct(cats[0].parte)}</b><small>${cats[0].nome}</small></div>
  </div>`;
}

const listaCategorias = (cats) => html`<ul class="ana-cats">${cats.map((c, i) => html`
  <li><button type="button" class="ana-cat" data-cat="${c.nome}" style="--cor:${CORES[i % CORES.length]};--atraso:${i * 60}ms">
    <span class="ana-ic">${icone(iconeDe(c.nome), 26)}</span>
    <span class="ana-cat__corpo"><span class="ana-cat__linha"><b>${c.nome}</b>${valor(c.valor)}</span>
      <span class="ana-cat__barra" aria-hidden="true"><i style="width:${Math.max(2, c.parte * 100).toFixed(1)}%"></i></span></span>
    <small>${pct(c.parte)}</small>
  </button></li>`)}</ul>`;

const cartoesDeHabito = (lista, anterior, nomeAntes) => (lista.length ? html`
  <section class="ana-bloco"><h2>Onde vale olhar</h2><ul class="ana-habitos">${lista.map((h, i) => {
    const antes = anterior?.find((a) => a.id === h.id)?.valor || 0;
    return html`<li><button type="button" class="ana-habito" data-habito="${h.id}" style="--cor:${CORES[(i + 1) % CORES.length]};--atraso:${i * 70}ms">
      <span class="ana-ic">${icone(h.icone, 28)}</span><span>${h.nome}</span><b>${valor(h.valor)}</b>
      <small>${h.itens.length} ${h.itens.length === 1 ? 'vez' : 'vezes'}</small>${comparacao(h.valor, antes, nomeAntes)}</button></li>`;
  })}</ul></section>` : '');

const maiores = (saidas) => {
  const tres = [...saidas].sort((a, b) => b._valor - a._valor).slice(0, 3);
  return html`<section class="ana-bloco ana-bloco--maiores"><h2>Maiores gastos</h2><ol class="ana-maiores">${tres.map((l, i) => html`
    <li><i>${i + 1}</i><span><b>${l.descricao || 'Sem descrição'}</b><small>${l.categoria || 'Outros'}</small></span>${valor(l._valor)}</li>`)}</ol></section>`;
};

function blocoMetas(dados, hoje) {
  const { metas } = projecaoMensal(dados, hoje, { meses: 12 });
  const feitas = metas.filter((m) => m.falta <= 0.005).length;
  const R = 20, C = 2 * Math.PI * R;
  return html`<section class="ana-bloco"><header class="ana-bloco__topo"><h2>Metas</h2><a href="#/metas" class="ini-mais">${metas.length ? 'Ver todas' : 'Criar meta'}</a></header>
    ${metas.length ? html`<p class="suave pequeno">${feitas} de ${metas.length} ${metas.length === 1 ? 'alcançada' : 'alcançadas'}</p>
    <ul class="ana-metas">${metas.map((m, i) => html`<li>
      ${seguro(`<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="${R}" class="ana-anel"/><g transform="rotate(-90 24 24)"><circle cx="24" cy="24" r="${R}" class="ana-arco ana-arco--meta" style="--tam:${((m.pct / 100) * C).toFixed(2)};--c:${C.toFixed(2)};--atraso:${i * 80}ms"/></g></svg>`)}
      <span><b>${m.nome}</b><small>${m.falta <= 0.005 ? 'Alcançada' : html`Falta ${valor(m.falta)}`}</small></span><em>${Math.floor(m.pct)}%</em></li>`)}</ul>`
    : html`<p class="suave pequeno">Nenhuma meta ainda.</p>`}</section>`;
}

/** Quanto de cada limite já foi neste mês. Tocar numa linha muda o limite. */
function blocoLimites(dados) {
  const { itens } = statusOrcamentos(dados.orcamentos, dados.lancamentos, visao.ano, visao.mes);
  return html`<section class="ana-bloco"><header class="ana-bloco__topo"><h2>Limite por categoria</h2><button type="button" class="ini-mais" data-limite="">Definir limite</button></header>
    ${itens.length ? html`<ul class="ana-limites">${itens.map((x) => html`<li><button type="button" data-limite="${x.cat}">
      <span><b>${x.cat}</b><small>${valor(x.gasto)} de ${valor(x.teto)}</small></span>
      <em class="${x.gasto > x.teto + 0.005 ? 'sai' : ''}">${x.gasto > x.teto + 0.005 ? html`Passou ${valor(x.gasto - x.teto)}` : html`Restam ${valor(x.teto - x.gasto)}`}</em>
      <span class="ini-meta__barra" aria-hidden="true"><i class="${x.pct > 100 ? 'ana-limites--passou' : ''}" style="width:${Math.min(100, x.pct).toFixed(1)}%"></i></span></button></li>`)}</ul>`
    : html`<p class="suave pequeno">Escolha quanto quer gastar por mês em uma categoria, como Alimentação, e acompanhe aqui.</p>`}</section>`;
}

function abrirLimite(dados, categoria, aoSalvar) {
  const nomes = categorias.map((c) => c.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const atual = categoria || nomes[0];
  const folha = abrirFolha(folhaForm('limite', 'Limite por categoria', html`
    ${campoLista('categoria', 'Categoria', nomes.map((n) => [n, n]), atual)}
    ${campoMoeda('limite', 'Limite por mês', dados.orcamentos?.[atual], { dica: 'Deixe em branco para tirar o limite.' })}`), { rotulo: 'Limite' });
  const form = folha.corpo.querySelector('form');
  form.elements.categoria.addEventListener('change', () => {
    const v = dados.orcamentos?.[form.elements.categoria.value];
    form.elements.limite.value = v ? formatarNumero(v) : '';
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = form.elements.categoria.value, v = paraNumero(form.elements.limite.value || '0');
    try {
      await gravarRaiz(dados, { orcamentos: definirTeto(dados.orcamentos, nome, v) });
      avisar(v > 0 ? `Limite de ${nome} salvo.` : `${nome} ficou sem limite.`, 'sucesso');
      folha.fechar();
      aoSalvar();
    } catch (erro) { console.error('Vard: limite', erro); avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro'); }
  });
}

const navegar = (rotulo) => html`<div class="ext-mes" role="group" aria-label="Período">
  <button type="button" class="ext-mes__seta" data-passo="-1" aria-label="Anterior">${icone('voltar', 20)}</button>
  <span class="ext-mes__nome" aria-live="polite">${rotulo}</span>
  <button type="button" class="ext-mes__seta" data-passo="1" aria-label="Próximo">${icone('seta', 20)}</button></div>`;

const vazio = (periodo) => desenhoVazio({ ic: 'pizza', titulo: 'Ainda não há para onde olhar', texto: `Nenhum gasto lançado neste ${periodo}. Quando houver, cada categoria aparece aqui.` });

/** O mês até hoje contra o mês passado até o mesmo dia; tocar abre o dia a dia. */
const blocoRitmo = (r, hoje) => (r.gasto < 0.005 && r.antes.gasto < 0.005 ? '' : html`<a class="ana-bloco ana-ritmo" href="#/ritmo">
  <header class="ana-bloco__topo"><h2>Ritmo até hoje</h2>${icone('seta', 16)}</header>${seloRitmo(r)}${graficoRitmo(r, hoje)}</a>`);

function telaDoMes(dados, hoje, metas) {
  const r = resumoDoMes(dados, visao.ano, visao.mes, hoje);
  const d = new Date(visao.ano, visao.mes - 1, 1);
  const ant = resumoDoMes(dados, d.getFullYear(), d.getMonth(), hoje);
  const cats = porCategoria(r.saidas);
  const nomeAntes = nomeMes(d.getMonth());
  // o mesmo "ainda a vencer" do cartão da Carteira; tocar mostra quais são
  const ritmo = visao.ano === hoje.getFullYear() && visao.mes === hoje.getMonth() ? ritmoDoMes(dados, hoje) : null;
  const porVir = ritmo ? ritmo.porVir.valor : 0;
  // no mês corrente compara com o mês passado até o mesmo dia: o mês inteiro contra um pedaço assustaria à toa
  return html`${navegar(html`${maiuscula(nomeMes(visao.mes))} <span class="suave">${visao.ano}</span>`)}
  <div class="col"><div class="ana-total"><span>Gastos do mês</span><div class="ext-saldo__valor">${valorGrande(r.gasto)}</div>${ritmo ? '' : comparacao(r.gasto, ant.gasto, nomeAntes)}
    ${porVir > 0.005 ? html`<a class="ana-por-vir" href="#/ritmo"><span class="rot">${valor(porVir)} ainda a vencer</span>${icone('seta', 14)}</a>` : ''}</div>
  ${ritmo ? blocoRitmo(ritmo, hoje) : ''}
  ${cats.length ? html`
    <section class="ana-bloco ana-bloco--graf">${rosca(cats)}<div class="ana-lista">${listaCategorias(cats)}${semCategoria(dados, cats)}</div></section>` : vazio('mês')}</div>
  <div class="col col--b"><div data-sobra></div>${blocoLimites(dados)}${cats.length ? html`${cartoesDeHabito(habitos(r.saidas), habitos(ant.saidas), nomeAntes)}
    ${porPessoa(r.saidas)}${maiores(r.saidas)}` : ''}${metas}</div>`;
}

/** Quanto foi para cada pessoa, pet ou a casa: só aparece para quem usa o "Para quem". */
function porPessoa(saidas) {
  const somas = new Map();
  for (const l of saidas) if (l.para) somas.set(l.para, (somas.get(l.para) || 0) + paraNumero(l.valor));
  if (!somas.size) return '';
  return html`<section class="ana-bloco"><h2>Para quem foi</h2><dl class="ini-conta-mes">${[...somas].sort((a, b) => b[1] - a[1]).map(([nome, v]) => html`<div><dt>${nome}</dt><dd>${valor(Math.round(v * 100) / 100)}</dd></div>`)}</dl></section>`;
}

/** Entrou contra gastou, na mesma régua, e a diferença dita por escrito: não são três parcelas de uma soma. */
function balanco(a, titulo, sobra) {
  const teto = Math.max(1, a.entradas, a.gasto);
  const barra = (nome, v, classe) => html`<li><span>${nome}</span><b>${valor(v)}</b><i class="${classe}" style="width:${Math.max(v > 0 ? 1 : 0, (v / teto) * 100).toFixed(1)}%"></i></li>`;
  return html`<section class="ana-bloco ana-balanco"><h2>${titulo}</h2>
    <ul>${barra('Entrou', a.entradas, 'ana-col__entra')}${barra('Você gastou', a.gasto, 'ana-col__sai')}</ul>
    <p>${Math.abs(sobra) < 0.005 ? 'Gastou exatamente o que entrou.' : sobra < 0 ? html`Os gastos passaram do que entrou em <b class="sai">${valor(-sobra)}</b>` : html`Do que entrou, sobrou <b class="entra">${valor(sobra)}</b>`}</p></section>`;
}

/** Muita coisa em Outros veio de extrato importado: dá para arrumar de uma vez. */
const semCategoria = (dados, cats) => {
  const n = cats.some((c) => c.nome === 'Outros') ? quantosSemCategoria(dados) : 0;
  return n ? html`<button type="button" class="ana-arrumar" data-arrumar><span>${n === 1 ? '1 lançamento importado está' : `${n} lançamentos importados estão`} em Outros</span><b>Arrumar</b>${icone('seta', 14)}</button>` : '';
};

function telaDoAno(dados, hoje, metas) {
  const a = resumoDoAno(dados, visao.ano, hoje);
  const teto = Math.max(1, ...a.meses.flatMap((m) => [m.entradas, m.gasto]));
  const atual = visao.ano === hoje.getFullYear() ? hoje.getMonth() : visao.ano < hoje.getFullYear() ? 11 : -1;
  const sel = visao.colunaDoAno ?? Math.max(0, atual);
  const m = a.meses[sel];
  const cats = porCategoria(a.saidas);
  const sobra = a.entradas - a.gasto;
  return html`${navegar(String(visao.ano))}
  <div class="col">${balanco(a, atual < 0 ? 'Previsto para o ano' : atual < 11 ? `No ano, até ${nomeMes(atual)}` : 'No ano', sobra)}
  <section class="ana-bloco">
    <div class="ana-colunas">${a.meses.map((x, i) => html`
      <button type="button" class="ana-col ${i === sel ? 'ana-col--sel' : ''} ${i > atual ? 'ana-col--previsto' : ''}" data-coluna="${i}" aria-pressed="${String(i === sel)}" aria-label="${nomeMes(i)}" style="--atraso:${i * 35}ms">
        <span class="ana-col__barras"><i class="ana-col__entra" style="height:${((x.entradas / teto) * 100).toFixed(1)}%"></i><i class="ana-col__sai" style="height:${((x.gasto / teto) * 100).toFixed(1)}%"></i></span>
        <small>${nomeMesCurto(i).charAt(0).toUpperCase()}</small></button>`)}</div>
    <p class="ana-col__info"><b>${maiuscula(nomeMes(sel))}${sel > atual ? ' (previsto)' : ''}</b><span class="entra">Entrou ${valor(m.entradas)}</span><span class="sai">Gastou ${valor(m.gasto)}</span></p>
  </section></div>
  <div class="col col--b">  ${cats.length ? html`<section class="ana-bloco ana-bloco--graf"><h2>Onde foi no ano</h2>${listaCategorias(cats)}${semCategoria(dados, cats)}</section>${cartoesDeHabito(habitos(a.saidas), null, '')}` : vazio('ano')}${metas}</div>`;
}

export function telaAnalise(dados, hoje = new Date()) {
  return html`<section class="extrato analise">
    <header class="extrato__topo"><h1 class="extrato__titulo">Análise</h1></header>
    <div class="ana-modo" role="group" aria-label="Período">${[['mes', 'Mês'], ['ano', 'Ano'], ['frente', 'À frente']].map(([v, n]) => html`<button type="button" data-modo="${v}" aria-pressed="${String(visao.modo === v)}">${n}</button>`)}</div>
    ${faixaPodeGastar(dados, hoje, { curta: visao.modo !== 'frente' })}
    ${visao.modo === 'frente' ? telaFrente(dados, hoje, visao.prazo) : visao.modo === 'mes' ? telaDoMes(dados, hoje, blocoMetas(dados, hoje)) : telaDoAno(dados, hoje, blocoMetas(dados, hoje))}
  </section>`;
}

/** Folha com os gastos de uma categoria ou hábito. */
function detalhar(nome, itens, tipos = []) {
  abrirFolha(html`${topoFolha(nome)}${tipos.length > 1 ? html`<ul class="ana-tipos">${tipos.map((t) => html`<li><span>${t.nome}</span>${valor(t.valor)}</li>`)}</ul>` : ''}<ul class="ana-itens">${itens.map((l) => html`
    <li><span><b>${l.descricao || 'Sem descrição'}</b><small>${l._data ? `${String(l._data.getDate()).padStart(2, '0')}/${String(l._data.getMonth() + 1).padStart(2, '0')}` : ''}${l.subcategoria ? ` · ${l.subcategoria}` : ''}</small></span>${valor(l._valor)}</li>`)}</ul>`, { rotulo: nome });
}

/** `mesAtual`: abre no mês de hoje (vindo do cartão de categorias da Carteira). */
export function montarAnalise(alvo, dados, { mesAtual = false, frente = false } = {}) {
  categorias = listaDeCategorias(dados);
  const hoje = new Date();
  if (mesAtual) visao.modo = 'mes';
  if (frente) visao.modo = 'frente';
  if (mesAtual || visao.ano === null) { visao.ano = hoje.getFullYear(); visao.mes = hoje.getMonth(); }
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => {
    const agora = new Date();
    montar(raiz, telaAnalise(dados, agora));
    const sobra = raiz.querySelector('[data-sobra]');
    if (sobra) montarSobra(sobra, dados, (visao.ano - agora.getFullYear()) * 12 + visao.mes - agora.getMonth());
  };
  ligarFrente(raiz);
  raiz.addEventListener('click', (e) => {
    const prazo = e.target.closest('[data-prazo]')?.dataset.prazo;
    if (prazo) { visao.prazo = Number(prazo); renderizar(); return; }
    const b = e.target.closest('[data-limite],[data-arrumar],[data-modo],[data-passo],[data-coluna],[data-cat],[data-habito]');
    if (!b) return;
    if ('arrumar' in b.dataset) { irArrumar(); return; }
    if ('limite' in b.dataset) { abrirLimite(dados, b.dataset.limite, renderizar); return; }
    const { modo, passo, coluna, cat, habito } = b.dataset;
    if (modo) visao.modo = modo;
    else if (passo) {
      if (visao.modo === 'ano') { visao.ano += Number(passo); visao.colunaDoAno = null; }
      else { const d = new Date(visao.ano, visao.mes + Number(passo), 1); visao.ano = d.getFullYear(); visao.mes = d.getMonth(); }
    } else if (coluna) visao.colunaDoAno = Number(coluna);
    else {
      const saidas = visao.modo === 'ano' ? resumoDoAno(dados, visao.ano).saidas : resumoDoMes(dados, visao.ano, visao.mes).saidas;
      const grupo = cat ? porCategoria(saidas).find((c) => c.nome === cat) : habitos(saidas).find((h) => h.id === habito);
      if (grupo) detalhar(grupo.nome, grupo.itens, cat ? porTipo(grupo.itens) : []);
      return;
    }
    // trocar de coluna não refaz as animações
    raiz.classList.toggle('ana-parada', !!coluna);
    renderizar();
  });
  renderizar();
}
