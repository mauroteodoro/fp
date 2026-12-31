// Potes: a explicação, a divisão da entrada do mês e os quatro potes em vidro.
// Opcional: só aparece dividido depois de ativar. Regras em motor/potes.js.
import { html, montar, avisar } from '../ui/dom.js';
import { valor } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { folhaForm, campoNumero } from '../ui/campos.js';
import { POTES, potesPadrao, validarPotes, dividir } from '../motor/potes.js';
import { resumoDoMes } from '../motor/analise.js';
import { paraNumero } from '../motor/dinheiro.js';
import { nomeMes } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';

const pote = (p, i) => html`<li class="pote pote--${p.id}" style="--nivel:${Math.min(100, p.pct)}%;--atraso:${i}">
  <span class="pote__vidro" aria-hidden="true"><i class="pote__tampa"></i><i class="pote__corpo"><i class="pote__liquido"></i><i class="pote__luz"></i></i></span>
  <b>${p.nome}</b><span class="pote__valor">${p.valor === null ? '' : valor(p.valor)}</span><small>${p.pct}% · ${p.o}</small></li>`;

export function montarPotes(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => {
    const salvo = dados.perfilNorte?.potes;
    const hoje = new Date();
    const total = resumoDoMes(dados, hoje.getFullYear(), hoje.getMonth(), hoje).entradas;
    const potes = dividir(total, salvo || potesPadrao()).map((p) => (salvo ? p : { ...p, valor: null }));
    montar(raiz, html`<section class="extrato potes">
      <header class="extrato__topo"><h1 class="extrato__titulo">Potes</h1></header>
      <p class="suave">Assim que o dinheiro entra, cada parte já tem destino. A ideia é do livro “Os Segredos da Mente Milionária”: quem separa antes de gastar não depende do que sobrar.</p>
      ${salvo ? html`<p class="potes__base">Entrada de ${nomeMes(hoje.getMonth())}: <b>${valor(total)}</b></p>` : ''}
      <ul class="potes__lista">${potes.map(pote)}</ul>
      <div class="potes__acoes">
        <button type="button" class="botao botao--branco" data-potes-editar>${salvo ? 'Mudar porcentagens' : 'Ativar potes'}</button>
        ${salvo ? html`<button type="button" class="botao botao--sutil" data-potes-desligar>Desativar</button>` : ''}
      </div>
      <p class="suave pequeno">Os potes mostram quanto separar. O dinheiro continua nas suas contas; o app não move nada.</p>
    </section>`);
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
