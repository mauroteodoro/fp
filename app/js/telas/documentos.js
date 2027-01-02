// Documentos: notas, garantias, contratos, boletos e comprovantes de todos os
// lançamentos, com busca e filtro. Regras em motor/documentos.js.
import { html, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { verDocumentos } from '../ui/comprovantes.js';
import { documentos, filtrarDocumentos, TIPOS_DE_DOC } from '../motor/documentos.js';
import { vazio } from '../ui/vazio.js';
import { seguro } from '../ui/dom.js';
import { formatarMoeda } from '../motor/dinheiro.js';
import { dataBR } from '../motor/datas.js';

const legenda = (d) => [TIPOS_DE_DOC[d.tipo].replace(/s$/, ''), d.data && dataBR(d.data), formatarMoeda(d.valor)].filter(Boolean).join(' · ');

const lista = (itens, todos) => (itens.length ? html`<ul class="docs">${itens.map((d) => html`<li><button type="button" data-doc="${todos.indexOf(d)}">
  <span class="docs__ic" aria-hidden="true">${icone(d.anexo.tipo === 'pdf' ? 'documento' : 'imagem', 26)}</span>
  <span class="docs__texto"><b>${d.de}</b><small>${d.data ? dataBR(d.data) : ''} · ${TIPOS_DE_DOC[d.tipo].replace(/s$/, '')} · ${d.anexo.nome || 'arquivo'}</small></span>
  <span class="docs__valor">${valor(d.valor)}</span></button></li>`)}</ul>`
  : html`<p class="suave">Nada com esse filtro.</p>`);

export function montarDocumentos(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const todos = documentos(dados.lancamentos);
  const filtro = { texto: '', tipo: '' };
  const tipos = Object.entries(TIPOS_DE_DOC).filter(([id]) => todos.some((d) => d.tipo === id));
  montar(raiz, html`<section class="extrato documentos">
    <header class="extrato__topo"><h1 class="extrato__titulo">Documentos</h1></header>
    ${todos.length ? html`
      <input type="search" class="cat-busca--tela" data-busca-doc placeholder="Buscar por nome ou lançamento" aria-label="Buscar documento" autocomplete="off">
      ${tipos.length > 1 ? html`<div class="docs__tipos" role="group" aria-label="Tipo">${[['', 'Todos'], ...tipos].map(([id, nome]) => html`<button type="button" data-tipo-doc="${id}" aria-pressed="${String(filtro.tipo === id)}">${nome}</button>`)}</div>` : ''}
      <div data-lista-docs>${lista(todos, todos)}</div>`
    : vazio({ ic: 'documento', titulo: 'Suas notas num lugar só', texto: 'Nota, garantia, contrato, boleto e comprovante. Anexe em "Comprovantes" ao lançar, e eles aparecem aqui para achar depois.', acao: { rotulo: 'Fazer um lançamento', atributo: seguro('data-novo-global') } })}
  </section>`);
  const refazer = () => montar(raiz.querySelector('[data-lista-docs]'), lista(filtrarDocumentos(todos, filtro), todos));
  raiz.addEventListener('input', (e) => { if (e.target.matches('[data-busca-doc]')) { filtro.texto = e.target.value; refazer(); } });
  raiz.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tipo-doc]');
    if (t) {
      filtro.tipo = t.dataset.tipoDoc;
      for (const b of raiz.querySelectorAll('[data-tipo-doc]')) b.setAttribute('aria-pressed', String(b === t));
      refazer();
      return;
    }
    const d = e.target.closest('[data-doc]');
    if (!d) return;
    // passa pelos que estão na tela agora, na mesma ordem
    const vistos = filtrarDocumentos(todos, filtro);
    verDocumentos(vistos.map((x) => ({ anexo: x.anexo, nome: x.de, detalhe: legenda(x) })), vistos.indexOf(todos[Number(d.dataset.doc)]));
  });
}
