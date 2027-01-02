// Ensinar o app: o convite, a revisão do que vai (nada sai sem o toque em Mandar) e a lista
// que só o dono do app vê, na Comunidade.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { topoFolha } from '../ui/campos.js';
import { dobra } from '../ui/dobra.js';
import { faltaInternet, semInternet } from '../ui/rede.js';
import { dataBR } from '../motor/datas.js';
import { ensinoAceito, ensinoSemResposta, perguntasGuardadas, responderEnsino, tirarPergunta, mandarPerguntas, listarPerguntas, apagarPergunta } from '../dados/ensino.js';

const contagem = (n) => `${n} ${n === 1 ? 'pergunta' : 'perguntas'}`;

/** Embaixo da conversa: o convite, uma vez, ou quantas esperam a revisão. */
export function faixaEnsinar(dados, naoEntendeu) {
  if (ensinoSemResposta(dados)) return naoEntendeu ? html`<div class="as-uso"><span>O app não entendeu sozinho. Quer ajudar a ensiná-lo?</span>
    <button type="button" data-ensinar="ver">Ver como</button><button type="button" data-ensinar="nao">Não</button></div>` : '';
  const n = perguntasGuardadas(dados).length;
  return n ? html`<div class="as-uso"><span>${contagem(n)} para ensinar o app.</span><button type="button" data-ensinar="ver">Ver e mandar</button></div>` : '';
}

const convite = () => html`<div class="as-historico">${topoFolha('Ensinar o app')}
  <p>Quando o app não entender uma pergunta sua, ele separa o texto para você mandar a quem cuida do Vard, que ensina o app a responder. A melhora chega a todos.</p>
  <ul class="ens-regras">
    <li>${icone('cadeado', 18)}<span>Nomes, bancos, lojas e valores são trocados por [nome], [banco], [marca] e [valor] no seu aparelho.</span></li>
    <li>${icone('olho', 18)}<span>Você vê cada pergunta antes. Nada vai sem você tocar em Mandar.</span></li>
    <li>${icone('calendario', 18)}<span>Ficam só o texto e a semana, por até 90 dias, sem dizer quem mandou. Por isso não dá para achar as suas depois.</span></li>
  </ul>
  <div class="folha__acoes"><button type="button" class="botao botao--branco" data-ensinar="sim"><span class="rot">Quero ajudar</span></button>
    <button type="button" class="botao botao--fantasma" data-ensinar="nao"><span class="rot">Agora não</span></button></div>
  <p class="as-sobre-ia">Dá para ligar e desligar quando quiser em Ajustes, em Assistente.</p></div>`;

const revisao = (lista) => html`<div class="as-historico">${topoFolha('Ensinar o app')}
  ${lista.length ? html`<p>É isto que vai. Se sobrou algo que diga quem você é, tire da lista.</p>
  <ul>${lista.map((p, i) => html`<li><span class="ens-texto">${p}</span><button type="button" class="botao-ic botao-ic--p" data-ensinar-tirar="${i}" aria-label="Tirar esta pergunta">${icone('lixeira', 18)}</button></li>`)}</ul>
  <div class="folha__acoes"><button type="button" class="botao botao--branco" data-ensinar="mandar"><span class="rot">Mandar ${contagem(lista.length)}</span></button></div>
  <p class="as-sobre-ia">Vão só os textos acima, sem dizer quem mandou, e ficam por até 90 dias.</p>`
    : html`<div class="as-vazio">${icone('conversa', 28)}<b>Nada para mandar</b><p>Quando o app não entender uma pergunta sua, ela aparece aqui para você conferir.</p></div>`}</div>`;

/** Os toques das telas acima. `mostrar(conteudo, avancar)` troca a folha; `voltar()` sai dela. Devolve true se era daqui. */
let naTela = [];
export function tocarEnsinar(botao, dados, { mostrar, voltar }) {
  if (botao.dataset.ensinarTirar !== undefined) {
    tirarPergunta(dados, naTela[Number(botao.dataset.ensinarTirar)]);
    naTela = perguntasGuardadas(dados);
    mostrar(revisao(naTela));
    return true;
  }
  const qual = botao.dataset.ensinar;
  if (!qual) return false;
  if (qual === 'ver') { naTela = perguntasGuardadas(dados); mostrar(ensinoAceito(dados) ? revisao(naTela) : convite(), true); return true; }
  if (qual === 'mandar') {
    if (faltaInternet('Precisa de internet para mandar.')) return true;
    botao.disabled = true;
    mandarPerguntas(dados, naTela).then(() => { avisar('Mandadas. Obrigado por ensinar o app!', 'sucesso'); voltar(); }).catch((e) => {
      console.warn('Vard: ensino', e?.message);
      avisar(e.codigo === 'muitos' ? 'Você já mandou várias hoje. Tente de novo amanhã.' : 'Não foram mandadas. Tente de novo daqui a pouco.', 'erro');
      botao.disabled = false;
    });
    return true;
  }
  botao.disabled = true;
  responderEnsino(dados, qual === 'sim').then(() => { avisar(qual === 'sim' ? 'Obrigado! As próximas que o app não entender aparecem aqui para você conferir.' : 'Tudo bem. Se mudar de ideia, está em Ajustes.', 'sucesso'); voltar(); })
    .catch((e) => { console.error('Vard: ensino', e); botao.disabled = false; avisar('Não foi possível salvar. Nada foi alterado.', 'erro'); });
  return true;
}

// ---------- Ler (só o dono) ----------

const TITULO = html`<h2 class="cat-sub">O que o app não entendeu <small>só você vê</small></h2>`;
/** Iguais contam juntas; as mais repetidas primeiro. */
const juntar = (ps) => [...ps.reduce((m, p) => { const k = p.texto.toLowerCase(); m.set(k, [...(m.get(k) || []), p]); return m; }, new Map()).values()].sort((a, b) => b.length - a.length);

export function montarEnsino(alvo) {
  let grupos = [];
  const desenhar = () => montar(alvo, html`${TITULO}${grupos.length ? dobra('ensino', contagem(grupos.flat().length), '', html`
    <ul class="com-lista">${grupos.map((g, i) => html`<li class="ens-linha"><span><small>${g.length > 1 ? `${g.length} vezes, a última na ` : ''}semana de ${dataBR(new Date(`${g[0].semana}T12:00:00`))}</small>${g[0].texto}</span><button type="button" class="botao-ic botao-ic--p" data-ensino-apagar="${i}" aria-label="Apagar">${icone('lixeira', 18)}</button></li>`)}</ul>
    <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-ensino-copiar><span class="rot">Copiar todas</span></button><button type="button" class="botao botao--fantasma botao--perigo" data-ensino-tudo><span class="rot">Apagar todas</span></button></div>`)
    : html`<p class="rec-vazio">Nenhuma ainda. As perguntas que as pessoas mandarem aparecem aqui, sem nomes nem valores.</p>`}`);
  async function carregar() {
    try { grupos = juntar(await listarPerguntas()); } catch (e) {
      console.warn('Vard: ensino', e?.message);
      montar(alvo, html`${TITULO}<div class="rec-vazio"><p>Não deu para abrir as perguntas agora.</p><button type="button" class="botao botao--vidro botao--p" data-ensino-de-novo>Tentar de novo</button></div>`);
      return;
    }
    desenhar();
  }
  alvo.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ensino-de-novo')) { carregar(); return; }
    if (b.hasAttribute('data-ensino-copiar')) {
      try { await navigator.clipboard.writeText(grupos.map((g) => (g.length > 1 ? `${g[0].texto} (${g.length} vezes)` : g[0].texto)).join('\n')); avisar('Copiadas.', 'sucesso'); } catch { avisar('O aparelho não deixou copiar.', 'erro'); }
      return;
    }
    const tudo = b.hasAttribute('data-ensino-tudo');
    if (!tudo && b.dataset.ensinoApagar === undefined) return;
    if (tudo && !b.dataset.certeza) { b.dataset.certeza = '1'; b.querySelector('.rot').textContent = 'Toque de novo para apagar'; return; }
    b.disabled = true;
    try { if (tudo) await apagarPergunta(); else for (const p of grupos[Number(b.dataset.ensinoApagar)]) await apagarPergunta(p.id); } catch (erro) {
      console.warn('Vard: ensino', erro?.message);
      avisar(semInternet() ? 'Sem internet agora.' : 'Não deu certo agora. Tente de novo.', 'erro');
    }
    carregar();
  });
  carregar();
}
