// Valor, data ou forma ditos em dúvida ("50 ou foi 60", "ontem ou hoje", "acho que no
// cartão"): o app pergunta em vez de escolher. Sem DOM.

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const limpo = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Sem acento e com o mesmo tamanho, para as posições valerem no texto original. */
const plano = (t) => [...String(t)].map((c) => { const s = limpo(c); return s.length === c.length ? s : c; }).join('');

const I = '(?<![a-z0-9])', F = '(?![a-z0-9])';
const DATA = `(?:hoje|anteontem|ontem|amanha|(?:n?o )?dia \\d{1,2}(?:[ºo°]? de (?:${MESES.join('|')}))?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?|(?:n[ao] )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira| feira)?(?: passad[oa])?)`;
const FORMA = '(?:pix|debito|credito|dinheiro|cartao(?: de (?:credito|debito))?)';
const PREP_FORMA = `(?:(?:com|no|na|em|por|pelo|via|o|a|de|do) )*(?:cartao de )?`;
// "acho que", "não lembro se": a pessoa não tem certeza do que vem logo depois
const TALVEZ = '(?:(?:eu )?(?:acho|achei|creio|imagino)(?: que)?|talvez|(?:eu )?nao (?:sei|lembro|tenho certeza)(?: bem| direito)?(?: se| de)?|sei la|se nao me engano|provavelmente|parece que|pode ser que|acredito que)';
const LIGA = '(?:(?:foi|era|foram|seria|eram|fosse|paguei|comprei|gastei|deu|no|na|em|uns?|umas?|por volta de|mais ou menos|de|e|por) )*';

const achar = (re, t) => [...t.matchAll(new RegExp(`${I}${re}${F}`, 'g'))].map((x) => ({ de: x.index, ate: x.index + x[0].length, texto: x[0] }));
const moeda = (v) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const comOu = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ou ${l.at(-1)}`);

/** Os valores soltos da frase, sem o que é data, parcela, medida ou final de cartão. */
function valores(t) {
  const cobrir = (x, re) => x.replace(new RegExp(re, 'g'), (tudo) => ' '.repeat(tudo.length));
  const x = [`${I}${DATA}${F}`, `${I}\\d+ ?(?:x|vezes|parcelas?|prestacoes)${F}`, `${I}final \\d{4}${F}`, `${I}\\d+ ?(?:polegadas|litros?|ml|kg|quilos?|gramas?|gb|tb|unidades?|pacotes?|caixas?|pessoas|horas|minutos|dias|meses|anos|km)${F}`].reduce(cobrir, t);
  return [...x.matchAll(/(?<![a-z0-9.,/])(?:r\$ ?)?(\d{1,3}(?:\.\d{3})+|\d+)(,\d{1,2})?( mil)?(?: (?:reais|real|conto|pila))?(?![a-z0-9/]|[.,]\d)/g)]
    .map((m) => ({ de: m.index, ate: m.index + m[0].length, texto: m[0], valor: Number(`${m[1].replace(/\./g, '')}.${(m[2] || ',0').slice(1)}`) * (m[3] ? 1000 : 1) }))
    .filter((v) => v.valor > 0);
}

/** Há um "ou" entre os dois pedaços, sem outro assunto no meio? */
const temOu = (t, a, b) => / ou |\bou$/.test(` ${t.slice(a.ate, b.de)} `);
function emDuvida(t, achados, chave) {
  const diferentes = achados.filter((a, i) => achados.findIndex((b) => chave(b) === chave(a)) === i);
  return diferentes.length > 1 && diferentes.some((a, i) => i && temOu(t, diferentes[i - 1], a)) ? diferentes : [];
}

/**
 * O que ficou em dúvida num lançamento dito, ou null.
 * { base, valores, datas, formas, pares, dois }: `base` é a frase sem as alternativas nem o
 * "acho que"; `pares` liga cada valor ao dia dito junto dele; `dois`, são dois gastos numa frase.
 */
export function lerDuvida(frase) {
  const texto = String(frase || '').replace(/\s+/g, ' ').trim().replace(/\bdia (\d{1,2}) ou (?=\d{1,2}(?![\d.,/]|\s*(?:reais|real|mil|x|vezes)))/gi, 'dia $1 ou dia '), t = plano(texto);
  const vs = valores(t), ds = achar(DATA, t), fs = achar(FORMA, t).map((f) => ({ ...f, forma: f.texto.match(/pix|debito|credito|dinheiro/)?.[0] || 'cartao' }));
  const entre = t.match(new RegExp(`${I}entre (?:r\\$ ?)?\\d[\\d.,]* e (?:r\\$ ?)?\\d[\\d.,]*${F}`));
  const vDuvida = entre && vs.length > 1 ? vs.filter((v) => v.de >= entre.index && v.ate <= entre.index + entre[0].length) : emDuvida(t, vs, (v) => v.valor);
  const dDuvida = emDuvida(t, ds, (d) => d.texto), fDuvida = emDuvida(t, fs, (f) => f.forma);
  const incertas = fDuvida.length ? [] : fs.filter((f) => new RegExp(`${TALVEZ} ${LIGA}${PREP_FORMA}$`).test(t.slice(0, f.de)));
  // "50 no mercado e 60 na farmácia": dois gastos, cada um com o seu lugar
  const dois = !vDuvida.length && vs.length === 2 && / e (?:mais )?$/.test(t.slice(vs[0].ate, vs[1].de)) && /^ (?:reais )?(?:n[ao]s?|d[eoa]s?|em|com|pr[ao]|para) [a-z]{3}/.test(t.slice(vs[0].ate)) && new RegExp(`^ (?:reais )?(?:(?:n[ao]s?|d[eoa]s?|em|com|pr[ao]|para) [a-z]{3}|${DATA}${F})`).test(t.slice(vs[1].ate));
  const talvez = new RegExp(`${I}${TALVEZ}${F}`).test(t);
  if (!vDuvida.length && !dDuvida.length && !fDuvida.length && !incertas.length && !dois && !talvez) return null;

  let pares = vDuvida.map((v, i) => {
    const fim = vDuvida[i + 1]?.de ?? t.length, depois = ds.find((d) => d.de >= v.ate && d.de < fim);
    return { valor: v.valor, data: depois && ds.length > 1 ? texto.slice(depois.de, depois.ate) : '' };
  });
  if (pares.some((p) => !p.data)) pares = []; // um dia só serve aos dois valores
  // some o que está em dúvida, com o "ou" e o "acho que" que o acompanham
  let b = texto;
  const fora = [...vDuvida, ...(dDuvida.length ? ds : []), ...(fDuvida.length ? fs : incertas)].sort((x, y) => y.de - x.de);
  for (const x of fora) b = `${b.slice(0, x.de)} ~ ${b.slice(x.ate)}`;
  const tira = (re) => { let p = plano(b), m; const r = new RegExp(re); while ((m = p.match(r)) && m[0].trim()) { b = `${b.slice(0, m.index)} ${b.slice(m.index + m[0].length)}`; p = plano(b); } };
  tira(`${I}entre *~ *e *(?=~)`);
  tira(`(?:,? *${I}${TALVEZ}${F},?)(?: +(?:foi|era|foram|seria)(?= ))?(?: +${LIGA}(?= *(?:~|$)))?`);
  tira(`,? *${I}ou(?: (?:foi|era|foram|seria|talvez|entao|no|na|em|com|de|uns|umas))*(?= *(?:~|$|,))`);
  tira(`(?:${I}(?:no|na|em|com|pelo|via|o|cartao de|por|de|foi|uns|umas) *)+(?=~)`);
  b = b.replace(/~/g, ' ').replace(/(?<![\p{L}])(?:uns|umas)(?= \d)/giu, '').replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').replace(/[\s,;]+$/, '').trim();
  return { base: b, valores: vDuvida.map((v) => v.valor), datas: dDuvida.map((d) => texto.slice(d.de, d.ate)), formas: [...new Set([...fDuvida, ...incertas].map((f) => f.forma))], pares, dois: dois ? vs.map((v) => v.valor) : [] };
}

/** A pergunta que falta fazer, ou '' quando já dá para preparar (a forma a tela pergunta). */
export function perguntaDaDuvida(d) {
  if (d.dois?.length) return `Ouvi dois gastos, de ${moeda(d.dois[0])} e de ${moeda(d.dois[1])}. Me diga um de cada vez, para cada um ficar com o seu valor e a sua categoria.`;
  const comDia = d.pares.length > 1 && d.pares.every((p) => p.data) && d.pares.some((p) => p.data !== d.pares[0].data);
  if (d.valores.length) return `Fiquei em dúvida e prefiro perguntar: foi ${comOu(comDia ? d.pares.map((p) => `${moeda(p.valor)} ${p.data}`) : d.valores.map(moeda))}?`;
  if (d.datas.length) return `Só falta o dia: foi ${comOu(d.datas)}?`;
  return '';
}

/** A dúvida depois da resposta ("60", "foi hoje", "a primeira"), ou null se a resposta não resolve nada. */
export function responderDuvida(d, resposta) {
  const t = plano(String(resposta || '').trim());
  if (d.dois?.length) return null;
  const ditos = valores(t), dias = achar(DATA, t);
  const ordem = /\b(primeir[oa]|1[ªº])\b/.test(t) ? 0 : /\b(segund[oa]|2[ªº]|ultim[oa])\b/.test(t) ? 1 : -1;
  let { base, valores: vs, datas } = d, valor = 0, data = '';
  if (ditos.length === 1) valor = ditos[0].valor;
  else if (ordem >= 0 && vs[ordem]) valor = vs[ordem];
  if (dias.length === 1 && !(ordem === 1 && /segunda/.test(dias[0].texto))) data = dias[0].texto;
  else if (ordem >= 0 && !vs.length && datas[ordem]) data = datas[ordem];
  const par = d.pares.find((p) => (valor ? p.valor === valor : data && plano(p.data) === data));
  if (par && vs.length) { valor ||= par.valor; if (datas.length) data ||= par.data; }
  if (!valor && !data) return null;
  if (valor && vs.length) { base = `${base} ${moeda(valor)}`; vs = []; }
  if (data) { base = `${base} ${data}`; datas = []; }
  return { ...d, base, valores: vs, datas, pares: vs.length ? d.pares : [] };
}
