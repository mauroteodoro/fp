// O app nunca troca de versão sozinho: pergunta ao app/sw.js se saiu uma nova (ao abrir, ao
// voltar para o app e de tempos em tempos), avisa num cartão no rodapé e só atualiza com o
// toque da pessoa, voltando à mesma tela. "Depois" silencia o aviso por um dia; em Ajustes
// dá para atualizar a qualquer hora. O cartão não aparece por cima do que ela está fazendo.
import { avisar, caixaDeAvisos, html, montar } from './dom.js';
import { cobrirTela } from './abertura.js';

const DE_TEMPOS_EM_TEMPOS = 2 * 60 * 1000;
const UM_DIA = 24 * 60 * 60 * 1000;
const RECARREGOU = 'norte:atualizou';
const DEPOIS = 'norte:atualizar-depois';

let registro = null;
let pendente = false;
let digitou = false;            // há algo digitado na tela atual?
let ocupado = () => false;

export const temAtualizacao = () => !!registro;

/** Manda um pedido ao service worker e espera a resposta, ou { falhou: true }. */
function pedir(o, espera) {
  const sw = registro?.active;
  if (!sw) return Promise.resolve({ falhou: true });
  return new Promise((ok) => {
    const canal = new MessageChannel();
    const desiste = setTimeout(ok, espera, { falhou: true });
    canal.port1.onmessage = (e) => { clearTimeout(desiste); ok(e.data); };
    sw.postMessage(o, [canal.port2]);
  });
}
/** { nova, publicada } ou { falhou: true }. */
export const procurarVersao = () => pedir('conferir', 15000);

function recarregar() {
  try { sessionStorage.setItem(RECARREGOU, JSON.stringify({ em: Date.now(), y: scrollY })); } catch { /* sem armazenamento */ }
  Promise.race([cobrirTela(), new Promise((ok) => setTimeout(ok, 400))]).then(() => location.reload());
}
const ultimaRecarga = () => { try { return JSON.parse(sessionStorage.getItem(RECARREGOU)); } catch { return null; } };

/** Há janela aberta, algo digitado ou gravação a caminho? */
export const emUso = () => ocupado() || digitou
  || !!document.querySelector('.folha-fundo, .calc-fundo, .opc-fundo, .visor, .guia, .entrada, .per-foco, .abertura, .bloqueio')
  || !!document.activeElement?.matches('input, textarea, select');

/** A pessoa pediu: baixa a versão nova e recarrega na mesma tela. Devolve se deu certo. */
export async function atualizarAgora() {
  if (ocupado()) { avisar('Ainda estou guardando o que você fez. Tente de novo em instantes.'); return false; }
  const r = await pedir('trocar', 60000);
  if (r.falhou) { avisar('Não deu para atualizar agora. Confira a internet e tente de novo.', 'erro'); return false; }
  recarregar();
  return true;
}

const ficouParaDepois = () => { const em = Number(localStorage.getItem(DEPOIS)); return Date.now() - em < UM_DIA; };

function mostrarAviso() {
  if (!pendente || document.hidden || ficouParaDepois() || emUso() || document.querySelector('.atualizar')) return;
  const el = document.createElement('section');
  el.className = 'atualizar';
  montar(el, html`<b>Saiu uma versão nova do Vard</b><p>Leva poucos segundos e você volta para esta mesma tela.</p>
    <div><button type="button" class="botao botao--vidro" data-depois>Depois</button><button type="button" class="botao botao--branco" data-atualizar>Atualizar</button></div>`);
  const [depois, atualizar] = el.querySelectorAll('button');
  depois.onclick = () => {
    localStorage.setItem(DEPOIS, Date.now());
    el.remove();
    avisar('Certo. Quando quiser, atualize em Ajustes.');
  };
  atualizar.onclick = async () => {
    depois.disabled = atualizar.disabled = true;
    atualizar.textContent = 'Atualizando…';
    if (await atualizarAgora()) return;
    depois.disabled = atualizar.disabled = false;
    atualizar.textContent = 'Atualizar';
  };
  caixaDeAvisos().append(el);
}

async function conferir() {
  if (!pendente) pendente = !!(await procurarVersao()).nova;
  mostrarAviso();
}

/** Os dados apareceram na tela. Depois de atualizar, volta ao ponto em que estava e avisa. */
export function telaPronta() {
  navigator.serviceWorker?.controller?.postMessage('abriu');
  registro?.active?.postMessage('pronto');
  const r = ultimaRecarga();
  if (!r || r.avisou || Date.now() - r.em > 30 * 1000) return;
  sessionStorage.setItem(RECARREGOU, JSON.stringify({ ...r, avisou: true }));
  scrollTo(0, r.y || 0);
  avisar('Vard atualizado.', 'sucesso');
}

/** `estaOcupado` diz se há algo que não pode ser interrompido (gravação, login). */
export async function ligarAtualizacao(estaOcupado) {
  ocupado = estaOcupado;
  // no computador de quem desenvolve o cache só atrapalha
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !localStorage.getItem('norte:sw');
  if (local || !('serviceWorker' in navigator)) return;
  // o que se digita numa janela já é protegido por ela estar aberta
  addEventListener('input', (e) => { if (!e.target.closest?.('.folha-fundo, .calc-fundo')) digitou = true; }, true);
  addEventListener('hashchange', () => { digitou = false; });
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    registro = await navigator.serviceWorker.ready;
  } catch (e) {
    console.warn('Vard: sem atualização automática', e);
    return;
  }
  // depois da conferência, o service worker guarda os arquivos que faltam para abrir sem internet
  setTimeout(() => conferir().then(() => registro.active?.postMessage('pronto')), 4000);
  // instalado, o iPhone não joga fora o que foi guardado
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; conferir(); });
  setInterval(() => { if (!document.hidden) conferir(); }, DE_TEMPOS_EM_TEMPOS);
  setInterval(mostrarAviso, 5000);
}
