// O que precisa ir junto de cada pergunta à IA. A cota grátis é contada por letra, na ida
// e na volta: as instruções de lançar e as de uso do app só vão quando a pergunta pede.
// Errar para menos não deixa ninguém sem resposta: para mexer num lançamento, a IA avisa
// (servidor/app.js) e o app manda de novo, completo (dados/ia.js). Puro.
import { semAcento } from './assistente.js';

const DO_APP = /\b(app|aplicativo|varde?|telas?|botao|menu|aba|icone|configur\w*|cadastr\w*|ajustes)\b/;
const TALVEZ = /\b(onde|como (eu )?(faco|mudo|vejo|troco|uso|coloco|apago|edito|\w+(ar|er|ir))|tem como|da (pra|para)|consigo)\b/;
const DA_VIDA = /\b(gast\w*|econom\w*|poup\w*|junt\w*|invest\w*|sobr\w*|ganh\w*|rend\w*|dinheiro|dividas?|compr\w*|financi\w*|emprego|salario)\b/;
const TELAS = /\b(metas?|potes?|cart(ao|oes)|categorias?|extrato|calendario|simulador|rateio|faturas?|backup|assinaturas?|comprovantes?|lancamentos?|limite)\b/;
/** Fala de como usar o app? "Onde eu posso economizar?" não: é sobre a vida da pessoa. */
export const falaDoApp = (texto) => { const t = semAcento(texto); return DO_APP.test(t) || (TALVEZ.test(t) && (!DA_VIDA.test(t) || TELAS.test(t))); };

const ORDEM = /\b(mud[ae]|mudar|troqu?[aeu]\w*|edit\w*|corrig\w*|corrij\w*|alter[ae]\w*|apag\w*|exclu\w*|delet\w*|transf(ere|erir|iro|eri|ira)\w*|errad[oa]s?|lanc\w*|anot\w*|registr\w*|adicion\w*|acrescent\w*|inclu[ai]\w*|coloc\w*|cri(a|e|ar)|tir(a|e|ar)|jog(a|ue|ar)|bot(a|e|ar)|poe|por ai|marc(a|ar|ou|ue)|salv(a|ar|e)|guard(a|e) (ai|isso)|remov\w*|cancel(a|ar|e|ou)|desfaz\w*)\b/;
const CONTOU = /\b(gastei|paguei|comprei|recebi|ganhei|vendi|mandei|(vou|tenho que|preciso) (pagar|receber|comprar)|nov[oa] (gasto|entrada|despesa|receita|conta|compra))\b/;
const PERGUNTOU = /\?|\b(quant[oa]s?|qual|quais|quando|por ?que|onde|sera|vale a pena|devo)\b/;
const RECENTE = 4; // falas atrás: depois disso, o lançamento já não é o assunto
/** A pergunta pode virar um lançamento novo, mudado ou apagado? `antes`: o que já foi dito, como vai para a IA. */
export function querMexer(texto, antes = []) {
  const t = semAcento(texto);
  if (ORDEM.test(t) || ((CONTOU.test(t) || /\d/.test(t)) && !PERGUNTOU.test(t))) return true; // um número solto costuma ser um valor
  const perto = antes.slice(-RECENTE);
  if (perto.some((m) => m.role === 'assistant' && m.content.includes('[Na tela:'))) return true;
  // a IA perguntou o que faltava ("qual foi o valor?") e agora vem só a resposta
  return perto.some((m) => m.role === 'user' && ORDEM.test(semAcento(m.content))) || (!PERGUNTOU.test(t) && perto.some((m) => m.role === 'user' && CONTOU.test(semAcento(m.content)) && !PERGUNTOU.test(semAcento(m.content))));
}
