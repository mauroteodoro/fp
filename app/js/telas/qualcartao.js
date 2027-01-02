// A lista de "qual cartão uso", com a miniatura de cada cartão ou conta. Usada
// na tela Cartões e na conversa do assistente. Conta em motor/qualcartao.js.
import { html, montar } from '../ui/dom.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, campoMoeda, mascara } from '../ui/campos.js';
import { cartaoVisual } from '../ui/cartao-visual.js';
import { selo } from '../ui/selo.js';
import { melhorCartao, resumoDoCartao } from '../motor/qualcartao.js';
import { contaDoCartao } from '../motor/cartoes.js';
import { paraNumero } from '../motor/dinheiro.js';

export const opcoesDeCartao = (dados, valor, nomeDe) => melhorCartao(dados, valor, new Date(), nomeDe);

export function listaDeOpcoes(dados, opcoes, { so = 4 } = {}) {
  const miniatura = (o) => {
    if (o.tipo === 'conta') return selo(dados.contas.find((c) => c.id === o.id) || {});
    const c = (dados.cartoes || []).find((x) => x.id === o.id);
    return c ? html`<span class="qc__mini">${cartaoVisual(c, contaDoCartao(dados, c), { classe: 'cc--parado' })}</span>` : '';
  };
  return html`<ul class="qc">${opcoes.slice(0, so).map((o) => html`<li class="${o.ok ? '' : 'qc--nao'}">${miniatura(o)}<span><b>${o.nome}</b><small>${o.porque}</small></span></li>`)}</ul>`;
}

export function abrirQualCartao(dados, nomeDe) {
  const folha = abrirFolha(html`${topoFolha('Qual cartão usar?')}
    <form class="form-lanc" data-qc data-livre>${campoMoeda('valor', 'Quanto é a compra?', 0, { exemplo: '0,00' })}</form>
    <div data-qc-resposta></div>`, { rotulo: 'Qual cartão usar?' });
  const form = folha.corpo.querySelector('[data-qc]');
  const responder = () => {
    const valor = paraNumero(form.elements.valor.value || '0');
    const opcoes = opcoesDeCartao(dados, valor, nomeDe);
    montar(folha.corpo.querySelector('[data-qc-resposta]'), html`${valor > 0 ? html`<p class="qc__resumo" role="status">${resumoDoCartao(opcoes, valor)}</p>` : ''}${listaDeOpcoes(dados, opcoes, { so: 8 })}`);
  };
  form.addEventListener('input', (e) => { if (e.target.matches('[data-moeda]')) mascara(e.target); responder(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  responder();
  return folha;
}
