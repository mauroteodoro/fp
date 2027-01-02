// Sobre o Vard: para que serve o app e de onde vem o nome (texto do Mauro).
import { html, montar, avisar, seguro } from '../ui/dom.js';
import { participa } from '../dados/pesquisa.js';
import { usoAceito, responderUso } from '../dados/uso.js';
import { icone } from '../ui/icones.js';
import { dobra } from '../ui/dobra.js';
import { conjunto } from '../ui/marca.js';
import { podeAbrirNoNavegador, enderecoDoSafari } from './instalar.js';

const FAZ = [
  ['carteira', 'Saber quanto você tem', 'Contas, cofrinhos e cartões de todos os bancos num lugar só.'],
  ['movimentos', 'Acompanhar o que entra e sai', 'Lançamentos por categoria, o que vence e o que já foi pago.'],
  ['dinheiro', 'Entender o seu salário', 'Simulação com descontos, vale, férias, 13º e bônus.'],
  ['alvo', 'Planejar os próximos meses', 'Quanto pode gastar, metas, reserva e a sobra de cada mês.'],
  ['conversa', 'Perguntar', 'O assistente responde quanto entrou ou saiu, resume e dá dicas.'],
];

const VARDER = [
  ['Guias em baixa visibilidade', 'Em regiões como a Noruega, a Islândia e as Ilhas Faroé, a neblina costeira pode reduzir a visibilidade a poucos metros. Pilhas altas de pedras eram erguidas em pontos estratégicos (falésias, entradas de fiordes e passagens nas montanhas) para que o viajante avistasse a próxima antes de perder a anterior de vista.'],
  ['Rotas seguras no mar e em terra', 'Na costa, as varder indicavam canais navegáveis, livres de recifes submersos, ou marcavam portos seguros para o desembarque. Em terra, delimitavam rotas comerciais e caminhos entre aldeias quando a neve cobria as trilhas.'],
  ['Fogueiras de alerta', 'Certas pilhas mais robustas, no alto das montanhas, serviam de base para fogueiras de sinalização (varde), usadas para orientar barcos à distância e para avisar comunidades vizinhas sobre a aproximação de inimigos.'],
  ['Proteção no caminho', 'Conta a tradição popular que acrescentar uma pedra ao passar por uma delas traz boa sorte, proteção contra os espíritos da natureza e retorno seguro na neblina.'],
];

export const conteudoSobre = () => html`
  <div class="sobre">
    <div class="col"><p class="sobre__lema">Como um marco no caminho, o Vard mostra onde o seu dinheiro está e para onde seguir, mesmo quando as contas viram neblina.</p>
    <h2>Para que serve</h2>
    <ul class="sobre__faz">${FAZ.map(([ic, t, d]) => html`<li><span class="sobre__ic">${icone(ic, 20)}</span><span><b>${t}</b><small>${d}</small></span></li>`)}</ul>
    </div><div class="col col--b"><h2>A história do nome</h2>
    <p>Na tradição nórdica e escandinava, as pedras empilhadas, conhecidas como <em>varder</em> (ou <em>cairns</em>), funcionavam como marcos de orientação em terra e no litoral, guiando viajantes e navegadores em meio à neblina densa e à neve.</p>
    <p>Na Era Viking, essas estruturas cumpriam papéis vitais de sobrevivência e navegação, muitas vezes complementando outras técnicas marítimas:</p>
    <div class="sobre__varder">${VARDER.map(([t, d], i) => dobra(`sobre-${i}`, t, '', html`<p>${d}</p>`))}</div>
    <p>O símbolo do app junta as duas coisas: três pedras empilhadas que formam o V de Vard e, no mesmo desenho, o alfinete que marca o lugar no mapa.</p></div>
  </div>`;

const linha = (abre, ic, nome, lado = '') => html`<button type="button" class="conf__linha" ${abre}>${icone(ic, 20)}<span>${nome}</span>${lado}${icone('seta', 16)}</button>`;
const ir = (href, ic, nome) => html`<a class="conf__linha" href="${href}">${icone(ic, 20)}<span>${nome}</span>${icone('seta', 16)}</a>`;

/** O que é do app, e não uma escolha da pessoa, sai dos Ajustes e fica aqui. */
const ajuda = (dados) => html`<section class="conf sobre__ajuda">
    <h2 class="conf__titulo">Ajuda</h2>
    <div class="conf__grupo">${podeAbrirNoNavegador() ? html`<a class="conf__linha" href="${enderecoDoSafari()}" data-no-navegador>${icone('aparelho', 20)}<span>Abrir no navegador</span>${icone('seta', 16)}</a>` : ''}${linha(seguro('data-recado'), 'alerta', 'Problema ou sugestão')}${linha(seguro('data-apresentar'), 'bussola', 'Rever a apresentação')}</div>
    <h2 class="conf__titulo">Ajudar a melhorar o Vard</h2>
    <label class="interruptor conf__ia"><span><b>Contar quais telas são usadas</b><small>Mostra a quem faz o Vard quais telas ajudam mais. Não vai seu nome, nenhum valor nem o que você escreve.</small></span><input type="checkbox" data-contagem ${usoAceito(dados) ? 'checked' : ''}><i></i></label>
    <div class="conf__grupo">${linha(seguro('data-pesquisa'), 'enquete', 'Pesquisa de público', html`<small class="conf__lado">${participa(dados) ? 'Participando' : 'Opcional'}</small>`)}</div>
    <h2 class="conf__titulo">Regras</h2>
    <div class="conf__grupo">${ir('#/termos', 'documento', 'Termos de Uso')}${ir('#/privacidade', 'escudo', 'Política de Privacidade')}</div>
  </section>`;

export function montarSobre(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  montar(raiz, html`<section class="extrato">
    <header class="extrato__topo"><h1 class="extrato__titulo">Sobre</h1></header>
    <div class="sobre__marca" aria-hidden="true">${conjunto(240)}</div>
    ${conteudoSobre()}
    ${ajuda(dados)}
  </section>`);
  raiz.addEventListener('change', async ({ target: chave }) => {
    if (!chave.hasAttribute('data-contagem')) return;
    try { await responderUso(dados, chave.checked); avisar(chave.checked ? 'Pronto, obrigado.' : 'Contagem desligada.', 'sucesso'); } catch (erro) { console.error('Vard: uso', erro); chave.checked = !chave.checked; avisar('Não foi possível salvar. Nada foi alterado.', 'erro'); }
  });
}
