// "Fique de olho" e "Gastos recentes", na Carteira: o que vem por aí num carrossel (as
// faturas com o cartão de verdade na capa, as contas com o logo de quem cobra) e as
// últimas compras. Desenho inspirado no app da PlayStation (aprovado em 01/jan/2027).
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valoresOcultos } from '../ui/valores.js';
import { selo, bancoValido } from '../ui/selo.js';
import { cartaoVisual, fundoDoCartao } from '../ui/cartao-visual.js';
import { logoDoLancamento } from '../ui/logo-marca.js';
import { listaDeCategorias, iconeDaCategoria } from '../dados/categorias.js';
import { faturaDoMes, faturaAtual, contaDoCartao } from '../motor/cartoes.js';
import { ehAssinatura } from '../motor/assinaturas.js';
import { aVencer, quandoVence } from '../motor/vencimentos.js';
import { extratoDoMes } from '../motor/extrato.js';
import { resumoDoMes, porCategoria } from '../motor/analise.js';
import { lerDataBR, nomeMesCurto } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { parcelasEmAberto } from './painel-resumo.js';
import { contasDaVez, avisosIgnorados } from './vencendo.js';

const centavos = (n) => Math.round(n * 100) / 100;
const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const diasAte = (d, hoje) => Math.round((dia(d) - dia(hoje)) / 864e5);
const Maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Até quantos dias à frente uma conta aparece aqui. */
const ADIANTE = 15;
const ADIANTE_FATURA = 15;

/** A fatura que pede atenção: a anterior ainda não paga, senão a que está aberta. */
function faturaEmFoco(dados, cartao, hoje) {
  const ref = faturaAtual(cartao, hoje);
  const ant = new Date(ref.ano, ref.mes - 1, 1);
  const anterior = faturaDoMes(dados.lancamentos, cartao, ant.getFullYear(), ant.getMonth(), hoje);
  return anterior.aberto > 0 ? anterior : faturaDoMes(dados.lancamentos, cartao, ref.ano, ref.mes, hoje);
}

/** Um aviso: a capa com duas etiquetas e a frase embaixo. */
const aviso = ({ toque, fundo = '', capa, tipo, quando, atrasado, lado, texto }) => html`<li><button type="button" class="olho" ${toque}>
    <span class="olho__capa" ${fundo ? html`style="background:${fundo}"` : ''}>${capa}<span class="olho__etq">${tipo}</span>${quando ? html`<span class="olho__etq olho__etq--dir ${atrasado ? 'olho__etq--atraso' : ''}">${quando}</span>` : ''}</span>
    <span class="olho__pe">${lado}<span class="olho__texto">${texto}</span></span></button></li>`;

export function blocoOlho(dados, livre, hoje) {
  const categorias = listaDeCategorias(dados);
  const faturas = (dados.cartoes || []).filter((c) => c.tipo === 'credito' && dados.contas.some((x) => x.id === c.contaId))
    .map((c) => ({ c, f: faturaEmFoco(dados, c, hoje) })).filter(({ f }) => f.aberto > 0.005)
    .map(({ c, f }) => ({ data: f.vencimento, valor: f.aberto, c }));
  const contas = aVencer(dados, hoje, { antes: ADIANTE, ignorados: avisosIgnorados() }).filter((a) => !a.cartaoId);
  const todos = [...faturas, ...contas].sort((a, b) => a.data - b.data);
  const parcelas = parcelasEmAberto(dados);
  if (!todos.length && !parcelas.length) return '';
  let soma = 0;
  const avisos = todos.map((x) => {
    soma += x.valor;
    const dias = diasAte(x.data, hoje), atrasado = dias < 0;
    const quando = atrasado ? Maiuscula(quandoVence(dias)) : dias === 0 ? 'Hoje' : dias === 1 ? 'Amanhã' : `Vence em ${dias} dias`;
    // a conta atrasada vem antes de tudo; depois, a fatura dos próximos 15 dias passa na frente das contas
    const lugar = atrasado ? dias - 1000 : x.c && dias <= ADIANTE_FATURA ? dias - ADIANTE_FATURA - 1 : dias;
    // só diz que cobre quando cobre esta e todas as que vencem antes dela
    const cobre = !valoresOcultos() && soma <= livre + 0.005 ? ' Seu dinheiro cobre.' : '';
    if (x.c) {
      const conta = contaDoCartao(dados, x.c);
      return { lugar, peca: aviso({
        toque: html`data-cartao="${x.c.id}"`, fundo: fundoDoCartao(x.c, conta), capa: cartaoVisual(x.c, conta, { classe: 'cc--parado olho__cartao' }),
        tipo: 'Fatura', quando, atrasado, lado: selo(conta ? bancoValido(conta) : 'outros'),
        texto: html`A fatura ${x.c.apelido ? html`do ${x.c.apelido} ` : ''}é de <b>${valor(x.valor)}</b>.${cobre}`,
      }) };
    }
    const l = dados.lancamentos.find((y) => String(y.id) === String(x.id)) || {};
    const logo = logoDoLancamento(l, dados, categorias);
    return { lugar, peca: aviso({
      toque: html`data-aviso-de="${x.id}" data-mes-de="${x.data.getFullYear() * 12 + x.data.getMonth()}"`, capa: html`<span class="capa capa--g">${logo}</span>`,
      tipo: ehAssinatura(l) ? 'Assinatura' : 'Conta', quando, atrasado, lado: logo,
      texto: html`<b>${x.nome}</b>: ${valor(x.valor)}.${cobre}`,
    }) };
  });
  const itens = avisos.sort((a, b) => a.lugar - b.lugar).map((a) => a.peca);
  if (parcelas.length) {
    itens.push(aviso({
      toque: html`data-parcelas`, capa: html`<span class="capa capa--g"><span class="logo-item logo-item--sem"><span class="logo-item__reserva">${icone('repetir', 30)}</span></span></span>`,
      tipo: 'Parcelas', quando: `${parcelas.length} a pagar`, lado: html`<span class="logo-item logo-item--sem"><span class="logo-item__reserva">${icone('repetir', 18)}</span></span>`,
      texto: html`Ainda faltam <b>${valor(centavos(parcelas.reduce((s, l) => s + paraNumero(l.valor), 0)))}</b> em parcelas.`,
    }));
  }
  const aPagar = contasDaVez(dados, hoje).length;
  return html`
  <section class="ini-secao ini-olho">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Fique de olho</h2>
      ${aPagar ? html`<button type="button" class="ini-olho__contas" data-vencendo><b>${aPagar} ${aPagar === 1 ? 'conta' : 'contas'}</b> para pagar${icone('seta', 14)}</button>` : ''}</header>
    <ul class="olho-fila" ${itens.length === 1 ? html`data-um` : ''}>${itens}</ul>
  </section>`;
}

/** O lançamento no mês `k` (ano x 12 + mês), pronto para a janela de detalhe. */
export function itemNoMes(dados, id, k, hoje = new Date()) {
  const { saidas, entradas } = extratoDoMes(dados.lancamentos, Math.floor(k / 12), k % 12, hoje, []);
  return [...saidas.pendentes, ...saidas.feitos, ...entradas.pendentes, ...entradas.feitos].find((l) => String(l.id) === String(id));
}

const quandoFoi = (d, hoje) => {
  const n = -diasAte(d, hoje);
  return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : `${d.getDate()} ${nomeMesCurto(d.getMonth())}`;
};

/** As últimas compras, das mais novas para as mais antigas (o mês atual e o passado). */
export function blocoRecentes(dados, hoje, quantas = 3) {
  const fim = dia(hoje);
  const mes = (d) => { const m = new Date(hoje.getFullYear(), hoje.getMonth() + d, 1); return extratoDoMes(dados.lancamentos, m.getFullYear(), m.getMonth(), hoje, []).saidas; };
  const vistos = new Set();
  const lista = [0, 1, -1].flatMap((d) => { const s = mes(d); return [...s.feitos, ...s.pendentes]; })
    // no cartão, o dia que conta é o da compra; conta a pagar ainda não é gasto
    .map((l) => ({ l, d: l.forma === 'credito' ? lerDataBR(l.dataLancamento || '') : l._pago ? l._data : null }))
    .filter(({ l, d }) => d && dia(d) <= fim && !l._transferencia && !l.isTransferencia && !l.isAjuste && !vistos.has(l.id) && vistos.add(l.id))
    .sort((a, b) => b.d - a.d).slice(0, quantas);
  if (!lista.length) return '';
  const categorias = listaDeCategorias(dados);
  const doMes = porCategoria(resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje).saidas);
  const jaDita = new Set();
  return html`
  <section class="ini-secao ini-recentes">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Gastos recentes</h2></header>
    <ul class="recentes">${lista.map(({ l, d }) => {
      const g = doMes.find((x) => x.nome === (l.categoria || 'Outros'));
      const mostra = g && !jaDita.has(g.nome) && jaDita.add(g.nome);
      return html`<li class="jogo">
        <button type="button" class="jogo__alto" data-aviso-de="${l.id}" data-mes-de="${l._data.getFullYear() * 12 + l._data.getMonth()}"><span class="capa">${logoDoLancamento(l, dados, categorias)}</span>
          <span class="jogo__nome"><b>${l.descricao || 'Sem descrição'}</b><small>${quandoFoi(d, hoje)}</small></span><b class="jogo__valor">${valor(Math.abs(l._valor))}</b></button>
        ${mostra ? html`<a class="jogo__pe" href="#/analise/mes">${icone(iconeDaCategoria(categorias.find((c) => c.nome === g.nome) || g.nome), 24)}<span><b>${g.nome}</b><small>${valor(g.valor)} no mês</small></span>${icone('seta', 18)}</a>` : ''}
      </li>`;
    })}</ul>
  </section>`;
}

