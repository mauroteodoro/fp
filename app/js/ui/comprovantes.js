// Galeria de comprovantes: miniaturas, enviar vários de uma vez, ver em tela
// cheia e remover. Usada no formulário e no detalhe do lançamento.
import { html, montar, avisar } from './dom.js';
import { semInternet, faltaInternet } from './rede.js';
import { icone } from './icones.js';
import { fecharDeLado } from './lado.js';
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

/** Tela cheia para foto; PDF antigo abre em outra aba. */
export function verComprovante(a) {
  if (a.tipo === 'pdf' && !guardadoAqui(a)) { window.open(a.url, '_blank', 'noopener'); return; }
  const caixa = document.createElement('div');
  caixa.className = 'visor';
  montar(caixa, html`
    <button type="button" class="botao-ic visor__fechar" aria-label="Fechar">${icone('fechar', 20)}</button>
    <div class="visor__meio">${guardadoAqui(a) ? html`<span class="giro" role="status" aria-label="Abrindo"></span>` : html`<img src="${a.url}" alt="${a.nome || 'Comprovante'}">`}</div>
    ${guardadoAqui(a) ? '' : html`<a class="botao botao--vidro visor__abrir" href="${a.url}" target="_blank" rel="noopener">${icone('externo', 16)}<span class="rot">Abrir original</span></a>`}`);
  let endereco = '';
  if (guardadoAqui(a)) {
    lerComprovante(a).then((arquivo) => {
      if (!caixa.isConnected) return;
      endereco = URL.createObjectURL(arquivo);
      const pdf = a.tipo === 'pdf';
      montar(caixa.querySelector('.visor__meio'), pdf ? html`<div class="visor__pdf">${icone('documento', 48)}<b>${a.nome || 'PDF'}</b></div>` : html`<img src="${endereco}" alt="${a.nome || 'Comprovante'}">`);
      // no app instalado no iPhone um arquivo não abre em outra aba: vai pela folha de compartilhar
      const compartilha = matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] });
      caixa.insertAdjacentHTML('beforeend', html`<a class="botao botao--vidro visor__abrir" href="${endereco}" target="_blank" rel="noopener">${icone('externo', 16)}<span class="rot">${compartilha ? 'Abrir ou salvar' : pdf ? 'Abrir PDF' : 'Abrir original'}</span></a>`.__html);
      if (compartilha) caixa.querySelector('.visor__abrir').addEventListener('click', (e) => { e.preventDefault(); navigator.share({ files: [arquivo] }).catch(() => { /* desistiu */ }); });
    }).catch((erro) => {
      console.warn('Norte: comprovante não abriu', erro);
      montar(caixa.querySelector('.visor__meio'), html`<p class="visor__erro">${semInternet() ? 'Os comprovantes abrem só com internet.' : 'Não deu para abrir o comprovante. Confira a conexão e tente de novo.'}</p>`);
    });
  }
  const fechar = () => { caixa.classList.add('saindo'); setTimeout(() => { caixa.remove(); if (endereco) URL.revokeObjectURL(endereco); }, 200); document.removeEventListener('keydown', tecla, true); };
  const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
  caixa.addEventListener('click', (e) => { if (!e.target.closest('a')) fechar(); });
  fecharDeLado(caixa, caixa.querySelector('.visor__meio'), fechar);
  document.addEventListener('keydown', tecla, true);
  document.body.append(caixa);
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
    if (ver) { verComprovante(obter()[Number(ver.dataset.verAnexo)]); return; }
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
