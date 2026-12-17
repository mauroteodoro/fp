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
    <label class="comp comp--novo">
      <input type="file" accept="image/*,application/pdf" multiple data-enviar-anexo hidden>
      ${icone('camera', 20)}<small>Adicionar</small>
    </label>` : ''}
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

/**
 * Liga a galeria dentro de `raiz` ([data-galeria]). `obter()` devolve a lista
 * atual; `definir(lista)` guarda a nova (pode ser async e falhar).
 */
export function ligarGaleria(raiz, { uid, obter, definir, editavel = true }) {
  let enviando = 0;
  const desenhar = () => {
    const alvo = raiz.querySelector('[data-galeria]');
    if (alvo) montar(alvo, galeria(obter(), { editavel, enviando }));
  };
  raiz.addEventListener('click', async (e) => {
    const ver = e.target.closest('[data-ver-anexo]');
    if (ver) { verComprovante(obter()[Number(ver.dataset.verAnexo)]); return; }
    const tirar = e.target.closest('[data-remover-anexo]');
    if (tirar) {
      const i = Number(tirar.dataset.removerAnexo);
      try { await definir(obter().filter((_, j) => j !== i)); desenhar(); } catch { /* quem define avisa */ }
    }
  });
  raiz.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-enviar-anexo]')) return;
    const arquivos = [...e.target.files];
    e.target.value = '';
    if (!arquivos.length) return;
    enviando += arquivos.length;
    desenhar();
    const novos = [];
    for (const arq of arquivos) {
      try { novos.push(await enviarComprovante(uid, arq)); } catch (erro) {
        console.warn('Norte: comprovante não enviado', erro);
        avisar(erro.message?.startsWith('Use') || erro.message?.startsWith('PDF') ? erro.message : `Não foi possível enviar ${arq.name}.`, 'erro');
      } finally { enviando--; }
    }
    if (novos.length) {
      try { await definir([...obter(), ...novos]); } catch { /* quem define avisa */ }
    }
    desenhar();
  });
  return desenhar;
}
