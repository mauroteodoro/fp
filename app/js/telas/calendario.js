// Calendário (dez/2026): uma agenda. Em cima, a fita com a semana (desliza para
// as outras semanas do mês e fica presa no alto ao rolar); embaixo, dia por dia, o
// que entra e o que sai. No mês atual a lista começa no que ficou pendente e em
// hoje; os dias que já passaram ficam atrás de um botão. "Ano" resume os doze meses.
// A seta embaixo da fita (toque ou puxe) abre a semana numa folhinha com o mês inteiro, só por
// agora: não é guardada em lugar nenhum e, ao sair do app, volta a fita (pedido do Mauro).
// Tocar num dia leva até ele, e ele se acende um instante enquanto os outros desfocam.
import { ligarPaginas } from '../ui/paginar.js';
import { html, montar, $, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { logoDoLancamento } from '../ui/logo-marca.js';
import { valor, valoresOcultos } from '../ui/valores.js';
import { estado, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { agendaDoMes, agendaDoAno } from '../motor/agenda.js';
import { prazo } from '../motor/extrato.js';
import { feriados, CIDADE_PADRAO } from '../motor/calendario.js';
import { dataISO, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { criarDetalhe } from './detalhe.js';
import { abrirRecebimento } from './recebimento.js';
import { abrirLancamento } from './lancamento.js';
import { abrirEvento, abrirMarcarEvento, abrirEventosDoPeriodo, linhaDoEvento, resumoDosEventos } from './evento.js';

const CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const LONGOS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
let vista = 'mes';
let escolhido = null; // { ano, mes, dia }
let comPassado = false; // mostra também os dias que já passaram do mês atual
let mesInteiro = false; // a folhinha no lugar da fita; nunca gravar (nem localStorage)
const ALTURA_DA_FITA = 64; // para onde a folhinha encolhe antes de virar fita
const FOCO = 1400; // quanto dura o destaque do dia tocado, em ms
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let voltarAoPadrao = null; // redesenha a tela aberta quando a folhinha se desfaz

document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !mesInteiro) return;
  mesInteiro = false;
  voltarAoPadrao?.();
});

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
  <div class="${classe}"><dt>${nome}</dt><dd><b>${valor(nome === 'Falta' && !valoresOcultos() ? -total : total)}</b>${falta > 0 ? html`<small>${rotulo} ${valor(falta)}</small>` : ''}</dd></div>`;
  return html`
  <dl class="cal-resumo">
    ${parte('entra', 'Entradas', t.recebido + t.aReceber, t.aReceber, 'a receber')}
    ${parte('sai', 'Saídas', t.pago + t.aPagar, t.aPagar, 'a pagar')}
    ${parte(t.saldo < 0 ? 'sai' : '', t.saldo < 0 ? 'Falta' : 'Sobra', Math.abs(t.saldo), 0, '')}
  </dl>`;
}

const temEntrada = (d) => d.entrou + d.vaiEntrar > 0;
const temSaida = (d) => d.saiu + d.vaiSair > 0;

/** Os botões dos dias, com as marcas de entrada e saída, e as vagas que completam as semanas. */
function botoesDosDias(agenda, marcado, hoje, nomesFeriado, comSemana) {
  const inicio = new Date(estado.ano, estado.mes, 1).getDay();
  const dias = agenda.dias.slice(1).map((d, i) => {
    const dia = i + 1;
    const data = new Date(estado.ano, estado.mes, dia);
    const iso = dataISO(data);
    const semana = data.getDay();
    const rotulo = [`${comSemana ? '' : `${LONGOS[semana]}, `}${dia} de ${nomeMes(estado.mes)}`, nomesFeriado.get(iso), d.itens.length ? `${d.itens.length} ${d.itens.length === 1 ? 'lançamento' : 'lançamentos'}` : 'sem lançamentos', d.eventos.length && `evento: ${d.eventos.map((s) => s.titulo).join(' e ')}`, d.atrasado && 'com conta atrasada'].filter(Boolean).join(', ');
    const classe = [iso === dataISO(hoje) && 'cal-dia--hoje', semana === 0 && 'cal-dia--domingo', nomesFeriado.has(iso) && 'cal-dia--feriado'].filter(Boolean).join(' ');
    return html`<button type="button" class="cal-dia ${classe}" data-dia="${dia}" aria-pressed="${dia === marcado}" aria-label="${rotulo}">
      ${comSemana ? html`<small>${CURTOS[semana]}</small>` : ''}<b>${dia}</b>
      <span class="cal-dia__marcas">${temEntrada(d) ? html`<i class="entra"></i>` : ''}${temSaida(d) ? html`<i class="sai"></i>` : ''}${d.eventos.length ? html`<i class="evento"></i>` : ''}</span>
    </button>`;
  });
  const vagas = (n) => Array.from({ length: n }, () => html`<span class="cal-vaga"></span>`);
  return html`${vagas(inicio)}${dias}${vagas((7 - ((inicio + dias.length) % 7)) % 7)}`;
}

/** A semana do dia marcado; deslizando, as outras do mês. */
const fita = (agenda, ativo, hoje, nomesFeriado) => html`<div class="cal-fita"><div class="cal-fita__dias">${botoesDosDias(agenda, ativo, hoje, nomesFeriado, true)}</div></div>`;

/** O mês inteiro numa folha só, como um calendário de parede, com os feriados no pé. */
function folhinha(agenda, marcado, hoje, nomesFeriado) {
  const doMes = [...nomesFeriado].filter(([iso]) => Number(iso.slice(0, 4)) === estado.ano && Number(iso.slice(5, 7)) === estado.mes + 1).sort();
  return html`
  <div class="cal-folhinha">
    <div class="cal-folhinha__semana" aria-hidden="true">${CURTOS.map((d) => html`<span>${d}</span>`)}</div>
    <div class="cal-folhinha__dias">${botoesDosDias(agenda, marcado, hoje, nomesFeriado, false)}</div>
    ${doMes.length ? html`<p class="cal-folhinha__feriados">${doMes.map(([iso, nome]) => html`<span><b>${Number(iso.slice(8))}</b> ${nome}</span>`)}</p>` : ''}
  </div>`;
}

function linha(l, dados, categorias) {
  const conta = dados.contas.find((c) => c.id === l.contaId)?.nome;
  const extras = l._tipo === 'media' ? 'Previsão, ainda não lançada' : l._calculado ? 'Do seu simulador' : [
    l._transferencia ? 'Transferência' : l.isAjuste ? 'Ajuste de saldo' : l.categoria,
    conta,
    l.totalParcelas ? `${l.parcelaAtual}/${l.totalParcelas}` : null,
  ].filter(Boolean).join(' · ');
  const desenho = l._transferencia ? icone('transferir', 20) : l._calculado ? icone('dinheiro', 20) : logoDoLancamento(l, dados, categorias);
  const neutro = l._transferencia || l.isAjuste;
  return html`
  <li><button type="button" class="cal-linha" ${l._tipo === 'media' ? html`data-media` : l._calculado ? html`data-receber="${l._tipo}"` : html`data-abrir="${l.id}"`}>
    <span class="cal-linha__ic">${desenho}</span>
    <span class="cal-linha__texto"><b>${l.descricao || 'Sem descrição'}</b>${extras ? html`<small>${extras}</small>` : ''}</span>
    <span class="cal-linha__fim"><b class="${neutro ? '' : l._receita ? 'entra' : 'sai'}">${l._receita ? '+' : '−'}${valor(Math.abs(l._valor))}</b>${
      l._pago ? html`<small class="cal-linha__ok">${icone('pagar', 12)}<span class="rot">${l._receita ? 'Recebido' : 'Pago'}</span></small>`
      : html`<small class="${l._dias < 0 ? (l._receita ? 'cal-linha__espera' : 'cal-linha__atraso') : ''}">${prazo(l._dias, l._receita).replace('Atrasado há', 'Atrasado')}</small>`}</span>
  </button></li>`;
}

/** Os dias em sequência: o número grande à esquerda, os lançamentos no cartão. */
function lista(agenda, ativo, hoje, dados, nomesFeriado) {
  const categorias = listaDeCategorias(dados);
  const noAtual = estado.ano === hoje.getFullYear() && estado.mes === hoje.getMonth();
  const diaHoje = noAtual ? hoje.getDate() : 0;
  const secao = (dia, itens = agenda.dias[dia].itens, eventos = agenda.dias[dia].eventos) => {
    const data = new Date(estado.ano, estado.mes, dia);
    const feriado = nomesFeriado.get(dataISO(data));
    return html`
    <section class="cal-secao ${dia === diaHoje ? 'cal-secao--hoje' : ''}" data-secao="${dia}" aria-label="${dia} de ${nomeMes(estado.mes)}">
      <div class="cal-secao__data"><b>${dia}</b><small>${dia === diaHoje ? 'hoje' : CURTOS[data.getDay()]}</small></div>
      <div class="cal-secao__cartao">
        ${feriado ? html`<p class="cal-secao__feriado">${feriado}</p>` : ''}
        ${eventos.length ? html`<ul>${eventos.map(linhaDoEvento)}</ul>` : ''}
        ${itens.length ? html`<ul>${itens.map((l) => linha(l, dados, categorias))}</ul>` : eventos.length ? '' : html`<p class="cal-secao__vazio">Nada neste dia</p>`}
        ${dia === ativo ? html`<div class="cal-acoes"><button type="button" class="cal-lancar" data-lancar aria-label="Lançar neste dia">${icone('mais', 18)}<span class="rot">Lançar</span></button><button type="button" class="cal-lancar" data-marcar aria-label="Marcar evento neste dia">${icone('calendario', 18)}<span class="rot">Marcar evento</span></button></div>` : ''}
      </div>
    </section>`;
  };
  const divisa = (t) => html`<h2 class="cal-divisa">${t}</h2>`;
  const mostra = agenda.dias.map((d, dia) => dia).slice(1).filter((dia) => agenda.dias[dia].itens.length || agenda.dias[dia].eventos.length || dia === ativo || dia === diaHoje);
  if (!mostra.length) return '';
  if (!noAtual) return html`<div class="cal-agenda">${mostra.map((dia) => secao(dia))}</div>`;

  const antes = mostra.filter((dia) => dia < diaHoje);
  const depois = mostra.filter((dia) => dia > diaHoje);
  const pendentes = antes.map((dia) => [dia, agenda.dias[dia].itens.filter((l) => !l._pago), agenda.dias[dia].eventos.filter((s) => s.fase === 'fechar')]).filter(([, itens, eventos]) => itens.length || eventos.length);
  return html`
  <div class="cal-agenda">
    ${antes.length ? html`<button type="button" class="cal-passado" data-passado aria-expanded="${String(comPassado)}"><span class="rot">${comPassado ? 'Esconder os dias que já passaram' : 'Ver os dias que já passaram'}</span></button>` : ''}
    ${comPassado ? antes.map((dia) => secao(dia)) : pendentes.length ? html`${divisa('Ficou pendente')}${pendentes.map(([dia, itens, eventos]) => secao(dia, itens, eventos))}${divisa('Hoje')}` : ''}
    ${secao(diaHoje)}
    ${depois.length ? html`${divisa('Ainda vem neste mês')}${depois.map((dia) => secao(dia))}` : ''}
  </div>`;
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
  comPassado = false;
  escolhido = null;
  const raiz = document.createElement('div');
  raiz.className = 'calendario';
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const cidade = dados.perfil?.cidade || CIDADE_PADRAO;
  const nomes = () => new Map(feriados(estado.ano, cidade).map((f) => [f.data, f.nome]));
  let agenda = null;
  let ativo = 1;

  const doEscolhido = () => (escolhido?.ano === estado.ano && escolhido?.mes === estado.mes ? ativo : 0);
  const diasDoMes = (h, n) => (mesInteiro ? folhinha(agenda, doEscolhido(), h, n) : fita(agenda, ativo, h, n));

  const rotuloDePuxar = () => (mesInteiro ? 'Ver só a semana' : 'Ver o mês inteiro');

  const renderizar = () => {
    const h = hoje();
    const noAtual = estado.ano === h.getFullYear() && (vista === 'ano' || estado.mes === h.getMonth());
    let corpo;
    if (vista === 'ano') corpo = ano(dados, h);
    else {
      agenda = agendaDoMes(dados, estado.ano, estado.mes, h);
      ativo = diaAtivo(agenda, h);
      const n = nomes();
      corpo = html`${resumo(agenda.totais)}${resumoDosEventos(agenda)}
      ${diasDoMes(h, n)}
      <button type="button" class="cal-puxar" data-puxar aria-expanded="${String(mesInteiro)}" aria-label="${rotuloDePuxar()}" title="${rotuloDePuxar()}">${icone('baixo', 20)}</button>
      ${lista(agenda, ativo, h, dados, n)}`;
    }
    montar(raiz, html`
    <section class="extrato" data-pagina>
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
    mostrarSemana(ativo, false);
  };

  /** Abre a semana no mês inteiro, ou recolhe: a folha cresce e encolhe, e a lista acompanha. */
  const trocarDias = (abrir) => {
    if (abrir === mesInteiro) return;
    mesInteiro = abrir;
    acompanhar = false;
    const puxador = $('.cal-puxar', raiz);
    puxador.setAttribute('aria-expanded', String(abrir));
    puxador.title = rotuloDePuxar();
    puxador.setAttribute('aria-label', rotuloDePuxar());
    const velho = $('.cal-fita, .cal-folhinha', raiz);
    const por = () => {
      const caixa = document.createElement('div');
      montar(caixa, diasDoMes(hoje(), nomes()));
      const novo = caixa.firstElementChild;
      velho.replaceWith(novo);
      mostrarSemana(ativo, false);
      return novo;
    };
    const mexer = (el, de, ate) => el.animate([{ height: `${de}px`, overflow: 'hidden', opacity: abrir ? 0.4 : 1 }, { height: `${ate}px`, overflow: 'hidden', opacity: abrir ? 1 : 0.2 }], { duration: abrir ? 320 : 220, easing: 'cubic-bezier(.22,.9,.28,1)' });
    if (calmo()) { por(); return; }
    if (abrir) {
      const de = velho.offsetHeight, novo = velho.matches('.cal-folhinha') ? velho : por();
      mexer(novo, de, novo.offsetHeight);
    } else {
      mexer(velho, velho.offsetHeight, ALTURA_DA_FITA).finished.then(() => { if (!mesInteiro && velho.isConnected) por(); }, () => {});
    }
  };
  voltarAoPadrao = () => { if (raiz.isConnected && vista === 'mes') renderizar(); };

  /** Leva a fita até a semana do dia. */
  function mostrarSemana(dia, suave) {
    const dias = $('.cal-fita__dias', raiz); // a folhinha já mostra todas as semanas
    const alvoDia = dias?.querySelector(`[data-dia="${dia}"]`);
    if (!alvoDia) return;
    const domingo = [...dias.children].indexOf(alvoDia);
    const inicio = dias.children[domingo - (domingo % 7)];
    dias.scrollTo({ left: inicio.offsetLeft - dias.firstElementChild.offsetLeft, behavior: suave ? 'smooth' : 'instant' });
  }

  /** Rolando com o dedo, a fita acompanha o dia que está no alto da lista. */
  let acompanhar = false;
  const aoRolar = () => {
    if (!raiz.isConnected) { removeEventListener('scroll', aoRolar); return; }
    const barra = $('.cal-fita', raiz);
    if (!acompanhar || !barra) return;
    const linhaDoAlto = barra.getBoundingClientRect().bottom + 24;
    const secoes = [...raiz.querySelectorAll('[data-secao]')];
    const s = secoes.findLast((x) => x.getBoundingClientRect().top <= linhaDoAlto);
    const dia = s?.dataset.secao ?? String(ativo);
    const marcado = $('.cal-dia[aria-pressed="true"]', raiz);
    if (marcado?.dataset.dia === dia) return;
    marcado?.setAttribute('aria-pressed', 'false');
    $(`.cal-dia[data-dia="${dia}"]`, raiz)?.setAttribute('aria-pressed', 'true');
    mostrarSemana(Number(dia), true);
  };
  addEventListener('scroll', aoRolar, { passive: true });
  // só segue quem rola a lista; deslizar a própria fita não muda o dia
  const soltar = (e) => { acompanhar = !e.target.closest?.('.cal-fita'); };
  raiz.addEventListener('touchmove', soltar, { passive: true });
  raiz.addEventListener('wheel', soltar, { passive: true });

  /** O dia tocado se acende e os outros desfocam; em pouco mais de um segundo tudo volta. */
  let apagarFoco = () => {};
  const acender = (secao) => {
    const agendaEl = secao.parentElement;
    secao.classList.add('cal-secao--foco');
    agendaEl.classList.add('cal-agenda--foco');
    const fim = setTimeout(() => apagarFoco(), FOCO);
    apagarFoco = () => {
      clearTimeout(fim);
      apagarFoco = () => {};
      agendaEl.classList.remove('cal-agenda--foco'); // a seção escolhida perde o brilho junto, na mesma transição
      setTimeout(() => secao.classList.remove('cal-secao--foco'), 450);
    };
  };
  /** Chama `feito` quando a rolagem até a seção parar (o Safari antigo não avisa o fim dela). */
  const quandoParar = (secao, feito) => {
    let antes = NaN, parado = 0;
    const limite = performance.now() + 1200;
    const ver = () => {
      if (!secao.isConnected) return;
      const y = secao.getBoundingClientRect().top;
      parado = Math.abs(y - antes) < 0.5 ? parado + 1 : 0;
      antes = y;
      if (parado >= 4 || performance.now() > limite) feito(); else requestAnimationFrame(ver);
    };
    requestAnimationFrame(ver);
  };
  // quem já voltou a mexer na tela não espera o foco acabar
  for (const gesto of ['touchmove', 'wheel']) raiz.addEventListener(gesto, () => apagarFoco(), { passive: true });

  const irAoDia = (dia) => {
    apagarFoco();
    const h = hoje();
    acompanhar = false;
    escolhido = { ano: estado.ano, mes: estado.mes, dia };
    if (estado.ano === h.getFullYear() && estado.mes === h.getMonth() && dia < h.getDate()) comPassado = true;
    renderizar();
    $(`.cal-dia[data-dia="${dia}"]`, raiz)?.focus({ preventScroll: true });
    const secao = $(`[data-secao="${dia}"]`, raiz);
    if (!secao) return;
    secao.scrollIntoView({ block: 'start', behavior: calmo() ? 'instant' : 'smooth' });
    quandoParar(secao, () => acender(secao));
  };

  const itemPorId = (id) => agenda?.dias.slice(1).flatMap((d) => d.itens).find((x) => String(x.id) === String(id));
  const det = criarDetalhe(dados, { itemPorId, atualizar: renderizar, renderizar });

  raiz.addEventListener('change', (e) => {
    if (e.target.name === 'cal-vista') { vista = e.target.value; renderizar(); }
  });
  // a seta também se puxa: para baixo abre o mês, para cima recolhe
  let puxada = null;
  raiz.addEventListener('pointerdown', (e) => { puxada = e.target.closest('[data-puxar]') ? { y: e.clientY, foi: false } : null; });
  raiz.addEventListener('pointermove', (e) => {
    const dy = puxada ? e.clientY - puxada.y : 0;
    if (!puxada || puxada.foi || Math.abs(dy) < 12) return;
    puxada.foi = true;
    trocarDias(dy > 0);
  });
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-puxar]')) {
      if (!puxada?.foi) trocarDias(!mesInteiro);
      puxada = null;
      return;
    }
    const b = e.target.closest('[data-mes],[data-dia],[data-ver-mes],[data-abrir],[data-receber],[data-media],[data-lancar],[data-passado],[data-evento],[data-eventos],[data-marcar]');
    if (!b) return;
    const d = b.dataset;
    if (d.mes) {
      comPassado = false;
      acompanhar = false;
      if (d.mes === 'hoje') { voltarParaHoje(); escolhido = null; } else mudarMes(Number(d.mes) * (vista === 'ano' ? 12 : 1));
      renderizar();
    } else if (d.dia) irAoDia(Number(d.dia));
    else if (d.evento) abrirEvento(dados, d.evento, { aoMudar: renderizar });
    else if (b.hasAttribute('data-eventos')) abrirEventosDoPeriodo(dados, { aoMudar: renderizar });
    else if (b.hasAttribute('data-marcar')) abrirMarcarEvento(dados, { dia: new Date(estado.ano, estado.mes, ativo), aoMudar: renderizar });
    else if (b.hasAttribute('data-passado')) {
      comPassado = !comPassado;
      if (!comPassado) escolhido = null; // o dia aberto pode ter sido escondido
      renderizar();
    } else if (d.verMes) {
      estado.mes = Number(d.verMes);
      vista = 'mes';
      comPassado = false;
      renderizar();
      scrollTo(0, 0);
    } else if (d.abrir) det.abrir(d.abrir);
    else if (b.hasAttribute('data-media')) avisar('É só uma previsão pela sua média. Quando o dinheiro cair, lance a entrada.');
    else if (d.receber) abrirRecebimento(dados, { ano: estado.ano, mes: estado.mes, tipo: d.receber, aoMudar: renderizar });
    else {
      abrirLancamento(dados, { modo: 'saida', dia: new Date(estado.ano, estado.mes, ativo), aoSalvar: renderizar });
    }
  });
  // o dedo para os lados passa o mês (ou o ano), como as setas
  ligarPaginas(raiz, {
    area: '[data-pagina]',
    partes: (el) => [...el.children].filter((x) => !x.matches('.cal-controles')),
    ir: (d) => raiz.querySelector(`.cal-seta[data-mes="${d}"]`)?.click(),
  });
  renderizar();
}
