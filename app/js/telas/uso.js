// Contagem de uso: o convite, na Carteira, e o painel que só o dono do app vê.
import { html, montar } from '../ui/dom.js';
import { usoSemResposta, lerUso } from '../dados/uso.js';
import { TELAS, PASSOS_DO_TOUR } from '../motor/uso.js';

// um convite por dia: quem acabou de responder o da pesquisa não recebe outra pergunta em seguida
const pesquisaHoje = (dados) => dados.brutos.raiz.pesquisa?.em?.slice(0, 10) === new Date().toISOString().slice(0, 10);
export const conviteUso = (dados) => (dados.perfil.norte?.guia && usoSemResposta(dados) && !pesquisaHoje(dados) ? html`<div class="pesq-convite">
  <p><b>Ajude a melhorar o Vard</b><small>Contar quais telas e botões são usados. Só números, sem nome, valor nem texto. Dá para desligar em Ajustes.</small></p>
  <div><button type="button" class="botao botao--branco botao--p" data-uso="sim"><span class="rot">Pode contar</span></button>
    <button type="button" class="botao botao--fantasma botao--p" data-uso="nao"><span class="rot">Não</span></button></div></div>` : '');

const linha = (nome, n, maior) => html`<li><span>${nome}</span><b>${n.toLocaleString('pt-BR')}</b><i style="--p:${maior ? Math.round((n / maior) * 100) : 0}%"></i></li>`;
const tabela = (titulo, linhas) => {
  const maior = Math.max(0, ...linhas.map(([, n]) => n));
  return html`<h3 class="uso__titulo">${titulo}</h3><ul class="uso__lista">${linhas.map(([nome, n]) => linha(nome, n, maior))}</ul>`;
};

export function resumoDeUso(t) {
  const n = (k) => t[k] || 0;
  const telas = Object.entries(TELAS).map(([id, nome]) => [nome, n(`tela.${id}`)]).sort((a, b) => b[1] - a[1]);
  const falados = n('lanc.falado') + n('lanc.falado_corrigido') + n('lanc.falado_abandonado');
  return { telas, falados, certos: falados ? Math.round((n('lanc.falado') / falados) * 100) : null, n };
}

const painel = (t) => {
  const { telas, falados, certos, n } = resumoDeUso(t);
  if (!Object.keys(t).length) return html`<p class="suave">Nenhum número neste período ainda. Eles chegam quando alguém que aceitou usa o app.</p>`;
  return html`
    ${tabela('Telas, da mais à menos usada', telas)}
    ${tabela(`Lançar falando${certos === null ? '' : `: ${certos}% de ${falados} salvos sem mexer`}`, [['Salvo como veio', n('lanc.falado')], ['Salvo depois de corrigir', n('lanc.falado_corrigido')], ['Abandonado', n('lanc.falado_abandonado')]])}
    ${tabela('Lançamentos', [['Digitados', n('lanc.manual')], ['Pela foto da nota', n('lanc.nota')], ['Transferências', n('lanc.transferencia')], ['Começados e largados', n('lanc.abandonado')], ['Salvos em até 15 s', n('tempo.ate15')], ['De 15 s a 1 min', n('tempo.ate60')], ['Mais de 1 min', n('tempo.mais')]])}
    ${tabela('Primeiros passos', [['Começou a configurar', n('config.inicio')], ['Terminou de configurar', n('config.fim')], ['1º lançamento no mesmo dia', n('primeiro.mesmo_dia')], ['Em até 7 dias', n('primeiro.ate7')], ['Depois', n('primeiro.depois')]])}
    ${tabela('Apresentação: até onde vão', [...Array.from({ length: PASSOS_DO_TOUR }, (_, i) => [`Passo ${i + 1}`, n(`tour.passo${i + 1}`)]).filter(([, v]) => v), ['Terminou', n('tour.fim')], ['Pulou', n('tour.pulou')]])}
    ${tabela('Ações', [['Contas criadas', n('criar.conta')], ['Cartões', n('criar.cartao')], ['Cofrinhos', n('criar.cofrinho')], ['Metas', n('criar.meta')], ['Perguntas ao assistente', n('acao.assistente')], ['Importações', n('acao.importar')], ['Cópias (backup)', n('acao.backup')]])}
    ${tabela('Tropeços', [['Erros do app', n('atrito.erro')], ['Toques repetidos no mesmo botão', n('atrito.clique_repetido')]])}
    ${tabela('Dias de uso na semana (pessoas)', Array.from({ length: 7 }, (_, i) => [`${i + 1} ${i ? 'dias' : 'dia'}`, n(`semana.dias${i + 1}`)]))}`;
};

/** No controle do dono (tela Comunidade). */
export function montarUso(lugar) {
  let dias = 7, teste = false, somas = null;
  const desenhar = (falhou = false) => montar(lugar, html`<h2 class="cat-sub">Uso do app <small>só você vê</small></h2>
    <div class="conf__temas conf__temas--2" role="radiogroup" aria-label="Período">
      <button type="button" role="radio" data-uso-dias="7" aria-checked="${String(dias === 7)}">7 dias</button><button type="button" role="radio" data-uso-dias="30" aria-checked="${String(dias === 30)}">30 dias</button></div>
    <label class="interruptor"><span><b>Ver os meus testes</b><small>O que você faz no app é contado à parte e não entra nos números.</small></span><input type="checkbox" data-uso-teste ${teste ? 'checked' : ''}><i></i></label>
    ${falhou ? html`<p class="suave">Não deu para ler agora.</p>` : somas ? painel(somas[teste ? 'teste' : 'totais']) : html`<p class="suave">Lendo…</p>`}`);
  const buscar = async () => {
    somas = null; desenhar();
    try { somas = await lerUso(dias); desenhar(); } catch (e) { console.warn('Vard: uso', e?.message); desenhar(true); }
  };
  lugar.addEventListener('click', (e) => { const b = e.target.closest('[data-uso-dias]'); if (b) { dias = Number(b.dataset.usoDias); buscar(); } });
  lugar.addEventListener('change', (e) => { if (e.target.matches('[data-uso-teste]')) { teste = e.target.checked; desenhar(); } });
  lugar.hidden = false;
  buscar();
}
