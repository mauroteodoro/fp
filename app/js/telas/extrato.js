// Extrato do Norte (dez/2026): tudo o que está lançado no mês, pago e a pagar,
// sem misturar entrada com saída. Duas abas (Saídas / Entradas) e, em cada uma,
// "A pagar" (vencimento mais próximo primeiro, atrasados no topo) e "Já pago"
// (mais recente primeiro, com a marca de pago). Visual de app de banco: fundo
// claro, título grande, listas com divisória fina e valor à direita, saldo com
// olho (o do cabeçalho). No celular o resumo do mês fica numa linha e abre numa folha: a primeira
// coisa que se vê é a lista. O botão "Novo" abre o formulário de gasto, entrada ou transferência.
import { html, montar, $, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, valoresOcultos } from '../ui/valores.js';
import { estado, mudarMes, voltarParaHoje, focoExtrato } from '../ui/estado.js';
import { extratoDoMes, item, prazo } from '../motor/extrato.js';
import { juntarPartes, docsDaDivisao, nomesDasFormas } from '../motor/dividir.js';
import { formatarMoeda, paraNumero, arredondar } from '../motor/dinheiro.js';
import { nomeMes } from '../motor/datas.js';
import { previstasDoMes } from '../motor/recebimentos.js';
import { abrirRecebimento } from './recebimento.js';
import { projecaoMensal, porqueDiferente } from '../motor/projecao.js';
import { daSobraAoSaldo } from '../motor/conciliar.js';
import { topoFolha } from '../ui/campos.js';
import { detalheMes } from './painel.js';
import { abrirFolha } from '../ui/folha.js';
import { blocoProjecao, abrirProjecao } from './projecao-saldos.js';
import { criarDetalhe } from './detalhe.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { logoDoLancamento } from '../ui/logo-marca.js';
import { rotuloFixa } from '../motor/lancamentos.js';

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const ABAS = {
  saidas: { nome: 'Saídas', pendentes: 'A pagar', feitos: 'Já pago', marca: 'Pago', vazioP: 'Nada a pagar neste mês.', vazioF: 'Nada pago ainda neste mês.' },
  entradas: { nome: 'Entradas', pendentes: 'A receber', feitos: 'Já recebido', marca: 'Recebido', vazioP: 'Nada a receber neste mês.', vazioF: 'Nada recebido ainda neste mês.' },
};
let aba = 'saidas';
/** Quem está vendo Entradas quer lançar uma entrada (o + do menu, em main.js). */
export const vendoEntradas = () => aba === 'entradas';

/** O mês com o que está lançado e as entradas que o simulador calcula. */
function doMes(dados, hoje) {
  const ex = extratoDoMes(dados.lancamentos, estado.ano, estado.mes, hoje, previstasDoMes(dados, estado.ano, estado.mes));
  const juntar = (lado) => ({ pendentes: juntarPartes(lado.pendentes), feitos: juntarPartes(lado.feitos) });
  return { ...ex, saidas: juntar(ex.saidas), entradas: juntar(ex.entradas) };
}

/** Paga de mais de um jeito: as formas desta linha e, se ela não é a compra toda, de quanto é parte. */
function formasDaLinha(l, dados) {
  if (!l.divisaoId) return null;
  const total = arredondar(docsDaDivisao(l, dados.lancamentos).reduce((s, d) => s + paraNumero(d.valor), 0));
  const formas = nomesDasFormas(l._formas || [l.forma]);
  return Math.abs(total - l._valor) < 0.005 ? formas : `${formas}, parte de ${valoresOcultos() ? 'um total' : formatarMoeda(total)}`;
}

/** As linhas do extrato em outra tela. `semData`: no Dia a dia, o dia já está no título. */
export function linhasExtrato(itens, dados, { semData = false } = {}) {
  const categorias = listaDeCategorias(dados);
  return juntarPartes(itens).map((l) => linha(l, dados, ABAS[l._receita ? 'entradas' : 'saidas'], categorias, semData));
}

function linha(l, dados, ab, categorias, semData) {
  const conta = dados.contas.find((c) => c.id === l.contaId)?.nome;
  const extras = l._tipo === 'media' ? 'Previsão, ainda não lançada' : l._calculado ? (l._editado ? 'Valor editado por você' : 'Do seu simulador') : [
    l.categoria,
    formasDaLinha(l, dados) || conta,
    l.isRecorrente ? rotuloFixa(l) : null,
    l.totalParcelas ? `${l.parcelaAtual}/${l.totalParcelas}` : null,
    l._transferencia ? 'Entre suas contas, fora do total' : null,
    l.isAjuste ? 'Ajuste de saldo' : null,
  ].filter(Boolean).join(' · ');
  const d = l._data;
  const status = l._pago
    ? html`<small class="ext-linha__status ext-linha__status--ok">${icone('pagar', 12)}<span class="rot">${ab.marca}</span></small>`
    : html`<small class="ext-linha__status ${l._atrasado ? 'ext-linha__status--atrasado' : l._dias <= 3 ? 'ext-linha__status--perto' : ''}">${l._calculado && l._dias <= 0 ? 'Toque para efetivar' : prazo(l._dias, l._receita)}</small>`;
  return html`
  <li>
    <button type="button" class="ext-linha ${l._pago ? 'ext-linha--feito' : ''}" ${l._tipo === 'media' ? html`data-media` : l._calculado ? html`data-receber="${l._tipo}"` : html`data-abrir="${l.id}"`}>
      <span class="ext-linha__marca">${logoDoLancamento(l, dados, categorias)}${semData ? '' : html`<small class="ext-linha__dia ${l._atrasado ? 'atrasado' : ''}">${d ? html`<b>${d.getDate()}</b> ${SEMANA[d.getDay()]}` : '–'}</small>`}</span>
      <span class="ext-linha__texto"><b>${l.descricao || 'Sem descrição'}</b>${extras ? html`<small>${extras}</small>` : ''}</span>
      <span class="ext-linha__fim"><b class="${l._transferencia || l.isAjuste ? '' : l._receita ? 'entra' : 'sai'}">${l._receita ? '+' : '−'}${valor(Math.abs(l._valor))}</b>${status}</span>
    </button>
  </li>`;
}

function grupo(titulo, total, itens, vazio, dados, ab, classe = '') {
  const categorias = listaDeCategorias(dados);
  return html`
  <section class="ext-grupo ${classe}">
    <header class="ext-grupo__topo">
      <h2><span class="rot">${titulo}</span> <span class="ext-grupo__qtd">${itens.length}</span></h2>
      ${itens.length ? html`<span class="num">${valor(total)}</span>` : ''}
    </header>
    ${itens.length
      ? html`<ul class="ext-lista">${itens.map((l) => linha(l, dados, ab, categorias))}</ul>`
      : html`<p class="ext-grupo__vazio">${vazio}</p>`}
  </section>`;
}

function listas(dados, hoje) {
  const ex = doMes(dados, hoje);
  const ab = ABAS[aba];
  const lado = ex[aba];
  const t = ex.totais;
  const totP = aba === 'saidas' ? t.aPagar : t.aReceber;
  const totF = aba === 'saidas' ? t.pago : t.recebido;
  const atrasados = lado.pendentes.filter((l) => l._atrasado);
  return html`
  ${aba === 'saidas' && atrasados.length ? html`
  <p class="ext-alerta">${icone('alerta', 16)}<span class="rot">${atrasados.length} ${atrasados.length === 1 ? 'conta atrasada' : 'contas atrasadas'} · ${valor(t.atrasado)}</span></p>` : ''}
  ${grupo(ab.pendentes, totP, lado.pendentes, ab.vazioP, dados, ab, 'ext-grupo--pendente')}
  ${grupo(ab.feitos, totF, lado.feitos, ab.vazioF, dados, ab, 'ext-grupo--feito')}`;
}

/** O mês aberto na projeção, ou null se ele já passou ou está longe demais. */
function mesProjetado(dados, hoje) {
  const k = estado.ano * 12 + estado.mes - (hoje.getFullYear() * 12 + hoje.getMonth());
  return k < 0 || k > 35 ? null : projecaoMensal(dados, hoje, { meses: Math.max(12, k + 1) }).meses[k];
}

/** O mês sobra aqui e falta na projeção (ou o contrário): diz por quê. */
function avisoProjecao(dados, hoje, saldo) {
  const m = mesProjetado(dados, hoje);
  const d = m && porqueDiferente(m, saldo);
  if (!d) return '';
  return html`<button type="button" class="ext-porque" data-porque>
    <span><b>${d.titulo}</b><small>${d.partes.map((p, i) => (typeof p === 'string' ? (i ? p : maiuscula(p)) : valor(p.v)))}. Termina em <span class="${m.fim < 0 ? 'sai' : 'entra'}">${valor(m.fim)}</span>.</small></span>${icone('seta', 16)}</button>`;
}

/** "Sobra de dezembro" ou "Janeiro fecha negativo", que vem com o sinal de menos: a palavra saldo fica só para o que há nas contas. */
const rotuloMes = (n, mes) => (valoresOcultos() ? `Resultado de ${nomeMes(mes)}` : n < -0.005 ? `${maiuscula(nomeMes(mes))} fecha negativo` : `Sobra de ${nomeMes(mes)}`);

const ehMesAtual = (hoje) => estado.ano === hoje.getFullYear() && estado.mes === hoje.getMonth();

/** No mês atual: quanto há nas contas e por que não é igual à sobra do mês. */
function avisoContas(dados, hoje) {
  if (!ehMesAtual(hoje) || !dados.contas.length) return '';
  const c = daSobraAoSaldo(dados, hoje);
  if (Math.abs(c.diferenca) < 0.005) return '';
  return html`<button type="button" class="ext-porque" data-contas-hoje>
    <span><b>Nas suas contas hoje: ${valor(c.total)}</b><small>É outro número porque junta dinheiro de outros meses, não só o de ${nomeMes(c.mes)}. Toque para ver a conta.</small></span>${icone('seta', 16)}</button>`;
}

const PARTES = {
  inicial: 'Saldo que você informou ao criar as contas',
  outrosMeses: 'Lançamentos de outros meses',
  ajustes: 'Ajustes de saldo feitos neste mês',
  marcados: 'Recebimentos que já estavam no saldo',
  resto: 'Outras movimentações',
};

/** A conta inteira, do saldo do mês até o que há nas contas. */
function detalheContas(c) {
  const nome = nomeMes(c.mes);
  const linha = (n) => html`<span class="${n < 0 ? 'sai' : 'entra'}">${n < 0 ? '−' : '+'}${valor(Math.abs(n))}</span>`;
  return html`
    ${topoFolha('Por que é diferente?')}
    <p class="ini-explica">O resultado de ${nome} olha só para o mês: o que entra menos o que sai. O que há nas contas junta tudo, inclusive dinheiro de antes e ajustes de saldo.</p>
    <dl class="ini-conta-mes">
      <div><dt>${rotuloMes(c.sobra, c.mes)}</dt><dd>${linha(c.sobra)}</dd></div>
      ${c.aReceber > 0.005 ? html`<div><dt>Ainda não entrou</dt><dd>${linha(-c.aReceber)}</dd></div>` : ''}
      ${c.aPagar > 0.005 ? html`<div><dt>Ainda não saiu</dt><dd>${linha(c.aPagar)}</dd></div>` : ''}
      ${Math.abs(c.deFora) > 0.005 ? html`<div><dt>Fora da conta de ${nome}</dt><dd>${linha(c.deFora)}</dd></div>` : ''}
      ${c.partes.map((x) => html`<div class="ini-conta-mes__sub"><dt>${PARTES[x.tipo]}</dt><dd>${x.valor < 0 ? '−' : '+'}${valor(Math.abs(x.valor))}</dd></div>`)}
      <div class="ini-conta-mes__total"><dt>Nas suas contas hoje</dt><dd class="${c.total < 0 ? 'sai' : ''}">${valor(c.total)}</dd></div>
    </dl>`;
}

function resumo(dados, hoje) {
  const { totais: t } = doMes(dados, hoje);
  return html`
  <div class="ext-saldo">
    <div class="ext-saldo__topo">
      <span>${rotuloMes(t.saldo, estado.mes)}</span>
    </div>
    <div class="ext-saldo__valor ${t.saldo < 0 ? 'negativo' : ''}">${valorGrande(valoresOcultos() ? Math.abs(t.saldo) : t.saldo)}</div>
    <p class="ext-saldo__nota">O que entra menos o que sai neste mês, pago ou não</p>
    <dl class="ext-saldo__partes">
      <div class="entra"><dt>${icone('entrada', 14)}<span class="rot">Entradas</span></dt><dd>${valor(t.entradas)}</dd></div>
      <div class="sai"><dt>${icone('saida', 14)}<span class="rot">Saídas</span></dt><dd>${valor(t.saidas)}</dd></div>
      <div><dt>Falta pagar</dt><dd>${valor(t.aPagar)}</dd></div>
    </dl>
  </div>
  ${avisoContas(dados, hoje)}
  ${avisoProjecao(dados, hoje, t.saldo)}
  ${blocoProjecao(dados, estado.ano, estado.mes)}`;
}

/** No celular o resumo é uma linha só, para a lista começar no alto; tocar abre a folha dele. */
function linhaResumo(dados, hoje) {
  const { totais: t } = doMes(dados, hoje);
  return html`
  <button type="button" class="ext-resumo" data-ver-resumo aria-haspopup="dialog"><span>${rotuloMes(t.saldo, estado.mes)}</span><b class="${valoresOcultos() ? '' : t.saldo < -0.005 ? 'sai' : 'entra'}">${valor(valoresOcultos() ? Math.abs(t.saldo) : t.saldo)}</b>${icone('seta', 16)}</button>`;
}

function abas(dados, hoje) {
  const ex = doMes(dados, hoje);
  return html`
  <div class="ext-abas" role="tablist" aria-label="Tipo">
    ${Object.entries(ABAS).map(([id, a]) => {
      const n = ex[id].pendentes.length;
      return html`<button type="button" role="tab" class="ext-aba ext-aba--${id}" data-aba="${id}" aria-selected="${id === aba}">${icone(id === 'saidas' ? 'saida' : 'entrada', 16)}<span class="rot">${a.nome}</span>${n ? html` <span class="ext-aba__qtd" title="${n} ${id === 'saidas' ? 'a pagar' : 'a receber'}">${n}</span>` : ''}</button>`;
    })}
  </div>`;
}

const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * "Hoje" fica na linha do título, longe das setas, e sempre ocupa o mesmo
 * espaço: no mês atual só fica invisível. Assim nada muda de lugar ao trocar de mês.
 */
function botaoHoje(hoje) {
  const noMesAtual = estado.ano === hoje.getFullYear() && estado.mes === hoje.getMonth();
  return html`<button type="button" class="ext-hoje" data-mes="hoje" ${noMesAtual ? html`hidden aria-hidden="true" tabindex="-1"` : ''}>${icone('calendario', 16)}<span class="rot">Hoje</span></button>`;
}

/** Barra do mês: setas presas nas pontas e o nome no meio, numa linha só. */
function barraMes() {
  return html`
  <div class="ext-mes" role="group" aria-label="Mês exibido">
    <button type="button" class="ext-mes__seta" data-mes="-1" aria-label="Mês anterior">${icone('voltar', 20)}</button>
    <span class="ext-mes__nome" aria-live="polite">${maiuscula(nomeMes(estado.mes))} <span class="suave">${estado.ano}</span></span>
    <button type="button" class="ext-mes__seta" data-mes="1" aria-label="Próximo mês">${icone('seta', 20)}</button>
  </div>`;
}

export function telaExtrato(dados, hoje = new Date()) {
  return html`
  <section class="extrato extrato--mes">
    <header class="extrato__topo">
      <h1 class="extrato__titulo">Extrato</h1>
      <span class="extrato__acoes">${botaoHoje(hoje)}<a class="ext-cal" href="#/importar" aria-label="Importar extrato do banco">${icone('importar', 20)}</a><a class="ext-cal" href="#/calendario" aria-label="Ver no calendário">${icone('calendario', 20)}</a></span>
    </header>
    <div class="col">${barraMes()}
    <div class="so-pc" data-resumo>${resumo(dados, hoje)}</div>
    <div class="ext-resumo-celular" data-linha-resumo>${linhaResumo(dados, hoje)}</div></div>
    <div class="col col--b"><div data-abas>${abas(dados, hoje)}</div>
    <div data-lista class="ext-listas">${listas(dados, hoje)}</div></div>
  </section>`;
}

/** Monta o extrato em `raiz` e liga os eventos. Redesenha a si mesmo depois de gravar. */
export function montarExtrato(alvo, dados) {
  // Um contêiner novo a cada montagem: sair e entrar de novo não duplica os eventos.
  const raiz = document.createElement('div');
  raiz.className = 'extrato-raiz';
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const renderizar = () => montar(raiz, telaExtrato(dados, hoje()));
  const atualizar = () => {
    montar($('[data-resumo]', raiz), resumo(dados, hoje()));
    montar($('[data-linha-resumo]', raiz), linhaResumo(dados, hoje()));
    montar($('[data-abas]', raiz), abas(dados, hoje()));
    montar($('[data-lista]', raiz), listas(dados, hoje()));
  };
  const itemPorId = (id) => {
    const ex = doMes(dados, hoje());
    const doMesmo = (x) => String(x.id) === String(id);
    const naLista = [...ex.saidas.pendentes, ...ex.saidas.feitos, ...ex.entradas.pendentes, ...ex.entradas.feitos].find(doMesmo);
    if (naLista) return naLista;
    // a busca acha lançamentos antigos sem vencimento, que nenhum mês mostra: abre assim mesmo
    const solto = dados.lancamentos.find(doMesmo);
    return solto && item(solto, estado.ano, estado.mes, hoje());
  };
  const det = criarDetalhe(dados, { itemPorId, atualizar, renderizar: atualizar });

  /** O que se toca no resumo, na tela (computador) ou na folha (celular). Com a folha aberta, a conta abre por cima e a seta volta ao resumo. */
  const tocarResumo = (e) => {
    const b = e.target.closest('[data-projecao],[data-porque],[data-contas-hoje]');
    if (!b) return false;
    if (b.hasAttribute('data-porque')) abrirFolha(detalheMes(mesProjetado(dados, hoje()), { noExtrato: true }), { rotulo: 'Projeção do mês', sobre: true });
    else if (b.hasAttribute('data-contas-hoje')) abrirFolha(detalheContas(daSobraAoSaldo(dados, hoje())), { rotulo: 'Por que é diferente', sobre: true });
    else abrirProjecao(dados, { ano: estado.ano, mes: estado.mes, tipo: b.dataset.projecao, sobre: true });
    return true;
  };
  const abrirResumo = () => abrirFolha(() => html`${topoFolha(`Resumo de ${nomeMes(estado.mes)}`)}<div class="ext-resumo-folha">${resumo(dados, hoje())}</div>`, {
    rotulo: 'Resumo do mês',
    aoClicar: tocarResumo,
  });

  raiz.addEventListener('click', (e) => {
    if (tocarResumo(e)) return;
    const alvo = e.target.closest('[data-mes],[data-aba],[data-abrir],[data-receber],[data-media],[data-ver-resumo]');
    if (!alvo) return;
    const d = alvo.dataset;
    if (d.mes) {
      if (d.mes === 'hoje') voltarParaHoje(); else mudarMes(Number(d.mes));
      renderizar();
    } else if (d.aba) {
      aba = d.aba;
      montar($('[data-abas]', raiz), abas(dados, hoje()));
      montar($('[data-lista]', raiz), listas(dados, hoje()));
    } else if (d.abrir) det.abrir(d.abrir);
    else if (alvo.hasAttribute('data-media')) avisar('É só uma previsão pela sua média. Quando o dinheiro cair, lance a entrada.');
    else if (d.receber) abrirRecebimento(dados, { ano: estado.ano, mes: estado.mes, tipo: d.receber, aoMudar: atualizar });
    else if (alvo.hasAttribute('data-ver-resumo')) abrirResumo();
  });
  if (focoExtrato.aba) aba = focoExtrato.aba;
  renderizar();
  if (focoExtrato.id != null) {
    const id = focoExtrato.id;
    focoExtrato.id = focoExtrato.aba = null;
    const linhaDele = [...raiz.querySelectorAll('[data-abrir]')].find((b) => b.dataset.abrir === String(id));
    linhaDele?.scrollIntoView({ block: 'center' });
    det.abrir(id);
  }
}
