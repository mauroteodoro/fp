// A pesquisa de público: o convite na Carteira (uma vez só), as perguntas e, para o
// dono do app, os totais. O aceite é uma chave à parte, desligada de início; mudar e
// retirar ficam no mesmo lugar. Perguntas e regras em motor/pesquisa.js.
import { html, avisar } from '../ui/dom.js';
import { esqueleto } from '../ui/esqueleto.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, campoLista, interruptor } from '../ui/campos.js';
import { LISTAS, PERGUNTAS, TAMANHO, MINIMO, limparRespostas } from '../motor/pesquisa.js';
import { semResposta, lerPesquisa, lerTotais, enviarPesquisa, retirarPesquisa } from '../dados/pesquisa.js';
import { abrirLegal } from './legais.js';

/** O convite no alto da Carteira: só para quem já configurou o app e nunca respondeu. */
export const convitePesquisa = (dados) => (dados.perfil.norte?.guia && semResposta(dados) ? html`<div class="pesq-convite">
  <p><b>Ajude a melhorar o Vard</b><small>Uma pesquisa curta e opcional, sem nome, e-mail ou valores.</small></p>
  <div><button type="button" class="botao botao--branco botao--p" data-pesquisa><span class="rot">Ver perguntas</span></button>
    <button type="button" class="botao botao--fantasma botao--p" data-pesquisa-nao><span class="rot">Agora não</span></button></div></div>` : '');

const lista = (campo, r) => campoLista(campo, PERGUNTAS[campo], [['', 'Prefiro não dizer'], ...LISTAS[campo]], r[campo] || '');
const escrever = (campo, r, exemplo) => html`<label class="campo"><span>${PERGUNTAS[campo]}</span><input name="${campo}" value="${r[campo] || ''}" maxlength="${TAMANHO}" placeholder="${exemplo}" autocomplete="off"></label>`;

const formulario = (r, participando) => html`<form class="form-lanc" data-form-pesquisa novalidate>
  ${topoFolha('Pesquisa de público')}
  <p class="suave pequeno">Ajuda a entender quem usa o Vard. Responda só o que quiser: nada aqui muda o app para você.</p>
  ${lista('trabalho', r)}
  <div class="pesq-clt" data-clt ${r.trabalho === 'clt' ? '' : 'hidden'}>${escrever('empresa', r, 'Nome da empresa')}${escrever('cargo', r, 'O que você faz lá')}</div>
  ${lista('ramo', r)}
  ${lista('idade', r)}
  ${escrever('cidade', r, 'Cidade e estado')}
  ${lista('conheceu', r)}
  ${lista('objetivo', r)}
  ${lista('antes', r)}
  ${interruptor('aceito', 'Concordo em participar', participando, 'Autorizo o Vard a usar estas respostas para conhecer o público e melhorar o app.')}
  <p class="suave pequeno">As respostas são guardadas sem nome nem e-mail. Uma resposta só aparece nos totais quando pelo menos ${MINIMO} pessoas deram a mesma. Você pode mudar ou retirar quando quiser. <button type="button" class="legal__link" data-legal="privacidade">Política de Privacidade</button></p>
  <p class="login__erro" role="alert" hidden></p>
  <div class="folha__acoes"><button type="submit" class="botao botao--branco">${participando ? 'Salvar mudanças' : 'Enviar respostas'}</button>
    ${participando ? html`<button type="button" class="botao botao--fantasma botao--perigo" data-retirar>Retirar minhas respostas</button>` : ''}</div>
</form>`;

const linhaTotal = ({ texto, n }, total) => html`<li><span>${texto}</span><b>${n}</b><i style="--parte:${Math.round((n / total) * 100)}%"></i></li>`;
const telaTotais = (t) => html`${topoFolha('Público do Vard')}
  <p class="folha__titulo">${t.participantes === 1 ? '1 pessoa participa' : `${t.participantes} pessoas participam`}</p>
  ${t.perguntas.length ? '' : html`<p class="suave">Os totais aparecem a partir de ${t.minimo} pessoas, para ninguém ser identificado.</p>`}
  ${t.perguntas.map((p) => html`<section class="pesq-total"><h3>${p.nome}</h3>
    ${p.grupos.length ? html`<ul>${p.grupos.map((g) => linhaTotal(g, t.participantes))}</ul>` : ''}
    ${p.outras ? html`<p class="suave pequeno">${p.outras === 'poucas' ? `Há também respostas com menos de ${t.minimo} pessoas.` : `Mais ${p.outras} pessoas em respostas com menos de ${t.minimo} cada.`}</p>` : p.grupos.length ? '' : html`<p class="suave pequeno">Ninguém respondeu ainda.</p>`}</section>`)}`;

export async function abrirPesquisa(dados, { aoMudar } = {}) {
  const folha = abrirFolha(html`${topoFolha('Pesquisa de público')}${esqueleto('Abrindo a pesquisa')}`, {
    rotulo: 'Pesquisa de público',
    aoClicar: async (e) => {
      if (abrirLegal(e.target, { sobre: true })) return;
      const retirar = e.target.closest('[data-retirar]');
      if (retirar) {
        retirar.disabled = true;
        try { await retirarPesquisa(dados); } catch (erro) { falhou(erro); retirar.disabled = false; return; }
        avisar('Suas respostas foram apagadas.', 'sucesso');
        folha.fechar(); aoMudar?.();
      } else if (e.target.closest('[data-totais]')) {
        try { const t = await lerTotais(); folha.avancar(telaTotais(t)); } catch (erro) { falhou(erro); }
      }
    },
  });
  const falhou = (erro) => { console.warn('Vard: pesquisa', erro?.message); avisar('Não deu certo agora. Confira a conexão e tente de novo.', 'erro'); };
  let r;
  try { r = await lerPesquisa(); } catch (erro) { falhou(erro); folha.fechar(); return; }
  if (!folha.el.isConnected) return;
  folha.trocar(formulario(r.respostas || {}, !!r.respostas));
  if (r.dono) folha.corpo.querySelector('.folha__acoes').insertAdjacentHTML('beforeend', html`<button type="button" class="botao botao--vidro" data-totais>Ver os totais</button>`.__html);
  folha.corpo.addEventListener('change', (e) => {
    if (e.target.name === 'trabalho') folha.corpo.querySelector('[data-clt]').hidden = e.target.value !== 'clt';
  });
  folha.corpo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, erro = form.querySelector('.login__erro'), botao = form.querySelector('[type=submit]');
    const dizer = (t) => { erro.textContent = t; erro.hidden = !t; };
    const cruas = Object.fromEntries(Object.keys(PERGUNTAS).map((c) => [c, form.elements[c].value.trim()]));
    const respostas = limparRespostas(cruas);
    const recusada = ['empresa', 'cargo', 'cidade'].find((c) => cruas[c] && !respostas[c] && (c === 'cidade' || cruas.trabalho === 'clt'));
    if (recusada) { dizer(`Em ${PERGUNTAS[recusada]}, não coloque e-mail, telefone nem documento.`); return; }
    if (!Object.keys(respostas).length) { dizer('Responda pelo menos uma pergunta.'); return; }
    if (!form.elements.aceito.checked) { dizer('Para enviar, ligue "Concordo em participar".'); return; }
    dizer('');
    botao.disabled = true;
    try { await enviarPesquisa(dados, respostas); } catch (x) { falhou(x); botao.disabled = false; return; }
    avisar('Obrigado! Suas respostas foram guardadas.', 'sucesso');
    folha.fechar(); aoMudar?.();
  });
}
