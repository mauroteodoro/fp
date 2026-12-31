// Separa, num pedido falado, o que é observação do que é o lançamento.
// "Combustível 25 reais nas observações coloque que o pagamento será feito para
// minha mãe" → { resto: 'Combustível 25 reais', observacao: 'Pagar a minha mãe' }.
// Mais de um assunto vira uma linha para cada. Sem DOM e sem gravar nada.
import { capitalizar } from './escrita.js';

const COMANDO = '(?:p[õo]e|p[ôo]r|ponha|colo(?:ca|car|que)|bot(?:a|ar|e)|escrev(?:a|e|er)|anot(?:a|ar|e)|adicion(?:a|ar|e)|acrescent(?:a|ar|e)|inclu(?:a|i|ir)|registr(?:a|ar|e)|deix(?:a|ar|e)|preench(?:a|e|er)|fal(?:a|ar|e)|diz|diga|quero|escrit[oa]|dizendo|falando|informando)';
const FIM = '(?![\\p{L}\\p{N}])';
const INI = '(?<![\\p{L}\\p{N}])';

// "(e coloca também) nas observações (coloque que)"
const MARCA = new RegExp(
  `[\\s,;.]*${INI}(?:e\\s+)?(?:por favor\\s+)?(?:${COMANDO}\\s+)?(?:(?:tamb[ée]m|isso|a[ií]|l[áa])\\s+)?(?:(?:n?as?|n?os?|n?uma?|em|como|de|com|campo)\\s+)*(?:observa[çc](?:[ãa]o|[õo]es)|obs)${FIM}[\\s:,.]*`, 'iu');
// sem dizer "observação": só vale depois de já ter dito o lançamento
const MARCA_SOLTA = new RegExp(`[\\s,;.]+(?:e\\s+)?(?:por favor\\s+)?(?:anot(?:a|e|ar)|colo(?:ca|car|que)|escrev(?:a|e|er)|lembr(?:a|e|ar|ando)|dizendo|detalhe)(?:\\s+(?:a[ií]|tamb[ée]m))?\\s*(?:que${FIM}|:)\\s*`, 'iu');
const ABERTURA = new RegExp(`^(?:(?:por favor|a[ií]|assim|tamb[ée]m|o seguinte|de que|que|[ée] que|${COMANDO})${FIM}[\\s:,]*)+`, 'iu');

/** "para minha mãe" → "a minha mãe"; "para o João" → "ao João". */
const paraQuem = (prep, nome) => {
  const x = nome.trim();
  if (/^(pro|ao)$/i.test(prep)) return `ao ${x}`;
  if (/^(pra|para|a)$/i.test(prep)) {
    if (/^o\s/i.test(x)) return `ao ${x.slice(2)}`;
    if (/^os\s/i.test(x)) return `aos ${x.slice(3)}`;
    if (/^a (?:minha|sua|nossa)\s/i.test(x)) return x;
    if (/^as?\s/i.test(x)) return x.replace(/^a(s?)\s/i, 'à$1 ');
    return `a ${x}`;
  }
  return `à ${x}`;
};

/** Deixa a observação curta, como a pessoa escreveria. */
export function resumirObservacao(texto) {
  let o = String(texto || '').replace(/\s+/g, ' ').trim().replace(ABERTURA, '')
    .replace(/(?:[\s,;.]+(?:por favor|obrigad[oa]|t[áa] bom|ok|e))?[\s,;.]*$/iu, '').trim();
  let x;
  const QUEM = '(para|pra|pro|ao|à|a)\\s+(.+)$';
  if ((x = o.match(new RegExp(`^(?:o |esse |este )?pagamento (?:(?:ser[áa]|vai ser|deve ser|tem que ser|precisa ser|[ée])(?: feito| realizado)?|vai) ${QUEM}`, 'iu')))) o = `Pagar ${paraQuem(x[1], x[2])}`;
  else if ((x = o.match(new RegExp(`^(?:o |esse |este )?pagamento foi(?: feito| realizado)? ${QUEM}`, 'iu')))) o = `Pago ${paraQuem(x[1], x[2])}`;
  else {
    // "eu vou / preciso / é para pagar…" → "Pagar…"
    o = o.replace(/^(?:eu )?(?:vou|preciso|devo|quero|tenho (?:que|de)|tem (?:que|de)|(?:isso )?[ée] (?:para|pra)|(?:para|pra)(?: eu)?) (?=\p{L}+[aei]r(?![\p{L}\p{N}]))/iu, '');
    if ((x = o.match(new RegExp(`^pagar (para|pra|pro|ao|à)\\s+(.+)$`, 'iu')))) o = `Pagar ${paraQuem(x[1], x[2])}`;
  }
  return o ? o.charAt(0).toUpperCase() + o.slice(1) : '';
}

// uma pausa na fala chega como ¶ (servidor/app.js); quem dita também diz "ponto final" ou "próximo tópico"
const PAUSA = '¶';
const PONTO_DITO = new RegExp(`[\\s,;.]*${INI}(?:ponto final|ponto par[áa]grafo|(?:pr[óo]xim[oa]|nov[oa]|outr[oa]) (?:t[óo]pico|linha|observa[çc][ãa]o))${FIM}[\\s,;:.]*`, 'giu');
export const semPausas = (texto) => String(texto || '').replace(/\s*¶\s*/g, ' ').trim();

const CONTINUA = /^(?:e|mas|que|porque|pois|se|para|pra|pro|com|de|do|da|dos|das|no|na|em|ou|quando|onde|at[ée]|por|sem|como)(?![\p{L}\p{N}])/iu;
const quantas = (t) => (t.match(/[\p{L}\p{N}]+/gu) || []).length;

/** Um assunto por linha: o que separa é a pausa ou o ponto; a vírgula, só entre frases, e não numa lista de coisas. */
function emLinhas(partes) {
  const lista = partes.map((p) => ({ sep: p.sep, t: p.t.trim() })).filter((p) => p.t);
  const frases = lista.length > 2 && lista.every((p) => quantas(p.t) > 1);
  const linhas = [];
  lista.forEach(({ sep, t }, i) => {
    if (!i) { linhas.push(t); return; }
    const a = quantas(lista[i - 1].t), b = quantas(t), pausa = sep.includes(PAUSA), segue = CONTINUA.test(t);
    const outra = /[.;]/.test(sep) || (!segue && (pausa ? a + b > 2 : frases || (a > 2 && b > 2)));
    if (outra) linhas.push(t); else linhas[linhas.length - 1] += `${segue && !sep.includes(',') ? '' : ','} ${t}`;
  });
  return linhas.map(resumirObservacao).filter(Boolean).join('\n');
}

/** Como a observação fica escrita: um assunto só, como foi dito; mais de um, frases com ponto. */
export function escreverObservacao(observacao) {
  const linhas = String(observacao || '').split('\n').map(capitalizar).filter(Boolean);
  return linhas.length > 1 ? linhas.map(comPonto).join(' ') : linhas[0] || '';
}

/**
 * Devolve { resto, observacao }. `achaValor(texto)` diz onde está o valor (-1 se não há) e
 * `soDados(texto)` diz se um trecho só tem conta, forma, data ou valor: o que
 * vier depois da observação e for isso volta para o lançamento.
 */
export function separarObservacao(fala, { achaValor, soDados }) {
  const marcado = String(fala || '').normalize('NFC').replace(PONTO_DITO, ` ${PAUSA} `).replace(/\s+/g, ' ').replace(/^[\s¶]+|[\s¶]+$/g, '');
  const texto = marcado.replace(/¶/g, ' '); // do mesmo tamanho: as posições valem nos dois
  const arrumar = (t) => t.replace(/\s+/g, ' ').trim();
  const solta = texto.match(MARCA_SOLTA);
  const x = texto.match(MARCA) || (solta && achaValor(texto.slice(0, solta.index)) >= 0 ? solta : null);
  if (!x) return { resto: arrumar(texto), observacao: '' };
  let antes = arrumar(texto.slice(0, x.index));
  // vírgula, ponto ou pausa seguido só de dados do lançamento: volta para ele
  const cortes = marcado.slice(x.index + x[0].length).split(/((?<!(?<![\p{L}])(?:sr|sra|dr|dra|av|n))[,;.]?\s*¶\s*|(?<!(?<![\p{L}])(?:sr|sra|dr|dra|av|n))[,;.](?=\s))/iu);
  const ficam = [{ sep: '', t: cortes[0] }], voltam = [];
  for (let i = 1; i < cortes.length; i += 2) if (soDados(cortes[i + 1])) voltam.push(cortes[i + 1]); else ficam.push({ sep: cortes[i], t: cortes[i + 1] });
  // a observação veio antes do valor: ela vai até a vírgula, ou até o valor
  if (achaValor(`${antes} ${voltam.join(' ')}`) < 0) {
    const i = ficam.findIndex((p) => achaValor(p.t) >= 0);
    if (i > 0) voltam.unshift(...ficam.splice(i).map((p) => p.t));
    else if (i === 0) { const em = achaValor(ficam[0].t); voltam.unshift(ficam[0].t.slice(em)); ficam[0].t = ficam[0].t.slice(0, em); }
  }
  antes = [antes, ...voltam.map((p) => p.trim())].filter(Boolean).join(', ');
  return { resto: antes, observacao: emLinhas(ficam) };
}

/** O que foi falado entra no campo com ponto no fim. */
export const comPonto = (texto) => { const t = String(texto || '').trimEnd(); return !t || /[.!?…]$/.test(t) ? t : `${t}.`; };
