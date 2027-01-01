// Foto da pessoa num círculo: a que ela escolheu, a da conta Google ou as iniciais.
// Se a imagem não abrir, sobram as iniciais.
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { fecharDeLado } from './lado.js';

const iniciais = (nome) => {
  const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase() || '?';
};
export const nomeDaPessoa = (dados) => dados?.perfil?.nome || dados?.conta?.nome || dados?.conta?.email?.split('@')[0] || '';
export const fotoDaPessoa = (dados) => dados?.perfil?.norte?.foto || dados?.conta?.foto || '';

export function avatar(dados, classe = '') {
  const foto = fotoDaPessoa(dados);
  return html`<span class="avatar ${classe}" aria-hidden="true"><span>${iniciais(nomeDaPessoa(dados))}</span>${foto ? html`<img src="${foto}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
}

/** A foto em tela cheia; fecha com um toque em qualquer lugar ou com Esc. */
export function verFoto(dados) {
  const foto = fotoDaPessoa(dados);
  if (!foto) return;
  const antes = document.activeElement;
  const el = document.createElement('div');
  el.className = 'visor visor--foto';
  for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', 'Sua foto']]) el.setAttribute(k, v);
  montar(el, html`<button type="button" class="botao-ic visor__fechar" aria-label="Fechar">${icone('fechar', 20)}</button>
    <div class="visor__meio"><img alt="Sua foto" referrerpolicy="no-referrer"></div>`);
  const img = el.querySelector('img');
  // a do Google vem pequena: pede a maior e, se não vier, fica com a de sempre
  img.onerror = () => { img.onerror = null; img.src = foto; };
  img.src = foto.replace(/^(https:\/\/[^/]+\.googleusercontent\.com\/.*=s)\d+(-c)?$/, '$1512$2');
  const fechar = () => {
    document.removeEventListener('keydown', tecla, true);
    el.classList.add('saindo');
    setTimeout(() => el.remove(), 200);
    if (antes?.isConnected) antes.focus({ preventScroll: true });
  };
  const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } else if (e.key === 'Tab') e.preventDefault(); };
  el.addEventListener('click', fechar);
  fecharDeLado(el, el.querySelector('.visor__meio'), fechar);
  document.addEventListener('keydown', tecla, true);
  document.body.append(el);
  el.querySelector('button').focus({ preventScroll: true });
}

/** Corta a imagem num quadrado pequeno (JPEG), leve o bastante para ir junto do Perfil. */
export async function reduzirFoto(arquivo, lado = 448) {
  const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const m = Math.min(img.width, img.height);
  const tela = document.createElement('canvas');
  tela.width = tela.height = lado;
  tela.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
  return tela.toDataURL('image/jpeg', 0.82);
}
