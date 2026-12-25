// Abertura do Varde (24/dez/2026, pedida pelo Mauro):
//   1. as três pedras do V se empilham, já à esquerda, no lugar que ele ocupa na
//      palavra. É HTML e CSS puros (app/index.html), para começar na hora;
//   2. pronto o V, as outras letras completam "Varde";
//   3. a palavra sobe ao cabeçalho e lá se recolhe no V;
//   4. o V dá lugar à foto da pessoa (ou às iniciais).
// No computador a palavra não se recolhe: pousa no "Varde" do menu do lado (ou no do login). Na
// primeira vez, em qualquer tela, no "Varde" da apresentação (telas/entrada.js).
// Do passo 2 em diante, um canvas transparente e um relógio só. O fundo é sempre o
// mesmo, do primeiro quadro ao último, e nunca fica meio transparente: ver `surgir`.
// Com o app bloqueado (ui/bloqueio.js), a palavra não se recolhe: sobe e para no
// lugar do "Varde" que fica acima de "Digite seu PIN".
// Roda uma vez por sessão; toque/clique pula. Com movimento reduzido, não roda.
import { PEDRAS, LETRAS, SIMBOLO, LOGOTIPO } from './marca.js';

const CHAVE = 'norte:abertura-vista';

/** Curva de Bézier de tempo, como o cubic-bezier do CSS. */
function curva(x1, y1, x2, y2) {
  const eixo = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (eixo(x1, x2, m) < x) lo = m; else hi = m;
    }
    return eixo(y1, y2, (lo + hi) / 2);
  };
}

const suave = curva(0.45, 0, 0.2, 1);
const chega = curva(0.2, 0.8, 0.3, 1);

/** Quanto já andou um trecho que começa em `de` e dura `dur` (0 a 1). */
const trecho = (agora, de, dur) => Math.min(1, Math.max(0, (agora - de) / dur));

// a palavra só sobe quando a página de trás já foi montada: montar no meio
// da cena fazia o desenho engasgar
let liberar = () => {};
const pagina = new Promise((ok) => { liberar = ok; });
/** A página (ou o login) terminou de montar. Só conta com a letra do app carregada: ela chegar depois redesenhava a tela. */
export function paginaPronta() {
  const letra = document.fonts?.load('400 16px "Hanken Grotesk"').catch(() => {});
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
 * Toca a abertura por cima da página. `alvo` é o símbolo do cabeçalho (onde o V
 * pousa no fim); `revelar` são os elementos que aparecem depois.
 * Devolve uma Promise que resolve quando a abertura termina (ou é pulada).
 */
export function tocarAbertura(alvo, revelar = []) {
  try { sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
  const camada = document.createElement('div');
  camada.className = 'abertura';
  camada.setAttribute('aria-hidden', 'true');
  const tela = document.createElement('canvas');
  camada.append(tela);
  document.body.append(camada);
  document.body.classList.add('com-abertura', 'abertura-cobre');
  const cor = getComputedStyle(camada).color || '#1F1D1A';
  // a janela do iPhone nasce menor que a tela e cresce no meio da cena: a altura
  // é a mesma que o primeiro quadro usou (app/index.html), e não muda até o fim
  const vw = camada.getBoundingClientRect().width || innerWidth;
  const vh = parseFloat(document.documentElement.style.getPropertyValue('--alto-tela')) || innerHeight;
  const dpr = Math.min(3, devicePixelRatio || 1);
  tela.width = Math.round(vw * dpr);
  tela.height = Math.round(vh * dpr);
  tela.style.width = `${vw}px`;
  tela.style.height = `${vh}px`;
  const g = tela.getContext('2d');

  // a palavra no meio da tela: as mesmas medidas do primeiro quadro (app/index.html)
  const largura = Math.min(vw * 0.76, 370);
  const k = largura / LOGOTIPO.largura;
  const x0 = (vw - largura) / 2;
  const y0 = vh * 0.45 - largura * 0.12616;
  const pedras = Object.values(PEDRAS).map((d) => new Path2D(d));
  const letras = Object.values(LETRAS).map((d) => new Path2D(d));

  // tempos (ms), contados do V pronto
  const LETRA = 75;                      // de uma letra para a outra
  const PRONTA = 3 * LETRA + 380;        // a palavra completa
  const SOBE = PRONTA + 320;             // um instante parada, e sobe
  const NO_ALTO = SOBE + 640;
  const RECOLHE = NO_ALTO + 90;          // as letras voltam para o V
  const MOSTRA = RECOLHE + 200;          // a saudação e os botões entram
  const FIM = RECOLHE + 340;

  // com o app bloqueado, a palavra inteira pousa na da porta e fica
  const porta = document.querySelector('.bloqueio--porta .logotipo');
  if (porta) porta.style.visibility = 'hidden';
  const pousa = () => !!porta?.isConnected;
  // no computador, a palavra inteira pousa na do menu do lado (medido na hora de subir: antes o menu ainda não existe)
  let menu = null;
  const pousarNoMenu = () => {
    const palavra = document.querySelector('.ent__marca .logotipo') || document.querySelector('html:not(.lado-fino) .lado__marca .logotipo')
      || (matchMedia('(min-width: 1024px)').matches && document.querySelector('.login__marca .logotipo'));
    if (porta || !palavra?.getBoundingClientRect().width) return;
    menu = palavra;
    menu.style.visibility = 'hidden';
    const conta = alvo?.closest('.conta-botao');
    if (!conta) return;
    conta.classList.remove('com-v');
    conta.style.opacity = '0';
    conta.style.transition = 'none';
    revelar = [conta, ...revelar];
  };
  const acaba = () => (porta || menu ? NO_ALTO + 60 : FIM);

  let destino = null; // medido na hora de subir, com a página já montada
  const medir = () => {
    const quem = porta || menu || alvo, r = quem ? quem.getBoundingClientRect() : null;
    return r && r.width ? r : { left: 20, top: 16, height: 30 };
  };

  function desenhar(t) {
    const sobe = suave(trecho(t, SOBE, NO_ALTO - SOBE));
    if (sobe > 0 && !destino) pousarNoMenu();
    const volta = porta || menu ? 0 : suave(trecho(t, RECOLHE, FIM - RECOLHE));
    if (sobe > 0 && !destino) destino = medir();

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, vw, vh);
    g.fillStyle = cor;

    // no alto a palavra é um pouco maior que o V que fica; ao se recolher, chega ao tamanho dele
    let s = k, px = x0, py = y0;
    if (destino && (porta || menu)) {
      s = k + (destino.height / LOGOTIPO.altura - k) * sobe;
      px = x0 + (destino.left - x0) * sobe;
      py = y0 + (destino.top - y0) * sobe;
    } else if (destino) {
      const fica = destino.height / SIMBOLO.altura;
      const noAlto = fica * (1.25 - 0.25 * volta);
      const cx = destino.left + (SIMBOLO.largura * fica) / 2, cy = destino.top + destino.height / 2;
      s = k + (noAlto - k) * sobe;
      px = x0 + (cx - (SIMBOLO.largura * noAlto) / 2 - x0) * sobe;
      py = y0 + (cy - (SIMBOLO.altura * noAlto) / 2 - y0) * sobe;
    }
    g.setTransform(dpr * s, 0, 0, dpr * s, dpr * px, dpr * py);
    pedras.forEach((forma) => g.fill(forma));
    letras.forEach((forma, i) => {
      const vem = chega(trecho(t, i * LETRA, 380));
      g.globalAlpha = Math.max(0, vem * (1 - volta * 1.5));
      if (!g.globalAlpha) return;
      const dx = (vem - 1) * 150 - volta * (420 + i * 420);
      g.translate(dx, 0);
      g.fill(forma);
      g.translate(-dx, 0);
    });
    g.globalAlpha = 1;
  }

  revelar.forEach((r) => { r.style.opacity = '0'; r.style.transition = 'none'; });
  if (alvo) alvo.style.visibility = 'hidden';

  let inicial = document.querySelector('.abertura-inicial');
  if (!inicial || getComputedStyle(inicial).display === 'none') {
    inicial?.remove();
    inicial = document.createElement('div');
    inicial.className = 'abertura-inicial abertura-inicial--so-fundo';
    document.body.append(inicial);
  }
  // o conteúdo surge enquanto a palavra sobe; o fundo só dá lugar ao da página, igual
  let desfazendo = false;
  const desfazer = () => {
    desfazendo = true;
    surgir(380, { curva: 'cubic-bezier(.45, 0, .2, 1)' });
    inicial.style.visibility = 'hidden';
  };
  // as pedras seguem caindo no HTML; o canvas entra quando a última assenta
  const empilhado = Promise.race([
    Promise.all([...inicial.querySelectorAll('svg')].flatMap((x) => x.getAnimations?.() || []).map((a) => a.finished)).catch(() => {}),
    new Promise((ok) => setTimeout(ok, 1500)),
  ]);

  let quadro = 0;
  let pular = () => {};
  const fim = new Promise((ok) => {
    let antes = 0, tempo = 0, mostrou = false, pronta = false;
    // sem rede, não fica esperando para sempre
    Promise.race([pagina, new Promise((r) => setTimeout(r, 5000))]).then(() => { pronta = true; });
    pular = ok;
    const andar = (agora) => {
      // se o aparelho engasgar, a cena espera: nunca salta um pedaço
      tempo += antes ? Math.min(34, agora - antes) : 0;
      antes = agora;
      if (!pronta) tempo = Math.min(tempo, SOBE);
      desenhar(tempo);
      // as pedras do HTML só saem bem depois que o canvas já foi para a tela (o V fica parado até subir)
      if (tempo >= 300 && inicial.firstChild) inicial.replaceChildren();
      if (pronta && tempo >= PRONTA + 60) document.body.classList.remove('abertura-cobre');
      if (!desfazendo && tempo >= SOBE + 340) desfazer();
      if (porta && !pousa()) { ok(); return; } // o rosto abriu o app no meio da cena
      if (!mostrou && (porta || tempo >= (menu ? SOBE + 340 : MOSTRA))) {
        mostrou = true;
        revelar.forEach((r, i) => {
          r.style.transition = `opacity .5s ease ${i * 90}ms`;
          r.style.opacity = '1';
        });
      }
      if (tempo < acaba()) quadro = requestAnimationFrame(andar); else ok();
    };
    empilhado.then(() => {
      desenhar(0); // o mesmo V, no mesmo lugar: a troca não se vê
      quadro = requestAnimationFrame(andar);
    });
  });
  camada.addEventListener('pointerdown', pular);
  acabou = fim.then(() => {
    cancelAnimationFrame(quadro);
    document.body.classList.remove('abertura-cobre');
    // o vidro das barras só volta quando a pessoa mexe: ligado com a tela parada, muda o tom delas à vista
    const mexeu = new AbortController();
    for (const ev of ['pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown']) {
      addEventListener(ev, () => { mexeu.abort(); document.body.classList.remove('com-abertura'); }, { passive: true, capture: true, signal: mexeu.signal });
    }
    revelar.forEach((r) => { r.style.opacity = ''; r.style.transition = ''; });
    if (alvo) alvo.style.visibility = '';
    if (porta) porta.style.visibility = '';
    if (menu) menu.style.visibility = '';
    camada.remove();
    inicial.remove();
  });
  return acabou;
}
