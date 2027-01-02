// Galeria de comprovantes: miniaturas, enviar vários de uma vez, ver em tela
// cheia (ui/visor.js) e remover. Usada no formulário e no detalhe do lançamento.
import { html, montar, avisar } from './dom.js';
import { semInternet, faltaInternet } from './rede.js';
import { icone } from './icones.js';
import { abrirVisor } from './visor.js';
import { aoTocar } from './toque.js';
import { escolherArquivos } from './arquivos.js';
import { enviarComprovante, guardadoAqui, miniaturaPronta, lerMiniatura, lerComprovante } from '../dados/anexos.js';

function miniatura(a, i, editavel) {
  const conteudo = a.tipo === 'pdf'
    ? html`<span class="comp__pdf">${icone('documento', 22)}<small>PDF</small></span>`
    : miniaturaPronta(a) ? html`<img src="${miniaturaPronta(a)}" alt="" loading="lazy">`
      : html`<span class="comp__pdf" data-mini="${i}">${icone('imagem', 22)}</span>`;
  return html`
  <div class="comp">
    <button type="button" class="comp__ver" data-ver-anexo="${i}" aria-label="Ver ${a.nome || 'comprovante'}">${conteudo}</button>
    ${editavel ? html`<button type="button" class="comp__tirar" data-remover-anexo="${i}" aria-label="Remover ${a.nome || 'comprovante'}">${icone('fechar', 12)}</button>` : ''}
  </div>`;
}

export function galeria(lista, { editavel = true, enviando = 0 } = {}) {
  return html`
  <div class="comps">
    ${lista.map((a, i) => miniatura(a, i, editavel))}
    ${Array.from({ length: enviando }, () => html`<div class="comp comp--enviando"><span class="giro"></span></div>`)}
    ${editavel ? html`
    <button type="button" class="comp comp--novo" data-adicionar-anexo aria-label="Adicionar comprovante">
      ${icone('camera', 20)}<small>Adicionar</small>
    </button>` : ''}
  </div>`;
}

/** Documentos em tela cheia, um ao lado do outro, com legenda e zoom. `lista`: [{ anexo, nome, detalhe }]. */
export function verDocumentos(lista, inicio = 0) {
  const enderecos = [];
  const local = (arquivo) => { const src = URL.createObjectURL(arquivo); enderecos.push(src); return { src, arquivo }; };
  abrirVisor(lista.map(({ anexo: a, nome, detalhe }) => ({
    nome, detalhe, pdf: a.tipo === 'pdf',
    abrir: () => (a.arquivo ? local(a.arquivo) : guardadoAqui(a) ? lerComprovante(a).then(local) : { src: a.url }),
    erro: () => (semInternet() ? 'Os comprovantes abrem só com internet.' : 'Não deu para abrir o documento. Confira a conexão e tente de novo.'),
  })), { inicio, rotulo: 'Documentos', aoFechar: () => enderecos.forEach((u) => URL.revokeObjectURL(u)) });
}

/**
 * Liga a galeria dentro de `raiz` ([data-galeria]). `obter()` devolve a lista
 * atual; `definir(lista)` guarda a nova (pode ser async e falhar). Devolve a
 * função que redesenha a galeria (chamar quando o conteúdo da janela é trocado).
 * `legenda(anexo)` devolve { nome, detalhe } do que aparece embaixo da imagem aberta.
 */
export function ligarGaleria(raiz, { uid, obter, definir, editavel = true, legenda = () => ({ nome: 'Comprovante' }) }) {
  let enviando = 0;
  let alvo = null;
  let fila = Promise.resolve(); // uma mudança na lista por vez, para nenhuma apagar a outra
  const mudar = (nova) => { fila = fila.then(() => definir(nova(obter()))).catch(() => { /* quem define avisa */ }); return fila; };
  const desenhar = () => {
    // com outro passo aberto na janela, a galeria continua guardada para a volta
    alvo = raiz.querySelector('[data-galeria]') || alvo;
    if (alvo) montar(alvo, galeria(obter(), { editavel, enviando }));
    buscarMinis();
  };
  const buscarMinis = () => raiz.querySelectorAll('[data-mini]').forEach((el) => {
    const a = obter()[Number(el.dataset.mini)];
    if (!a) return;
    lerMiniatura(a).then((src) => { if (el.isConnected && src) { const i = new Image(); i.alt = ''; i.src = src; el.replaceWith(i); } })
      .catch((erro) => console.warn('Norte: miniatura', erro?.code || erro));
  });
  buscarMinis();
  aoTocar(raiz, (el) => el.closest('[data-adicionar-anexo]'), (_, comDedo) => escolherArquivos(enviar, { titulo: 'Adicionar comprovante', pdf: true, varios: true, menu: comDedo || matchMedia('(pointer: coarse)').matches }));
  raiz.addEventListener('click', async (e) => {
    const ver = e.target.closest('[data-ver-anexo]');
    if (ver) {
      const lista = obter(), i = Number(ver.dataset.verAnexo), a = lista[i];
      if (a.tipo === 'pdf' && !guardadoAqui(a)) window.open(a.url, '_blank', 'noopener'); // PDF antigo abre direto em outra aba
      else verDocumentos(lista.map((x) => ({ anexo: x, ...legenda(x) })), i);
      return;
    }
    const tirar = e.target.closest('[data-remover-anexo]');
    if (tirar) {
      const { url } = obter()[Number(tirar.dataset.removerAnexo)] || {};
      await mudar((lista) => { const i = lista.findIndex((a) => a.url === url); return lista.filter((_, j) => j !== i); });
      desenhar();
    }
  });
  async function enviar(arquivos) {
    if (faltaInternet('Sem internet. Salve o lançamento e anexe o comprovante quando ela voltar.')) return;
    enviando += arquivos.length;
    desenhar();
    for (const arq of arquivos) {
      try {
        const novo = await enviarComprovante(uid, arq);
        await mudar((lista) => [...lista, novo]);
      } catch (erro) {
        console.warn('Norte: comprovante não enviado', erro);
        avisar(erro.amigavel ? erro.message : 'Não foi possível enviar o comprovante. Confira a conexão e tente de novo.', 'erro');
      }
      enviando--;
      desenhar();
    }
  }
  desenhar.enviar = enviar; // arquivos que vieram de outro lugar (a foto da nota)
  return desenhar;
}
