// Bolsa, em Investimentos: na B3, o Ibovespa, a busca de ações e fundos e os mais negociados
// do dia; nos Estados Unidos, as ações de lá em dólar. Nos dois, os papéis que a pessoa
// acompanha e o gráfico de cada um. Só acompanha preço: nada é comprado aqui.
import { html, montar, $, avisar } from '../ui/dom.js';
import { semInternet } from '../ui/rede.js';
import { icone } from '../ui/icones.js';
import { segmento, topoFolha } from '../ui/campos.js';
import { abrirFolha } from '../ui/folha.js';
import { formatarMoeda } from '../motor/dinheiro.js';
import { TIPOS, procurar, maisNegociados, acompanhados, alternar, quando, bolsaFechada } from '../motor/bolsa.js';
import { DESTAQUES, acaoEUA, daEUA, procurarEUA } from '../motor/bolsa-eua.js';
import { desenharGrafico, evolucao, painel } from '../ui/grafico.js';
import { cotacoesGuardadas, buscarCotacoes, estaVelha, papeisEUA, carregarEUA } from '../dados/bolsa.js';
import { logoDoPapel } from '../ui/logo-marca.js';
import { logoB3, logoEUA } from '../dados/logos.js';
import { gravarRaiz } from '../dados/gravacao.js';

const variacao = (v) => {
  if (!Number.isFinite(v)) return html`<small class="bol-var">–</small>`;
  const n = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (n === '0,00') return html`<small class="bol-var">0,00%</small>`;
  return html`<small class="bol-var ${v > 0 ? 'bol-sobe' : 'bol-cai'}">${v > 0 ? '+' : '−'}${n}%</small>`;
};
const linhas = (lista) => html`<ul class="bol-lista">${lista.map((x) => html`<li><button type="button" data-papel="${x.c}">${logoDoPapel(logoB3(x), x.c)}
  <span class="bol-nome"><b>${x.c}</b><small>${x.n && x.n !== x.c ? x.n : TIPOS[x.t]}</small></span>
  <span class="bol-fim"><b>${x.p ? formatarMoeda(x.p) : '–'}</b>${variacao(x.v)}</span></button></li>`)}</ul>`;

const linhasEUA = (lista) => html`<ul class="bol-lista">${lista.map((x) => html`<li><button type="button" data-papel="${x.s}">${logoDoPapel(logoEUA(x), x.c)}
  <span class="bol-nome"><b>${x.c}</b><small>${x.n}</small></span>${icone('seta', 16)}</button></li>`)}</ul>`;

let mercado = 'b3'; // o mercado aberto por último vale enquanto o app está aberto

/** A Bolsa inteira: B3 ou Estados Unidos. */
export function montarBolsa(alvo, dados) {
  montar(alvo, html`<div class="inv-partes" aria-label="Mercado">${segmento('mercado', [['b3', 'Brasil'], ['eua', 'Estados Unidos']], mercado)}</div><div></div>`);
  const mostrar = () => (mercado === 'eua' ? montarEUA : montarB3)(alvo.lastElementChild, dados);
  alvo.firstElementChild.addEventListener('change', (e) => { e.stopPropagation(); mercado = e.target.value; mostrar(); });
  mostrar();
}

/** O detalhe de um papel, com o gráfico e o botão de acompanhar. `dentro` é o que muda entre a B3 e os Estados Unidos. */
function abrirDetalhe(dados, codigo, rotulo, dentro, grafico, aoMudar) {
  const meu = acompanhados(dados.bolsa).includes(codigo);
  const folha = abrirFolha(html`${topoFolha(rotulo)}${dentro}
    <div class="bol-grafico ${daEUA(codigo) ? 'bol-grafico--preco' : ''}" data-grafico></div>
    <p class="suave pequeno bol-dica">Segure no gráfico e deslize: data e valor.</p>
    <div class="folha__acoes"><button type="button" class="botao ${meu ? '' : 'botao--branco'}" data-acompanhar>${meu ? 'Deixar de acompanhar' : 'Acompanhar'}</button></div>`, {
    rotulo,
    aoClicar: async (e, f) => {
      if (!e.target.closest('[data-acompanhar]')) return;
      const r = alternar(dados.bolsa, codigo);
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      await gravarRaiz(dados, { bolsa: { ...dados.bolsa, acompanha: r.acompanha } });
      f.fechar();
      aoMudar();
    },
  });
  desenharGrafico($('[data-grafico]', folha.corpo), grafico);
}

function montarEUA(alvo, dados) {
  let texto = '';
  const raiz = document.createElement('div');
  raiz.className = 'bolsa';
  alvo.replaceChildren(raiz);
  montar(raiz, html`<label class="busca__campo bol-busca">${icone('busca', 18)}<input type="search" name="papel" placeholder="Empresa ou código" autocomplete="off" enterkeyhint="search" aria-label="Buscar ação dos Estados Unidos"></label>
    <div data-corpo></div>
    <div data-destaques><h2 class="bol-titulo">Mais conhecidas</h2>
      <div class="inv-cartao bol-cartao"><p class="suave bol-moeda">Preços em dólar (US$)</p><div class="bol-painel" data-conhecidas></div></div></div>
    <p class="inv-nota suave">Preços e gráficos da TradingView, com atraso. Não é recomendação de investimento.</p>`);
  const desenhar = () => {
    const buscando = !!texto.trim(), achados = procurarEUA(texto, papeisEUA());
    const meus = acompanhados(dados.bolsa).filter(daEUA).map((s) => acaoEUA(s, papeisEUA()));
    $('[data-destaques]', raiz).hidden = buscando;
    montar($('[data-corpo]', raiz), buscando
      ? html`<div class="inv-cartao bol-cartao">${achados.length ? linhasEUA(achados) : html`<p class="suave bol-vazio">Nada encontrado para “${texto.trim()}”.</p>`}</div>`
      : html`<h2 class="bol-titulo">Você acompanha</h2>
        <div class="inv-cartao bol-cartao" data-meus>${meus.length ? linhasEUA(meus) : html`<p class="suave bol-vazio">Busque uma empresa e toque em Acompanhar.</p>`}</div>`);
  };
  desenhar();
  carregarEUA().then((veio) => { if (veio && raiz.isConnected) desenhar(); });
  desenharGrafico($('[data-conhecidas]', raiz), painel(DESTAQUES));
  raiz.addEventListener('input', (e) => { if (e.target.name === 'papel') { texto = e.target.value; desenhar(); } });
  raiz.addEventListener('click', (e) => {
    const s = e.target.closest('[data-papel]')?.dataset.papel;
    if (!s) return;
    const x = acaoEUA(s, papeisEUA());
    abrirDetalhe(dados, s, x.c, html`<p class="suave">${x.n ? `${x.n} · ` : ''}${x.etf ? 'ETF' : 'Ação'} nos Estados Unidos, em dólar (US$)</p>`, evolucao(s), () => { if (raiz.isConnected) desenhar(); });
  });
}

function montarB3(alvo, dados) {
  const raiz = document.createElement('div');
  raiz.className = 'bolsa';
  alvo.replaceChildren(raiz);
  let cot = cotacoesGuardadas(), buscando = false, falhou = false, tipo = 'acao', texto = '', semGrafico = false;
  const papel = (c) => cot?.papeis.find((x) => x.c === c);

  // os pontos do Ibovespa vêm no gráfico; se ele não carrega, o maior fundo que acompanha
  // o índice mostra o rumo da bolsa, dito com todas as letras
  const fundoDoIndice = () => {
    const x = papel('BOVA11');
    return x ? html`<button type="button" class="bol-ibov bol-ibov--fundo" data-papel="${x.c}"><span class="suave">BOVA11, fundo que acompanha o Ibovespa</span>
      <span class="bol-ibov__valor"><b>${formatarMoeda(x.p)}</b>${variacao(x.v)}</span>
      <small class="suave">É o preço do fundo, não os pontos do índice. A variação dos dois pode ser um pouco diferente.</small></button>` : '';
  };

  const topo = () => {
    const estado = buscando ? 'Buscando as cotações…'
      : falhou ? (cot ? `${semInternet() ? 'Sem internet' : 'Sem resposta agora'}. Cotações de ${quando(cot.em)}` : semInternet() ? 'Sem internet. As cotações aparecem quando ela voltar.' : 'Sem resposta da bolsa agora')
        : cot ? `Atualizado ${quando(cot.em)}` : '';
    const fechada = bolsaFechada();
    return html`<div class="inv-cartao">
      <div class="bol-topo"><span class="suave" role="status">${estado}</span>
        <button type="button" class="bol-atualizar" data-atualizar ${buscando ? 'disabled' : ''}>${icone('repetir', 16)}<span class="rot">Atualizar</span></button></div>
      ${fechada ? html`<p class="bol-fechada">${icone('calendario', 16)}<span class="rot">Bolsa fechada hoje: ${fechada}</span></p>` : ''}
      ${semGrafico ? fundoDoIndice() : ''}</div>`;
  };

  const corpo = () => {
    if (!cot) return '';
    if (texto.trim().length >= 2) {
      const achados = procurar(cot.papeis, texto);
      return html`<div class="inv-cartao bol-cartao">${achados.length ? linhas(achados) : html`<p class="suave bol-vazio">Nada encontrado para “${texto.trim()}”.</p>`}</div>`;
    }
    // o que saiu da lista da bolsa continua aparecendo, sem preço, para dar para tirar
    const meus = acompanhados(dados.bolsa).filter((c) => !daEUA(c)).map((c) => papel(c) || { c, n: 'Sem cotação agora', t: 'acao', p: null, v: null });
    return html`
    <h2 class="bol-titulo">Você acompanha</h2>
    <div class="inv-cartao bol-cartao" data-meus>${meus.length ? linhas(meus) : html`<p class="suave bol-vazio">Busque um papel e toque em Acompanhar.</p>`}</div>
    <h2 class="bol-titulo">Mais negociados</h2>
    <div class="inv-cartao bol-cartao">${segmento('bolTipo', [['acao', 'Ações'], ['fii', 'Fundos imobiliários']], tipo)}${linhas(maisNegociados(cot.papeis, tipo))}</div>`;
  };

  montar(raiz, html`<div class="inv-cartao bol-cartao bol-ibovespa"><div class="bol-ibovespa__grafico" data-ibovespa></div></div>
    <div data-topo>${topo()}</div>
    <label class="busca__campo bol-busca">${icone('busca', 18)}<input type="search" name="papel" placeholder="Ação ou fundo" autocomplete="off" autocapitalize="characters" enterkeyhint="search" aria-label="Buscar ação ou fundo"></label>
    <div data-corpo>${corpo()}</div>
    <p class="inv-nota suave">Preços do último pregão da B3, com até 30 minutos de atraso, por brapi.dev. Ibovespa e gráficos da TradingView. Não é recomendação de investimento.</p>`);
  const desenharTopo = () => montar($('[data-topo]', raiz), topo());
  const desenharCorpo = () => montar($('[data-corpo]', raiz), corpo());

  async function buscar(pedido) {
    if (buscando) return;
    buscando = true;
    desenharTopo();
    const r = await buscarCotacoes();
    buscando = false;
    falhou = r.falhou;
    cot = r.cotacoes;
    if (!raiz.isConnected) return;
    desenharTopo();
    desenharCorpo();
    if (pedido && !falhou) avisar(r.mudou ? 'Cotações atualizadas.' : 'Você já está com as mais recentes.');
  }

  function abrirPapel(c) {
    const x = papel(c);
    abrirDetalhe(dados, c, c, html`<p class="suave">${x ? `${x.n && x.n !== c ? `${x.n} · ` : ''}${TIPOS[x.t]}` : 'Sem cotação agora'}</p>
      ${x ? html`<div class="bol-preco"><b>${formatarMoeda(x.p)}</b>${variacao(x.v)}</div><p class="suave pequeno">Variação do último pregão. Atualizado ${quando(cot.em)}.</p>` : ''}
      ${x?.t === 'bdr' ? html`<p class="suave pequeno">Recibo negociado no Brasil, em reais. O preço é diferente do da ação lá fora.</p>` : ''}`,
    evolucao(`BMFBOVESPA:${c}`, { soLinha: true }), () => { if (raiz.isConnected) desenharCorpo(); });
  }

  raiz.addEventListener('input', (e) => { if (e.target.name === 'papel') { texto = e.target.value; desenharCorpo(); } });
  raiz.addEventListener('change', (e) => {
    if (e.target.name !== 'bolTipo') return;
    e.stopPropagation();
    tipo = e.target.value;
    desenharCorpo();
  });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-papel],[data-atualizar]');
    if (!b) return;
    if (b.dataset.papel) abrirPapel(b.dataset.papel); else buscar(true);
  });
  // voltou ao app depois de um tempo: as cotações se atualizam sozinhas
  const aoVoltar = () => {
    if (!raiz.isConnected) document.removeEventListener('visibilitychange', aoVoltar);
    else if (!document.hidden && estaVelha()) buscar(false);
  };
  document.addEventListener('visibilitychange', aoVoltar);
  desenharGrafico($('[data-ibovespa]', raiz), evolucao('BMFBOVESPA:IBOV'), (el) => { semGrafico = true; el.parentElement.hidden = true; desenharTopo(); });
  if (estaVelha()) buscar(false);
}
