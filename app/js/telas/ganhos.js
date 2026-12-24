// O Simulador de quem é PJ e recebe em dias e valores variados. Não
// há holerite: mostra o que ele lançou no mês (a receber e recebido), quanto
// sobra depois das despesas e o ano. A média do Perfil só entra na previsão.
import { html, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { estado, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { recebimentosLancados } from '../motor/recebimentos.js';
import { mediaDoPJ } from '../motor/trabalho.js';
import { item } from '../motor/extrato.js';
import { nomeMes } from '../motor/datas.js';
import { blocoProjecao, abrirProjecao } from './projecao-saldos.js';
import { criarDetalhe } from './detalhe.js';
import { linhaExtrato } from './extrato.js';
import { conviteRecebimento } from './painel.js';

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const total = (lista) => lista.reduce((s, r) => s + r.valor, 0);
let aba = 'mes';

const topo = (rotulo, v) => {
  const oculto = valoresOcultos();
  return html`
  <div class="ext-saldo">
    <div class="ext-saldo__topo"><span>${rotulo}</span><button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button></div>
    <div class="ext-saldo__valor">${valorGrande(v)}</div>
  </div>`;
};

function grupo(titulo, lista, dados, hoje) {
  if (!lista.length) return '';
  return html`
  <section class="ext-grupo">
    <header class="ext-grupo__topo"><h2><span class="rot">${titulo}</span> <span class="ext-grupo__qtd">${lista.length}</span></h2><span class="num">${valor(total(lista))}</span></header>
    <ul class="ext-lista">${lista.map((r) => linhaExtrato(item(r.lancados[0], estado.ano, estado.mes, hoje), dados.contas))}</ul>
  </section>`;
}

function abaMes(dados, hoje) {
  const lista = recebimentosLancados(dados, estado.ano, estado.mes);
  const media = mediaDoPJ(dados.perfil);
  const futuro = estado.ano * 12 + estado.mes > hoje.getFullYear() * 12 + hoje.getMonth();
  return html`
  ${topo(`Seus ganhos em ${nomeMes(estado.mes)}`, total(lista))}
  ${lista.length ? html`<div class="sal-por"><button type="button" class="ini-mais" data-novo-global data-entrada>${icone('mais', 14)}<span class="rot">Recebimento</span></button><button type="button" class="ini-mais" data-novo-global>${icone('mais', 14)}<span class="rot">Custo</span></button></div>` : conviteRecebimento()}
  <div class="ext-listas">${grupo('A receber', lista.filter((r) => !r.recebido), dados, hoje)}${grupo('Já recebido', lista.filter((r) => r.recebido), dados, hoje)}</div>
  ${blocoProjecao(dados, estado.ano, estado.mes)}
  <p class="ini-nota">${media > 0
    ? html`${futuro && total(lista) < media ? html`A previsão completa ${nomeMes(estado.mes)} até a sua média de ${valor(media)}.` : html`Sua média de ${valor(media)} por mês entra só na previsão dos próximos meses.`} Dá para mudar no Perfil.`
    : 'Se quiser prever os próximos meses, informe uma média no Perfil.'}</p>`;
}

function abaAno(dados, hoje) {
  const { ano } = estado, media = mediaDoPJ(dados.perfil);
  const agora = hoje.getFullYear() * 12 + hoje.getMonth();
  const meses = Array.from({ length: 12 }, (_, mes) => {
    const lista = recebimentosLancados(dados, ano, mes), t = total(lista);
    const pelaMedia = ano * 12 + mes > agora && t < media;
    return { mes, valor: pelaMedia ? media : t, texto: pelaMedia ? 'Pela sua média' : lista.length ? `${lista.length} ${lista.length === 1 ? 'recebimento' : 'recebimentos'}` : 'Nada lançado' };
  });
  return html`
  ${topo(`Seu ano de ${ano}`, total(meses))}
  <ul class="ini-meses">${meses.map((m) => html`
    <li><button type="button" class="ini-mes" data-ir-mes="${m.mes}">
      <span class="ini-mes__nome"><b>${maiuscula(nomeMes(m.mes))}</b>${ano * 12 + m.mes === agora ? html`<em class="ini-mes__etq">Agora</em>` : ''}</span>
      <span class="ini-mes__fim">${valor(m.valor)}</span>
      <span class="ini-mes__conta">${m.texto}</span>
      <span class="ini-mes__seta" aria-hidden="true">${icone('seta', 16)}</span>
    </button></li>`)}</ul>`;
}

export function telaGanhos(dados, hoje = new Date()) {
  const porAno = aba === 'ano';
  const atual = estado.ano === hoje.getFullYear() && (porAno || estado.mes === hoje.getMonth());
  return html`
  <section class="extrato salario">
    <header class="extrato__topo">
      <h1 class="extrato__titulo">Simulador</h1>
      <button type="button" class="ext-hoje" data-mes="hoje" ${atual ? html`hidden aria-hidden="true" tabindex="-1"` : ''}>${icone('calendario', 16)}<span class="rot">Hoje</span></button>
    </header>
    <div class="ext-abas sal-abas" role="tablist" aria-label="Ver">
      ${[['mes', 'Mês'], ['ano', 'Ano']].map(([id, nome]) => html`<button type="button" role="tab" class="ext-aba" data-aba="${id}" aria-selected="${id === aba}">${nome}</button>`)}
    </div>
    <div class="ext-mes" role="group" aria-label="${porAno ? 'Ano exibido' : 'Mês exibido'}">
      <button type="button" class="ext-mes__seta" data-mes="-1" aria-label="${porAno ? 'Ano anterior' : 'Mês anterior'}">${icone('voltar', 20)}</button>
      <span class="ext-mes__nome" aria-live="polite">${porAno ? estado.ano : html`${maiuscula(nomeMes(estado.mes))} <span class="suave">${estado.ano}</span>`}</span>
      <button type="button" class="ext-mes__seta" data-mes="1" aria-label="${porAno ? 'Próximo ano' : 'Próximo mês'}">${icone('seta', 20)}</button>
    </div>
    ${porAno ? abaAno(dados, hoje) : abaMes(dados, hoje)}
  </section>`;
}

export function montarGanhos(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => montar(raiz, telaGanhos(dados, new Date()));
  const itemPorId = (id) => {
    const l = dados.lancamentos.find((x) => String(x.id) === String(id));
    return l && item(l, estado.ano, estado.mes, new Date());
  };
  const det = criarDetalhe(dados, { itemPorId, atualizar: renderizar, renderizar });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.mes) {
      if (d.mes === 'hoje') voltarParaHoje(); else mudarMes(Number(d.mes) * (aba === 'mes' ? 1 : 12));
      renderizar();
    } else if (d.aba) { aba = d.aba; renderizar(); }
    else if (d.irMes) { estado.mes = Number(d.irMes); aba = 'mes'; renderizar(); scrollTo(0, 0); }
    else if (d.abrir) det.abrir(d.abrir);
    else if (d.projecao) abrirProjecao(dados, { ano: estado.ano, mes: estado.mes, tipo: d.projecao });
    else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
  });
  renderizar();
}
