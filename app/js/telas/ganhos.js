// O Simulador de quem é PJ e recebe em dias e valores variados. Não
// há holerite: mostra o que ele lançou no mês (a receber e recebido), quanto
// sobra depois das despesas. A média do Perfil só entra na previsão. A aba Ano, que
// pode ter os dois regimes, fica em salario.js.
import { html, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { estado, simulador, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { recebimentosLancados } from '../motor/recebimentos.js';
import { mediaDoPJ } from '../motor/trabalho.js';
import { perfilEm } from '../motor/fases.js';
import { item } from '../motor/extrato.js';
import { nomeMes } from '../motor/datas.js';
import { blocoProjecao, abrirProjecao } from './projecao-saldos.js';
import { criarDetalhe } from './detalhe.js';
import { linhasExtrato } from './extrato.js';
import { conviteRecebimento } from './painel.js';
import { blocoSeparar, ligarSeparar } from './separar.js';

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const total = (lista) => lista.reduce((s, r) => s + r.valor, 0);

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
    <ul class="ext-lista">${linhasExtrato(lista.map((r) => item(r.lancados[0], estado.ano, estado.mes, hoje)), dados)}</ul>
  </section>`;
}

function abaMes(dados, hoje) {
  const lista = recebimentosLancados(dados, estado.ano, estado.mes);
  const media = mediaDoPJ(perfilEm(dados.perfil, estado.ano, estado.mes));
  const futuro = estado.ano * 12 + estado.mes > hoje.getFullYear() * 12 + hoje.getMonth();
  return html`
  <div class="col">${topo(`Seus ganhos em ${nomeMes(estado.mes)}`, total(lista))}
  ${lista.length ? html`<div class="sal-por"><button type="button" class="ini-mais" data-novo-global data-entrada>${icone('mais', 14)}<span class="rot">Recebimento</span></button><button type="button" class="ini-mais" data-novo-global>${icone('mais', 14)}<span class="rot">Custo</span></button></div>` : conviteRecebimento()}
  </div><div class="col col--b"><div class="ext-listas">${grupo('A receber', lista.filter((r) => !r.recebido), dados, hoje)}${grupo('Já recebido', lista.filter((r) => r.recebido), dados, hoje)}</div>
  ${blocoSeparar(dados, lista.map((r) => ({ nome: r.lancados[0].descricao, valor: r.valor })), estado.mes)}
  ${blocoProjecao(dados, estado.ano, estado.mes, { noMes: true })}
  <p class="ini-nota">${media > 0
    ? html`${futuro && total(lista) < media ? html`A previsão completa ${nomeMes(estado.mes)} até a sua média de ${valor(media)}.` : html`Sua média de ${valor(media)} por mês entra só na previsão dos próximos meses.`} Dá para mudar no Perfil.`
    : 'Se quiser prever os próximos meses, informe uma média no Perfil.'}</p></div>`;
}

export function telaGanhos(dados, topoDaTela, hoje = new Date()) {
  return html`
  <section class="extrato salario">
    ${topoDaTela}
    ${abaMes(dados, hoje)}
  </section>`;
}

/** `topo()` é o cabeçalho do Simulador; `trocou()` diz se o mês pedido é de outra tela (e a abre). */
export function montarGanhos(alvo, dados, { topo: topoDaTela, trocou }) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => { if (!trocou()) montar(raiz, telaGanhos(dados, topoDaTela(), new Date())); };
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
      if (d.mes === 'hoje') voltarParaHoje(); else mudarMes(Number(d.mes));
      renderizar();
    } else if (d.aba) { simulador.aba = d.aba; renderizar(); }
    else if (d.abrir) det.abrir(d.abrir);
    else if (d.projecao) abrirProjecao(dados, { ano: estado.ano, mes: estado.mes, tipo: d.projecao });
    else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
  });
  ligarSeparar(raiz, dados, renderizar);
  renderizar();
}
