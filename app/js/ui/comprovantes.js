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

// O campo de arquivo mora fora das janelas: se a janela for redesenhada com o
// seletor do celular aberto, a foto escolhida ainda chega. É um novo a cada vez,
// para um seletor que o iPhone não encerrou direito não prender o próximo.
let seletor = null;

function escolherArquivos(fn) {
  seletor?.remove();
  const campo = document.createElement('input');
  campo.type = 'file';
  campo.accept = 'image/*,application/pdf';
  campo.multiple = true;
  campo.tabIndex = -1;
  campo.className = 'comp-seletor';
  campo.setAttribute('aria-hidden', 'true');
  campo.addEventListener('change', () => { if (campo.files.length) fn([...campo.files]); });
  document.body.append(campo);
  seletor = campo;
  campo.click();
}

/**
 * Abre o seletor assim que o dedo sai do botão, sem esperar o clique: o iPhone às
 * vezes não manda o clique (lista ainda deslizando, teclado aberto que fecha e
 * tira o botão do lugar). O clique continua valendo para mouse e leitor de tela.
 */
function ligarBotaoAdicionar(raiz, abrir) {
  const FOLGA = 12; // px que o dedo pode escorregar e ainda ser um toque
  let toque = null;
  let abriu = -Infinity;
  raiz.addEventListener('touchstart', (e) => {
    const botao = e.touches.length === 1 && e.target.closest('[data-adicionar-anexo]');
    toque = botao ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  raiz.addEventListener('touchcancel', () => { toque = null; });
  raiz.addEventListener('touchend', (e) => {
    if (!toque) return;
    const { clientX, clientY } = e.changedTouches[0];
    const parado = Math.hypot(clientX - toque.x, clientY - toque.y) <= FOLGA;
    toque = null;
    if (!parado) return;
    if (e.cancelable) e.preventDefault(); // sem o clique atrasado e sem fechar o teclado no meio
    abriu = e.timeStamp;
    abrir();
  }, { passive: false });
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-adicionar-anexo]') && e.timeStamp - abriu > 700) abrir();
  });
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
  ligarBotaoAdicionar(raiz, () => escolherArquivos(enviar));
  raiz.addEventListener('click', async (e) => {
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
