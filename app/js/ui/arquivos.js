// Escolher foto ou arquivo. No toque, as opções são um menu do próprio app (o do
// iPhone às vezes não aparece): Tirar foto abre a câmera direto e Arquivo abre os
// arquivos direto. Só a galeria ainda passa pelo menu do sistema, porque o Safari
// não deixa abri-la de outro jeito. Com mouse, abre o seletor do computador.
import { html } from './dom.js';
import { abrirMenu, fecharMenu, opcao } from './opcoes.js';

// O campo de arquivo mora fora das janelas: se a janela for redesenhada com o
// seletor aberto, a foto escolhida ainda chega. É um novo a cada vez, para um
// seletor que o iPhone não encerrou direito não prender o próximo.
let seletor = null;

function abrirSeletor(fn, { tipos, varios = false, camera = false }) {
  seletor?.remove();
  const campo = document.createElement('input');
  campo.type = 'file';
  if (tipos) campo.accept = tipos;
  campo.multiple = varios;
  if (camera) campo.setAttribute('capture', 'environment');
  campo.tabIndex = -1;
  campo.className = 'seletor-arquivo';
  campo.setAttribute('aria-hidden', 'true');
  campo.addEventListener('change', () => { if (campo.files.length) fn([...campo.files]); });
  document.body.append(campo);
  seletor = campo;
  campo.click();
}

/** `fn(arquivos)` recebe o que foi escolhido. `pdf`: aceita PDF também. */
export function escolherArquivos(fn, { titulo, pdf = false, varios = false, menu = true }) {
  if (!menu) { abrirSeletor(fn, { tipos: `image/*${pdf ? ',application/pdf' : ''}`, varios }); return; }
  abrirMenu(titulo, () => html`
    ${opcao('camera', 'Tirar foto', { ic: 'camera' })}
    ${opcao('fotos', varios ? 'Escolher fotos' : 'Escolher foto', { ic: 'imagem' })}
    ${pdf ? opcao('pdf', 'Escolher PDF', { ic: 'documento' }) : ''}`, (b) => {
    const op = b.dataset.op;
    fecharMenu();
    abrirSeletor(fn, op === 'camera' ? { tipos: 'image/*', camera: true } : op === 'pdf' ? { tipos: 'application/pdf', varios } : { tipos: 'image/*', varios });
  });
}

/** Qualquer arquivo, direto no seletor do aparelho. Sem dizer os tipos: o iPhone apaga da lista os que não conhece, como .ofx. */
export const escolherQualquer = (fn) => abrirSeletor(fn, { tipos: '', varios: true });

/**
 * A foto da nota. 'camera' abre a câmera direto, sem menu no meio; com mouse, ou em
 * 'arquivo', escolhe entre galeria e PDF. Aceita mais de uma foto da mesma nota.
 */
export function escolherNota(fn, como = 'camera') {
  const dedo = matchMedia('(pointer: coarse)').matches;
  if (!dedo) { abrirSeletor(fn, { tipos: 'image/*,application/pdf', varios: true }); return; }
  if (como === 'camera') { abrirSeletor(fn, { tipos: 'image/*', camera: true }); return; }
  escolherArquivos(fn, { titulo: 'Escolher a nota', pdf: true, varios: true });
}
