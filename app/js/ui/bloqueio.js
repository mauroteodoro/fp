// A tela do bloqueio (PIN, rosto ou os dois): cobre o app ao abrir e quando se volta
// depois de um tempo fora. A mesma tela serve para criar o PIN e para confirmar antes
// de trocar, desligar ou apagar a conta.
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { logotipo } from './marca.js';
import { surgir } from './abertura.js';
import * as pin from '../dados/pin.js';
import { desistirDoBloqueio } from '../dados/preferencias.js';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const tempo = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`; };

/**
 * Mostra o teclado. `aoCompletar(pin)` devolve '' (certo, fecha), ou { erro } ou
 * { titulo, texto } para continuar com outra pergunta. `biometria()` põe o botão do
 * rosto (`aoRosto` roda quando ele confere) e, com `soRosto`, ele fica no lugar das
 * teclas; `confere` é a tela que testa o PIN guardado (para no tempo de espera); `lado` é o botão de baixo: [texto, ação]. Devolve { el, fechar }.
 */
function teclado({ titulo, texto = '', aoCompletar, confere = false, biometria, soRosto = false, aoRosto, lado, aoFechar }) {
  const el = document.createElement('div');
  el.className = 'bloqueio';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', titulo);
  montar(el, html`<div class="bloqueio__alto">${logotipo(30)}<h2 data-titulo>${titulo}</h2>
      ${soRosto ? '' : html`<div class="bloqueio__pontos" aria-hidden="true">${Array.from({ length: pin.TAMANHO }, () => html`<i></i>`)}</div>`}
      <p data-texto role="status">${texto}</p></div>
    ${soRosto ? html`<button type="button" class="bloqueio__rosto" data-rosto>${icone('rosto', 44)}<span>Abrir com ${pin.nomeDaBiometria()}</span></button>` : html`<div class="bloqueio__teclas">${TECLAS.map((n) => html`<button type="button" data-n="${n}">${n}</button>`)}
      ${biometria ? html`<button type="button" class="bloqueio__ic" data-rosto aria-label="Usar ${pin.nomeDaBiometria()}">${icone('rosto', 30)}</button>` : html`<span></span>`}
      <button type="button" data-n="0">0</button>
      <button type="button" class="bloqueio__ic" data-apaga aria-label="Apagar">${icone('voltar', 26)}</button></div>`}
    ${lado ? html`<button type="button" class="bloqueio__lado" data-lado>${lado[0]}</button>` : ''}`);
  const $ = (s) => el.querySelector(s);
  // nada por baixo recebe toque, foco ou leitura de tela
  const parados = [...document.body.children].filter((x) => !x.inert && !x.matches('script, .abertura, .abertura-inicial, .bloqueio'));
  parados.forEach((x) => { x.inert = true; });

  let digitado = '', conferindo = false, relogio = 0;
  const pontos = () => el.querySelectorAll('.bloqueio__pontos i').forEach((p, i) => p.classList.toggle('cheio', i < digitado.length));
  const dizer = (t, erro = false) => { $('[data-texto]').textContent = t; $('[data-texto]').classList.toggle('bloqueio__erro', erro); };
  const travar = (sim) => { el.querySelectorAll('[data-n], [data-apaga]').forEach((b) => { b.disabled = sim; }); };
  /** Errou demais: conta o tempo na tela e devolve o teclado no fim. */
  const contar = () => {
    clearTimeout(relogio);
    const falta = pin.espera();
    travar(falta > 0);
    if (!falta) { dizer(texto); return; }
    dizer(`Muitas tentativas. Espere ${tempo(falta)}.`, true);
    relogio = setTimeout(contar, 500);
  };
  const fechar = () => {
    clearTimeout(relogio);
    removeEventListener('keydown', tecla, true);
    parados.forEach((x) => { x.inert = false; });
    el.remove();
    surgir(200);
    aoFechar?.();
  };
  async function por(n) {
    if (soRosto || conferindo || digitado.length >= pin.TAMANHO || (confere && pin.espera())) return;
    digitado += n;
    pontos();
    if (digitado.length < pin.TAMANHO) return;
    conferindo = true;
    const r = await aoCompletar(digitado);
    digitado = '';
    conferindo = false;
    if (!r) { fechar(); return; }
    if (r.titulo) { $('[data-titulo]').textContent = r.titulo; dizer(r.texto || ''); setTimeout(pontos, 120); return; }
    navigator.vibrate?.(60);
    dizer(r.erro, true);
    if (r.recomecar) $('[data-titulo]').textContent = r.recomecar;
    const treme = $('.bloqueio__pontos').animate([0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340 });
    treme.finished.finally(pontos);
    if (confere && pin.espera()) contar();
  }
  const rosto = async () => {
    try { if (await pin.conferirBiometria()) { pin.marcarAberto(); aoRosto?.(); if (el.isConnected) fechar(); } } catch (e) { console.info('Varde: biometria', e?.name); }
  };
  const tecla = (e) => {
    if (e.key === 'Tab') return;
    e.stopPropagation(); // o que está embaixo não ouve
    if (/^\d$/.test(e.key)) por(e.key);
    else if (e.key === 'Backspace') { digitado = digitado.slice(0, -1); pontos(); }
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.n) por(b.dataset.n);
    else if (b.hasAttribute('data-apaga')) { if (!conferindo) { digitado = digitado.slice(0, -1); pontos(); } }
    else if (b.hasAttribute('data-rosto')) rosto();
    else if (b.hasAttribute('data-lado')) lado[1]({ fechar, dizer });
  });
  addEventListener('keydown', tecla, true);
  document.body.append(el);
  document.activeElement?.blur?.();
  if (confere && pin.espera()) contar();
  return { el, fechar, rosto };
}

const errado = () => ({ erro: 'PIN errado. Tente de novo.' });

let aberto = null;
let sairDaConta = async () => {};

/** Tranca a tela até o PIN (ou o rosto) certo. Com `comPin`, as teclas aparecem mesmo que se abra só com o rosto. */
function trancar({ comPin = pin.pinAbre() } = {}) {
  if (aberto) return;
  let avisou = false;
  const soRosto = !comPin;
  aberto = teclado({
    titulo: soRosto ? 'Varde bloqueado' : 'Digite seu PIN', confere: !soRosto, soRosto,
    aoCompletar: async (n) => { if (!await pin.conferirPin(n)) return errado(); pin.marcarAberto(); return ''; },
    biometria: pin.usaBiometria(),
    lado: soRosto && pin.temPin() ? ['Usar o PIN', () => { aberto.fechar(); trancar({ comPin: true }); }] : [soRosto ? `Não consigo usar ${pin.artigoDaBiometria()}` : 'Esqueci o PIN', async ({ dizer }) => {
      // sai da conta: para voltar, a pessoa prova quem é pelo login, e o bloqueio antigo some
      if (!navigator.onLine) { dizer('Sem internet não daria para entrar de novo. Tente quando ela voltar.'); return; }
      if (!avisou) { avisou = true; dizer(`Toque de novo para sair da conta. Seus dados ficam salvos: é só entrar${soRosto ? ' de novo' : ' e criar outro PIN'}.`); return; }
      desistirDoBloqueio();
      await sairDaConta();
    }],
    aoRosto: () => aberto?.fechar(),
    aoFechar: () => { aberto = null; },
  });
  aberto.el.classList.add('bloqueio--porta');
  if (pin.usaBiometria() && comPin === pin.pinAbre()) aberto.rosto(); // alguns aparelhos só aceitam depois de um toque: aí fica o botão
}

/** Sem ninguém conectado não há o que proteger: o bloqueio some e a tela abre. */
export function esquecerBloqueio() {
  pin.apagarBloqueio();
  aberto?.fechar();
}

/** Liga a proteção. Chamar antes de montar a tela. */
export function ligarBloqueio({ sair }) {
  sairDaConta = sair;
  let capa = null;
  if (pin.temBloqueio() && !pin.abertoHaPouco()) trancar();
  const saiu = () => {
    if (!pin.temBloqueio() || aberto) return;
    pin.marcarAberto();
    // a miniatura do app, na troca de apps, não mostra os valores
    capa ||= Object.assign(document.createElement('div'), { className: 'bloqueio-capa' });
    document.body.append(capa);
  };
  const voltou = () => {
    if (pin.temBloqueio() && !aberto && !pin.abertoHaPouco()) trancar();
    if (!capa?.isConnected) return;
    capa.remove();
    if (!aberto) surgir(180); // da capa lisa para a tela sem salto
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? saiu() : voltou()));
  addEventListener('pagehide', saiu);
  addEventListener('pageshow', (e) => { if (e.persisted) voltou(); });
}

/** Cria o PIN (pede duas vezes). Resolve verdadeiro se criou. */
export function pedirPinNovo({ texto = `${pin.TAMANHO} números que só você saiba.` } = {}) {
  return new Promise((ok) => {
    let primeiro = '', criou = false;
    const t = teclado({
      titulo: 'Crie um PIN', texto,
      aoCompletar: async (n) => {
        if (!primeiro) { primeiro = n; return { titulo: 'Repita o PIN', texto: 'Para ter certeza de que ficou certo.' }; }
        if (n !== primeiro) { primeiro = ''; return { erro: 'Não ficou igual. Escolha de novo.', recomecar: 'Crie um PIN' }; }
        await pin.criarPin(n);
        criou = true;
        return '';
      },
      lado: ['Cancelar', () => t.fechar()],
      aoFechar: () => ok(criou),
    });
  });
}

/** O PIN abria o app, mas a memória deste ícone é nova: cria de novo ou fica sem. */
export async function recriarPin() {
  if (!pin.faltaRecriarPin()) return;
  pin.pedirPinParaAbrir(await pedirPinNovo({ texto: 'Você abria o Varde com PIN. Ele não sai do aparelho, então precisa ser criado de novo aqui.' }));
}

/** Pede o PIN atual. Resolve verdadeiro se acertou. */
export function confirmarPin({ titulo = 'Digite o PIN atual', texto = '' } = {}) {
  return new Promise((ok) => {
    let certo = false;
    const t = teclado({
      titulo, texto, confere: true,
      aoCompletar: async (n) => { certo = await pin.conferirPin(n); return certo ? '' : errado(); },
      lado: ['Cancelar', () => t.fechar()],
      aoFechar: () => ok(certo),
    });
  });
}

/** Pede o rosto (ou a digital) na hora do toque. Resolve verdadeiro se conferiu. */
export async function confirmarRosto() {
  try { return await pin.conferirBiometria(); } catch (e) { console.info('Varde: biometria', e?.name); return false; }
}

/** Antes de uma ação importante, sempre o PIN: quem ainda não tem cria um ali mesmo. `para`: "Para apagar a conta". */
export const confirmarComPin = (para) => (pin.temPin()
  ? confirmarPin({ titulo: 'Digite seu PIN', texto: `${para}.` })
  : pedirPinNovo({ texto: `${para}, é preciso ter um PIN. Escolha ${pin.TAMANHO} números.` }));
