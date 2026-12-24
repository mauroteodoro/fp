// O que o assistente aprende com a IA, para não precisar perguntar de novo.
// Há dois tipos de lembrança, e nenhuma guarda números da pessoa:
// - `forma`: a pergunta dela, dita do jeito que o app já sabe calcular ("quanto
//   vai me restar em março" → "como fica março"). Mês e valores viram lacunas,
//   então a resposta sai sempre com os números de hoje e do mês perguntado.
// - `texto`: explicação que serve para qualquer pessoa ("o que é CDI").
// Só vale para a mesma pergunta (sem contar palavras de enfeite): na dúvida, não
// usa. Tudo aqui é puro; quem guarda no aparelho é dados/memoria.js.
import { semAcento } from './assistente.js';
import { mesDaPergunta } from './consultas.js';

export const MAXIMO = 200;
const MESES = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const RE_LACUNA = new RegExp(`\\b(?:(?:em|no|na|do|da|de|para|pra|neste|nesse) )?((?:${MESES})(?: de \\d{4})?|mes que vem|proximo mes|mes passado|(?:este|esse) mes|(?:esta|essa) semana|semana passada|hoje|ontem|amanha)\\b|(?:r\\$ ?)?(\\d[\\d.,/]*\\d|\\d)(?: mil\\b)?`, 'g');
const ENFEITE = new Set('o a os as um uma eu me mim meu minha meus minhas por favor pfv ai la entao agora voce vc pode poderia consegue dizer diga fala fale saber quero queria gostaria so ja bem'.split(' '));
/** "isso", "e o outro?": sem a conversa de antes, a pergunta não diz nada. */
const DEPENDE = /^(e|mas|entao|sim|nao|ok|certo)\b|\b(isso|isto|disso|nisso|aquilo|ele|ela|eles|elas|dele|dela|nele|nela|desse|dessa|esses|essas|mesmo|outro|outra)\b/;

const limpar = (t) => semAcento(t).replace(/\b13[oº°]?(?= |$|[?.!,])(?! ?(?:reais|x\b|vezes|dias))/g, 'decimo terceiro').replace(/\b(neste|nesse|deste|desse) mes\b/g, 'este mes').replace(/[“”"'!?;:()]/g, ' ').replace(/[.,]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();

function abrir(texto) {
  const lacunas = [];
  const molde = limpar(texto).replace(RE_LACUNA, (tudo, periodo, numero) => {
    lacunas.push(periodo ? { periodo } : { numero: tudo.trim() });
    return ` {${lacunas.length - 1}} `;
  });
  return { molde: molde.replace(/\s+/g, ' ').trim(), lacunas };
}

/** A chave da pergunta: as palavras que importam e quantas lacunas de cada tipo ela tem. */
function chaveDe({ molde, lacunas }) {
  const palavras = molde.split(' ').filter((w) => w && !/^\{\d+\}$/.test(w) && !ENFEITE.has(w));
  return { palavras: palavras.length, chave: `${palavras.join(' ')}#${lacunas.map((l) => (l.periodo ? 'p' : 'n')).join('')}` };
}

const DIAS = /semana|hoje|ontem|amanha/;
const mesmoPeriodo = (a, b, hoje) => {
  if (a === b) return true;
  if (DIAS.test(a) || DIAS.test(b)) return false;
  const x = mesDaPergunta(a, hoje), y = mesDaPergunta(b, hoje);
  return x.ano === y.ano && x.mes === y.mes;
};
const numeroDe = (t) => t.replace(/[^\d,]/g, '').replace(/,00$/, '');

/** A forma com lacunas, ou null se ela traz um mês ou um valor que a pessoa não disse. */
function formaCom(pergunta, forma, hoje) {
  const f = abrir(forma);
  let serve = true;
  const molde = f.molde.replace(/\{(\d+)\}/g, (_, i) => {
    const l = f.lacunas[i];
    const k = pergunta.lacunas.findIndex((p) => (l.periodo ? p.periodo && mesmoPeriodo(p.periodo, l.periodo, hoje) : p.numero && numeroDe(p.numero) === numeroDe(l.numero)));
    if (k >= 0) return `{${k}}`;
    if (l.periodo && !pergunta.lacunas.some((p) => p.periodo) && mesmoPeriodo(l.periodo, 'este mes', hoje)) return 'este mes';
    serve = false;
    return '';
  });
  return serve ? molde : null;
}

/** Guarda na memória (um Map) o que a IA ensinou. Devolve true se deu para aprender. */
export function aprender(memoria, pergunta, { forma = '', texto = '', tom = '' }, hoje = new Date()) {
  const p = abrir(pergunta);
  const { chave, palavras } = chaveDe(p);
  if (palavras < 2 || pergunta.length > 160 || DEPENDE.test(limpar(pergunta))) return false;
  let nova = null;
  if (forma) {
    const molde = formaCom(p, forma, hoje);
    nova = molde && { forma: molde };
  } else if (texto && !p.lacunas.length && texto.length < 900 && !/\d/.test(texto)) nova = { texto, tom };
  if (!nova) return false;
  memoria.delete(chave);
  memoria.set(chave, nova);
  while (memoria.size > MAXIMO) memoria.delete(memoria.keys().next().value); // sai a mais antiga
  return true;
}

/** O que já se sabe desta pergunta: { forma } pronta para o app responder, { texto }, ou null. */
export function recordar(memoria, pergunta, tom = '') {
  const p = abrir(pergunta);
  const m = memoria.get(chaveDe(p).chave);
  if (!m) return null;
  if (m.texto) return m.tom === tom ? { texto: m.texto } : null;
  return { forma: m.forma.replace(/\{(\d+)\}/g, (_, i) => { const l = p.lacunas[i]; return l ? l.periodo || l.numero : ''; }) };
}

export const esquecer = (memoria, pergunta) => memoria.delete(chaveDe(abrir(pergunta)).chave);
