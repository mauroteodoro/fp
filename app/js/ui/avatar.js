// Foto da pessoa num círculo: a que ela escolheu, a da conta Google ou as iniciais.
// Se a imagem não abrir, sobram as iniciais.
import { html } from './dom.js';
import { abrirVisor } from './visor.js';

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

/** A foto em tela cheia, com o nome embaixo e zoom. */
export function verFoto(dados) {
  const foto = fotoDaPessoa(dados);
  if (!foto) return;
  // a do Google vem pequena: pede a maior e, se não vier, fica com a de sempre
  const src = foto.replace(/^(https:\/\/[^/]+\.googleusercontent\.com\/.*=s)\d+(-c)?$/, '$1512$2');
  abrirVisor([{ nome: nomeDaPessoa(dados) || 'Sua foto', detalhe: 'Foto do perfil', abrir: () => ({ src, reserva: foto, original: false }) }], { rotulo: 'Sua foto', classe: 'visor--foto' });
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
