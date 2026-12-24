// Calendário (dez/2026): o mês em bolhas. Cada dia com dinheiro ganha um círculo
// verde (mais entrou) ou vermelho (mais saiu), e o tamanho é o valor: dá para ver
// de longe quando o dinheiro chega e quando ele vai. Cheio = já aconteceu; só o
// anel = programado. Tocar no dia abre os lançamentos dele; embaixo, o que ainda
// vem no mês. "Ano" resume os doze meses.
import { html, montar, $ } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { estado, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { agendaDoMes, agendaDoAno } from '../motor/agenda.js';
import { feriados, CIDADE_PADRAO } from '../motor/calendario.js';
import { dataISO, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { linhaExtrato } from './extrato.js';
import { criarDetalhe } from './detalhe.js';
import { abrirRecebimento } from './recebimento.js';
import { abrirLancamento } from './lancamento.js';

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const A_SEGUIR = 5; // quantos lançamentos futuros a lista mostra
const CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
let vista = 'mes';
let escolhido = null; // { ano, mes, dia }

/** O dia marcado: o que a pessoa tocou; senão hoje; senão o 1º com movimento. */
function diaAtivo(agenda, hoje) {
  if (escolhido && escolhido.ano === estado.ano && escolhido.mes === estado.mes) return Math.min(escolhido.dia, agenda.dias.length - 1);
  if (estado.ano === hoje.getFullYear() && estado.mes === hoje.getMonth()) return hoje.getDate();
  const i = agenda.dias.findIndex((d) => d?.itens.length);
  return i > 0 ? i : 1;
}

/** Entradas, saídas e o que sobra, numa linha só. */
function resumo(t) {
  const parte = (classe, nome, total, falta, rotulo) => html`
  <div class="${classe}"><dt>${nome}</dt><dd><b>${valor(total)}</b>${falta > 0 ? html`<small>${rotulo} ${valor(falta)}</small>` : ''}</dd></div>`;
  return html`
  <dl class="cal-resumo">
    ${parte('entra', 'Entradas', t.recebido + t.aReceber, t.aReceber, 'a receber')}
    ${parte('sai', 'Saídas', t.pago + t.aPagar, t.aPagar, 'a pagar')}
    ${parte(t.saldo < 0 ? 'sai' : '', t.saldo < 0 ? 'Falta' : 'Sobra', Math.abs(t.saldo), 0, '')}
  </dl>`;
}

const movimento = (d) => d.entrou + d.vaiEntrar + d.saiu + d.vaiSair;

/** Diâmetro em % da célula. A raiz quadrada faz a ÁREA do círculo seguir o valor. */
const diametro = (v, maior) => Math.round(54 + 30 * Math.sqrt(v / maior));

function bolha(d, maior) {
  const total = movimento(d);
  if (!total) return d.itens.length ? html`<i class="cal-ponto"></i>` : '';
  const entra = d.entrou + d.vaiEntrar, sai = d.saiu + d.vaiSair;
  const cor = entra >= sai ? 'entra' : 'sai';
  const feito = d.entrou + d.saiu > 0;
  return html`<i class="cal-bolha cal-bolha--${cor} ${feito ? '' : 'cal-bolha--prog'}" style="--d:${diametro(total, maior)}%">${entra && sai ? html`<u class="cal-bolha__outro cal-bolha__outro--${cor === 'entra' ? 'sai' : 'entra'}"></u>` : ''}</i>`;
}

function grade(agenda, ativo, hoje, nomesFeriado, animar) {
  const inicio = new Date(estado.ano, estado.mes, 1).getDay();
  const maior = Math.max(1, ...agenda.dias.slice(1).map(movimento));
  const celulas = agenda.dias.slice(1).map((d, i) => {
    const dia = i + 1;
    const iso = dataISO(new Date(estado.ano, estado.mes, dia));
    const feriado = nomesFeriado.get(iso);
    const rotulo = [`${dia} de ${nomeMes(estado.mes)}`, feriado, d.itens.length ? `${d.itens.length} ${d.itens.length === 1 ? 'lançamento' : 'lançamentos'}` : 'sem lançamentos', d.atrasado && 'com conta atrasada'].filter(Boolean).join(', ');
    return html`<button type="button" class="cal-dia ${iso === dataISO(hoje) ? 'cal-dia--hoje' : ''} ${d.atrasado ? 'cal-dia--atrasado' : ''}" data-dia="${dia}" aria-pressed="${dia === ativo}" aria-label="${rotulo}">${bolha(d, maior)}<b>${dia}</b></button>`;
  });
  return html`
  <div class="cal-grade ${animar ? 'cal-grade--chega' : ''}">
    <div class="cal-semana" aria-hidden="true">${CURTOS.map((s) => html`<span>${s}</span>`)}</div>
    <div class="cal-dias">${Array.from({ length: inicio }, () => html`<span></span>`)}${celulas}</div>
    <p class="cal-legenda"><span><i class="cal-amostra"></i>Já foi</span><span><i class="cal-amostra cal-amostra--prog"></i>Programado</span><span>Maior círculo, maior valor</span></p>
  </div>`;
}

function doDia(agenda, dia, dados, nomesFeriado) {
  const data = new Date(estado.ano, estado.mes, dia);
  const d = agenda.dias[dia];
  const saldo = d.entrou + d.vaiEntrar - d.saiu - d.vaiSair;
  const feriado = nomesFeriado.get(dataISO(data));
  return html`
  <section class="cal-doDia">
    <header>
      <div>
        <h2>${maiuscula(SEMANA[data.getDay()])}, ${dia}</h2>
        ${feriado ? html`<p>${feriado}</p>` : ''}
        <p>${movimento(d) ? html`<b class="${saldo < 0 ? 'sai' : 'entra'}">${saldo < 0 ? '−' : '+'}${valor(Math.abs(saldo))}</b> no dia` : d.itens.length ? 'Só transferência ou ajuste' : 'Nada neste dia'}</p>
      </div>
      <button type="button" class="cal-lancar" data-lancar aria-label="Lançar neste dia">${icone('mais', 18)}<span class="rot">Lançar</span></button>
    </header>
    ${d.itens.length ? html`<ul class="ext-lista">${d.itens.map((l) => linhaExtrato(l, dados.contas))}</ul>` : ''}
  </section>`;
}

/** O que ainda vai entrar ou sair no mês depois do dia escolhido. */
function aSeguir(agenda, dia, dados) {
  const itens = agenda.dias.slice(dia + 1).flatMap((d) => d.itens).filter((l) => !l._pago && l._dias >= 0);
  if (!itens.length) return '';
  const resto = itens.length - A_SEGUIR;
  return html`
  <section class="ext-grupo">
    <header class="ext-grupo__topo"><h2><span class="rot">A seguir</span> <span class="ext-grupo__qtd">${itens.length}</span></h2></header>
    <ul class="ext-lista">${itens.slice(0, A_SEGUIR).map((l) => linhaExtrato(l, dados.contas))}</ul>
    ${resto > 0 ? html`<a class="cal-extrato" href="#/extrato">Ver mais ${resto} no Extrato</a>` : ''}
  </section>`;
}

function ano(dados, hoje) {
  const meses = agendaDoAno(dados, estado.ano, hoje);
  const teto = Math.max(1, ...meses.map((m) => Math.max(m.entradas, m.saidas)));
  const soma = (c) => meses.reduce((s, m) => s + m[c], 0);
  const t = Object.fromEntries(['recebido', 'aReceber', 'pago', 'aPagar', 'saldo'].map((c) => [c, soma(c)]));
  const atual = hoje.getFullYear() === estado.ano ? hoje.getMonth() : -1;
  return html`
  ${resumo(t)}
  <ol class="cal-ano">${meses.map((m) => html`
    <li><button type="button" data-ver-mes="${m.mes}" ${m.mes === atual ? html`aria-current="date"` : ''}>
      <span class="cal-ano__mes">${maiuscula(nomeMesCurto(m.mes))}</span>
      <span class="cal-ano__barras" aria-hidden="true"><i class="entra" style="width:${(m.entradas / teto) * 100}%"></i><i class="sai" style="width:${(m.saidas / teto) * 100}%"></i></span>
      <b class="${m.saldo < 0 ? 'sai' : 'entra'}">${m.entradas || m.saidas ? html`${m.saldo < 0 ? '−' : '+'}${valor(Math.abs(m.saldo))}` : html`<span class="suave">–</span>`}</b>
    </button></li>`)}
  </ol>`;
}

export function montarCalendario(alvo, dados) {
  const raiz = document.createElement('div');
  raiz.className = 'calendario';
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const cidade = dados.perfil?.cidade || CIDADE_PADRAO;
  const nomes = () => new Map(feriados(estado.ano, cidade).map((f) => [f.data, f.nome]));
  let agenda = null;
  let ativo = 1;
  let visto = ''; // as bolhas só chegam animadas quando o mês muda

  const renderizar = () => {
    const h = hoje();
    const noAtual = estado.ano === h.getFullYear() && (vista === 'ano' || estado.mes === h.getMonth());
    let corpo;
    if (vista === 'ano') { corpo = ano(dados, h); visto = ''; }
    else {
      agenda = agendaDoMes(dados, estado.ano, estado.mes, h);
      ativo = diaAtivo(agenda, h);
      const n = nomes();
      const chave = `${estado.ano}-${estado.mes}`;
      corpo = html`${resumo(agenda.totais)}${grade(agenda, ativo, h, n, chave !== visto)}${doDia(agenda, ativo, dados, n)}${aSeguir(agenda, ativo, dados)}`;
      visto = chave;
    }
    montar(raiz, html`
    <section class="extrato">
      <div class="cal-controles">
        <div class="segmento cal-vista" role="radiogroup" aria-label="Visão">
          ${[['mes', 'Mês'], ['ano', 'Ano']].map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="cal-vista" value="${v}" ${v === vista ? 'checked' : ''}><span>${t}</span></label>`)}
        </div>
        <button type="button" class="ext-hoje" data-mes="hoje" ${noAtual ? html`hidden aria-hidden="true" tabindex="-1"` : ''}>${icone('calendario', 16)}<span class="rot">Hoje</span></button>
      </div>
      <header class="cal-topo">
        <h1 class="cal-titulo" aria-live="polite">${vista === 'ano' ? estado.ano : html`${maiuscula(nomeMes(estado.mes))} <span>${estado.ano}</span>`}</h1>
        <button type="button" class="cal-seta" data-mes="-1" aria-label="Anterior">${icone('voltar', 20)}</button>
        <button type="button" class="cal-seta" data-mes="1" aria-label="Próximo">${icone('seta', 20)}</button>
      </header>
      ${corpo}
    </section>`);
  };

  const itemPorId = (id) => agenda?.dias.slice(1).flatMap((d) => d.itens).find((x) => String(x.id) === String(id));
  const det = criarDetalhe(dados, { itemPorId, atualizar: renderizar, renderizar });

  raiz.addEventListener('change', (e) => { if (e.target.name === 'cal-vista') { vista = e.target.value; renderizar(); } });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mes],[data-dia],[data-ver-mes],[data-abrir],[data-receber],[data-lancar]');
    if (!b) return;
    const d = b.dataset;
    if (d.mes) {
      if (d.mes === 'hoje') { voltarParaHoje(); escolhido = null; } else mudarMes(Number(d.mes) * (vista === 'ano' ? 12 : 1));
      renderizar();
    } else if (d.dia) {
      escolhido = { ano: estado.ano, mes: estado.mes, dia: Number(d.dia) };
      renderizar();
      $(`[data-dia="${d.dia}"]`, raiz)?.focus({ preventScroll: true });
    } else if (d.verMes) {
      estado.mes = Number(d.verMes);
      vista = 'mes';
      renderizar();
      scrollTo(0, 0);
    } else if (d.abrir) det.abrir(d.abrir);
    else if (d.receber) abrirRecebimento(dados, { ano: estado.ano, mes: estado.mes, tipo: d.receber, aoMudar: renderizar });
    else {
      abrirLancamento(dados, { modo: 'saida', dia: new Date(estado.ano, estado.mes, ativo), aoSalvar: renderizar });
    }
  });
  renderizar();
}
