// Movimentos (Fase 2): extrato do mês agrupado por dia, com busca, filtros,
// detalhe do lançamento e o botão de pago. É a primeira tela que grava:
// marcar/desmarcar pago passa por dados/gravacao.js (backup antes).
import { html, montar, $, avisar } from '../ui/dom.js';
import { abrirFolha, fecharFolha } from '../ui/folha.js';
import { abrirLancamento } from './lancamento.js';
import { galeria, ligarGaleria } from '../ui/comprovantes.js';
import { anexosDoDoc, comAnexos } from '../dados/anexos.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { estado, filtrosMov, focoMov } from '../ui/estado.js';
import { seletorMes } from '../ui/seletor-mes.js';
import { lancamentosDoMes } from '../motor/mes.js';
import { estaPagoNoMes, ehReceita } from '../motor/saldos.js';
import { lerDataBR, nomeMes, nomeMesCurto, chaveMesCompacta } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { origemDoLancamento } from '../motor/calendario.js';
import { alternarPago, podeAlternarPago } from '../motor/acoes.js';
import { gravarLancamentos, gravarMudancas, aplicarNaMemoria } from '../dados/gravacao.js';
import { apagarLancamento, encerrarFixa, reativarFixa } from '../motor/lancamentos.js';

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
  return l._receita ? ['entrada', 'entra'] : ['saida', 'sai'];
}

function linha(l, contas) {
  const [ic, cls] = iconeDoItem(l);
  const conta = contas.find((c) => c.id === l.contaId)?.nome;
  const detalhes = [l.categoria, conta].filter(Boolean).join(' · ');
  const marcas = [
    l.isRecorrente ? html`<span class="marca">${icone('repetir', 12)}<span class="rot">Fixa</span></span>` : '',
    l.totalParcelas ? html`<span class="marca">${l.parcelaAtual}/${l.totalParcelas}</span>` : '',
    l._atrasado && !l._receita ? html`<span class="marca marca--perigo">Atrasada</span>` : '',
    l._anexos?.length ? html`<span class="clipe" title="Tem comprovante">${icone('clipe', 14)}</span>` : '',
  ];
  const pode = podeAlternarPago(l);
  return html`
  <li class="linha-mov linha-mov--toque ${l._pago ? '' : 'pendente'}">
    <button type="button" class="linha-mov__abrir" data-abrir="${l.id}" aria-label="Ver ${l.descricao || 'lançamento'}">
      <span class="linha-mov__ic ${cls}">${icone(ic, 18)}</span>
      <span class="linha-mov__texto"><b>${l.descricao || 'Sem descrição'}</b><small>${marcas}${detalhes}</small></span>
      <span class="linha-mov__valor ${l._receita ? 'entra' : ''}">${l._receita ? '+' : '−'}${valor(Math.abs(l._valor))}</span>
    </button>
    ${pode
      ? html`<button type="button" class="check ${l._pago ? 'check--ok' : ''}" data-pagar="${l.id}" aria-pressed="${l._pago}" aria-label="${l._pago ? 'Desmarcar pagamento' : 'Marcar como pago'}">${icone('pagar', 16)}</button>`
      : html`<span class="check check--fixo" title="Ajuste de saldo">${icone('pagar', 16)}</span>`}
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
    <div class="vidro mini"><small>${icone('entrada', 14)}<span class="rot">Entradas</span></small><b class="entra">${valor(t.entradas)}</b></div>
    <div class="vidro mini"><small>${icone('saida', 14)}<span class="rot">Saídas</span></small><b>${valor(t.saidas)}</b></div>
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

/** encerradoEm é o 1º mês sem a fixa (AAAAMM); mostra o último mês com ela. */
function ultimoMesDaFixa(encerradoEm) {
  const d = new Date(Math.floor(encerradoEm / 100), (encerradoEm % 100) - 2, 1);
  return `${nomeMes(d.getMonth())} de ${d.getFullYear()}`;
}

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
    ['Repete', l.isRecorrente ? (l.encerradoEm ? `Até ${ultimoMesDaFixa(l.encerradoEm)}` : 'Todo mês') : null],
    ['Pago em', l._pago && typeof pagoEm === 'string' ? pagoEm : null],
    ['Observação', l.observacao],
  ].filter(([, v]) => v);
  const pode = podeAlternarPago(l);
  const editavel = !l.isAjuste && !l.isTransferencia && dados.brutos.despesas.has(String(l.id));
  return html`
  <header class="folha__topo">
    <span class="etiqueta etiqueta--${l.isAjuste ? 'neutro' : l._pago ? 'ok' : l._atrasado ? 'perigo' : 'atencao'}">${l.isAjuste ? 'Ajuste de saldo' : l._pago ? (l._receita ? 'Recebido' : 'Pago') : l._atrasado ? 'Atrasado' : (l._receita ? 'A receber' : 'A pagar')}</span>
    <button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button>
  </header>
  <h2 class="folha__titulo">${l.descricao || 'Sem descrição'}</h2>
  <div class="folha__valor ${l._receita ? 'entra' : ''}">${valorGrande(l._receita ? l._valor : -l._valor)}</div>
  <dl class="folha__campos">${campos.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  ${l._anexos?.length || dados.brutos.despesas.has(String(l.id)) ? html`
  <div class="folha__anexos">
    <span class="suave pequeno">Comprovantes${l._anexos?.length ? ` (${l._anexos.length})` : ''}</span>
    <div data-galeria>${galeria(l._anexos || [], { editavel: dados.brutos.despesas.has(String(l.id)) })}</div>
  </div>` : ''}
  <div class="folha__acoes">
    ${pode ? html`<button type="button" class="botao ${l._pago ? 'botao--vidro' : 'botao--branco'}" data-pagar="${l.id}">${icone('pagar', 18)}<span class="rot">${l._pago ? 'Desmarcar pagamento' : (l._receita ? 'Marcar como recebido' : 'Marcar como pago')}</span></button>` : ''}
    <div class="acoes-linha">
      ${editavel ? html`<button type="button" class="botao botao--vidro" data-editar="${l.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>` : ''}
      ${l.isAjuste ? '' : html`<button type="button" class="botao botao--vidro botao--perigo" data-apagar="${l.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>`}
    </div>
    ${l.isRecorrente && !l.encerradoEm ? html`<button type="button" class="botao botao--fantasma" data-encerrar="${l.id}">Encerrar esta fixa depois de ${nomeMes(estado.mes)}</button>` : ''}
    ${l.isRecorrente && l.encerradoEm ? html`<button type="button" class="botao botao--fantasma" data-reativar="${l.id}">Reativar esta fixa</button>` : ''}
    ${l.isTransferencia ? html`<p class="dica suave pequeno">Para mudar uma transferência, apague e faça de novo.</p>` : ''}
  </div>`;
}

function confirmarApagar(l) {
  const opcoes = l.isRecorrente ? [['unica', `Só em ${nomeMes(estado.mes)}`], ['todas', 'Todos os meses']]
    : l.totalParcelas > 1 ? [['unica', 'Só esta parcela'], ['todas', 'A compra inteira']] : null;
  const texto = l.isTransferencia
    ? (l.isTerceiro ? 'Esta transferência com outra pessoa será apagada.' : 'A saída e a entrada desta transferência serão apagadas juntas.')
    : l.isRecorrente ? 'Apagar a fixa inteira tira ela de todos os meses, passados e futuros. Para só parar daqui para frente, use "Encerrar".'
      : 'Esta ação não pode ser desfeita aqui. Um backup é feito antes.';
  return html`
  <header class="folha__topo">
    <span class="etiqueta etiqueta--perigo">Apagar</span>
    <button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button>
  </header>
  <h2 class="folha__titulo">Apagar "${l.descricao || 'lançamento'}"?</h2>
  <p class="suave">${texto}</p>
  ${opcoes ? html`<div class="segmento segmento--coluna" role="radiogroup">
    ${opcoes.map(([v, t], i) => html`<label class="segmento__op"><input type="radio" name="escopoApagar" value="${v}" ${i === 0 ? 'checked' : ''}><span>${t}</span></label>`)}
  </div>` : ''}
  <div class="folha__acoes">
    <button type="button" class="botao botao--perigo-cheio" data-confirmar-apagar="${l.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    <button type="button" class="botao botao--vidro" data-voltar="${l.id}">Voltar</button>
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
  const itemPorId = (id) => itensDoMes(dados, hoje()).find((x) => String(x.id) === String(id));

  let folha = null;
  let idAberto = null;
  const abrirDetalhe = (id) => {
    const l = itemPorId(id);
    if (!l) { folha?.fechar(); return; }
    idAberto = id;
    if (folha && document.body.contains(folha.el)) { folha.trocar(detalhe(l, dados)); return; }
    folha = abrirFolha(detalhe(l, dados), { rotulo: l.descricao || 'Lançamento', aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
    ligarGaleria(folha.corpo, {
      uid: dados.uid,
      obter: () => anexosDoDoc(bruto(idAberto)),
      definir: async (lista) => {
        const antes = anexosDoDoc(bruto(idAberto)).length;
        const ok = await mudar({ docs: [comAnexos(bruto(idAberto), lista)] }, lista.length > antes ? 'Comprovante salvo.' : 'Comprovante removido da lista.');
        if (!ok) throw new Error('não salvou');
        atualizarTudo();
        const n = lista.length;
        const rotulo = folha?.corpo.querySelector('.folha__anexos > span');
        if (rotulo) rotulo.textContent = `Comprovantes${n ? ` (${n})` : ''}`;
      },
    });
  };

  async function mudar(mudancas, mensagem) {
    try {
      await gravarMudancas(dados, mudancas);
      avisar(mensagem, 'sucesso');
      return true;
    } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }
  const bruto = (id) => dados.brutos.despesas.get(String(id));
  const todos = () => [...dados.brutos.despesas.values()];

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.pagar) { await pagar(d.pagar); if (folha) abrirDetalhe(d.pagar); }
    else if (d.editar) {
      const l = itemPorId(d.editar);
      fl.fechar();
      abrirLancamento(dados, { modo: 'editar', item: { ...bruto(d.editar), vencimento: l.vencimento }, aoSalvar: renderizar });
    } else if (d.apagar) fl.trocar(confirmarApagar(itemPorId(d.apagar)));
    else if (d.voltar) abrirDetalhe(d.voltar);
    else if (d.confirmarApagar) {
      const escopo = fl.corpo.querySelector('[name="escopoApagar"]:checked')?.value || 'todas';
      const r = apagarLancamento(bruto(d.confirmarApagar), todos(), { escopo, ano: estado.ano, mes: estado.mes });
      b.disabled = true;
      if (await mudar(r, 'Lançamento apagado.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    } else if (d.encerrar) {
      if (await mudar({ docs: encerrarFixa(bruto(d.encerrar), todos(), { ano: estado.ano, mes: estado.mes }) }, `Fixa encerrada. Ela some a partir do mês que vem.`)) { atualizarTudo(); abrirDetalhe(d.encerrar); }
    } else if (d.reativar) {
      if (await mudar({ docs: reativarFixa(bruto(d.reativar), todos()) }, 'Fixa reativada.')) { atualizarTudo(); abrirDetalhe(d.reativar); }
    }
  }

  let gravando = false;
  async function pagar(id) {
    if (gravando) return;
    const doc = bruto(id);
    if (!doc) { avisar('Este lançamento não pode ser alterado aqui.', 'erro'); return; }
    const novos = alternarPago(doc, todos(), chaveMesCompacta(estado.ano, estado.mes));
    if (!novos.length) return;
    const antes = novos.map((n) => bruto(n.id));
    gravando = true;
    aplicarNaMemoria(dados, novos); // mostra na hora; desfaz se a gravação falhar
    atualizarTudo();
    try {
      await gravarLancamentos(dados, novos);
      const l = itemPorId(id);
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
    else if (alvo.dataset.abrir) abrirDetalhe(alvo.dataset.abrir);
    else if (alvo.hasAttribute('data-limpar')) {
      Object.assign(filtrosMov, { busca: '', status: 'todos', conta: '' });
      renderizar();
    }
  }, { signal });
  signal.addEventListener('abort', () => { if (folha) fecharFolha(true); });

  // Veio do Início (Próximos 7 dias): rola até o lançamento, destaca e abre o detalhe.
  if (focoMov.id) {
    const id = focoMov.id;
    focoMov.id = null;
    const botao = [...tela.querySelectorAll('[data-abrir]')].find((b) => b.dataset.abrir === String(id));
    if (botao) {
      const li = botao.closest('.linha-mov');
      requestAnimationFrame(() => {
        const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
        li.scrollIntoView({ block: 'center', behavior: reduzir ? 'auto' : 'smooth' });
        li.classList.add('linha-mov--foco');
        setTimeout(() => li.classList.remove('linha-mov--foco'), 2400);
        setTimeout(() => { if (!signal.aborted) abrirDetalhe(id); }, reduzir ? 0 : 450);
      });
    }
  }
}
