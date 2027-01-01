// O filme do passo a passo: um iPhone desenhado em que as telas de iphone.js se
// sucedem como na gravação de verdade. Um dedo toca onde a pessoa vai tocar e a
// câmera acompanha. Cada cena: { cena, diz, tempo?, longe?, seco?, rola?, sobe?,
// olha? (altura da câmera, 0 a 1), espia? (aponta sem tocar), frases? (textos que
// passam na mesma tela, sem parar a luz), cabe? ([topo, base] em px do print: o trecho que
// precisa aparecer inteiro, seja qual for o tamanho do quadro), hora? e
// horaNoFim? (o relógio do alto; a segunda entra com a última frase) }. No fim, some por um instante e recomeça.
import { html, montar } from '../ui/dom.js';
import { LARGURA, ALTURA, emendarApps } from './iphone.js';

const BORDA = 7; // a moldura do aparelho, em px
const FOLGA = 10;
const MASCARA = 34; // o esfumado de cima e de baixo do quadro (iphone.css)
const CHEGA = 1.4; // no plano aberto, quanto a câmera chega além do aparelho inteiro no quadro
const FIM = Symbol('fim');
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Toca `cenas` dentro de `caixa`. `aoDizer(texto)` recebe a legenda de cada cena.
 *  Com `toque`, tocar no iPhone passa para a cena seguinte. `aoPassar(n)` avisa a cena da vez. */
export function tocarFilme(caixa, cenas, aoDizer, { toque = false, aoPassar } = {}) {
  montar(caixa, html`<div class="filme__aparelho" aria-hidden="true"><div class="filme__tela"><i class="filme__dedo"></i></div></div>`);
  const aparelho = caixa.querySelector('.filme__aparelho'), tela = caixa.querySelector('.filme__tela');
  const dedo = caixa.querySelector('.filme__dedo');
  let vivo = true, vez = 0, agora = 0, k = 1, olhar = { longe: true, y: 0.3 };

  const espera = async (ms) => {
    const minha = vez;
    for (let falta = ms; falta > 0;) {
      const t = Math.min(falta, 80);
      await new Promise((r) => { setTimeout(r, t); });
      if (!vivo || minha !== vez) throw FIM;
      if (!document.hidden) falta -= t;
    }
  };
  /** O tamanho do aparelho: de perto é 1; no plano aberto, um pouco mais que o que caberia inteiro. */
  const escalaDe = (longe, cabe) => {
    const inteiro = Math.min((caixa.clientHeight - FOLGA * 2) / (ALTURA * k + BORDA * 2), 1);
    if (innerWidth >= 900 && inteiro > 0.42) return inteiro; // no computador cabe o celular inteiro: nada cortado
    if (cabe) return Math.min((caixa.clientHeight - MASCARA) / ((cabe[1] - cabe[0]) * k), 1);
    return longe && inteiro > 0.42 ? Math.min(inteiro * CHEGA, 1) : 1; // em tela baixa, ficaria miúdo
  };
  const olharPara = (c, p) => {
    if (c.cabe) { olhar = { cabe: c.cabe, y: (c.cabe[0] + c.cabe[1]) / 2 / ALTURA }; return; }
    const meia = (caixa.clientHeight / 2 - 52) / (ALTURA * k * escalaDe(!!c.longe)); // o toque nunca sai do quadro
    const y = c.olha ?? p?.y ?? 0.3;
    olhar = { longe: !!c.longe, y: p ? Math.max(Math.min(y, p.y + meia), p.y - meia) : y };
  };
  /** Leva a câmera: o plano aberto ou de perto, com `y` (0 a 1) no meio. */
  const camera = (suave = true) => {
    const h = caixa.clientHeight, w = caixa.clientWidth;
    const la = LARGURA * k + BORDA * 2, al = ALTURA * k + BORDA * 2;
    const escala = escalaDe(olhar.longe, olhar.cabe);
    const y = al * escala <= h - FOLGA * 2 + 1 ? (h - al * escala) / 2
      : Math.max(Math.min(h / 2 - (BORDA + olhar.y * ALTURA * k) * escala, FOLGA), h - FOLGA - al * escala);
    aparelho.classList.toggle('filme__seco', !suave);
    aparelho.style.transform = `translate(${(w - la * escala) / 2}px, ${y}px) scale(${escala})`;
  };
  const medir = () => {
    if (caixa.clientWidth < 40) return; // ainda sem tamanho: o observador mede de novo quando tiver
    k = Math.min((caixa.clientWidth - BORDA * 2 - 2) / LARGURA, 0.3);
    tela.style.width = `${LARGURA * k}px`; tela.style.height = `${ALTURA * k}px`;
    tela.style.setProperty('--k', k);
    tela.style.clipPath = `inset(0 round ${150 * k}px)`; aparelho.style.borderRadius = `${150 * k + BORDA}px`;
    camera(false);
  };
  /** O lugar do toque na tela, de 0 a 1, ou null. */
  const lugarDoToque = (camada) => {
    const alvo = camada.querySelector('.ip-anel, .ip-toque');
    if (!alvo) return null;
    const a = alvo.getBoundingClientRect(), t = tela.getBoundingClientRect();
    return { x: (a.left + a.width / 2 - t.left) / t.width, y: (a.top + a.height / 2 - t.top) / t.height };
  };
  const porDedo = (p) => { dedo.style.left = `${p.x * 100}%`; dedo.style.top = `${p.y * 100}%`; };

  const acertarHora = (camada, hora) => { const h = camada.querySelector('.ip-hora'); if (h && hora) h.textContent = hora; };

  /** Troca a tela e devolve o lugar do toque. */
  const mostrar = (n, parado = false) => {
    const c = cenas[n], antes = tela.querySelector('.filme__camada:not(.filme__camada--sai)');
    const camada = document.createElement('div');
    camada.className = `filme__camada ${c.seco || parado || !antes ? 'filme__camada--seca' : ''} ${c.sobe && !parado ? 'filme__camada--sobe' : ''}`;
    montar(camada, c.cena());
    tela.insertBefore(camada, dedo);
    emendarApps(camada);
    acertarHora(camada, c.hora);
    if (parado || c.seco || !antes) tela.querySelectorAll('.filme__camada').forEach((x) => x !== camada && x.remove());
    else { antes.classList.add('filme__camada--sai'); setTimeout(() => antes.remove(), 420); }
    if (c.rola) {
      const rolo = camada.querySelector('.ip-rolo'), ate = ALTURA * 0.47 - rolo.offsetTop - rolo.offsetHeight;
      rolo.style.transition = 'none'; rolo.style.transform = `translateY(${parado || calmo() ? ate : 0}px)`;
      if (!parado && !calmo()) { rolo.getBoundingClientRect(); rolo.style.transition = 'transform 1.1s .15s cubic-bezier(.45,.05,.25,1)'; rolo.style.transform = `translateY(${ate}px)`; }
    }
    if (c.diz) aoDizer(c.diz);
    aoPassar?.(n);
    return camada;
  };
  /** Troca só o texto da espera: a luz em volta continua girando. */
  const dizer = async (camada, texto) => {
    const frase = camada.querySelector('.ip-frasia');
    frase.style.opacity = 0;
    await espera(300);
    frase.textContent = texto; frase.style.opacity = 1;
  };
  const passar = async (n) => {
    agora = n;
    const c = cenas[n], camada = mostrar(n);
    if (c.cabe) { olharPara(c); camera(); } // antes de rolar: a câmera não anda junto
    if (c.rola) await espera(1250);
    const p = c.seco && c.segura ? null : lugarDoToque(camada);
    if (!(c.seco && c.segura)) { olharPara(c, p); camera(); }
    if (c.frases) {
      for (const texto of c.frases) { await espera(c.tempo); await dizer(camada, texto); if (texto === c.frases.at(-1)) acertarHora(camada, c.horaNoFim); }
      await espera(c.tempo);
    } else if (p && !c.espia) {
      await espera(Math.max((c.tempo ?? 1500) - 700, 300));
      dedo.classList.add('filme__dedo--vem'); porDedo(lugarDoToque(camada)); // de novo: o que entrou animado já parou
      await espera(700);
      dedo.classList.add('filme__dedo--toca');
      await espera(300);
      if (!c.fica) dedo.classList.remove('filme__dedo--toca', 'filme__dedo--vem');
      await espera(120);
    } else {
      await espera(c.tempo ?? 2000);
      if (c.solta) dedo.classList.remove('filme__dedo--toca', 'filme__dedo--vem');
    }
  };
  const rodar = async (de = 0) => {
    try {
      for (;;) {
        for (let n = de; n < cenas.length; n++) await passar(n);
        de = 0;
        await espera(1000);
        if (cenas.length === 1) continue; // uma tela só: não há de onde recomeçar
        caixa.classList.add('filme--fim');
        await espera(800);
        tela.querySelectorAll('.filme__camada').forEach((x) => x.remove());
        olharPara(cenas[0], null); camera(false);
        caixa.classList.remove('filme--fim');
      }
    } catch (e) { if (e !== FIM) throw e; }
  };
  const medida = new ResizeObserver(medir);
  medida.observe(caixa);
  medir(); rodar();
  /** Toca a partir da cena `n`. */
  const tocarDe = (n) => {
    vez += 1;
    dedo.classList.remove('filme__dedo--toca', 'filme__dedo--vem'); caixa.classList.remove('filme--fim');
    rodar(n);
  };
  caixa.classList.toggle('filme--toque', toque);
  if (toque) caixa.addEventListener('click', () => tocarDe((agora + 1) % cenas.length));
  return {
    total: cenas.length,
    tocarDe,
    parar() { vivo = false; medida.disconnect(); },
    /** Para numa cena, sem movimento (os testes conferem uma por uma). */
    ir(n) {
      vez += 1; caixa.classList.remove('filme--fim');
      const p = lugarDoToque(mostrar(n, true));
      olharPara(cenas[n], p); camera(false);
      dedo.classList.toggle('filme__dedo--vem', !!p); if (p) porDedo(p);
    },
  };
}
