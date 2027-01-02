// Potes: a explicação, a divisão da entrada do mês e os quatro potes de vidro com o dinheiro dentro.
// Opcional: só aparece dividido depois de ativar. Regras em motor/potes.js.
import { html, montar, avisar } from '../ui/dom.js';
import { valor } from '../ui/valores.js';
import { poteVivo } from '../ui/pote.js';
import { abrirFolha } from '../ui/folha.js';
import { folhaForm, campoNumero } from '../ui/campos.js';
import { POTES, potesPadrao, validarPotes, dividir } from '../motor/potes.js';
import { compor } from '../motor/pote-dinheiro.js';
import { resumoDoMes } from '../motor/analise.js';
import { paraNumero } from '../motor/dinheiro.js';
import { nomeMes } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';

const EXEMPLO = 1500;
const pote = (p) => html`<li class="pote" data-pote="${p.id}"><button type="button" class="pote__palco" aria-label="Ver o dinheiro cair de novo no pote ${p.nome}"><canvas width="840" height="1050"></canvas></button>
  <h2>${p.nome}</h2><p class="pote__valor">${p.valor === null ? `${p.pct}%` : valor(p.valor)}</p><p class="pote__o">${p.valor === null ? p.o : `${p.pct}% do que entrou, ${p.o.startsWith('para') ? '' : 'para '}${p.o}`}</p>${p.valor !== null && p.fora ? html`<p class="pote__o">No pote cabem ${valor(p.valor - p.fora)}.</p>` : ''}</li>`;

/** Um pote por vez, em tamanho grande: o dinheiro cai no que chega ao meio, e tocar faz cair de novo. No computador os quatro cabem lado a lado e enchem juntos. */
function ligarPotes(raiz, potes) {
  const trilho = raiz.querySelector('.potes__trilho'), itens = [...trilho.children], pontos = [...raiz.querySelectorAll('[data-ir-pote]')];
  const vivos = itens.map((li, i) => poteVivo(li.querySelector('canvas'), potes[i].id, potes[i].dentro));
  let atual = -1;
  const todos = () => trilho.scrollWidth <= trilho.clientWidth + 1;
  const marcar = () => {
    if (todos()) return;
    const i = Math.max(0, Math.min(itens.length - 1, Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth))));
    if (i === atual) return;
    atual = i;
    pontos.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    vivos[i].encher();
  };
  trilho.addEventListener('scroll', marcar, { passive: true });
  trilho.addEventListener('click', (e) => { const li = e.target.closest('.pote__palco')?.parentElement; if (li) vivos[itens.indexOf(li)].encher(); });
  raiz.querySelector('.potes__partes').addEventListener('click', (e) => { const b = e.target.closest('[data-ir-pote]'); if (!b) return; if (todos()) vivos[Number(b.dataset.irPote)].encher(); else trilho.scrollTo({ left: Number(b.dataset.irPote) * trilho.clientWidth, behavior: 'smooth' }); });
  if (todos()) { pontos.forEach((b) => b.setAttribute('aria-current', 'true')); vivos.forEach((v) => v.encher()); } else marcar();
  const tema = new MutationObserver(() => { if (!raiz.isConnected) { tema.disconnect(); return; } (todos() ? vivos : vivos.slice(atual, atual + 1)).forEach((v) => v.encher(true)); });
  tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
}

export function montarPotes(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => {
    const salvo = dados.perfilNorte?.potes;
    const hoje = new Date();
    const total = resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje).entradas;
    // sem ativar, o dinheiro é o que entrou no mês ou, sem entrada, um exemplo
    const base = salvo || total > 0 ? total : EXEMPLO;
    const potes = dividir(base, salvo || potesPadrao()).map((p) => ({ ...p, dentro: p.valor, fora: compor(p.valor).fora / 100, valor: salvo ? p.valor : null }));
    montar(raiz, html`<section class="extrato potes">
      <header class="extrato__topo"><h1 class="extrato__titulo">Potes</h1></header>
      <p class="potes__base">${base === total ? html`Entrada de ${nomeMes(hoje.getMonth())}: ${valor(total)}` : html`Exemplo com ${valor(EXEMPLO)} de entrada`}</p>
      <div class="potes__partes" aria-label="Potes">${potes.map((p, i) => html`<button type="button" class="potes__parte potes__parte--${p.id}" data-ir-pote="${i}" style="flex-grow:${Math.max(8, p.pct)}"><i></i><span>${p.pct}%</span></button>`)}</div>
      <ul class="potes__trilho">${potes.map(pote)}</ul>
      <div class="potes__acoes">
        <button type="button" class="botao botao--branco" data-potes-editar>${salvo ? 'Mudar porcentagens' : 'Ativar potes'}</button>
        ${salvo ? html`<button type="button" class="botao botao--sutil" data-potes-desligar>Desativar</button>` : ''}
      </div>
      <p class="suave">Assim que o dinheiro entra, cada parte já tem destino: quem separa antes de gastar não depende do que sobrar. O app só mostra quanto separar; o dinheiro continua nas suas contas.</p>
    </section>`);
    ligarPotes(raiz, potes);
  };
  const gravar = async (potes, msg) => {
    const norte = { ...dados.perfilNorte };
    if (potes) norte.potes = potes; else delete norte.potes;
    try { await gravarRaiz(dados, { perfilNorte: norte }); avisar(msg, 'sucesso'); renderizar(); return true; } catch (e) {
      console.error('Vard: potes', e);
      avisar('Não foi possível salvar. Nada foi alterado.', 'erro');
      return false;
    }
  };
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-potes-desligar]')) { gravar(null, 'Potes desativados.'); return; }
    if (!e.target.closest('[data-potes-editar]')) return;
    const atual = dados.perfilNorte?.potes || potesPadrao();
    const folha = abrirFolha(folhaForm('potes', 'Quanto vai para cada pote', html`${POTES.map((p) => campoNumero(p.id, p.nome, atual[p.id], '%', { dica: p.o }))}`), { rotulo: 'Potes' });
    folha.corpo.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const partes = Object.fromEntries(POTES.map((p) => [p.id, paraNumero(ev.target.elements[p.id].value || '0')]));
      const erro = validarPotes(partes);
      if (erro) { avisar(erro, 'erro'); return; }
      if (await gravar(partes, 'Potes salvos.')) folha.fechar();
    });
  });
  renderizar();
}
