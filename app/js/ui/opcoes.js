// Menus do próprio app para listas (select), datas e meses. No app instalado, o
// iPhone às vezes não mostra os menus dele (falha conhecida do Safari com select,
// data e arquivo), e no computador os do sistema destoam; estes são desenhados na
// página e abrem sempre: no celular sobem de baixo, no computador abrem junto do campo.
// O campo original continua lá com o valor e os eventos `input` e `change`.
import { html, montar } from './dom.js';
import { icone } from './icones.js';
import { fecharDeLado } from './lado.js';
import { aoTocar } from './toque.js';
import { dataISO, diasNoMes, nomeMes, nomeMesCurto } from '../motor/datas.js';

const CAMPO = 'select, input[type=date], input[type=month]';
const dois = (n) => String(n).padStart(2, '0');

const noComputador = () => matchMedia('(min-width: 1024px)').matches;

let aberto = null;

export function fecharMenu() {
  if (!aberto) return;
  const { el, aoTeclar, ancora } = aberto;
  const comFoco = el.contains(document.activeElement);
  aberto = null;
  removeEventListener('keydown', aoTeclar, true);
  if (ancora) { removeEventListener('resize', fecharMenu); removeEventListener('scroll', aoRolar, true); }
  el.remove();
  if (comFoco && ancora?.isConnected) ancora.focus({ preventScroll: true });
}

/** Se a tela atrás anda, o menu vai com o campo. */
function aoRolar(e) { if (!aberto.el.contains(e.target)) porJunto(aberto.el.firstElementChild, aberto.ancora); }

/** Põe a caixa embaixo do campo; sem lugar, em cima dele ou onde couber. */
function porJunto(caixa, ancora) {
  const c = ancora.getBoundingClientRect();
  const largura = Math.min(Math.max(c.width, ancora.matches('select') ? 220 : 320), innerWidth - 24);
  caixa.style.width = `${largura}px`;
  const h = caixa.offsetHeight, embaixo = innerHeight - c.bottom - 18, emcima = c.top - 18;
  const topo = h <= embaixo ? c.bottom + 6 : h <= emcima ? c.top - 6 - h : Math.max(12, Math.min(c.bottom + 6, innerHeight - h - 12));
  caixa.style.left = `${Math.max(12, Math.min(c.left, innerWidth - largura - 12))}px`;
  caixa.style.top = `${topo}px`;
  caixa.classList.toggle('opc--acima', topo < c.top);
}

/** Setas, Início e Fim andam pelas opções; uma letra vai para a próxima que começa com ela. */
function andar(miolo, e) {
  const casas = [...miolo.querySelectorAll('[role=radio]:not(:disabled)')];
  if (!casas.length) return false;
  const grade = miolo.querySelector('.opc__dias') ? 7 : miolo.querySelector('.opc__meses') ? 3 : 1;
  const passo = { ArrowDown: grade, ArrowUp: -grade, ArrowRight: grade > 1 ? 1 : 0, ArrowLeft: grade > 1 ? -1 : 0 }[e.key];
  const onde = casas.indexOf(document.activeElement);
  let vai = null;
  if (passo) vai = onde < 0 ? casas.find((c) => c.matches('[aria-checked=true], .opc__casa--hoje')) || casas[0] : casas[onde + passo];
  else if (e.key === 'Home') vai = casas[0];
  else if (e.key === 'End') vai = casas.at(-1);
  else if (grade === 1 && e.key.length === 1 && e.key !== ' ') vai = [...casas.slice(onde + 1), ...casas].find((c) => c.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()));
  else return false;
  vai?.focus();
  return true;
}

/**
 * Menu que sobe de baixo, por cima de tudo; no computador, com `campo`, abre junto dele.
 * `desenhar()` devolve o miolo; `aoEscolher(botao, refazer)` recebe os toques nos botões [data-op].
 */
export function abrirMenu(titulo, desenhar, aoEscolher, campo = null) {
  fecharMenu();
  const ancora = campo && noComputador() ? campo : null;
  if (!ancora) document.activeElement?.blur?.(); // recolhe o teclado
  const el = document.createElement('div');
  el.className = `opc-fundo ${ancora ? 'opc-fundo--junto' : ''}`;
  montar(el, html`<div class="opc" role="dialog" aria-modal="true" aria-label="${titulo}">
    <div class="opc__topo"><span>${titulo}</span><button type="button" class="botao-ic botao-ic--p" data-op-fechar aria-label="Fechar">${icone('fechar', 18)}</button></div>
    <div class="opc__miolo"></div></div>`);
  const miolo = el.querySelector('.opc__miolo');
  const refazer = () => montar(miolo, desenhar());
  const aoTeclar = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharMenu(); return; }
    if (!ancora || e.ctrlKey || e.metaKey) return;
    const naData = document.activeElement === ancora; // a data também se digita: o calendário sai da frente
    if (e.key === 'Tab' || (naData && !/^Arrow(Up|Down)$/.test(e.key))) { fecharMenu(); return; }
    if (andar(miolo, e)) { e.preventDefault(); e.stopPropagation(); }
  };
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === el || e.target.closest('[data-op-fechar]')) { fecharMenu(); return; }
    const b = e.target.closest('[data-op]');
    if (b && !b.disabled) aoEscolher(b, refazer);
  });
  fecharDeLado(el, el.firstElementChild, fecharMenu);
  addEventListener('keydown', aoTeclar, true);
  refazer();
  document.body.append(el);
  aberto = { el, aoTeclar, ancora };
  const marcada = miolo.querySelector('[aria-checked="true"]');
  if (ancora) {
    ancora.focus({ preventScroll: true });
    porJunto(el.firstElementChild, ancora);
    addEventListener('resize', fecharMenu);
    addEventListener('scroll', aoRolar, true);
    if (ancora.matches('select')) (marcada || miolo.querySelector('[data-op]'))?.focus({ preventScroll: true });
  }
  if (marcada) miolo.scrollTop = marcada.offsetTop - miolo.clientHeight / 2 + marcada.offsetHeight / 2;
}

/** Linha de opção; `marcada` undefined = ação simples, sem o sinal de escolhida. */
export const opcao = (valor, texto, { marcada, ic, dica } = {}) => html`
  <button type="button" class="opc__linha" data-op="${valor}" ${marcada === undefined ? '' : html`role="radio" aria-checked="${String(!!marcada)}"`}>
    ${ic ? icone(ic, 20) : ''}<span class="opc__texto">${texto}${dica ? html`<small>${dica}</small>` : ''}</span>${marcada ? icone('pagar', 18) : ''}</button>`;

/** Nome do campo: o texto do rótulo, sem o conteúdo da lista. */
function tituloDe(campo) {
  return campo.getAttribute('aria-label') || campo.closest('label')?.querySelector('span')?.textContent.trim() || 'Escolha';
}

function gravar(campo, mudar) {
  fecharMenu();
  if (!campo.isConnected) return;
  const antes = campo.value;
  mudar();
  if (campo.value === antes) return;
  for (const tipo of ['input', 'change']) campo.dispatchEvent(new Event(tipo, { bubbles: true }));
}

function abrirLista(sel) {
  const lista = [...sel.options].map((o, i) => ({ o, i })).filter(({ o }) => !o.disabled && !o.hidden);
  abrirMenu(tituloDe(sel), () => html`<div role="radiogroup">${lista.map(({ o, i }) => opcao(i, o.textContent.trim(), { marcada: i === sel.selectedIndex }))}</div>`,
    (b) => gravar(sel, () => { sel.selectedIndex = Number(b.dataset.op); }), sel);
}

function abrirData(campo) {
  const soMes = campo.type === 'month';
  const { min, max } = campo;
  const partes = campo.value.split('-').map(Number);
  const agora = new Date();
  const hoje = soMes ? dataISO(agora).slice(0, 7) : dataISO(agora);
  // sem valor, começa em hoje, mas dentro do que o campo aceita
  const inicio = campo.value ? partes : (min && hoje < min ? min : max && hoje > max ? max : hoje).split('-').map(Number);
  let [ano, mes] = [inicio[0], inicio[1] - 1];
  let nivel = soMes ? 'meses' : 'dias';
  const fora = (de, ate = de) => (min && ate < min.slice(0, ate.length)) || (max && de > max.slice(0, de.length));
  const casa = (iso, texto, { classe = '', rotulo } = {}) => html`<button type="button" class="opc__casa ${classe} ${iso === hoje ? 'opc__casa--hoje' : ''}" data-op="${iso}" aria-label="${rotulo || texto}" role="radio" aria-checked="${String(campo.value.startsWith(iso) && (iso.length === campo.value.length || nivel !== 'dias'))}" ${fora(iso) ? 'disabled' : ''}>${texto}</button>`;

  const faixa = () => Math.floor(ano / 12) * 12;
  const titulo = () => (nivel === 'dias' ? `${nomeMes(mes)} ${ano}` : nivel === 'meses' ? `${ano}` : `${faixa()} a ${faixa() + 11}`);
  const grade = () => {
    if (nivel === 'anos') return html`<div class="opc__meses" role="radiogroup">${Array.from({ length: 12 }, (_, i) => casa(String(faixa() + i), String(faixa() + i)))}</div>`;
    if (nivel === 'meses') return html`<div class="opc__meses" role="radiogroup">${Array.from({ length: 12 }, (_, m) => casa(`${ano}-${dois(m + 1)}`, nomeMesCurto(m), { rotulo: `${nomeMes(m)} de ${ano}` }))}</div>`;
    const vazios = new Date(ano, mes, 1).getDay();
    return html`<div class="opc__semana" aria-hidden="true">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => html`<span>${d}</span>`)}</div>
      <div class="opc__dias" role="radiogroup">${Array.from({ length: vazios }, () => html`<span></span>`)}
      ${Array.from({ length: diasNoMes(ano, mes) }, (_, d) => casa(`${ano}-${dois(mes + 1)}-${dois(d + 1)}`, String(d + 1), { rotulo: `${d + 1} de ${nomeMes(mes)} de ${ano}` }))}</div>`;
  };
  const desenhar = () => html`
    <div class="opc__nav">
      <button type="button" class="botao-ic botao-ic--p" data-op="antes" aria-label="Anterior">${icone('voltar', 18)}</button>
      <button type="button" class="opc__nome" data-op="subir" ${nivel === 'anos' ? 'disabled' : ''}>${titulo()}</button>
      <button type="button" class="botao-ic botao-ic--p opc__depois" data-op="depois" aria-label="Próximo">${icone('voltar', 18)}</button>
    </div>
    <div class="opc__grade">${grade()}</div>
    <div class="opc__pe">
      ${campo.required || !campo.value ? html`<span></span>` : html`<button type="button" class="botao botao--fantasma botao--p" data-op="limpar">Limpar</button>`}
      ${fora(hoje) ? '' : html`<button type="button" class="botao botao--vidro botao--p" data-op="${hoje}" data-hoje>${soMes ? 'Este mês' : 'Hoje'}</button>`}
    </div>`;

  abrirMenu(tituloDe(campo), desenhar, (b, refazer) => {
    const op = b.dataset.op;
    if (op === 'antes' || op === 'depois') {
      const passo = op === 'antes' ? -1 : 1;
      if (nivel === 'dias') { const d = new Date(ano, mes + passo, 1); ano = d.getFullYear(); mes = d.getMonth(); } else ano += passo * (nivel === 'anos' ? 12 : 1);
      refazer();
    } else if (op === 'subir') { nivel = nivel === 'dias' ? 'meses' : 'anos'; refazer(); }
    else if (op === 'limpar') gravar(campo, () => { campo.value = ''; });
    else if (b.hasAttribute('data-hoje') || op.length === (soMes ? 7 : 10)) gravar(campo, () => { campo.value = op; });
    else if (op.length === 4) { ano = Number(op); nivel = 'meses'; refazer(); }
    else { mes = Number(op.slice(5)) - 1; nivel = 'dias'; refazer(); }
  }, campo);
}

/** O campo tocado: ele mesmo ou o do rótulo em volta. */
function campoDe(alvo) {
  if (!alvo.closest) return null;
  let c = alvo.closest(CAMPO);
  if (!c && !alvo.closest('button, a, input, textarea')) c = alvo.closest('label')?.control;
  return c?.matches(CAMPO) && !c.hidden && !c.disabled && !c.readOnly ? c : null;
}

/** Liga os menus em todas as listas e datas, de agora e futuras. */
export function ligarOpcoes() {
  const abrir = (c) => (c.matches('select') ? abrirLista(c) : abrirData(c));
  aoTocar(document, campoDe, abrir, { aoClique: false });
  // mouse, ou leitor de tela no celular (chega como clique, sem toque). Com mouse, o clique na data ainda leva a digitar
  const comMouse = matchMedia('(pointer: fine)').matches;
  document.addEventListener('mousedown', (e) => { const c = campoDe(e.target); if (c && !(comMouse && c.matches('input'))) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    const c = campoDe(e.target);
    if (!c) return;
    e.preventDefault();
    if (!aberto) abrir(c);
  }, true);
  // teclado: o que abriria o menu do sistema abre este
  document.addEventListener('keydown', (e) => {
    if (aberto || e.ctrlKey || e.metaKey || !e.target.matches?.(CAMPO) || !campoDe(e.target)) return;
    const abre = e.target.matches('select') ? [' ', 'Enter', 'F4', 'ArrowDown', 'ArrowUp'].includes(e.key) : e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown');
    if (!abre) return;
    e.preventDefault();
    abrir(e.target);
  });
  addEventListener('hashchange', fecharMenu);
}
