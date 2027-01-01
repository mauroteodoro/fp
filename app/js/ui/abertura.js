// Abertura do Vard (01/jan/2027): o símbolo no meio da tela lisa, como nos apps de videogame.
//   1. as três pedras pousam, de baixo para cima. É HTML e CSS puros (app/index.html),
//      para começar na hora;
//   2. com a página montada, o símbolo some e o conteúdo surge no lugar dele.
// O fundo é sempre o mesmo, do primeiro quadro ao último, e nunca fica meio transparente:
// ver `surgir`. Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.

const CHAVE = 'norte:abertura-vista';

// o símbolo só sai quando a página de trás já foi montada
let liberar = () => {};
const pagina = new Promise((ok) => { liberar = ok; });
/** A página (ou o login) terminou de montar. Só conta com a letra do app carregada: ela chegar depois redesenhava a tela. */
export function paginaPronta() {
  const letra = document.fonts?.load('400 16px "Urbanist"').catch(() => {});
  Promise.race([letra, new Promise((ok) => setTimeout(ok, 800))]).then(() => requestAnimationFrame(() => requestAnimationFrame(liberar)));
}

/** O que tem desenho na tela, sem os fundos lisos que a cobrem inteira. */
const conteudo = () => document.querySelectorAll('#norte > :not(.barra-telas), .barra-telas > *, .bloqueio > *, .entrada > :not(.ent__instalar, .ent__soltos)');
/**
 * A tela aparece (ou some, com `de` 1 e `ate` 0) pelo conteúdo. Nunca pelo fundo:
 * desfazer uma camada lisa sobre outra da mesma cor arredonda a mistura ora para um
 * tom, ora para o vizinho. No escuro cada tom pesa, e a tela inteira piscava.
 */
export function surgir(ms, { de = 0, ate = 1, curva: easing = 'ease-out' } = {}) {
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : ms;
  return Promise.all([...conteudo()].map((el) => {
    // escondido também no estilo: se o iPhone atrasar o começo da animação, o que se vê é o fundo, nunca a tela pronta por um quadro
    if (ate) el.style.opacity = '0';
    const anima = el.animate([{ opacity: de }, { opacity: ate }], { duration, easing, fill: 'forwards' });
    return anima.finished.catch(() => {}).then(() => { if (ate) { el.style.opacity = ''; anima.cancel(); } });
  }));
}

/**
 * Sem a cena (o app se atualizou ou o iPhone recarregou a página): o fundo liso
 * cobre a montagem e sai de uma vez, com o conteúdo surgindo. Se demorar, mostra o "Carregando".
 */
if (document.documentElement.classList.contains('abre-direto')) {
  Promise.race([pagina, new Promise((ok) => setTimeout(ok, 2500))]).then(() => {
    const capa = document.querySelector('.abertura-inicial');
    if (!capa) return;
    surgir(220);
    capa.remove();
    document.documentElement.classList.remove('abre-direto');
  });
}

/** Cobre a tela com o fundo antes de recarregar, para a troca de versão não piscar. */
export function cobrirTela() {
  return surgir(160, { de: 1, ate: 0, curva: 'ease-in' }).then(() => {
    const capa = document.createElement('div');
    capa.className = 'abertura-inicial abertura-inicial--so-fundo';
    capa.style.display = 'block';
    document.body.append(capa);
  });
}

let acabou = Promise.resolve();
/** Resolve quando a abertura termina (na hora, se ela não tocou): o que redesenha a tela espera por isto. */
export const fimDaAbertura = () => acabou;

/** Deve tocar? (uma vez por sessão, e nunca com movimento reduzido) */
export function deveTocarAbertura() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !sessionStorage.getItem(CHAVE); } catch { return true; }
}

/**
 * Toca a abertura por cima da página. `revelar` são os elementos de fora de #norte (o
 * cabeçalho) que surgem junto. Devolve uma Promise que resolve quando ela termina (ou é pulada).
 */
export function tocarAbertura(revelar = []) {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
  const raiz = document.documentElement;
  if (!raiz.style.getPropertyValue('--alto-tela')) raiz.style.setProperty('--alto-tela', `${innerHeight}px`);
  // o fundo liso fica embaixo; o símbolo passa para uma camada sem fundo, para sumir sem mexer no tom da tela
  let inicial = document.querySelector('.abertura-inicial');
  const desenho = inicial && getComputedStyle(inicial).display !== 'none' ? inicial.querySelector('svg') : null;
  if (!desenho) {
    inicial?.remove();
    inicial = document.createElement('div');
    inicial.className = 'abertura-inicial abertura-inicial--so-fundo';
    document.body.append(inicial);
  }
  const camada = document.createElement('div');
  camada.className = 'abertura';
  camada.setAttribute('aria-hidden', 'true');
  document.body.append(camada);
  document.body.classList.add('com-abertura', 'abertura-cobre');
  revelar.forEach((r) => { r.style.opacity = '0'; });

  const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
  let pular = () => {};
  const tocou = new Promise((ok) => { pular = ok; });
  camada.addEventListener('pointerdown', pular);
  const pousou = Promise.all((desenho?.getAnimations?.({ subtree: true }) || []).map((a) => a.finished)).catch(() => {});

  const cena = async () => {
    // as pedras pousam e o símbolo fica um instante parado; sem rede, não espera para sempre
    await Promise.race([tocou, Promise.race([pousou, espera(1500)]).then(() => espera(340))]);
    await Promise.race([pagina, espera(5000)]);
    document.body.classList.remove('abertura-cobre');
    if (desenho) {
      desenho.querySelectorAll('path').forEach((p) => { p.style.animation = 'none'; });
      await desenho.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    }
    const chega = surgir(300);
    revelar.forEach((r) => {
      r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => { r.style.opacity = ''; r.getAnimations().forEach((a) => a.cancel()); });
    });
    inicial.style.visibility = 'hidden';
    await chega;
  };
  acabou = cena().catch(() => {}).then(() => {
    document.body.classList.remove('abertura-cobre');
    // o vidro das barras só volta quando a pessoa mexe: ligado com a tela parada, muda o tom delas à vista
    const mexeu = new AbortController();
    for (const ev of ['pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown']) {
      addEventListener(ev, () => { mexeu.abort(); document.body.classList.remove('com-abertura'); }, { passive: true, capture: true, signal: mexeu.signal });
    }
    revelar.forEach((r) => { r.style.opacity = ''; });
    camada.remove();
    inicial.remove();
  });
  return acabou;
}
