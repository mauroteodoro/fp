// O pote de vidro em 3D (quadros feitos por tools/gerar-potes.py): cada cor é uma sequência do vazio
// ao cheio, no escuro e no claro. O líquido sobe até a porcentagem da pessoa, e tocar faz subir de novo.
import { html } from './dom.js';

const QUADROS = 20; // do vazio ao cheio; os arquivos vão de 2 em 2, de 00 a 40
const COR = { essenciais: 'ambar', lazer: 'rubi', reserva: 'azul', independencia: 'verde' };
const claro = () => document.documentElement.dataset.tema === 'claro';
const quadro = (id, n) => `../assets/potes/${COR[id]}${claro() ? '-claro' : ''}-${String(n * 2).padStart(2, '0')}.webp`;
export const quadroDoPote = (pct) => { const p = Math.max(0, Math.min(100, Number(pct) || 0)); return p ? Math.max(1, Math.round((p / 100) * QUADROS)) : 0; };

/** Parado, no nível dele. */
export const fotoDoPote = (id, pct) => html`<img class="pote__foto" src="${quadro(id, quadroDoPote(pct))}" alt="" width="560" height="700" decoding="async" draggable="false">`;

const guardados = new Map();
const carregar = (src) => {
  if (!guardados.has(src)) guardados.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
  return guardados.get(src);
};

/** Liga a subida do líquido num <canvas>. Devolve { encher }. */
export function poteVivo(tela, id, pct) {
  const ctx = tela.getContext('2d'), alvo = quadroDoPote(pct);
  let pedido = 0, vez = 0;
  const pintar = (i) => { if (i) ctx.drawImage(i, 0, 0, tela.width, tela.height); };
  const encher = async () => {
    const minha = ++vez;
    const fotos = await Promise.all(Array.from({ length: alvo + 1 }, (_, n) => carregar(quadro(id, n))));
    if (minha !== vez || !tela.isConnected) return;
    cancelAnimationFrame(pedido);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pintar(fotos[alvo]); return; }
    const dura = 900 + alvo * 90;
    let comeco = 0;
    const passo = (t) => {
      comeco ||= t;
      const x = Math.min(1, (t - comeco) / dura), onde = (1 - (1 - x) ** 2.6) * alvo, n = Math.floor(onde);
      ctx.globalAlpha = 1; pintar(fotos[n]);
      if (fotos[n + 1]) { ctx.globalAlpha = onde - n; pintar(fotos[n + 1]); ctx.globalAlpha = 1; } // entre dois quadros, um pouco de cada
      if (x < 1 && minha === vez) pedido = requestAnimationFrame(passo);
    };
    pedido = requestAnimationFrame(passo);
  };
  carregar(quadro(id, 0)).then((i) => { if (!vez) pintar(i); });
  return { encher };
}
