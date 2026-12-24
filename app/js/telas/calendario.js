// Calendário (dez/2026): o mês inteiro numa grade, com o que entrou e saiu em
// cada dia. O que já aconteceu vem preenchido; o programado, só contornado.
// Tocar no dia mostra os lançamentos dele. "Ano" resume os doze meses.
import { html, montar, $ } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { estado, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { agendaDoMes, agendaDoAno, curto } from '../motor/agenda.js';
import { feriados, CIDADE_PADRAO } from '../motor/calendario.js';
import { dataISO, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { linhaExtrato } from './extrato.js';
import { criarDetalhe } from './detalhe.js';
import { abrirRecebimento } from './recebimento.js';
import { abrirLancamento } from './lancamento.js';

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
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

const olho = () => {
  const oculto = valoresOcultos();
  return html`<button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button>`;
};

function ladoResumo(classe, nome, ic, feito, falta, rotuloFeito, rotuloFalta) {
  const total = feito + falta;
  return html`
  <div class="cal-lado cal-lado--${classe}">
    <span class="cal-lado__nome">${icone(ic, 14)}<span class="rot">${nome}</span></span>
    <b class="cal-lado__total ${classe === 'entra' ? 'entra' : 'sai'}">${valor(total)}</b>
    <span class="cal-barra" aria-hidden="true"><i style="width:${total ? (feito / total) * 100 : 0}%"></i></span>
    <span class="cal-lado__parte"><span>${rotuloFeito}</span>${valor(feito)}</span>
    <span class="cal-lado__parte"><span>${rotuloFalta}</span>${valor(falta)}</span>
  </div>`;
}

function resumo(t, periodo) {
  return html`
  <div class="cal-cartao cal-resumo">
    <div class="cal-resumo__lados">
      ${ladoResumo('entra', 'Entradas', 'entrada', t.recebido, t.aReceber, 'Recebido', 'A receber')}
      ${ladoResumo('sai', 'Saídas', 'saida', t.pago, t.aPagar, 'Pago', 'A pagar')}
    </div>
    <p class="cal-sobra"><span>${t.saldo < 0 ? 'Falta' : 'Sobra'} ${periodo}</span><b class="${t.saldo < 0 ? 'sai' : 'entra'}">${valor(Math.abs(t.saldo))}</b>${olho()}</p>
  </div>`;
}

const marca = (classe, sinal, n, programado) => (n > 0
  ? html`<i class="cal-v cal-v--${classe} ${programado ? 'cal-v--prog' : ''}"><span class="valor">${sinal}${curto(n)}</span></i>` : '');

function grade(agenda, ativo, hoje, nomesFeriado) {
  const inicio = new Date(estado.ano, estado.mes, 1).getDay();
  const celulas = agenda.dias.slice(1).map((d, i) => {
    const dia = i + 1;
    const data = new Date(estado.ano, estado.mes, dia);
    const ehHoje = dataISO(data) === dataISO(hoje);
    const feriado = nomesFeriado.get(dataISO(data));
    const rotulo = [`${dia} de ${nomeMes(estado.mes)}`, feriado, d.itens.length ? `${d.itens.length} ${d.itens.length === 1 ? 'lançamento' : 'lançamentos'}` : 'sem lançamentos'].filter(Boolean).join(', ');
    return html`<button type="button" class="cal-dia ${ehHoje ? 'cal-dia--hoje' : ''} ${feriado || data.getDay() === 0 ? 'cal-dia--folga' : ''} ${d.atrasado ? 'cal-dia--atrasado' : ''}" data-dia="${dia}" aria-pressed="${dia === ativo}" aria-label="${rotulo}">
      <b>${dia}</b>
      ${marca('entra', '+', d.entrou, false)}${marca('entra', '+', d.vaiEntrar, true)}
      ${marca('sai', '−', d.saiu, false)}${marca('sai', '−', d.vaiSair, true)}
    </button>`;
  });
  // As pontas da grade mostram os dias dos meses vizinhos, só como referência.
  const fora = (de, n) => Array.from({ length: n }, (_, i) => html`<span class="cal-fora" aria-hidden="true"><b>${new Date(estado.ano, estado.mes, de + i).getDate()}</b></span>`);
  const total = celulas.length;
  return html`
  <div class="cal-cartao cal-grade">
    <div class="cal-semana" aria-hidden="true">${CURTOS.map((s) => html`<span>${s}</span>`)}</div>
    <div class="cal-dias">${fora(1 - inicio, inicio)}${celulas}${fora(total + 1, (7 - ((inicio + total) % 7)) % 7)}</div>
    <p class="cal-legenda"><span><i class="cal-amostra"></i>Já foi</span><span><i class="cal-amostra cal-amostra--prog"></i>Programado</span><span><i class="cal-amostra cal-amostra--atraso"></i>Atrasado</span></p>
  </div>`;
}

function doDia(agenda, dia, dados, nomesFeriado) {
  const data = new Date(estado.ano, estado.mes, dia);
  const itens = agenda.dias[dia].itens;
  const feriado = nomesFeriado.get(dataISO(data));
  return html`
  <section class="cal-doDia ext-grupo">
    <header class="ext-grupo__topo">
      <h2><span class="rot">${maiuscula(SEMANA[data.getDay()])}, ${dia}</span></h2>
      ${feriado ? html`<span class="suave pequeno">${feriado}</span>` : ''}
    </header>
    ${itens.length
      ? html`<ul class="ext-lista">${itens.map((l) => linhaExtrato(l, dados.contas))}</ul>`
      : html`<p class="ext-grupo__vazio">Nada neste dia.</p>`}
    <button type="button" class="botao botao--vidro cal-lancar" data-lancar>${icone('mais', 18)}<span class="rot">Lançar neste dia</span></button>
  </section>`;
}

function ano(dados, hoje) {
  const meses = agendaDoAno(dados, estado.ano, hoje);
  const teto = Math.max(1, ...meses.map((m) => Math.max(m.entradas, m.saidas)));
  const soma = (c) => meses.reduce((s, m) => s + m[c], 0);
  const t = Object.fromEntries(['recebido', 'aReceber', 'pago', 'aPagar', 'saldo'].map((c) => [c, soma(c)]));
  const atual = hoje.getFullYear() === estado.ano ? hoje.getMonth() : -1;
  return html`
  ${resumo(t, 'no ano')}
  <ol class="cal-cartao cal-ano">${meses.map((m) => html`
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

  const renderizar = () => {
    const h = hoje();
    const noAtual = estado.ano === h.getFullYear() && (vista === 'ano' || estado.mes === h.getMonth());
    let corpo;
    if (vista === 'ano') corpo = ano(dados, h);
    else {
      agenda = agendaDoMes(dados, estado.ano, estado.mes, h);
      ativo = diaAtivo(agenda, h);
      const n = nomes();
      corpo = html`${resumo(agenda.totais, 'no mês')}${grade(agenda, ativo, h, n)}${doDia(agenda, ativo, dados, n)}`;
    }
    montar(raiz, html`
    <section class="extrato">
      <header class="extrato__topo">
        <h1 class="extrato__titulo">Calendário</h1>
        <button type="button" class="ext-hoje" data-mes="hoje" ${noAtual ? html`hidden aria-hidden="true" tabindex="-1"` : ''}>${icone('calendario', 16)}<span class="rot">Hoje</span></button>
      </header>
      <div class="segmento cal-vista" role="radiogroup" aria-label="Visão">
        ${[['mes', 'Mês'], ['ano', 'Ano']].map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="cal-vista" value="${v}" ${v === vista ? 'checked' : ''}><span>${t}</span></label>`)}
      </div>
      <div class="ext-mes" role="group" aria-label="Período">
        <button type="button" class="ext-mes__seta" data-mes="-1" aria-label="Anterior">${icone('voltar', 20)}</button>
        <span class="ext-mes__nome" aria-live="polite">${vista === 'ano' ? estado.ano : html`${maiuscula(nomeMes(estado.mes))} <span class="suave">${estado.ano}</span>`}</span>
        <button type="button" class="ext-mes__seta" data-mes="1" aria-label="Próximo">${icone('seta', 20)}</button>
      </div>
      ${corpo}
    </section>`);
  };

  const itemPorId = (id) => agenda?.dias.slice(1).flatMap((d) => d.itens).find((x) => String(x.id) === String(id));
  const det = criarDetalhe(dados, { itemPorId, atualizar: renderizar, renderizar });

  raiz.addEventListener('change', (e) => { if (e.target.name === 'cal-vista') { vista = e.target.value; renderizar(); } });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mes],[data-dia],[data-ver-mes],[data-abrir],[data-receber],[data-lancar],[data-olho]');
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
    else if (b.hasAttribute('data-lancar')) {
      abrirLancamento(dados, { modo: 'saida', dia: new Date(estado.ano, estado.mes, ativo), aoSalvar: renderizar });
    } else { alternarOcultos(); renderizar(); }
  });
  renderizar();
}
