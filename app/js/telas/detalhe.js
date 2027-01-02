// Detalhe de um lançamento numa folha: ver, marcar pago/recebido, editar,
// apagar, encerrar ou reativar fixa e cuidar dos comprovantes. Usado pelo
// Extrato e por Movimentos. Toda gravação passa por dados/gravacao.js (backup antes).
import { html, avisar } from '../ui/dom.js';
import { abrirFolha, fecharFolha } from '../ui/folha.js';
import { abrirLancamento } from './lancamento.js';
import { galeria, ligarGaleria } from '../ui/comprovantes.js';
import { blocoDeItens } from './nota.js';
import { anexosDoDoc, comAnexos } from '../dados/anexos.js';
import { legendaDoDocumento } from '../motor/documentos.js';
import { icone } from '../ui/icones.js';
import { logoDoLancamento } from '../ui/logo-marca.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { valor, valorGrande } from '../ui/valores.js';
import { estado } from '../ui/estado.js';
import { dataDoPagamento } from '../motor/acoes.js';
import { nomeMes, chaveMesCompacta } from '../motor/datas.js';
import { origemDoLancamento } from '../motor/calendario.js';
import { alternarPago, podeAlternarPago } from '../motor/acoes.js';
import { gravarLancamentos, gravarMudancas } from '../dados/gravacao.js';
import { entradasDoTrabalho } from '../motor/recebimentos.js';
import { FORMAS } from '../motor/cartoes.js';
import { separar } from '../motor/importar/pares.js';
import { apagarLancamento, encerrarFixa, reativarFixa } from '../motor/lancamentos.js';

/** encerradoEm é o 1º mês sem a fixa (AAAAMM); mostra o último mês com ela. */
function ultimoMesDaFixa(encerradoEm) {
  const d = new Date(Math.floor(encerradoEm / 100), (encerradoEm % 100) - 2, 1);
  return `${nomeMes(d.getMonth())} de ${d.getFullYear()}`;
}

function detalhe(l, dados, mes = estado) {
  const conta = dados.contas.find((c) => c.id === l.contaId)?.nome;
  const origem = l.isAjuste ? null : (l.origem || origemDoLancamento(l.vencimento, dados.perfil, l.natureza || l.tipo));
  const campos = [
    ['Vencimento', l.vencimento],
    ['Conta', conta],
    ['Pago com', l.forma ? [FORMAS[l.forma], (dados.cartoes || []).filter((c) => c.id === l.cartaoId).map((c) => `${c.apelido ? `${c.apelido} ` : ''}•••• ${c.final}`)[0]].filter(Boolean).join(' ') : null],
    ['Categoria', [l.categoria, l.subcategoria].filter(Boolean).join(' › ')],
    ['Sai de', l._receita ? null : origem],
    ['Parcela', l.totalParcelas ? `${l.parcelaAtual} de ${l.totalParcelas}` : null],
    ['Repete', l.isRecorrente ? (l.encerradoEm ? `Até ${ultimoMesDaFixa(l.encerradoEm)}` : 'Todo mês') : null],
    ['Pago em', l._pago ? dataDoPagamento(l, chaveMesCompacta(mes.ano, mes.mes)) : null],
    ['Loja', l.loja],
    ['Observação', l.observacao],
  ].filter(([, v]) => v);
  const doTrabalho = l._receita ? entradasDoTrabalho(dados, mes.ano, mes.mes).lista.find((r) => r.lancados.some((x) => String(x.id) === String(l.id))) : null;
  const pode = podeAlternarPago(l);
  const temDoc = dados.brutos.despesas.has(String(l.id));
  const editavel = !l.isAjuste && !l.isTransferencia && temDoc;
  return html`
  <header class="folha__topo">
    <span class="etiqueta etiqueta--${l.isAjuste ? 'neutro' : l._pago ? 'ok' : l._atrasado ? 'perigo' : 'atencao'}">${l.isAjuste ? 'Ajuste de saldo' : l._pago ? (l._receita ? 'Recebido' : 'Pago') : l._atrasado ? 'Atrasado' : (l._receita ? 'A receber' : 'A pagar')}</span>
    <button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button>
  </header>
  <div class="folha__quem">${logoDoLancamento(l, dados, listaDeCategorias(dados))}<h2 class="folha__titulo">${l.descricao || 'Sem descrição'}</h2></div>
  <div class="folha__valor ${l.isAjuste || (l.isTransferencia && !l.isTerceiro) ? '' : l._receita ? 'entra' : 'sai'}">${valorGrande(l._receita ? l._valor : -l._valor)}</div>
  <dl class="folha__campos">${campos.map(([k, v]) => html`<div><dt>${k}</dt><dd class="${String(v).includes('\n') ? 'topicos' : ''}">${v}</dd></div>`)}</dl>
  ${l.itens?.length ? blocoDeItens(l.itens) : ''}
  ${doTrabalho ? html`<p class="sal-previa">Conta como ${doTrabalho.nome.toLowerCase()} de ${nomeMes(mes.mes)}${Math.abs(doTrabalho.previsto - doTrabalho.valor) > 0.01 ? html`; o simulador calcula ${valor(doTrabalho.previsto)}` : ''}.${temDoc && !l.isRecorrente ? html` <button type="button" class="sal-link" data-nao-e="${l.id}">Não é o meu ${doTrabalho.nome.toLowerCase()}</button>` : ''}</p>` : ''}
  ${l._anexos?.length || temDoc ? html`
  <div class="folha__anexos">
    <span class="suave pequeno">Comprovantes${l._anexos?.length ? ` (${l._anexos.length})` : ''}</span>
    <div data-galeria>${galeria(l._anexos || [], { editavel: temDoc })}</div>
  </div>` : ''}
  <div class="folha__acoes">
    ${pode ? html`<button type="button" class="botao ${l._pago ? 'botao--vidro' : 'botao--branco'}" data-pagar="${l.id}">${icone('pagar', 18)}<span class="rot">${l._pago ? 'Desmarcar pagamento' : (l._receita ? 'Marcar como recebido' : 'Marcar como pago')}</span></button>` : ''}
    <div class="acoes-linha">
      ${editavel ? html`<button type="button" class="botao botao--vidro" data-editar="${l.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>` : ''}
      ${l.isAjuste ? '' : html`<button type="button" class="botao botao--vidro botao--perigo" data-apagar="${l.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>`}
    </div>
    ${l.isRecorrente && !l.encerradoEm ? html`<button type="button" class="botao botao--fantasma" data-encerrar="${l.id}">Encerrar esta fixa depois de ${nomeMes(mes.mes)}</button>` : ''}
    ${l.isRecorrente && l.encerradoEm ? html`<button type="button" class="botao botao--fantasma" data-reativar="${l.id}">Reativar esta fixa</button>` : ''}
    ${l.juntou ? html`<button type="button" class="botao botao--fantasma" data-separar="${l.id}">Não é entre contas minhas</button>` : ''}
    ${l.isTransferencia ? html`<p class="dica suave pequeno">Para mudar uma transferência, apague e faça de novo.</p>` : ''}
  </div>`;
}

function confirmarApagar(l, mes = estado) {
  const opcoes = l.isRecorrente ? [['unica', `Só em ${nomeMes(mes.mes)}`], ['todas', 'Todos os meses']]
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
    <button type="button" class="botao botao--vidro" data-folha-voltar>Voltar</button>
  </div>`;
}

/**
 * Liga o detalhe a uma tela. `itemPorId(id)` devolve o item do mês exibido
 * (com _pago, _receita, _valor, _atrasado, _anexos); `atualizar()` redesenha
 * só as listas depois de uma gravação; `renderizar()` redesenha a tela inteira.
 * `mesDe()` é o mês do item quando ele não é o mês que a tela mostra (a Carteira
 * abre contas do mês passado e do que vem): pagar, apagar e encerrar valem para ele.
 * Devolve { abrir(id), pagar(id), fechar() }.
 */
export function criarDetalhe(dados, { itemPorId, atualizar, renderizar, mesDe = () => estado }) {
  let folha = null;
  let desenharGaleria = () => {};
  const bruto = (id) => dados.brutos.despesas.get(String(id));
  const todos = () => [...dados.brutos.despesas.values()];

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

  function abrir(id) {
    const l = itemPorId(id);
    if (!l) { folha?.fechar(); return; }
    if (folha && document.body.contains(folha.el)) { folha.trocar(detalhe(l, dados, mesDe())); desenharGaleria(); return; }
    folha = abrirFolha(detalhe(l, dados, mesDe()), { rotulo: l.descricao || 'Lançamento', aoClicar, aoFechar: () => { folha = null; } });
    // presa a este lançamento: se a janela fechar e outra abrir durante o envio, o
    // comprovante não vai parar no lançamento errado
    const minha = folha;
    desenharGaleria = ligarGaleria(folha.corpo, {
      uid: dados.uid,
      obter: () => anexosDoDoc(bruto(id)),
      legenda: (a) => legendaDoDocumento(a, bruto(id)),
      definir: async (lista) => {
        if (!bruto(id)) throw new Error('lançamento apagado'); // apagado durante o envio: não recria
        const antes = anexosDoDoc(bruto(id)).length;
        const ok = await mudar({ docs: [comAnexos(bruto(id), lista)] }, lista.length > antes ? 'Comprovante salvo.' : 'Comprovante removido da lista.');
        if (!ok) throw new Error('não salvou');
        atualizar();
        const n = lista.length;
        const rotulo = minha.corpo.querySelector('.folha__anexos > span');
        if (rotulo) rotulo.textContent = `Comprovantes${n ? ` (${n})` : ''}`;
      },
    });
  }

  async function aoClicar(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.pagar) { await pagar(d.pagar); if (folha) abrir(d.pagar); }
    else if (d.naoE) {
      if (await mudar({ docs: [{ ...bruto(d.naoE), recebimento: 'outro' }] }, 'Certo: ele conta como outra entrada.')) { atualizar(); abrir(d.naoE); }
    } else if (d.editar) {
      const l = itemPorId(d.editar);
      abrirLancamento(dados, { sobre: true, modo: 'editar', item: { ...bruto(d.editar), vencimento: l.vencimento }, mes: mesDe(), aoSalvar: renderizar });
    } else if (d.separar) {
      if (await mudar(separar(bruto(d.separar), dados), 'Certo: voltou a contar como gasto ou entrada.')) { fl.fechar(); renderizar(); }
    } else if (d.apagar) fl.avancar(confirmarApagar(itemPorId(d.apagar), mesDe()));
    else if (d.confirmarApagar) {
      if (!bruto(d.confirmarApagar)) { avisar('Não achei este lançamento. Feche o Vard, abra de novo e tente outra vez.', 'erro'); return; }
      const escopo = fl.corpo.querySelector('[name="escopoApagar"]:checked')?.value || 'todas';
      const r = apagarLancamento(bruto(d.confirmarApagar), todos(), { escopo, ano: mesDe().ano, mes: mesDe().mes });
      b.disabled = true;
      if (await mudar(r, 'Lançamento apagado.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    } else if (d.encerrar) {
      if (await mudar({ docs: encerrarFixa(bruto(d.encerrar), todos(), { ano: mesDe().ano, mes: mesDe().mes }) }, 'Fixa encerrada. Ela some a partir do mês que vem.')) { atualizar(); abrir(d.encerrar); }
    } else if (d.reativar) {
      if (await mudar({ docs: reativarFixa(bruto(d.reativar), todos()) }, 'Fixa reativada.')) { atualizar(); abrir(d.reativar); }
    }
  }

  let gravando = false;
  async function pagar(id) {
    if (gravando) return;
    const doc = bruto(id);
    if (!doc) { avisar('Este lançamento não pode ser alterado aqui.', 'erro'); return; }
    const novos = alternarPago(doc, todos(), chaveMesCompacta(mesDe().ano, mesDe().mes));
    if (!novos.length) return;
    gravando = true;
    try {
      await gravarLancamentos(dados, novos);
      atualizar();
      const l = itemPorId(id);
      if (l) avisar(l._pago ? `${l.descricao || 'Lançamento'} marcado como ${l._receita ? 'recebido' : 'pago'}.` : 'Pagamento desmarcado.', 'sucesso');
    } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
    } finally { gravando = false; }
  }

  return { abrir, pagar, fechar: () => { if (folha) fecharFolha(true); } };
}
