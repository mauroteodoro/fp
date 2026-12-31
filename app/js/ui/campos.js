// Campos das folhas de formulário (Salário, Perfil, recebimentos): dinheiro com
// máscara, número com sufixo, texto, opções e o esqueleto da folha.
import { html } from './dom.js';
import { icone } from './icones.js';
import { valor } from './valores.js';
import { formatarNumero, paraNumero, arredondar } from '../motor/dinheiro.js';
import { espacosComuns } from '../motor/fala.js';

export const nHoras = (n) => String(arredondar(n)).replace('.', ',');

const ajuda = (dica) => (dica ? html`<small class="suave">${dica}</small>` : '');
const DICA_CENTAVOS = 'Os dois últimos números são os centavos: 500000 vira 5.000,00.';
/** `direto`: digita-se no próprio campo, sem abrir a calculadora. */
export const campoMoeda = (nome, rotulo, v, { dica, exemplo = '0,00', direto = false } = {}) => html`
  <label class="campo"><span>${rotulo}</span><div class="campo__caixa ${direto ? 'campo__caixa--direto' : ''}"><small>R$</small><input name="${nome}" inputmode="numeric" data-moeda ${direto ? 'data-direto' : ''} value="${v ? formatarNumero(v) : ''}" placeholder="${exemplo}" autocomplete="off"></div>${ajuda(direto ? [dica, DICA_CENTAVOS].filter(Boolean).join(' ') : dica)}</label>`;
export const campoNumero = (nome, rotulo, v, sufixo, { dica, exemplo = '0' } = {}) => html`
  <label class="campo"><span>${rotulo}</span><div class="campo__caixa"><input name="${nome}" inputmode="decimal" data-numero value="${v ? nHoras(v) : ''}" placeholder="${exemplo}" autocomplete="off"><small>${sufixo}</small></div>${ajuda(dica)}</label>`;
export const campoTexto = (nome, rotulo, v, exemplo) => html`
  <label class="campo"><span>${rotulo}</span><input name="${nome}" value="${v || ''}" placeholder="${exemplo}" autocomplete="off"></label>`;
export const campoLista = (nome, rotulo, opcoes, atual, dica) => html`
  <label class="campo"><span>${rotulo}</span><select name="${nome}">${opcoes.map(([v, t]) => html`<option value="${v}" ${String(v) === String(atual) ? 'selected' : ''}>${t}</option>`)}</select>${ajuda(dica)}</label>`;
export const segmento = (nome, opcoes, atual) => html`
  <div class="segmento" role="radiogroup">${opcoes.map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="${nome}" value="${v}" ${v === atual ? 'checked' : ''}><span>${t}</span></label>`)}</div>`;
export const campoSegmento = (rotulo, nome, opcoes, atual) => html`<div class="campo"><span>${rotulo}</span>${segmento(nome, opcoes, atual)}</div>`;
export const interruptor = (nome, texto, ligado, dica) => html`
  <label class="interruptor"><span><b>${texto}</b>${dica ? html`<small>${dica}</small>` : ''}</span><input type="checkbox" name="${nome}" ${ligado ? 'checked' : ''}><i></i></label>`;

export const botaoFechar = () => html`<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button>`;
export const topoFolha = (titulo) => html`<header class="folha__topo"><h2 class="sal-folha-titulo">${titulo}</h2>${botaoFechar()}</header>`;

/** Folha com formulário: título, texto curto, campos, prévia do resultado e o botão. */
export const folhaForm = (id, titulo, corpo, { botao = 'Salvar', previa = false, intro, rodape = '' } = {}) => html`
  <form class="form-lanc" data-form-folha="${id}" novalidate>
    ${topoFolha(titulo)}
    ${intro ? html`<p class="suave pequeno">${intro}</p>` : ''}
    ${corpo}
    ${previa ? html`<p class="sal-previa" data-previa role="status"></p>` : ''}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${botao}</button>${rodape}</div>
  </form>`;

/** Texto com valores no meio: string, ou lista de pedaços de texto e { v: número }. */
export const comValores = (t) => [].concat(t ?? []).map((p) => (typeof p === 'object' ? valor(p.v) : p));

/** Passos de uma conta (motor/explicacoes.js), como uma soma no papel. */
export function passosDaConta(x) {
  return html`
  ${x.resumo ? html`<p class="conta__resumo">${x.resumo}</p>` : ''}
  <ol class="conta">${x.passos.map((p) => html`
    <li class="${p.total ? 'conta__total' : p.subtotal ? 'conta__subtotal' : ''}"><span>${comValores(p.rotulo)}</span><b>${p.texto ?? html`${p.sinal < 0 && p.valor > 0 ? '−' : ''}${valor(p.valor)}`}</b></li>`)}</ol>
  ${x.nota ? html`<p class="ini-nota">${comValores(x.nota)}</p>` : ''}`;
}

export const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};
/** Aplica as máscaras no que foi digitado. */
export function ligarMascara(raiz = document) {
  raiz.addEventListener('input', (e) => { if (e.target.matches?.('input[data-moeda]:not([data-calculadora])')) mascara(e.target); }, true);
  // o valor da calculadora, se escrito direto no campo, mostra ao sair o que foi entendido
  raiz.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.matches?.('input[data-calculadora]') || !el.value) return;
    const n = paraNumero(el.value);
    el.value = n > 0 ? formatarNumero(n) : '';
  }, true);
}

/** Nos campos de texto, o que foi colado com espaço invisível volta a ter espaço que se vê. */
export function ligarTexto(raiz = document) {
  raiz.addEventListener('input', (e) => {
    const el = e.target;
    if (e.isComposing || !el.matches?.('textarea, input:not([type]), input[type=text], input[type=search]')) return;
    const limpo = espacosComuns(el.value);
    if (limpo === el.value) return;
    const { selectionStart: a, selectionEnd: b } = el;
    el.value = limpo; // mesma quantidade de letras: o cursor não anda
    el.setSelectionRange(a, b);
  }, true);
}

export function formatarDigitacao(el) {
  if (el.matches('[data-moeda]')) mascara(el);
  if (el.matches('[data-numero]')) el.value = el.value.replace(/[^\d.,]/g, '').replace('.', ',').slice(0, 6);
}
