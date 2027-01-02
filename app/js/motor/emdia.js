// Conversa antiga reaberta (ou resposta de antes de um lançamento novo): o número que
// envelheceu é marcado e o de agora vem ao lado. Vale para "pode gastar", saldo, limite,
// fatura, reserva e o que mais o app souber recalcular. Sem DOM.
import { responder, semAcento, dinheiro } from './assistente.js';
import { possoGastar } from './caixa.js';
import { projecaoMensal } from './projecao.js';
import { paraNumero } from './dinheiro.js';

const TEM_VALOR = /R\$\s?-?\d/;
const numeros = (t) => (String(t).replace(/\u00a0/g, ' ').match(/R\$ ?-?[\d.]+(?:,\d{2})?|\b\d{1,2}\/\d{1,2}(?:\/\d{4})?\b/g) || []).join('|');

/** O que o app ganhou depois: a conversa de antes dizia que não existia. Só entra aqui o que já funciona. */
const JA_EXISTE = [
  [/\bcasa\b(?! \d)|quem mora junto|dividir (?:as )?(?:contas|despesas)/, 'Casa, para dividir as contas de quem mora junto: fica em Mais, Casa'],
  [/\brateios?\b|dividir (?:com|entre) (?:os )?amigos|dividir a conta/, 'Rateio, para acertar quem deve para quem: fica em Mais, Rateio'],
  [/\bviage(?:m|ns)\b/, 'Viagem: fica em Mais, Viagem'],
  [/\bpotes?\b/, 'Potes: fica em Mais, Potes'],
  [/\b(?:importar|ofx|csv)\b|importacao/, 'Importar, para extratos e faturas do banco: fica em Mais, Importar'],
  [/\bcupo(?:m|ns)\b|\bnotas? fisca(?:l|is)\b|foto da nota/, 'Foto da nota, que lê a loja, os itens e o total: fica no +, em Gasto'],
  [/\bcomunidade\b/, 'Comunidade: fica em Mais, Comunidade'],
];
const NEGA = /\bnao (?:existe|existem|tem|ha|oferece|possui|conta com|faz|permite|da para|consigo|esta disponivel|estao disponiveis|encontrei)\b|\bainda nao\b|\bsem (?:uma )?(?:funcao|tela|area|opcao)\b/;
const FALA_DE_FUNCAO = /\b(?:app|aplicativo|vard|funcao|funcoes|funcionalidades?|recursos?|tela|area|aba|menu|existe|existem|disponivel|disponiveis)\b/;
/** A fala que nega o que hoje existe: o que dizer no lugar, ou ''. */
export function funcaoQueExiste(texto) {
  const frases = semAcento(texto).split(/[.!?\n]+/).filter((f) => NEGA.test(f) && FALA_DE_FUNCAO.test(f));
  const quais = JA_EXISTE.filter(([re]) => frases.some((f) => re.test(f))).map(([, t]) => t);
  return quais.length ? `O Vard tem, sim. ${quais.join('. ')}.` : '';
}

/** Muda quando muda o dia ou qualquer coisa de que os números dependem. */
export function marcaDosNumeros(dados, hoje = new Date()) {
  const { lancamentos, contas, cartoes, metas, eventos, reservaPessoal, perfil, configHolerite, saldoBaseMensal } = dados;
  const tudo = JSON.stringify([lancamentos, contas, cartoes, metas, ...(eventos?.length ? [eventos] : []), reservaPessoal, perfil, configHolerite, saldoBaseMensal]);
  let h = 5381;
  for (let i = 0; i < tudo.length; i++) h = ((h * 33) ^ tudo.charCodeAt(i)) >>> 0;
  return `${hoje.getFullYear()}-${hoje.getMonth() + 1}-${hoje.getDate()}.${h.toString(36)}`;
}

/** O que vale agora sobre os assuntos citados: para a resposta que só a IA saberia refazer. */
export function valoresDeAgora(texto, dados, hoje = new Date()) {
  const t = semAcento(texto);
  const linhas = [];
  const pode = /pode(ria)? gastar|posso gastar|da (pra|para) gastar|folga|por dia|livre/.test(t);
  if (pode) linhas.push(responder('quanto posso gastar?', dados, { hoje }).texto.split('\n')[0]);
  if (/\blivres?\b/.test(t)) linhas.push(`Livre hoje: ${dinheiro(possoGastar(dados, hoje).livre)}.`);
  if (/\bsaldo\b|voce tem r\$|nas contas/.test(t)) linhas.push(`Saldo de hoje: ${dinheiro(projecaoMensal(dados, hoje, { meses: 1 }).hoje.total)}.`);
  if (/\blimite\b|disponivel/.test(t) && !/categoria/.test(t)) linhas.push(responder('qual o limite dos cartões?', dados, { hoje }).texto);
  if (/\bfaturas?\b/.test(t)) linhas.push(responder('faturas', dados, { hoje }).texto);
  if (/reserva pessoal/.test(t)) linhas.push(`Reserva pessoal por mês: ${dinheiro(paraNumero(dados.reservaPessoal?.valor))}.`);
  return linhas.join('\n');
}

/**
 * Para cada fala do assistente com número: `null` se ela ainda vale, ou { agora } com o texto
 * de hoje (vazio quando não dá para recalcular no aparelho). As perguntas são refeitas na
 * ordem, porque "e em fevereiro?" depende da anterior.
 */
export function conferirFalas(falas, dados, hoje = new Date(), marca = marcaDosNumeros(dados, hoje)) {
  let ctx = {}, pergunta = '', r = null;
  return falas.map((f) => {
    if (f.de === 'voce') {
      pergunta = f.texto || '';
      try { r = responder(pergunta, dados, { hoje, ctx }); ctx = r.ctx || {}; } catch { r = null; }
      return null;
    }
    const existe = !f.resumo && !f.estado && !f.rascunho && !f.proposta && funcaoQueExiste(f.texto || '');
    if (existe) return { agora: existe, app: true };
    if (f.marca === marca || f.resumo || f.estado || f.rascunho || f.proposta || f.escolher || f.cartoes || !TEM_VALOR.test(f.texto || '')) return null;
    // a pergunta que o app sabe responder: a mesma conta, com os dados de agora
    if (r?.certo && !r.rascunho && TEM_VALOR.test(r.texto) && !f.ia) return numeros(r.texto) === numeros(f.texto) ? null : { agora: r.texto };
    return { agora: valoresDeAgora(`${pergunta} ${f.texto}`, dados, hoje) };
  });
}

/** As falas com que a IA continua a conversa: número velho não vai para ela. */
export const falasEmDia = (falas, dados, hoje) => {
  const velhas = conferirFalas(falas, dados, hoje);
  return falas.map((f, i) => (velhas[i] ? { ...f, texto: velhas[i].agora || '(Os valores desta resposta mudaram. Use só os da situação de agora.)' } : f));
};
