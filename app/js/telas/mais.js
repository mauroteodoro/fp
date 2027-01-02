// "Mais", no celular: em cima, o que se usa de verdade numa fila que corre para o lado, cada um com
// uma prévia do que é da pessoa (o cartão dela, os bancos dela, o dia de hoje); o da ponta cresce.
// Embaixo, o resto em lista simples. Tudo abre com um toque.
import { html, seguro } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { topoFolha } from '../ui/campos.js';
import { abrirFolha, fecharFolha } from '../ui/folha.js';
import { cartaoVisual } from '../ui/cartao-visual.js';
import { selo } from '../ui/selo.js';
import { logoDaEmpresa, logoDaMarca } from '../ui/logo-marca.js';
import { bancoDaConta } from '../motor/contas.js';
import { assinaturas } from '../motor/assinaturas.js';
import { nomeMesCurto } from '../motor/datas.js';
import { marcaDoLancamento } from '../motor/marcas-lancamento.js';
import { contar } from '../dados/uso.js';
import { fotoDoPote } from '../ui/pote.js';

const PRINCIPAIS = [['cartoes', 'Cartões'], ['contas', 'Contas'], ['calendario', 'Calendário'], ['metas', 'Metas'], ['potes', 'Potes'], ['analise', 'Análise'], ['assinaturas', 'Assinaturas'], ['documentos', 'Documentos']];
const RESTO = [['casa', 'casa', 'Casa'], ['rateio', 'l-hand-coins', 'Rateio'], ['viagem', 'mala', 'Viagem'], ['conquistas', 'medalha', 'Conquistas'], ['investimentos', 'investir', 'Mercado financeiro'], ['importar', 'importar', 'Importar'], ['comunidade', 'pessoas', 'Comunidade'], ['ajustes', 'ajustes', 'Ajustes']];
const IC = { cartoes: 'cartao', contas: 'l-landmark', calendario: 'calendario', metas: 'alvo', potes: 'potes', analise: 'pizza', assinaturas: 'repetir', documentos: 'documento' };

/** A prévia de cada um; sem nada cadastrado, fica o ícone. */
function previa(id, dados) {
  const semNada = html`<span class="mais-ic">${icone(IC[id], 34)}</span>`;
  if (id === 'cartoes') {
    const cs = (dados.cartoes || []).slice(0, 2);
    return cs.length ? html`<span class="mais-cartoes">${cs.reverse().map((c) => cartaoVisual(c, (dados.contas || []).find((x) => x.id === c.contaId), { classe: 'cc--parado' }))}</span>` : semNada;
  }
  if (id === 'contas') {
    const bancos = [...new Set((dados.contas || []).map(bancoDaConta))].filter((b) => b !== 'outros').slice(0, 4);
    return bancos.length ? html`<span class="mais-logos">${bancos.map((b) => selo(b))}</span>` : semNada;
  }
  if (id === 'calendario') { const d = new Date(); return html`<span class="mais-dia"><small>${nomeMesCurto(d.getMonth())}</small><b>${d.getDate()}</b></span>`; }
  if (id === 'potes') return html`<span class="mais-pote">${fotoDoPote('essenciais', 55)}</span>`;
  if (id === 'assinaturas') {
    const ids = [...new Set((assinaturas(dados.lancamentos || []).itens || []).map((a) => marcaDoLancamento({ descricao: a.nome })?.id).filter((m) => m && logoDaMarca(m)))].slice(0, 4);
    return ids.length ? html`<span class="mais-logos">${ids.map((i) => logoDaEmpresa(i))}</span>` : semNada;
  }
  if (id === 'analise') return html`<span class="mais-barras">${[38, 62, 46, 84, 58].map((h) => html`<i style="height:${h}%"></i>`)}</span>`;
  if (id === 'metas') return seguro('<svg class="mais-anel" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/><circle class="mais-anel__p" cx="32" cy="32" r="27" pathLength="100" stroke-dasharray="68 100" transform="rotate(-90 32 32)"/><circle class="mais-anel__c" cx="32" cy="32" r="6"/></svg>');
  return semNada;
}

/** O item da ponta fica maior e os outros diminuem aos poucos, acompanhando o dedo. */
function crescer(trilho) {
  const itens = [...trilho.children];
  let pedido = 0;
  const medir = () => {
    pedido = 0;
    const passo = itens[1] ? itens[1].offsetLeft - itens[0].offsetLeft : 1;
    const fim = Math.max(1, trilho.scrollWidth - trilho.clientWidth), onde = Math.max(0, Math.min(1, trilho.scrollLeft / fim));
    // quem está na ponta esquerda; chegando ao fim, o destaque anda até o último, que nunca alcança a ponta
    const foco = (onde * fim) / passo + onde ** 5 * (itens.length - 1 - fim / passo);
    itens.forEach((li, i) => {
      const perto = Math.max(0, 1 - Math.abs(i - foco));
      li.style.setProperty('--perto', perto.toFixed(3));
    });
  };
  trilho.addEventListener('scroll', () => { pedido ||= requestAnimationFrame(medir); }, { passive: true });
  medir();
}

export function abrirMais(dados, { assistente }) {
  const folha = abrirFolha(html`${topoFolha('Mais')}
    <ul class="mais-fila">${PRINCIPAIS.map(([ir, nome]) => html`<li><button type="button" class="mais__item" data-ir="${ir}"><span class="mais-capa">${previa(ir, dados)}</span><span class="mais-nome">${nome}</span></button></li>`)}</ul>
    <div class="mais-resto">${RESTO.map(([ir, ic, nome]) => html`<button type="button" class="mais__item" data-ir="${ir}">${icone(ic, 21)}<span>${nome}</span></button>`)}</div>
    <button type="button" class="mais__item mais__ia" data-assistente-mais>${icone('conversa', 20)}<span>Perguntar ao assistente</span></button>`, {
    rotulo: 'Mais',
    aoClicar: (e) => {
      const b = e.target.closest('.mais__item');
      if (!b) return;
      if (b.hasAttribute('data-assistente-mais')) { contar('tela.assistente'); assistente(); return; }
      fecharFolha(true); // indo para outra tela, a janela sai na hora: esmaecendo, ficava por cima dela
      location.hash = `#/${b.dataset.ir}`;
    },
  });
  crescer(folha.el.querySelector('.mais-fila'));
}
