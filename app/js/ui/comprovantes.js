// Galeria de comprovantes: miniaturas, enviar vários de uma vez, ver em tela
// cheia e remover. Usada no formulário e no detalhe do lançamento.
import { html, montar, avisar } from './dom.js';
import { semInternet, faltaInternet } from './rede.js';
import { icone } from './icones.js';
import { fecharDeLado, passou } from './lado.js';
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
 * Vários documentos em tela cheia, um ao lado do outro, com a legenda embaixo. Passar o dedo troca de
 * documento; no primeiro, arrastar para a direita fecha. `lista`: [{ anexo, nome, detalhe }].
 */
export function verDocumentos(lista, inicio = 0) {
  const caixa = document.createElement('div');
  caixa.className = 'visor visor--fila';
  caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true'); caixa.setAttribute('aria-label', 'Documentos');
  montar(caixa, html`
    <button type="button" class="botao-ic visor__fechar" aria-label="Fechar">${icone('fechar', 20)}</button>
    <span class="visor__conta" aria-live="polite"></span>
    <ul class="visor__trilho">${lista.map(({ nome, detalhe }, i) => html`<li data-folha-doc="${i}"><div class="visor__meio"></div>
      <p class="visor__legenda"><b>${nome}</b><small>${detalhe}</small><span data-abrir-doc></span></p></li>`)}</ul>`);
  const trilho = caixa.querySelector('.visor__trilho'), folhas = [...trilho.children], enderecos = [];
  const abrir = (i) => {
    const li = folhas[i];
    if (!li || li.dataset.pronta) return;
    li.dataset.pronta = '1';
    const a = lista[i].anexo, meio = li.querySelector('.visor__meio'), pdf = a.tipo === 'pdf';
    const mostrar = (src, arquivo) => {
      montar(meio, pdf ? html`<div class="visor__pdf">${icone('documento', 64)}</div>` : html`<img src="${src}" alt="${lista[i].nome}" draggable="false">`);
      const compartilha = arquivo && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] });
      const lugar = li.querySelector('[data-abrir-doc]');
      montar(lugar, html`<a href="${src}" target="_blank" rel="noopener">${compartilha ? 'Abrir ou salvar' : pdf ? 'Abrir PDF' : 'Abrir original'}</a>`);
      if (compartilha) lugar.firstElementChild.addEventListener('click', (e) => { e.preventDefault(); navigator.share({ files: [arquivo] }).catch(() => { /* desistiu */ }); });
    };
    if (!guardadoAqui(a)) { mostrar(a.url); return; }
    montar(meio, html`<span class="giro" role="status" aria-label="Abrindo"></span>`);
    lerComprovante(a).then((arquivo) => {
      if (!caixa.isConnected) return;
      const src = URL.createObjectURL(arquivo); enderecos.push(src); mostrar(src, arquivo);
    }).catch((erro) => {
      console.warn('Vard: documento não abriu', erro);
      delete li.dataset.pronta;
      montar(meio, html`<p class="visor__erro">${semInternet() ? 'Os comprovantes abrem só com internet.' : 'Não deu para abrir o documento. Confira a conexão e tente de novo.'}</p>`);
    });
  };
  let atual = -1;
  const marcar = () => {
    const i = Math.max(0, Math.min(folhas.length - 1, Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth))));
    if (i === atual) return;
    atual = i;
    caixa.querySelector('.visor__conta').textContent = lista.length > 1 ? `${i + 1} de ${lista.length}` : '';
    for (const j of [i, i + 1, i - 1]) abrir(j);
  };
  const fechar = () => { caixa.classList.add('saindo'); document.removeEventListener('keydown', tecla, true); setTimeout(() => { caixa.remove(); enderecos.forEach((u) => URL.revokeObjectURL(u)); }, 200); };
  const ir = (d) => trilho.scrollTo({ left: (atual + d) * trilho.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const tecla = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); ir(e.key === 'ArrowRight' ? 1 : -1); }
  };
  trilho.addEventListener('scroll', marcar, { passive: true });
  caixa.addEventListener('click', (e) => { if (!e.target.closest('a, img, .visor__legenda')) fechar(); });
  // no primeiro não há para onde voltar: o mesmo gesto fecha
  let g = null;
  trilho.addEventListener('touchstart', (e) => { const t = e.touches[0]; g = e.touches.length === 1 && trilho.scrollLeft < 2 ? { x: t.clientX, y: t.clientY, t: e.timeStamp, dx: 0, anda: false } : null; }, { passive: true });
  trilho.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.anda) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (dx <= Math.abs(dy) * 1.2) { g = null; return; } g.anda = true; }
    if (e.cancelable) e.preventDefault();
    g.dx = Math.max(0, dx);
    trilho.style.transition = 'none'; trilho.style.transform = `translateX(${g.dx}px)`;
  }, { passive: false });
  const fim = (e) => {
    const f = g; g = null;
    if (!f?.anda) return;
    const vai = e.type === 'touchend' && passou(f.dx, e.timeStamp - f.t);
    trilho.style.transition = 'transform .2s var(--suave)';
    trilho.style.transform = vai ? 'translateX(110%)' : '';
    if (vai) setTimeout(fechar, 140);
  };
  trilho.addEventListener('touchend', fim); trilho.addEventListener('touchcancel', fim);
  document.addEventListener('keydown', tecla, true);
  document.body.append(caixa);
  trilho.scrollLeft = inicio * trilho.clientWidth;
  marcar();
  caixa.querySelector('.visor__fechar').focus({ preventScroll: true });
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
