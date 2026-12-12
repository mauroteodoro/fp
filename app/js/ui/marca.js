// Logo do Norte (opção A aprovada): um N cuja haste direita vira uma seta para o norte.
import { seguro } from './dom.js';

let n = 0;
export function logo(tamanho = 40) {
  const id = `nt${++n}`;
  return seguro(`<svg class="logo" width="${tamanho}" height="${tamanho}" viewBox="0 0 100 100" role="img" aria-label="Norte">
  <defs>
    <linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6E96FF"/><stop offset=".5" stop-color="#3170FF"/><stop offset="1" stop-color="#1A3FC9"/></linearGradient>
    <radialGradient id="${id}h" cx=".3" cy=".15" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#DCE6FF"/></linearGradient>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".15"/></linearGradient>
  </defs>
  <rect width="100" height="100" rx="26" fill="url(#${id}f)"/>
  <rect width="100" height="100" rx="26" fill="url(#${id}h)"/>
  <rect x=".75" y=".75" width="98.5" height="98.5" rx="25.3" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
  <rect x="24" y="30" width="12" height="48" rx="6" fill="url(#${id}t)"/>
  <path d="M30 36 70 72" stroke="#fff" stroke-opacity=".42" stroke-width="12" stroke-linecap="round"/>
  <rect x="64" y="34" width="12" height="44" rx="6" fill="url(#${id}v)"/>
  <path d="M70 15 82.5 38H57.5z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
</svg>`);
}
