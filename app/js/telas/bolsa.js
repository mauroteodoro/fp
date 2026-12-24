// Bolsa, em Investimentos: o Ibovespa, os papéis que a pessoa acompanha, a busca de
// ações e fundos e os mais negociados do dia. Só acompanha preço: nada é comprado aqui.
import { html, montar, $, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { segmento, topoFolha } from '../ui/campos.js';
import { abrirFolha } from '../ui/folha.js';
import { formatarMoeda } from '../motor/dinheiro.js';
import { TIPOS, procurar, maisNegociados, acompanhados, alternar, quando } from '../motor/bolsa.js';
import { cotacoesGuardadas, buscarCotacoes, estaVelha } from '../dados/bolsa.js';
import { gravarRaiz } from '../dados/gravacao.js';

const variacao = (v) => {
  if (!Number.isFinite(v)) return html`<small class="bol-var">–</small>`;
  const n = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (n === '0,00') return html`<small class="bol-var">0,00%</small>`;
  return html`<small class="bol-var ${v > 0 ? 'bol-sobe' : 'bol-cai'}">${v > 0 ? '+' : '−'}${n}%</small>`;
};
const linhas = (lista) => html`<ul class="bol-lista">${lista.map((x) => html`<li><button type="button" data-papel="${x.c}">
  <span class="bol-nome"><b>${x.c}</b><small>${x.n && x.n !== x.c ? x.n : TIPOS[x.t]}</small></span>
  <span class="bol-fim"><b>${x.p ? formatarMoeda(x.p) : '–'}</b>${variacao(x.v)}</span></button></li>`)}</ul>`;

export function montarBolsa(alvo, dados) {
  const raiz = document.createElement('div');
  raiz.className = 'bolsa';
  alvo.replaceChildren(raiz);
  let cot = cotacoesGuardadas(), buscando = false, falhou = false, tipo = 'acao', texto = '';
  const papel = (c) => cot?.papeis.find((x) => x.c === c);

  // os pontos do Ibovespa pedem uma chave em toda fonte que dá para usar; sem ela, o maior
  // fundo que acompanha o índice mostra o rumo da bolsa, dito com todas as letras
  const fundoDoIndice = () => {
    const x = papel('BOVA11');
    return x ? html`<button type="button" class="bol-ibov bol-ibov--fundo" data-papel="${x.c}"><span class="suave">BOVA11, fundo que acompanha o Ibovespa</span>
      <span class="bol-ibov__valor"><b>${formatarMoeda(x.p)}</b>${variacao(x.v)}</span>
      <small class="suave">É o preço do fundo, não os pontos do índice. A variação dos dois pode ser um pouco diferente.</small></button>` : '';
  };

  const topo = () => {
    const i = cot?.ibovespa;
    const estado = buscando ? 'Buscando as cotações…'
      : falhou ? (cot ? `Sem resposta agora. Cotações de ${quando(cot.em)}` : 'Sem resposta da bolsa agora')
        : cot ? `Atualizado ${quando(cot.em)}` : '';
    return html`<div class="inv-cartao">
      <div class="bol-topo"><span class="suave" role="status">${estado}</span>
        <button type="button" class="bol-atualizar" data-atualizar ${buscando ? 'disabled' : ''}>${icone('repetir', 16)}<span class="rot">Atualizar</span></button></div>
      ${i ? html`<div class="bol-ibov"><span class="suave">Ibovespa</span><div class="bol-ibov__valor"><b>${Math.round(i.p).toLocaleString('pt-BR')}</b>${variacao(i.v)}</div></div>` : fundoDoIndice()}
    </div>`;
  };

  const corpo = () => {
    if (!cot) return '';
    if (texto.trim().length >= 2) {
      const achados = procurar(cot.papeis, texto);
      return html`<div class="inv-cartao bol-cartao">${achados.length ? linhas(achados) : html`<p class="suave bol-vazio">Nada encontrado para “${texto.trim()}”.</p>`}</div>`;
    }
    // o que saiu da lista da bolsa continua aparecendo, sem preço, para dar para tirar
    const meus = acompanhados(dados.bolsa).map((c) => papel(c) || { c, n: 'Sem cotação agora', t: 'acao', p: null, v: null });
    return html`
    <h2 class="bol-titulo">Você acompanha</h2>
    <div class="inv-cartao bol-cartao" data-meus>${meus.length ? linhas(meus) : html`<p class="suave bol-vazio">Busque um papel e toque em Acompanhar.</p>`}</div>
    <h2 class="bol-titulo">Mais negociados</h2>
    <div class="inv-cartao bol-cartao">${segmento('bolTipo', [['acao', 'Ações'], ['fii', 'Fundos imobiliários']], tipo)}${linhas(maisNegociados(cot.papeis, tipo))}</div>`;
  };

  montar(raiz, html`<div data-topo>${topo()}</div>
    <label class="busca__campo bol-busca">${icone('busca', 18)}<input type="search" name="papel" placeholder="Ação ou fundo" autocomplete="off" autocapitalize="characters" enterkeyhint="search" aria-label="Buscar ação ou fundo"></label>
    <div data-corpo>${corpo()}</div>
    <p class="inv-nota suave">Preços do último pregão da B3, com até 30 minutos de atraso, por brapi.dev. Não é recomendação de investimento.</p>`);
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
    const conteudo = () => {
      const x = papel(c), meu = acompanhados(dados.bolsa).includes(c);
      return html`${topoFolha(c)}
      <p class="suave">${x ? `${x.n && x.n !== c ? `${x.n} · ` : ''}${TIPOS[x.t]}` : 'Sem cotação agora'}</p>
      ${x ? html`<div class="bol-preco"><b>${formatarMoeda(x.p)}</b>${variacao(x.v)}</div><p class="suave pequeno">Variação do último pregão. Atualizado ${quando(cot.em)}.</p>` : ''}
      <div class="folha__acoes"><button type="button" class="botao ${meu ? '' : 'botao--branco'}" data-acompanhar>${meu ? 'Deixar de acompanhar' : 'Acompanhar'}</button></div>`;
    };
    abrirFolha(conteudo, {
      rotulo: c,
      aoClicar: async (e, folha) => {
        if (!e.target.closest('[data-acompanhar]')) return;
        const r = alternar(dados.bolsa, c);
        if (r.erro) { avisar(r.erro, 'erro'); return; }
        await gravarRaiz(dados, { bolsa: { ...dados.bolsa, acompanha: r.acompanha } });
        folha.fechar();
        if (raiz.isConnected) desenharCorpo();
      },
    });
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
  if (estaVelha()) buscar(false);
}
