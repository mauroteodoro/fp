// Foto da nota: escolhe a foto ou o PDF, lê no aparelho, mostra tudo para a pessoa
// conferir e só então devolve a nota ao formulário. Nada é salvo aqui.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { topoFolha } from '../ui/campos.js';
import { escolherNota } from '../ui/arquivos.js';
import { verComprovante } from '../ui/comprovantes.js';
import { semInternet } from '../ui/rede.js';
import { lerArquivosDaNota } from '../ui/leitor-nota.js';
import { conferirNota, notaRepetida, itensParaGuardar } from '../motor/nota.js';
import { formatarMoeda, formatarNumero, paraNumero } from '../motor/dinheiro.js';
import { lerDataBR, dataISO } from '../motor/datas.js';
import { FORMAS, contaDoCartao } from '../motor/cartoes.js';

const NO_APARELHO = 'A leitura acontece no seu aparelho. A foto só fica guardada se você quiser.';
const FALHAS = {
  rede: ['O leitor ainda não está no aparelho', 'No primeiro uso ele é baixado, uns 6 MB. Confira a internet e tente de novo.'],
  formato: ['Não deu para abrir este arquivo', 'Use uma foto (JPG, PNG, HEIC) ou um PDF.'],
  senha: ['Este PDF tem senha', 'Salve uma cópia sem senha ou tire uma foto da nota.'],
  nada: ['Não consegui ler esta nota', 'Ponha o papel esticado num lugar claro, sem sombra, e enquadre só a nota. Se ela for comprida, tire duas fotos.'],
};

/** O botão do alto do lançamento: um toque abre a câmera; ao lado, galeria e PDF. */
export const botaoNota = () => html`<div class="lanc-nota">
  <button type="button" class="lanc-nota__foto" data-nota="camera"><span class="lanc-nota__ic">${icone('camera', 22)}</span><span class="lanc-nota__txt"><b>Foto da nota</b><small>Lê a loja, os itens e o total</small></span></button>
  <button type="button" class="lanc-nota__arq" data-nota="arquivo">${icone('documento', 18)}<span>Galeria ou PDF</span></button>
</div>`;

const qtd = (n) => String(n ?? 1).replace('.', ',');
const unidades = (n) => `${n} ${n === 1 ? 'item' : 'itens'}`;

/** Os itens guardados no lançamento, só para ver: no formulário e no detalhe. */
export const listaDeItens = (itens) => html`<ul class="nota-lista">${itens.map((x) => html`<li><span><b>${x.nome}</b>${x.qtd !== 1 || x.preco ? html`<small>${qtd(x.qtd)}${x.un && x.un !== 'UN' ? ` ${x.un.toLowerCase()}` : ''}${x.preco ? ` x ${formatarMoeda(x.preco)}` : ''}</small>` : ''}</span><b>${formatarMoeda(x.valor)}</b></li>`)}</ul>`;
export const blocoDeItens = (itens, { editar = false, aberto = false } = {}) => html`<details class="nota-itens" ${aberto ? 'open' : ''}><summary><b>O que tinha na nota</b><span>${unidades(itens.length)}</span>${icone('seta', 16)}</summary>
  ${listaDeItens(itens)}${editar ? html`<button type="button" class="sal-link" data-editar-itens>Corrigir os itens</button>` : ''}</details>`;

const linhaItem = (x = {}) => html`<li class="nota-item ${x.duvida ? 'nota-item--duvida' : ''}" data-item data-un="${x.un || ''}">
  <input name="item" value="${x.nome || ''}" placeholder="O que foi" maxlength="80" autocomplete="off" aria-label="Nome do item">
  <label class="nota-item__qtd"><input name="qtd" value="${qtd(x.qtd)}" inputmode="decimal" autocomplete="off" aria-label="Quantidade"><small>${x.un && x.un !== 'UN' ? x.un.toLowerCase() : 'un'}</small></label>
  <label class="nota-item__valor"><small>R$</small><input name="valorItem" value="${x.valor ? formatarNumero(x.valor) : ''}" placeholder="0,00" inputmode="numeric" data-moeda autocomplete="off" aria-label="Valor do item"></label>
  <button type="button" class="botao-ic botao-ic--p" data-tirar-item aria-label="Tirar ${x.nome || 'item'}">${icone('fechar', 13)}</button>
  ${x.duvida ? html`<p class="nota-item__aviso">Confira esta linha: a leitura ficou em dúvida.</p>` : ''}
</li>`;

/** O cartão ou a forma que a nota diz, para a pessoa aceitar com um toque. Nunca vem marcado. */
function pagamentoDaNota(dados, n) {
  if (!n.forma) return null;
  if (n.forma === 'pix' || n.forma === 'dinheiro') return { forma: n.forma, texto: FORMAS[n.forma] };
  const c = (dados.cartoes || []).find((x) => n.final && x.final === n.final && x.tipo === n.forma);
  return c ? { forma: n.forma, cartaoId: c.id, texto: `${c.apelido || contaDoCartao(dados, c)?.nome || 'Cartão'} •••• ${c.final}` } : { forma: n.forma, soLer: true, texto: `${FORMAS[n.forma]}${n.final ? `, final ${n.final}` : ''}` };
}

function conferencia(dados, n, { temArquivo, guardar, editando }) {
  const pag = editando ? null : pagamentoDaNota(dados, n), campo = (rot, ic, classe = '') => html`<label class="campo ${classe}"><span>${rot}</span>${ic}</label>`;
  const repetida = editando ? null : notaRepetida(n, dados.lancamentos);
  const moeda = (nome, v, rotulo) => campo(rotulo, html`<div class="campo__caixa campo__caixa--direto"><small>R$</small><input name="${nome}" inputmode="numeric" data-moeda data-direto value="${v ? formatarNumero(v) : ''}" placeholder="0,00" autocomplete="off"></div>`);
  return html`<form class="form-lanc nota-conf" data-form-folha="nota" novalidate>
    ${topoFolha(editando ? 'Itens da nota' : 'Confira a nota')}
    ${repetida ? html`<p class="nota-aviso" role="status"><b>Esta nota parece já lançada.</b> ${repetida.descricao}, ${formatarMoeda(paraNumero(repetida.totalParcelas > 1 ? repetida.valorCompraOriginal : repetida.valor))}, em ${repetida.dataLancamento}.</p>` : ''}
    ${editando ? '' : html`${temArquivo ? html`<button type="button" class="nota-ver" data-ver-nota>${icone('imagem', 18)}<span>Ver a nota enquanto confere</span></button>` : ''}
    <div class="duas">${campo('Loja', html`<input name="loja" value="${n.loja || ''}" placeholder="Onde foi" maxlength="60" autocomplete="off">`, n.duvidas?.loja ? 'campo--duvida' : '')}
      ${campo('Data', html`<input name="data" type="date" value="${n.data ? dataISO(lerDataBR(n.data)) : ''}">`, n.duvidas?.data ? 'campo--duvida' : '')}</div>`}
    <section class="nota-bloco"><header><h3>Itens</h3><span data-quantos></span></header>
      <ul class="nota-edita" data-lista>${n.itens.map(linhaItem)}</ul>
      <div class="nota-mais"><button type="button" class="botao botao--vidro botao--p" data-mais-item><span class="rot">Adicionar item</span></button>
        ${temArquivo ? html`<button type="button" class="botao botao--vidro botao--p" data-outra-foto><span class="rot">A nota continua em outra foto</span></button>` : ''}</div></section>
    <div class="duas">${moeda('desconto', n.desconto, 'Desconto')}${moeda('acrescimo', n.acrescimo, 'Taxa ou entrega')}</div>
    <section class="nota-total ${n.duvidas?.total && !editando ? 'nota-total--duvida' : ''}"><label><span>Total pago</span><div><small>R$</small><input name="total" inputmode="numeric" data-moeda value="${n.total ? formatarNumero(n.total) : ''}" placeholder="0,00" autocomplete="off" aria-label="Total pago"></div></label>
      <p data-soma role="status"></p></section>
    ${pag?.soLer ? html`<p class="suave pequeno">A nota diz que foi no ${pag.texto.toLowerCase()}. Você escolhe o cartão no próximo passo.</p>` : ''}
    ${pag && !pag.soLer ? html`<label class="interruptor"><span><b>Paguei com ${pag.texto}</b><small>É o que está escrito na nota</small></span><input type="checkbox" name="pagamento"><i></i></label>` : ''}
    ${temArquivo ? html`<fieldset class="nota-guardar"><legend>Quer guardar a foto da nota?</legend><div class="segmento" role="radiogroup">${[['sim', 'Guardar'], ['nao', 'Só usar a leitura']].map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="guardar" value="${v}" ${guardar === v ? 'checked' : ''}><span>${t}</span></label>`)}</div>
      <p class="suave pequeno">Guardada, ela fica nos comprovantes do lançamento e em Documentos. Dá para tirar depois.</p></fieldset>` : ''}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${editando ? 'Usar estes itens' : 'Usar no lançamento'}</button></div>
  </form>`;
}

/** Lê o que está na tela da conferência. */
function lerConferencia(form, n) {
  const el = form.elements;
  const itens = [...form.querySelectorAll('[data-item]')].map((li) => {
    const q = Number(li.querySelector('[name=qtd]').value.replace(',', '.')) || 1, valor = paraNumero(li.querySelector('[name=valorItem]').value || '0');
    return { nome: li.querySelector('[name=item]').value.trim(), qtd: q, un: li.dataset.un, preco: q !== 1 && valor ? Math.round((valor / q) * 100) / 100 : null, valor };
  }).filter((x) => x.nome || x.valor);
  return { ...n, ...(el.loja ? { loja: el.loja.value.trim(), data: el.data.value ? el.data.value.split('-').reverse().join('/') : '' } : {}), itens,
    desconto: paraNumero(el.desconto.value || '0'), acrescimo: paraNumero(el.acrescimo.value || '0'), total: paraNumero(el.total.value || '0') };
}

function dizerSoma(form, n) {
  const c = conferirNota(n), p = form.querySelector('[data-soma]');
  const ajuste = `${n.desconto ? `, menos ${formatarMoeda(n.desconto)} de desconto` : ''}${n.acrescimo ? `, mais ${formatarMoeda(n.acrescimo)} de taxa` : ''}`;
  p.className = c.tipo === 'difere' ? 'nota-difere' : c.tipo === 'certo' ? 'nota-certo' : '';
  p.textContent = c.tipo === 'sem' ? (n.total ? 'Sem itens: o lançamento entra só com o total.' : 'Diga quanto foi no total.')
    : c.tipo === 'certo' ? `Os itens somam ${formatarMoeda(c.soma)}${ajuste}. Bate com o total.`
      : c.tipo === 'centavos' ? `Os itens somam ${formatarMoeda(c.soma)}${ajuste}. A diferença de ${formatarMoeda(Math.abs(c.diferenca))} é de arredondamento.`
        : `Os itens somam ${formatarMoeda(c.soma)}${ajuste}: ${c.diferenca > 0 ? 'faltam' : 'sobram'} ${formatarMoeda(Math.abs(c.diferenca))} para o total. Corrija ou siga assim: vale o total.`;
  const quantos = form.querySelectorAll('[data-item]').length;
  form.querySelector('[data-quantos]').textContent = quantos ? String(quantos) : '';
}

/**
 * Liga a conferência na folha. `aoUsar({ nota, forma, cartaoId, arquivos })`: `arquivos` só vem
 * cheio se a pessoa quis guardar.
 */
function conferir(folha, dados, nota, arquivos, aoUsar, { editando = false, trocar = false, guardar = '' } = {}) {
  let n = nota;
  folha[trocar ? 'trocar' : 'avancar'](conferencia(dados, n, { temArquivo: arquivos.length > 0, guardar, editando }));
  const form = folha.corpo.querySelector('.nota-conf');
  const pag = pagamentoDaNota(dados, n);
  const atualizar = () => dizerSoma(form, lerConferencia(form, n));
  atualizar();
  form.addEventListener('input', (e) => {
    e.target.closest('.nota-item--duvida, .campo--duvida, .nota-total--duvida')?.classList.remove('nota-item--duvida', 'campo--duvida', 'nota-total--duvida');
    setTimeout(atualizar); // depois da máscara do dinheiro
  });
  // no celular, a tecla de ir do teclado só fecha o teclado
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-tirar-item]')) { e.target.closest('[data-item]').remove(); atualizar(); } else if (e.target.closest('[data-mais-item]')) {
      form.querySelector('[data-lista]').insertAdjacentHTML('beforeend', linhaItem().__html);
      form.querySelector('[data-lista]').lastElementChild.querySelector('input').focus();
      atualizar();
    } else if (e.target.closest('[data-ver-nota]')) {
      const [a] = arquivos, url = URL.createObjectURL(a);
      verComprovante({ url, nome: a.name || 'Nota', tipo: /pdf$/i.test(a.type || a.name) ? 'pdf' : 'imagem' });
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } else if (e.target.closest('[data-outra-foto]')) {
      escolherNota((mais) => ler(folha, dados, [...arquivos, ...mais], aoUsar, { trocar: true, guardar: form.elements.guardar?.value || '' }), 'arquivo');
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const r = lerConferencia(form, n);
    if (!editando && !r.total) { form.elements.total.focus(); avisar('Diga quanto foi no total.', 'erro'); return; }
    const quer = form.elements.guardar?.value;
    if (arquivos.length && !quer) { form.querySelector('.nota-guardar').scrollIntoView({ block: 'center' }); avisar('Diga se quer guardar a foto.', 'erro'); return; }
    const pagou = form.elements.pagamento?.checked && pag && !pag.soLer ? { forma: pag.forma, cartaoId: pag.cartaoId || '' } : {};
    folha.voltar();
    aoUsar({ nota: { ...r, itens: itensParaGuardar(r.itens) }, ...pagou, arquivos: quer === 'sim' ? arquivos : [] });
  });
}

const VAZIA = { loja: '', data: '', hora: '', itens: [], total: null, desconto: 0, acrescimo: 0, chave: '', forma: '', final: '' };

async function ler(folha, dados, arquivos, aoUsar, { trocar = false, guardar = '' } = {}) {
  const lendo = html`${topoFolha('Lendo a nota')}
    <div class="nota-lendo" role="status"><div class="nota-lendo__papel" aria-hidden="true"><i></i></div><b data-passo>Preparando o leitor…</b><div class="nota-lendo__barra"><i data-barra></i></div><p class="suave pequeno">${NO_APARELHO}</p></div>`;
  folha[trocar ? 'trocar' : 'avancar'](lendo);
  const quadro = folha.corpo.querySelector('.nota-lendo'), aqui = () => quadro.isConnected;
  const papel = quadro.querySelector('.nota-lendo__papel');
  let url = '';
  if (!/pdf$/i.test(arquivos.at(-1).type || arquivos.at(-1).name)) { url = URL.createObjectURL(arquivos.at(-1)); papel.style.backgroundImage = `url("${url}")`; }
  let falha = '', n = null;
  try {
    n = await lerArquivosDaNota(arquivos, { aoAndar: (p) => { if (!aqui()) return; quadro.querySelector('[data-barra]').style.width = `${Math.round(p * 100)}%`; quadro.querySelector('[data-passo]').textContent = 'Lendo os itens…'; } });
    if (!n.leu) falha = 'nada';
  } catch (e) {
    console.warn('Vard: nota não lida', e);
    falha = e.codigo === 'rede' || semInternet() ? 'rede' : e.codigo || 'nada';
  } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  if (!aqui()) return; // a pessoa voltou ou fechou enquanto lia
  if (!falha) { conferir(folha, dados, n, arquivos, aoUsar, { trocar: true, guardar }); return; }
  const [titulo, texto] = FALHAS[falha];
  folha.trocar(html`${topoFolha(titulo)}<p class="suave">${texto}</p>
    <div class="folha__acoes"><button type="button" class="botao botao--branco" data-outra><span class="rot">${falha === 'rede' ? 'Tentar de novo' : 'Tentar outra foto'}</span></button>
      <button type="button" class="botao botao--vidro" data-digitar><span class="rot">Digitar os itens</span></button></div>`);
  folha.corpo.querySelector('[data-outra]').addEventListener('click', () => {
    if (falha === 'rede') ler(folha, dados, arquivos, aoUsar, { trocar: true });
    else escolherNota((novos) => ler(folha, dados, novos, aoUsar, { trocar: true }), 'arquivo');
  });
  folha.corpo.querySelector('[data-digitar]').addEventListener('click', () => conferir(folha, dados, VAZIA, arquivos, aoUsar, { trocar: true }));
}

/** Tocaram em "Foto da nota" (`como`: 'camera' ou 'arquivo'). */
export const lerNotaNaFolha = (folha, dados, como, aoUsar) => escolherNota((arquivos) => ler(folha, dados, arquivos, aoUsar), como);

/** Corrigir os itens de um lançamento que já tem nota. */
export const corrigirItens = (folha, dados, { itens, nota, total }, aoUsar) => conferir(folha, dados, { ...VAZIA, ...nota, itens, total }, [], aoUsar, { editando: true });
