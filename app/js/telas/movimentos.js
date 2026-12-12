// Movimentos (Fase 2): extrato do mês agrupado por dia, com busca, filtros,
// detalhe do lançamento e o botão de pago. É a primeira tela que grava:
// marcar/desmarcar pago passa por dados/gravacao.js (backup antes).
import { html, montar, $, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { estado, filtrosMov } from '../ui/estado.js';
import { seletorMes } from '../ui/seletor-mes.js';
import { lancamentosDoMes } from '../motor/mes.js';
import { estaPagoNoMes, ehReceita } from '../motor/saldos.js';
import { lerDataBR, nomeMesCurto, chaveMesCompacta } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { origemDoLancamento } from '../motor/calendario.js';
import { alternarPago, podeAlternarPago } from '../motor/acoes.js';
import { gravarLancamentos, aplicarNaMemoria } from '../dados/gravacao.js';

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const STATUS = [['todos', 'Todos'], ['apagar', 'A pagar'], ['pagos', 'Pagos'], ['entradas', 'Entradas'], ['saidas', 'Saídas']];
const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const transfPropria = (l) => l.isTransferencia && !l.isTerceiro;

/** Itens do mês como a lista mostra (cópias com campos de tela). */
function itensDoMes(dados, hoje) {
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return lancamentosDoMes(dados.lancamentos, estado.ano, estado.mes)
    .filter((l) => !l.ocultoExtrato)
    .map((l) => {
      const data = lerDataBR(l.vencimento || l.dataLancamento);
      const pago = estaPagoNoMes(l, estado.ano, estado.mes);
      return { ...l, _data: data, _pago: pago, _receita: ehReceita(l), _valor: paraNumero(l.valor), _atrasado: !pago && !l.isAjuste && data && data < inicioHoje };
    });
}

function filtrar(itens, contas) {
  const termo = semAcento(filtrosMov.busca.trim());
  const nomeConta = (id) => contas.find((c) => c.id === id)?.nome || '';
  return itens.filter((l) => {
    if (filtrosMov.conta && l.contaId !== filtrosMov.conta) return false;
    if (filtrosMov.status === 'apagar' && (l._pago || l.isAjuste || l._receita)) return false;
    if (filtrosMov.status === 'pagos' && !l._pago) return false;
    if (filtrosMov.status === 'entradas' && !l._receita) return false;
    if (filtrosMov.status === 'saidas' && l._receita) return false;
    if (!termo) return true;
    const alvo = semAcento([l.descricao, l.categoria, l.subcategoria, l.observacao, nomeConta(l.contaId), String(l.valor).replace('.', ',')].join(' '));
    return termo.split(/\s+/).every((t) => alvo.includes(t));
  });
}

function totais(itens) {
  let entradas = 0, saidas = 0, aPagar = 0;
  for (const l of itens) {
    if (l.isAjuste || transfPropria(l)) continue;
    if (l._receita) entradas += l._valor; else { saidas += l._valor; if (!l._pago) aPagar += l._valor; }
  }
  return { entradas, saidas, aPagar, saldo: entradas - saidas };
}

function iconeDoItem(l) {
  if (l.isAjuste) return ['ajuste', 'neutro'];
  if (transfPropria(l)) return ['transferir', 'neutro'];
  if (l._atrasado && !l._receita) return ['alerta', 'atrasado'];
  return l._receita ? ['entrada', 'entra'] : ['saida', ''];
}

function linha(l, contas) {
  const [ic, cls] = iconeDoItem(l);
  const conta = contas.find((c) => c.id === l.contaId)?.nome;
  const detalhes = [l.categoria, conta].filter(Boolean).join(' · ');
  const marcas = [
    l.isRecorrente ? html`<span class="marca">${icone('repetir', 11)} Fixa</span>` : '',
    l.totalParcelas ? html`<span class="marca">${l.parcelaAtual}/${l.totalParcelas}</span>` : '',
    l._atrasado && !l._receita ? html`<span class="marca marca--perigo">Atrasada</span>` : '',
    l._anexos?.length ? html`<span class="clipe" title="Tem comprovante">${icone('clipe', 13)}</span>` : '',
  ];
  const pode = podeAlternarPago(l);
  return html`
  <li class="linha-mov linha-mov--toque ${l._pago ? '' : 'pendente'}">
    <button type="button" class="linha-mov__abrir" data-abrir="${l.id}" aria-label="Ver ${l.descricao || 'lançamento'}">
      <span class="linha-mov__ic ${cls}">${icone(ic, 17)}</span>
      <span class="linha-mov__texto"><b>${l.descricao || 'Sem descrição'}</b><small>${marcas}${detalhes}</small></span>
      <span class="linha-mov__valor ${l._receita ? 'entra' : ''}">${l._receita ? '+' : '−'}${valor(Math.abs(l._valor))}</span>
    </button>
    ${pode
      ? html`<button type="button" class="check ${l._pago ? 'check--ok' : ''}" data-pagar="${l.id}" aria-pressed="${l._pago}" aria-label="${l._pago ? 'Desmarcar pagamento' : 'Marcar como pago'}">${icone('pagar', 15)}</button>`
      : html`<span class="check check--fixo" title="Ajuste de saldo">${icone('pagar', 15)}</span>`}
  </li>`;
}

function lista(dados, hoje) {
  const itens = filtrar(itensDoMes(dados, hoje), dados.contas);
  if (!itens.length) {
    const algum = filtrosMov.busca || filtrosMov.status !== 'todos' || filtrosMov.conta;
    return html`<div class="vidro vazio"><div class="vazio__icone">${icone('movimentos', 26)}</div>
      <h2>${algum ? 'Nada encontrado' : 'Nenhum movimento neste mês'}</h2>
      <p class="suave">${algum ? 'Tente outra busca ou limpe os filtros.' : 'Os lançamentos do mês aparecem aqui.'}</p>
      ${algum ? html`<button type="button" class="botao botao--vidro" data-limpar>Limpar filtros</button>` : ''}</div>`;
  }
  const grupos = new Map();
  [...itens].sort((a, b) => (b._data || 0) - (a._data || 0) || String(b.id).localeCompare(String(a.id)))
    .forEach((l) => {
      const chave = l._data ? l._data.getDate() : 0;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(l);
    });
  const t = totais(itens);
  return html`
  <p class="mov-contagem suave pequeno">${itens.length} ${itens.length === 1 ? 'lançamento' : 'lançamentos'}${t.aPagar > 0 ? html` · a pagar ${valor(t.aPagar)}` : ''}</p>
  ${[...grupos.entries()].map(([dia, ls]) => {
    const d = ls[0]._data;
    const titulo = d ? `${DIAS[d.getDay()]}, ${dia} ${nomeMesCurto(d.getMonth())}` : 'Sem data';
    const saldoDia = ls.filter((l) => !l.isAjuste && !transfPropria(l)).reduce((s, l) => s + (l._receita ? l._valor : -l._valor), 0);
    const ehHoje = d && d.toDateString() === hoje.toDateString();
    return html`
    <section class="dia">
      <header class="dia__topo"><span>${ehHoje ? html`<b class="hoje-chip">Hoje</b> ` : ''}${titulo}</span><span class="${saldoDia >= 0 ? 'entra' : ''}">${saldoDia >= 0 ? '+' : '−'}${valor(Math.abs(saldoDia))}</span></header>
      <ul class="lista-mov vidro">${ls.map((l) => linha(l, dados.contas))}</ul>
    </section>`;
  })}`;
}

function resumo(dados, hoje) {
  const t = totais(itensDoMes(dados, hoje));
  return html`
  <div class="mov-resumo">
    <div class="vidro mini"><small>${icone('entrada', 14)} Entradas</small><b class="entra">${valor(t.entradas)}</b></div>
    <div class="vidro mini"><small>${icone('saida', 14)} Saídas</small><b>${valor(t.saidas)}</b></div>
    <div class="vidro mini"><small>Saldo do mês</small><b class="${t.saldo < 0 ? 'perigo' : ''}">${valor(t.saldo)}</b></div>
  </div>`;
}

export function telaMovimentos(dados, hoje = new Date()) {
  return html`
  <section class="tela tela--mov">
    <div class="mov-cabeca"><h1 class="titulo">Movimentos</h1>${seletorMes(hoje)}</div>
    <div data-resumo>${resumo(dados, hoje)}</div>
    <div class="mov-ferramentas">
      <label class="busca">${icone('busca', 18)}<input type="search" data-busca placeholder="Buscar" value="${filtrosMov.busca}" autocomplete="off"></label>
      <select class="seletor" data-conta aria-label="Conta">
        <option value="">Todas as contas</option>
        ${dados.contas.map((c) => html`<option value="${c.id}" ${filtrosMov.conta === c.id ? 'selected' : ''}>${c.nome}</option>`)}
      </select>
    </div>
    <div class="chips" role="tablist">
      ${STATUS.map(([id, t]) => html`<button type="button" role="tab" class="chip ${filtrosMov.status === id ? 'ativo' : ''}" aria-selected="${filtrosMov.status === id}" data-status="${id}">${t}</button>`)}
    </div>
    <div data-lista>${lista(dados, hoje)}</div>
  </section>`;
}

// ---------- Detalhe ----------

function detalhe(l, dados) {
  const conta = dados.contas.find((c) => c.id === l.contaId)?.nome;
  const origem = l.isAjuste ? null : (l.origem || origemDoLancamento(l.vencimento, dados.perfil, l.natureza || l.tipo));
  const pagoEm = l.isRecorrente ? l.pagamentos?.[chaveMesCompacta(estado.ano, estado.mes)] : l.dataPagamento;
  const campos = [
    ['Vencimento', l.vencimento],
    ['Conta', conta],
    ['Categoria', [l.categoria, l.subcategoria].filter(Boolean).join(' › ')],
    ['Sai de', l._receita ? null : origem],
    ['Parcela', l.totalParcelas ? `${l.parcelaAtual} de ${l.totalParcelas}` : null],
    ['Repete', l.isRecorrente ? 'Todo mês' : null],
    ['Pago em', l._pago && typeof pagoEm === 'string' ? pagoEm : null],
    ['Observação', l.observacao],
  ].filter(([, v]) => v);
  const pode = podeAlternarPago(l);
  return html`
  <div class="folha-fundo" data-fechar>
    <div class="folha" role="dialog" aria-modal="true" aria-label="${l.descricao || 'Lançamento'}">
      <div class="folha__alca"></div>
      <header class="folha__topo">
        <span class="etiqueta etiqueta--${l.isAjuste ? 'neutro' : l._pago ? 'ok' : l._atrasado ? 'perigo' : 'atencao'}">${l.isAjuste ? 'Ajuste de saldo' : l._pago ? (l._receita ? 'Recebido' : 'Pago') : l._atrasado ? 'Atrasado' : (l._receita ? 'A receber' : 'A pagar')}</span>
        <button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button>
      </header>
      <h2 class="folha__titulo">${l.descricao || 'Sem descrição'}</h2>
      <div class="folha__valor ${l._receita ? 'entra' : ''}">${valorGrande(l._receita ? l._valor : -l._valor)}</div>
      <dl class="folha__campos">${campos.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      ${l._anexos?.length ? html`
      <div class="folha__anexos">
        <span class="suave pequeno">Comprovantes</span>
        ${l._anexos.map((a) => html`<a class="anexo" href="${a.url}" target="_blank" rel="noopener">${icone('clipe', 15)} ${a.nome || 'Comprovante'} ${icone('externo', 13)}</a>`)}
      </div>` : ''}
      <div class="folha__acoes">
        ${pode ? html`<button type="button" class="botao ${l._pago ? 'botao--vidro' : 'botao--branco'}" data-pagar="${l.id}">${icone('pagar', 18)} ${l._pago ? 'Desmarcar pagamento' : (l._receita ? 'Marcar como recebido' : 'Marcar como pago')}</button>` : ''}
        <button type="button" class="botao botao--vidro" data-em-breve="A edição de lançamentos">${icone('editar', 18)} Editar</button>
      </div>
    </div>
  </div>`;
}

// ---------- Interação ----------

/** Liga os eventos da tela. `renderizar` redesenha a tela inteira. */
export function ligarMovimentos(tela, dados, renderizar, signal) {
  const hoje = () => new Date();
  const atualizarLista = () => montar($('[data-lista]', tela), lista(dados, hoje()));
  const atualizarTudo = () => {
    montar($('[data-lista]', tela), lista(dados, hoje()));
    montar($('[data-resumo]', tela), resumo(dados, hoje()));
  };

  let folha = null;
  const fecharFolha = () => {
    if (!folha) return;
    const f = folha; folha = null;
    f.classList.add('saindo');
    document.body.classList.remove('com-folha');
    setTimeout(() => f.remove(), 220);
    document.removeEventListener('keydown', aoTeclar);
  };
  const aoTeclar = (e) => { if (e.key === 'Escape') fecharFolha(); };
  const abrirFolha = (id) => {
    const l = itensDoMes(dados, hoje()).find((x) => String(x.id) === String(id));
    if (!l) return;
    fecharFolha();
    const caixa = document.createElement('div');
    montar(caixa, detalhe(l, dados));
    folha = caixa.firstElementChild;
    document.body.append(folha);
    document.body.classList.add('com-folha');
    folha.addEventListener('click', aoClicarFolha);
    document.addEventListener('keydown', aoTeclar);
    folha.querySelector('[data-fechar].botao-ic')?.focus();
  };
  async function aoClicarFolha(e) {
    if (e.target.closest('[data-pagar]')) {
      const id = e.target.closest('[data-pagar]').dataset.pagar;
      await pagar(id);
      if (folha) abrirFolha(id);
      return;
    }
    if (e.target.closest('[data-em-breve]')) { avisar('A edição chega na próxima fase. Por enquanto, edite pelo app atual.'); return; }
    if (e.target.matches('[data-fechar]') || e.target.closest('button[data-fechar]')) fecharFolha();
  }

  let gravando = false;
  async function pagar(id) {
    if (gravando) return;
    const doc = dados.brutos.despesas.get(String(id));
    if (!doc) { avisar('Este lançamento não pode ser alterado aqui.', 'erro'); return; }
    const chave = chaveMesCompacta(estado.ano, estado.mes);
    const novos = alternarPago(doc, [...dados.brutos.despesas.values()], chave);
    if (!novos.length) return;
    const antes = novos.map((n) => dados.brutos.despesas.get(String(n.id)));
    gravando = true;
    aplicarNaMemoria(dados, novos); // mostra na hora; desfaz se a gravação falhar
    atualizarTudo();
    try {
      await gravarLancamentos(dados, novos);
      const l = itensDoMes(dados, hoje()).find((x) => String(x.id) === String(id));
      if (l) avisar(l._pago ? `${l.descricao || 'Lançamento'} marcado como ${l._receita ? 'recebido' : 'pago'}.` : 'Pagamento desmarcado.', 'sucesso');
    } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      aplicarNaMemoria(dados, antes);
      atualizarTudo();
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
    } finally { gravando = false; }
  }

  tela.addEventListener('input', (e) => {
    if (e.target.matches('[data-busca]')) { filtrosMov.busca = e.target.value; atualizarLista(); }
  }, { signal });
  tela.addEventListener('change', (e) => {
    if (e.target.matches('[data-conta]')) { filtrosMov.conta = e.target.value; atualizarLista(); }
  }, { signal });
  tela.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-status],[data-pagar],[data-abrir],[data-limpar]');
    if (!alvo) return;
    if (alvo.dataset.status) {
      filtrosMov.status = alvo.dataset.status;
      tela.querySelectorAll('[data-status]').forEach((b) => {
        const ativo = b.dataset.status === filtrosMov.status;
        b.classList.toggle('ativo', ativo); b.setAttribute('aria-selected', ativo);
      });
      atualizarLista();
    } else if (alvo.dataset.pagar) pagar(alvo.dataset.pagar);
    else if (alvo.dataset.abrir) abrirFolha(alvo.dataset.abrir);
    else if (alvo.hasAttribute('data-limpar')) {
      Object.assign(filtrosMov, { busca: '', status: 'todos', conta: '' });
      renderizar();
    }
  }, { signal });
  signal.addEventListener('abort', fecharFolha);
}
