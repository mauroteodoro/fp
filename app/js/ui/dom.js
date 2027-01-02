// Ajudantes de interface: HTML com escape automático e atalhos de DOM.

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapar = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => MAPA[c]);

/** Marca um trecho como HTML confiável (não é escapado ao interpolar). */
export const seguro = (html) => ({ __html: String(html) });

/**
 * Template de HTML: tudo que é interpolado é escapado, exceto o que vier de
 * `seguro()` ou de outro `html`. Listas são unidas.
 */
export function html(partes, ...valores) {
  let saida = partes[0];
  valores.forEach((v, i) => { saida += converter(v) + partes[i + 1]; });
  return seguro(saida);
}
function converter(v) {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(converter).join('');
  if (typeof v === 'object' && '__html' in v) return v.__html;
  return escapar(v);
}

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function montar(alvo, conteudo) {
  alvo.innerHTML = conteudo.__html ?? escapar(conteudo);
}

/** Onde os avisos do rodapé aparecem, um acima do outro. */
export function caixaDeAvisos() {
  let caixa = $('#avisos');
  if (!caixa) {
    caixa = document.createElement('div');
    caixa.id = 'avisos';
    caixa.setAttribute('role', 'status');
    caixa.setAttribute('aria-live', 'polite');
    document.body.append(caixa);
  }
  return caixa;
}

/** Aviso breve no rodapé ("toast"). */
export function avisar(texto, tipo = 'info') {
  const el = document.createElement('div');
  el.className = `aviso aviso--${tipo}`;
  el.textContent = texto;
  el.dataset.em = Date.now();
  caixaDeAvisos().append(el);
  setTimeout(() => el.classList.add('saindo'), 3200);
  setTimeout(() => el.remove(), 3600);
}
