// Falar com o assistente: grava, mostra a voz em barras e devolve o texto pronto
// para conferir. Não usa o reconhecimento do navegador: no iPhone com o app na
// tela de início ele não existe, e o ditado do teclado sai sem pontuação.
// O som é colhido em amostras (AudioWorklet) e vira WAV aqui mesmo.
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { carregando } from './marca.js';
import { segurarTela } from './tela-acesa.js';
import { TAXA, volume, reamostrar, soAVoz, paraWav, paraBase64 } from '../motor/fala.js';

const LIMITE = 90;      // segundos de uma fala
const SEM_SOM = 4000;   // o microfone abriu e não manda nada
const BARRAS = 48;
const TECLADO = 'Use o microfone do teclado.';
const NOTA = 'Sua voz vai para a IA da Cloudflare só para virar texto. O áudio não fica guardado.';
const COLHEDOR = `registerProcessor('colher', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0; }
  process(e) { const c = e[0][0]; if (c) for (const x of c) { this.b[this.n++] = x; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; }
});`;

const tempo = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Abre o microfone. `aoSom(bloco)` recebe as amostras; `aoCair` avisa se ele for tirado do app. */
async function abrirMicrofone(aoSom, aoCair) {
  const faixa = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  let ctx;
  const soltar = () => { faixa.getTracks().forEach((t) => { t.onended = null; t.stop(); }); ctx?.close().catch(() => {}); };
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const endereco = URL.createObjectURL(new Blob([COLHEDOR], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(endereco); } finally { URL.revokeObjectURL(endereco); }
    const no = new AudioWorkletNode(ctx, 'colher');
    no.port.onmessage = (e) => aoSom(e.data);
    ctx.createMediaStreamSource(faixa).connect(no).connect(ctx.destination); // não sai som nenhum; sem destino, ele não roda
    ctx.resume().catch(() => {});
    faixa.getTracks().forEach((t) => { t.onended = aoCair; });
  } catch (e) { soltar(); throw e; }
  return { taxa: ctx.sampleRate, soltar };
}

/**
 * Liga a fala dentro de `caixa`. `transcrever(audio)` devolve o texto; `aoTexto`
 * o recebe; `aoFalhar(motivo)` devolve a pessoa ao teclado; `semCota()` diz a hora
 * em que a IA volta, se ela acabou. Devolve { comecar, cancelar }.
 */
export function ligarFala(caixa, { transcrever, aoTexto, aoMudar, aoFalhar, semCota }) {
  let vez = 0;          // muda a cada começo e fim: o que chegar atrasado é ignorado
  let mic = null, blocos = [], amostras = 0, vigia = 0, estado = 'parado';
  let soltarTela = null;
  const calar = () => { soltarTela?.(); soltarTela = null; clearTimeout(vigia); mic?.soltar(); mic = null; };
  const mudar = (e) => { estado = e; caixa.hidden = e === 'parado'; aoMudar(e !== 'parado'); };
  function cancelar() { vez += 1; calar(); blocos = []; if (estado !== 'parado') { mudar('parado'); caixa.replaceChildren(); } }
  const desistir = (motivo) => { cancelar(); aoFalhar(motivo); };
  const acabou = () => `A cota de voz de hoje acabou e volta às ${semCota()}. ${TECLADO}`;

  const quadro = (meio, botao, nota = NOTA) => montar(caixa, html`<p class="as-voz__nota" aria-live="polite">${nota}</p>
    <div class="as-voz__linha">
      <button type="button" class="as-voz__bt" data-voz-cancelar aria-label="Descartar">${icone('fechar', 20)}</button>
      <div class="as-voz__meio">${meio}</div>${botao}
    </div>`);

  async function comecar() {
    if (estado !== 'parado') return;
    if (semCota()) { aoFalhar(acabou()); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) { aoFalhar(`Este aparelho não grava por aqui. ${TECLADO}`); return; }
    const minha = ++vez;
    blocos = []; amostras = 0;
    let barras = [], ponteiro = 0;
    mudar('abrindo');
    quadro(html`<span class="giro"></span><span>Abrindo o microfone…</span>`, '');
    const aoSom = (b) => {
      if (minha !== vez || estado !== 'gravando' || !mic) return;
      clearTimeout(vigia);
      blocos.push(b); amostras += b.length;
      // as barras andam: a mais nova entra à direita
      const alturas = barras.map((x) => x.altura);
      alturas.push(Math.min(1, 0.1 + volume(b) * 7)); alturas.shift();
      barras.forEach((x, i) => { x.altura = alturas[i]; x.el.style.transform = `scaleY(${alturas[i].toFixed(2)})`; });
      const s = amostras / mic.taxa;
      if (Math.floor(s) !== ponteiro) { ponteiro = Math.floor(s); caixa.querySelector('.as-voz__tempo').textContent = tempo(s); }
      if (s >= LIMITE) terminar();
    };
    let aberto;
    try { aberto = await abrirMicrofone(aoSom, () => { if (minha === vez) terminar(); }); } catch (e) {
      if (minha !== vez) return;
      console.warn('Norte: microfone', e?.name);
      desistir(e?.name === 'NotAllowedError' ? `O microfone não foi liberado para o Varde. ${TECLADO}` : `O microfone não abriu. ${TECLADO}`);
      return;
    }
    if (minha !== vez) { aberto.soltar(); return; } // fechou enquanto a permissão era pedida
    mic = aberto;
    soltarTela = segurarTela();
    mudar('gravando');
    quadro(html`<span class="as-voz__barras" aria-hidden="true">${Array.from({ length: BARRAS }, () => html`<i></i>`)}</span><span class="as-voz__tempo">0:00</span>`,
      html`<button type="button" class="as-voz__bt as-voz__bt--ok" data-voz-pronto aria-label="Pronto, virar texto">${icone('pagar', 20)}</button>`);
    barras = [...caixa.querySelectorAll('.as-voz__barras i')].map((el) => ({ el, altura: 0.1 }));
    vigia = setTimeout(() => { if (minha === vez) desistir('O microfone não respondeu. Feche e abra o app, ou use o microfone do teclado.'); }, SEM_SOM);
  }

  function terminar() {
    if (estado !== 'gravando') return;
    const taxa = mic.taxa;
    calar();
    const som = soAVoz(reamostrar(blocos, taxa));
    blocos = [];
    if (!som || som.length < TAXA * 0.3) { desistir('Não ouvi nada. Toque no microfone e fale de novo.'); return; }
    mandar(paraBase64(paraWav(som)));
  }

  async function mandar(audio) {
    const minha = ++vez;
    mudar('escrevendo');
    quadro(html`${carregando('')}<span>Passando para texto…</span>`, '');
    try {
      const texto = (await transcrever(audio)).trim();
      if (minha !== vez) return;
      if (!texto) { desistir('Não entendi a fala. Toque no microfone e tente de novo.'); return; }
      cancelar();
      aoTexto(texto);
    } catch (e) {
      if (minha !== vez) return;
      console.warn('Norte: voz', e?.code || e?.message);
      if (e?.code === 'cota') { desistir(acabou()); return; }
      // o que foi dito não se perde: dá para mandar de novo
      mudar('falhou');
      quadro(html`<span>Não deu certo.</span>`,
        html`<button type="button" class="as-voz__bt as-voz__bt--ok" data-voz-denovo aria-label="Tentar de novo">${icone('repetir', 20)}</button>`, 'Sua fala continua aqui. Confira a conexão e tente de novo.');
      caixa.querySelector('[data-voz-denovo]').addEventListener('click', () => mandar(audio));
    }
  }

  caixa.addEventListener('click', (e) => {
    if (e.target.closest('[data-voz-cancelar]')) cancelar();
    else if (e.target.closest('[data-voz-pronto]')) terminar();
  });
  // saiu do app no meio: o iPhone corta o microfone; o que já foi dito vira texto
  const aoEsconder = () => { if (document.hidden) terminar(); };
  document.addEventListener('visibilitychange', aoEsconder);
  return { comecar, cancelar: () => { document.removeEventListener('visibilitychange', aoEsconder); cancelar(); } };
}
