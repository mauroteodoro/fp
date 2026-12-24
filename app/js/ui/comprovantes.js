// Galeria de comprovantes: miniaturas, enviar vários de uma vez, ver em tela
// cheia e remover. Usada no formulário e no detalhe do lançamento.
import { html, montar, avisar } from './dom.js';
import { icone } from './icones.js';
import { enviarComprovante } from '../dados/anexos.js';

function miniatura(a, i, editavel) {
  const conteudo = a.tipo === 'pdf'
    ? html`<span class="comp__pdf">${icone('documento', 22)}<small>PDF</small></span>`
    : html`<img src="${a.url}" alt="" loading="lazy">`;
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

/** Tela cheia para foto; PDF abre em outra aba. */
export function verComprovante(a) {
  if (a.tipo === 'pdf') { window.open(a.url, '_blank', 'noopener'); return; }
  const caixa = document.createElement('div');
  caixa.className = 'visor';
  montar(caixa, html`
    <button type="button" class="botao-ic visor__fechar" aria-label="Fechar">${icone('fechar', 20)}</button>
    <img src="${a.url}" alt="${a.nome || 'Comprovante'}">
    <a class="botao botao--vidro visor__abrir" href="${a.url}" target="_blank" rel="noopener">${icone('externo', 16)}<span class="rot">Abrir original</span></a>`);
  const fechar = () => { caixa.classList.add('saindo'); setTimeout(() => caixa.remove(), 200); document.removeEventListener('keydown', tecla, true); };
  const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
  caixa.addEventListener('click', (e) => { if (!e.target.closest('a')) fechar(); });
  document.addEventListener('keydown', tecla, true);
  document.body.append(caixa);
}

// O campo de arquivo é um só e mora fora das janelas: se a janela for redesenhada
// com o seletor do celular aberto, a foto escolhida ainda chega.
let seletor = null;
let aoEscolher = null;

function escolherArquivos(fn) {
  if (!seletor) {
    seletor = document.createElement('input');
    seletor.type = 'file';
    seletor.accept = 'image/*,application/pdf';
    seletor.multiple = true;
    seletor.tabIndex = -1;
    seletor.className = 'comp-seletor';
    seletor.dataset.enviarAnexo = '';
    seletor.setAttribute('aria-hidden', 'true');
    seletor.addEventListener('change', () => {
      const arquivos = [...seletor.files];
      seletor.value = ''; // deixa escolher a mesma foto de novo
      if (arquivos.length) aoEscolher?.(arquivos);
    });
    document.body.append(seletor);
  }
  aoEscolher = fn;
  document.activeElement?.blur?.(); // recolhe o teclado antes de abrir o seletor
  seletor.click();
}

/**
 * Liga a galeria dentro de `raiz` ([data-galeria]). `obter()` devolve a lista
 * atual; `definir(lista)` guarda a nova (pode ser async e falhar). Devolve a
 * função que redesenha a galeria (chamar quando o conteúdo da janela é trocado).
 */
export function ligarGaleria(raiz, { uid, obter, definir, editavel = true }) {
  let enviando = 0;
  let alvo = null;
  let fila = Promise.resolve(); // uma mudança na lista por vez, para nenhuma apagar a outra
  const mudar = (nova) => { fila = fila.then(() => definir(nova(obter()))).catch(() => { /* quem define avisa */ }); return fila; };
  const desenhar = () => {
    // com outro passo aberto na janela, a galeria continua guardada para a volta
    alvo = raiz.querySelector('[data-galeria]') || alvo;
    if (alvo) montar(alvo, galeria(obter(), { editavel, enviando }));
  };
  raiz.addEventListener('click', async (e) => {
    if (e.target.closest('[data-adicionar-anexo]')) { escolherArquivos(enviar); return; }
    const ver = e.target.closest('[data-ver-anexo]');
    if (ver) { verComprovante(obter()[Number(ver.dataset.verAnexo)]); return; }
    const tirar = e.target.closest('[data-remover-anexo]');
    if (tirar) {
      const { url } = obter()[Number(tirar.dataset.removerAnexo)] || {};
      await mudar((lista) => { const i = lista.findIndex((a) => a.url === url); return lista.filter((_, j) => j !== i); });
      desenhar();
    }
  });
  async function enviar(arquivos) {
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
  return desenhar;
}
