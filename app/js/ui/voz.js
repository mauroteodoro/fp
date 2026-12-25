// Lançar falando. Onde o navegador reconhece voz (Android, Chrome, Safari em
// aba), o botão já escuta. No iPhone com o app na tela de início o Safari não
// entrega o reconhecimento (bug 225298 do WebKit): ali quem transcreve é o
// ditado do próprio teclado, que funciona sempre e não pede permissão de novo.
// Com internet e IA ligada, quem ouve é ui/falar.js (a mesma do assistente); isto é a reserva.
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { ehAndroid } from './aparelho.js';
import { segurarTela } from './tela-acesa.js';

const iOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const Reconhecimento = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const escutaDireto = () => !!Reconhecimento() && !(iOS() && instalado());

export const EXEMPLO = '“Geladeira Electrolux R$ 4.000 em 10 parcelas no cartão de crédito do Itaú, observações: Casas Bahia”';

/**
 * Abre o quadro de voz dentro de `caixa`. `aoFalar(texto)` recebe o que foi dito
 * e devolve true se entendeu, ou uma pergunta quando faltou algo: aí continua
 * ouvindo. `pergunta` abre o quadro já perguntando; `motivo` (por que não deu para
 * gravar) abre direto no ditado do teclado; `exemplo` é a frase sugerida. Devolve uma função que fecha e para de ouvir.
 */
export function ouvir(caixa, aoFalar, pergunta = '', motivo = '', exemplo = EXEMPLO) {
  let rec = null, vigia = 0, vivo = true;
  const soltarTela = segurarTela(); // ouvindo ou no ditado do teclado
  const parar = () => { vivo = false; soltarTela(); clearTimeout(vigia); try { rec?.abort(); } catch { /* já parado */ } rec = null; caixa.replaceChildren(); };
  const pulsar = () => {
    caixa.querySelector('.voz__bola')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  };
  const entregar = (texto) => {
    if (!texto.trim()) return '';
    const r = aoFalar(texto.trim());
    if (r === true) { parar(); return ''; }
    if (r) return r;
    const aviso = caixa.querySelector('[data-voz-aviso]');
    if (aviso) aviso.textContent = `Não entendi “${texto.trim()}”. Diga algo como ${exemplo}.`;
    return '';
  };

  function teclado(motivo = '') {
    clearTimeout(vigia); try { rec?.abort(); } catch { /* já parado */ } rec = null;
    montar(caixa, html`<div class="voz">
      <span class="voz__bola" aria-hidden="true">${icone('microfone', 22)}</span>
      <p data-voz-aviso aria-live="polite">${pergunta ? html`<b class="voz__pergunta">${pergunta}</b>${motivo ? html`<br>${motivo}` : ''}` : html`${motivo}Toque no microfone do teclado e diga, por exemplo, ${exemplo}.`}</p>
      <div class="voz__linha"><input data-voz-texto autocomplete="off" enterkeyhint="done" placeholder="Aparece aqui" aria-label="O que lançar">
        <button type="button" class="botao botao--branco botao--p" data-voz-ok><span class="rot">Preencher</span></button></div>
    </div>`);
    const campo = caixa.querySelector('[data-voz-texto]');
    campo.addEventListener('input', (e) => { e.stopPropagation(); pulsar(); });
    campo.addEventListener('change', (e) => e.stopPropagation());
    // na pergunta o campo continua o mesmo, com o teclado aberto
    const mandar = () => {
      const r = entregar(campo.value);
      if (!r) return;
      pergunta = r;
      montar(caixa.querySelector('[data-voz-aviso]'), html`<b class="voz__pergunta">${r}</b>`);
      campo.value = ''; campo.focus();
    };
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); mandar(); } });
    caixa.querySelector('[data-voz-ok]').addEventListener('click', mandar);
    campo.focus();
  }

  if (motivo || !escutaDireto()) { teclado(motivo.trim() && `${motivo.trim()} `); return parar; }

  function escutar() {
    montar(caixa, html`<div class="voz voz--ouvindo">
      <button type="button" class="voz__bola" data-voz-parar aria-label="Parar de ouvir">${icone('microfone', 22)}</button>
      <p data-voz-aviso aria-live="polite">${pergunta ? html`<b class="voz__pergunta">${pergunta}</b>` : html`Ouvindo… diga, por exemplo, ${exemplo}.`}</p>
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
      // o Chrome do Android repete em cada trecho o que já tinha dito: o maior substitui o anterior
      dito = [...e.results].map((r) => r[0].transcript.trim()).reduce((tudo, t) => (ehAndroid() && t.toLowerCase().startsWith(tudo.toLowerCase()) ? t : `${tudo} ${t}`), '').trim();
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
      const r = dito ? entregar(dito) : '';
      if (r) { pergunta = r; escutar(); return; }
      if (vivo) teclado(dito ? `Não entendi “${dito}”. ` : 'Não ouvi nada. ');
    };
    caixa.querySelector('[data-voz-parar]').addEventListener('click', () => { try { rec?.stop(); } catch { /* já parado */ } });
    caixa.querySelector('[data-voz-teclado]').addEventListener('click', () => teclado());
    // o Safari pode "começar" e nunca responder: não deixa a pessoa esperando
    vigia = setTimeout(() => teclado('A escuta não respondeu. '), 6000);
    try { rec.start(); } catch { teclado('A escuta falhou. '); }
  }
  escutar();
  return parar;
}
