// O que o assistente aprende com a IA, para não precisar perguntar de novo.
// Há dois tipos de lembrança, e nenhuma guarda números da pessoa:
// - `forma`: a pergunta dela, dita do jeito que o app já sabe calcular ("quanto
//   vai me restar em março" → "como fica março"). Mês e valores viram lacunas,
//   então a resposta sai sempre com os números de hoje e do mês perguntado.
// - `texto`: explicação que serve para qualquer pessoa ("o que é CDI").
// Primeiro vale a mesma pergunta (sem contar palavras de enfeite). Depois, a mesma
// ideia dita com outras palavras (sentido.js): cada lembrança vira uma regra, e as
// regras melhoram com o uso, sem mexer no código:
// - duas perguntas com a mesma conta que só diferem numa palavra, mais de uma vez,
//   ensinam que as duas palavras querem dizer o mesmo;
// - "Não era isso" impede que a pergunta caia de novo na mesma regra, e a regra que
//   erra duas vezes deixa de valer para outras frases.
// Na dúvida, não usa: quem responde é a IA. Tudo aqui é puro; quem guarda no
// aparelho é dados/memoria.js.
import { semAcento } from './assistente.js';
import { mesDaPergunta } from './consultas.js';
import { ler, chaveDoSentido, ehPalavraDeIdeia } from './sentido.js';
import { DE_FABRICA } from './regras.js';

export const MAXIMO = 500;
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
/** "hoje", "esta semana", "este mês": o período em que as contas de agora já valem. */
const AGORA = /^(?:(?:em|no|na|do|da|de|para|pra|neste|nesse) )?(hoje|(?:esta|essa) semana|(?:este|esse) mes)$/;
/** O que a pessoa disse e a conta não usa não pode fazer falta: só um período de agora pode sobrar. */
const sobraAlgo = (lacunas, forma) => lacunas.some((l, i) => !forma.includes(`{${i}}`) && !(l.periodo && AGORA.test(l.periodo)));
const preencher = (forma, lacunas) => forma.replace(/\{(\d+)\}/g, (_, i) => { const l = lacunas[i]; return l ? l.periodo || l.numero : ''; });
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
    nova = molde && !sobraAlgo(p.lacunas, molde) && { forma: molde };
  } else if (texto && !p.lacunas.length && texto.length < 900 && !/\d/.test(texto)) nova = { texto, tom };
  if (!nova) return false;
  if (nova.forma) corrigir(memoria, p, nova.forma);
  memoria.delete(chave);
  memoria.set(chave, nova);
  while (memoria.size > MAXIMO) memoria.delete(memoria.keys().next().value); // sai a mais antiga
  indices.delete(memoria);
  return true;
}

// ---------- As regras: a mesma ideia com outras palavras ----------

const VOTOS = 2;  // quantas vezes duas palavras precisam se equivaler para virar sinônimo
const ERROS = 2;  // quantos "Não era isso" tiram uma regra de circulação
/** "quanto gastei com uber": a palavra depois de "com" é o assunto, e pode mudar de uma pergunta para outra. */
const RE_ASSUNTO = /^quanto (?:eu )?(?:gastei|paguei) (?:com|em|no|na) ([a-z]+)(?= |$)/;
const LIGA = /^(com|em|no|na|nos|nas|de|do|da)$/;
const ASSUNTO = '*';

/** A pergunta lida pelo sentido: ideias e palavras, com as lacunas separadas por tipo. */
function lerPergunta({ molde, lacunas }) {
  const tipo = (l) => (l.periodo ? 'p' : 'n');
  return {
    ...ler(molde.replace(/\{\d+\}/g, ' ')),
    tipos: lacunas.map(tipo).sort().join(''),
    // a ordem das lacunas não importa entre tipos diferentes: "200 hoje" e "hoje 200"
    ordem: [...lacunas.keys()].sort((a, b) => tipo(lacunas[a]).localeCompare(tipo(lacunas[b])) || a - b),
  };
}
const comAssunto = (lida, palavra) => ({ ...lida, soltas: lida.soltas.map((s) => (s.palavra === palavra && LIGA.test(s.depoisDe) ? { ...s, palavra: ASSUNTO } : s)) });
const chaveInteira = (lida, trocar) => { const c = chaveDoSentido(lida, trocar); return c && `${c}#${lida.tipos}`; };

/** Uma lembrança guardada, relida como regra. Null se ela só serve para a própria pergunta. */
function regraDe(chave, m) {
  const corte = chave.lastIndexOf('#');
  const lacunas = [...chave.slice(corte + 1)].map((t) => (t === 'p' ? { periodo: 'este mes' } : { numero: '1' }));
  let lida = lerPergunta({ molde: chave.slice(0, corte), lacunas });
  let forma = m.forma || '';
  const assunto = forma.match(RE_ASSUNTO)?.[1];
  if (assunto && !ehPalavraDeIdeia(assunto)) {
    const nova = comAssunto(lida, assunto);
    if (nova.soltas.some((s) => s.palavra === ASSUNTO)) { lida = nova; forma = forma.replace(new RegExp(` ${assunto}(?= |$)`), ` ${ASSUNTO}`); }
  }
  // as lacunas da forma passam a contar por tipo, para valer em qualquer ordem
  const posicao = lida.ordem;
  forma = forma.replace(/\{(\d+)\}/g, (_, i) => `{${posicao.indexOf(Number(i))}}`);
  return { chave, m, lida, forma, texto: m.texto };
}

/** Palavras que se mostraram iguais: Map palavra → palavra que a representa. */
function sinonimosDe(regras) {
  const votos = new Map();
  const grupos = Map.groupBy ? Map.groupBy(regras, (r) => `${r.forma}#${r.lida.tipos}`) : regras.reduce((g, r) => { const k = `${r.forma}#${r.lida.tipos}`; g.set(k, [...(g.get(k) || []), r]); return g; }, new Map());
  for (const grupo of grupos.values()) {
    // o que cada pergunta tem de próprio, tirando uma palavra: quem fica igual difere só nela
    const buracos = new Map();
    for (const { lida } of grupo) {
      const partes = [...lida.ideias.map((i) => `=${i}`), ...lida.soltas.map((s) => s.palavra)];
      for (const w of new Set(partes)) {
        if (w === ASSUNTO) continue;
        const k = [...new Set(partes.filter((x) => x !== w))].sort().join(' ');
        if (!buracos.has(k)) buracos.set(k, new Set());
        buracos.get(k).add(w);
      }
    }
    const vistos = new Set();
    for (const [k, ws] of buracos) {
      if (!k) continue; // sem mais nada em comum, não prova nada
      const lista = [...ws].sort();
      lista.forEach((a, i) => lista.slice(i + 1).forEach((b) => {
        if (a[0] === '=' && b[0] === '=') return; // gastar e ganhar nunca viram a mesma coisa
        const par = `${a} ${b}`;
        if (vistos.has(par + k)) return;
        vistos.add(par + k);
        votos.set(par, (votos.get(par) || 0) + 1);
      }));
    }
  }
  const de = new Map();
  for (const [par, n] of [...votos].sort((x, y) => y[1] - x[1])) {
    if (n < VOTOS) break;
    const [a, b] = par.split(' '); // a ideia ("=gastar") vem antes da palavra solta
    if (!de.has(b)) de.set(b, de.get(a) || a);
  }
  return de;
}

const indices = new WeakMap();
function indiceDe(memoria) {
  if (indices.has(memoria)) return indices.get(memoria);
  const regras = [...memoria].filter(([, m]) => m.forma && !(m.erros >= ERROS)).map(([c, m]) => regraDe(c, m));
  const sinonimos = sinonimosDe(regras);
  const trocar = (w) => sinonimos.get(w) || w;
  const mapa = new Map(); const duvida = new Set();
  for (const r of regras) {
    const k = chaveInteira(r.lida, trocar);
    if (!k) continue;
    // duas contas diferentes para o mesmo sentido: não dá para saber qual, então nenhuma
    if (mapa.has(k) && mapa.get(k).forma !== r.forma) duvida.add(k);
    mapa.set(k, r);
  }
  duvida.forEach((k) => mapa.delete(k));
  const indice = { mapa, trocar, sinonimos, duvida };
  indices.set(memoria, indice);
  return indice;
}

/** A regra que serve a esta pergunta, pronta: { forma, regra }, ou null. */
function procurar(memoria, p, { mapa, trocar, duvida } = indiceDe(memoria)) {
  const lida = lerPergunta(p);
  const lacunas = lida.ordem.map((i) => p.lacunas[i]);
  const achar = (l, assunto = '') => {
    const k = chaveInteira(l, trocar);
    if (!k || duvida.has(k)) return null;
    const regra = mapa.get(k);
    if (!regra || sobraAlgo(lacunas, regra.forma)) return null;
    return { forma: preencher(regra.forma.replace(ASSUNTO, assunto), lacunas), regra };
  };
  const direto = achar(lida);
  if (direto) return direto;
  for (const s of lida.soltas) {
    if (!LIGA.test(s.depoisDe)) continue;
    const r = achar(comAssunto(lida, s.palavra), s.palavra);
    if (r) return r;
  }
  return null;
}

let fabrica = null;
/** As regras que já vêm com o app, para quem ainda não ensinou nada. */
function deFabrica() {
  if (!fabrica) { fabrica = new Map(); for (const [forma, ...frases] of DE_FABRICA) for (const f of frases) aprender(fabrica, f, { forma }, new Date(2026, 11, 1)); }
  return fabrica;
}

/** A IA deu outra conta para uma pergunta que uma regra dizia saber: conta como erro da regra. */
function corrigir(memoria, p, forma) {
  const r = procurar(memoria, p);
  if (r && r.regra.chave !== chaveDe(p).chave && r.forma !== preencher(forma, p.lacunas)) r.regra.m.erros = (r.regra.m.erros || 0) + 1;
}

/** O que já se sabe desta pergunta: { forma } pronta para o app responder, { texto }, ou null. `parecida`: veio de outra frase com o mesmo sentido. */
export function recordar(memoria, pergunta, tom = '') {
  const p = abrir(pergunta);
  const m = memoria.get(chaveDe(p).chave);
  if (m?.nao) return null;
  if (m?.texto) return m.tom === tom ? { texto: m.texto } : null;
  if (m) return sobraAlgo(p.lacunas, m.forma) ? null : { forma: preencher(m.forma, p.lacunas) };
  if (pergunta.length > 160 || DEPENDE.test(limpar(pergunta))) return null;
  const r = procurar(memoria, p) || procurar(deFabrica(), p);
  return r && { forma: r.forma, parecida: true };
}

/** A pessoa disse "Não era isso" para esta pergunta: ela é da IA. */
export const ehRecusada = (memoria, pergunta) => !!memoria.get(chaveDe(abrir(pergunta)).chave)?.nao;

/** "Não era isso": a pergunta não volta para a mesma regra, e a regra leva um erro. */
export function recusar(memoria, pergunta) {
  const p = abrir(pergunta);
  const { chave } = chaveDe(p);
  if (!memoria.has(chave)) { const r = procurar(memoria, p); if (r) r.regra.m.erros = (r.regra.m.erros || 0) + 1; }
  memoria.delete(chave);
  memoria.set(chave, { nao: true });
  indices.delete(memoria);
}

export function esquecer(memoria, pergunta) { indices.delete(memoria); return memoria.delete(chaveDe(abrir(pergunta)).chave); }
/** As palavras que as próprias perguntas mostraram ser iguais. */
export const sinonimosAprendidos = (memoria) => [...indiceDe(memoria).sinonimos].map(([a, b]) => [a, b.replace('=', '')]);
