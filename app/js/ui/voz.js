// Lançar falando. Onde o navegador reconhece voz (Android, Chrome, Safari em
// aba), o botão já escuta. No iPhone com o app na tela de início o Safari não
// entrega o reconhecimento (bug 225298 do WebKit): ali quem transcreve é o
// ditado do próprio teclado, que funciona sempre e não pede permissão de novo.
import { html, montar } from './dom.js';
import { icone } from './icones.js';

const iOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const Reconhecimento = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const escutaDireto = () => !!Reconhecimento() && !(iOS() && instalado());

const EXEMPLO = '“combustível 25 reais no Pix, observação: pagar minha mãe”';

/**
 * Abre o quadro de voz dentro de `caixa`. `aoFalar(texto)` recebe o que foi dito
 * e devolve true se entendeu. Devolve uma função que fecha e para de ouvir.
 */
export function ouvir(caixa, aoFalar) {
  let rec = null, vigia = 0, vivo = true;
  const parar = () => { vivo = false; clearTimeout(vigia); try { rec?.abort(); } catch { /* já parado */ } rec = null; caixa.replaceChildren(); };
  const pulsar = () => {
    caixa.querySelector('.voz__bola')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  };
  const entregar = (texto) => {
    if (!texto.trim()) return;
    if (aoFalar(texto.trim())) return parar();
    const aviso = caixa.querySelector('[data-voz-aviso]');
    if (aviso) aviso.textContent = `Não achei o valor em “${texto.trim()}”. Diga algo como ${EXEMPLO}.`;
  };

  function teclado(motivo = '') {
    clearTimeout(vigia); try { rec?.abort(); } catch { /* já parado */ } rec = null;
    montar(caixa, html`<div class="voz">
      <span class="voz__bola" aria-hidden="true">${icone('microfone', 22)}</span>
      <p data-voz-aviso aria-live="polite">${motivo}Toque no microfone do teclado e diga, por exemplo, ${EXEMPLO}.</p>
      <div class="voz__linha"><input data-voz-texto autocomplete="off" enterkeyhint="done" placeholder="Aparece aqui" aria-label="O que lançar">
        <button type="button" class="botao botao--branco botao--p" data-voz-ok><span class="rot">Preencher</span></button></div>
    </div>`);
    const campo = caixa.querySelector('[data-voz-texto]');
    campo.addEventListener('input', (e) => { e.stopPropagation(); pulsar(); });
    campo.addEventListener('change', (e) => e.stopPropagation());
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); entregar(campo.value); } });
    caixa.querySelector('[data-voz-ok]').addEventListener('click', () => entregar(campo.value));
    campo.focus();
  }

  if (!escutaDireto()) { teclado(); return parar; }

  montar(caixa, html`<div class="voz voz--ouvindo">
    <button type="button" class="voz__bola" data-voz-parar aria-label="Parar de ouvir">${icone('microfone', 22)}</button>
    <p data-voz-aviso aria-live="polite">Ouvindo… diga, por exemplo, ${EXEMPLO}.</p>
    <button type="button" class="voz__escrever" data-voz-teclado>Prefiro ditar pelo teclado</button>
  </div>`);
  let dito = '';
  const aviso = caixa.querySelector('[data-voz-aviso]');
  rec = new (Reconhecimento())();
  rec.lang = 'pt-BR';
  rec.interimResults = true;
  const sinal = () => { clearTimeout(vigia); pulsar(); };
  rec.onaudiostart = sinal;
  rec.onspeechstart = sinal;
  rec.onresult = (e) => {
    sinal();
    dito = [...e.results].map((r) => r[0].transcript).join(' ');
    aviso.textContent = `“${dito}”`;
  };
  rec.onerror = (e) => {
    if (!vivo || e.error === 'aborted') return;
    teclado(e.error === 'not-allowed' ? 'O microfone não foi liberado. ' : e.error === 'no-speech' ? 'Não ouvi nada. ' : 'A escuta falhou. ');
  };
  rec.onend = () => {
    if (!vivo || !rec) return;
    rec = null;
    caixa.querySelector('.voz')?.classList.remove('voz--ouvindo');
    if (dito) entregar(dito);
    if (vivo) teclado(dito ? `Não achei o valor em “${dito}”. ` : 'Não ouvi nada. ');
  };
  caixa.querySelector('[data-voz-parar]').addEventListener('click', () => { try { rec?.stop(); } catch { /* já parado */ } });
  caixa.querySelector('[data-voz-teclado]').addEventListener('click', () => teclado());
  // o Safari pode "começar" e nunca responder: não deixa a pessoa esperando
  vigia = setTimeout(() => teclado('A escuta não respondeu. '), 6000);
  try { rec.start(); } catch { teclado('A escuta falhou. '); }
  return parar;
}
