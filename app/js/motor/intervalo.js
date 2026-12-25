// "de 20 de março a 20 de outubro de 2027", "todo mês até outubro", "por 8 meses a
// partir de março": quando um lançamento que se repete começa e quando acaba. O texto
// chega sem acento e em minúsculas. Sem DOM.
import { diasNoMes } from './datas.js';

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
// uma data, com ou sem o dia: seis grupos (dia/mês/ano em números; dia, mês e ano por extenso)
const DATA = `(?:(?:o |a )?(?:dia )?(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{2,4}))?|(?:(?:o |a )?(?:dia )?(\\d{1,2}|primeiro)[ºo°]? de )?(?:o )?(?:mes de )?(${MESES.join('|')})(?: (?:de|do ano de) (\\d{4}))?)(?![a-z0-9/])`;
const COMECA = '(?:a partir d[eoa]|(?:a )?comecar? (?:em|no|n?a partir d[eoa]|d[eo])|comecando (?:em|no|a partir d[eoa]|d[eo])|iniciando (?:em|no)|inicio (?:em|no)|desde|do|de|entre)';
const ACABA = '(?:(?:e )?(?:vai |indo |que vai |termina(?:r|ndo)? |acaba(?:r|ndo)? |encerra(?:r|ndo)? |dura )?(?:so |somente |apenas )?ate(?: (?:o )?(?:fim|final) de)?|(?:e )?(?:termina(?:r|ndo)?|acaba(?:r|ndo)?|encerra(?:r|ndo)?) (?:em|no))';
const JUNTO = new RegExp(`(?<![a-z0-9])(?:(${COMECA}) )?${DATA},? (${ACABA}|a|ao|e)(?: o| a)? ${DATA}`);
const FIM = new RegExp(`(?<![a-z0-9])${ACABA} ${DATA}`);
const INICIO = new RegExp(`(?<![a-z0-9])${COMECA} ${DATA}`, 'g');
const POR_MESES = /(?<![a-z0-9])(?:por|durante|pelos proximos|nos proximos|sao|serao) (\d{1,2}) meses(?: seguidos)?(?![a-z0-9])/;
const TODO_DIA = /(?<![a-z0-9])(?:todo |sempre |no )?dia (\d{1,2})(?: de cada mes)?(?! de [a-z]|[\d/])/;
const REPETE = /\b(?:todo mes|todos os meses|cada mes|por mes|mensal|mensais|mensalmente|fix[oa]|todo dia)\b/;

const lerData = (g) => {
  const [d, m, a, dia, mes, ano] = g;
  if (d) return { dia: Number(d), mes: m - 1, ano: a ? (a.length === 2 ? 2000 + Number(a) : Number(a)) : null };
  return mes ? { dia: dia === 'primeiro' ? 1 : Number(dia) || null, mes: MESES.indexOf(mes), ano: Number(ano) || null } : null;
};
const montar = ({ ano, mes, dia }, seSemDia) => new Date(ano, mes, Math.min(dia || seSemDia, diasNoMes(ano, mes)));

/**
 * { de, ate, vezes, trechos } ou null. `trechos` são os pedaços do texto que já foram
 * entendidos ([[início, fim]…]). `solto`: vale também só "até outubro", sem o começo e sem
 * dizer que se repete (é o caso de quem corrige um lançamento); aí `de` pode vir null.
 */
export function lerIntervalo(t, hoje, { solto = false } = {}) {
  const trechos = [], h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  let ini = null, fim = null, n = 0;
  const x = t.match(JUNTO);
  const ligacao = x?.[8], abre = x?.[1];
  if (x && (/ate|termin|acab|encerr/.test(ligacao) || (abre && (ligacao === 'e') === (abre === 'entre')))) {
    ini = lerData(x.slice(2, 8)); fim = lerData(x.slice(9, 15));
    trechos.push([x.index, x.index + x[0].length]);
  } else {
    const f = t.match(FIM), p = !f && t.match(POR_MESES);
    if (!f && !p) return null;
    if (f) { fim = lerData(f.slice(1, 7)); trechos.push([f.index, f.index + f[0].length]); } else { n = Number(p[1]); trechos.push([p.index, p.index + p[0].length]); }
  }
  // "a partir de março, … do dia 20 de março até…": o começo dito mais de uma vez, ou longe do fim
  for (const y of t.matchAll(INICIO)) {
    const de = y.index, ate = de + y[0].length;
    if (trechos.some(([a, b]) => de < b && a < ate)) continue;
    const d = lerData(y.slice(1, 7));
    if (ini && d.mes !== ini.mes) continue;
    if (!ini && /^d[eo] /.test(y[0]) && !d.dia && !REPETE.test(t) && !solto) continue;
    ini = { dia: ini?.dia || d.dia, mes: d.mes, ano: ini?.ano || d.ano };
    trechos.push([de, ate]);
  }
  if (!ini && !solto && !REPETE.test(t)) return null;
  const outroDia = (!ini || !ini.dia) && t.match(TODO_DIA);
  if (outroDia && !trechos.some(([a, b]) => outroDia.index < b && a < outroDia.index + outroDia[0].length)) {
    if (ini) ini.dia = Number(outroDia[1]);
    trechos.push([outroDia.index, outroDia.index + outroDia[0].length]);
  }
  const ano = h.getFullYear(), mes = h.getMonth();
  if (ini && !ini.ano) ini.ano = fim?.ano ? fim.ano - (ini.mes > fim.mes ? 1 : 0) : ini.mes < mes || (ini.mes === mes && ini.dia && ini.dia < h.getDate()) ? ano + 1 : ano;
  let de = ini ? montar(ini, 1) : null;
  if (!de && !solto) {
    // "todo dia 10 até outubro": começa na próxima vez que esse dia chega
    const d = Number(outroDia?.[1]) || h.getDate();
    de = montar({ ano, mes, dia: d }, d);
    if (de < h) de = montar({ ano: mes === 11 ? ano + 1 : ano, mes: (mes + 1) % 12, dia: d }, d);
  }
  const diaDito = ini?.dia || Number(outroDia?.[1]);
  let ate;
  if (fim) {
    if (!fim.ano) { const base = de || h; fim.ano = base.getFullYear() + (fim.mes < base.getMonth() ? 1 : 0); }
    // "até outubro", sem o dia: a última vez cai no mesmo dia das outras
    ate = montar(fim, diaDito || 31);
  } else if (de) { const k = de.getMonth() + n - 1; ate = montar({ ano: de.getFullYear() + Math.floor(k / 12), mes: k % 12, dia: diaDito || 31 }, 31); } else return null;
  // já passou inteiro, ou começou lá atrás: o que se lança é daqui para a frente
  if (ate < h) return null;
  if (de && de < h && !solto) { const d = de.getDate(); de = montar({ ano, mes, dia: d }, d); if (de < h) de = montar({ ano: mes === 11 ? ano + 1 : ano, mes: (mes + 1) % 12, dia: d }, d); }
  if (de && ate < de) return null;
  const vezes = de ? quantasVezes(de, ate) : 0;
  return !solto && vezes < 2 ? null : { de, ate, vezes, trechos };
}

/** Quantos meses têm uma vez, de `de` até `ate`. */
export function quantasVezes(de, ate) {
  const meses = (ate.getFullYear() - de.getFullYear()) * 12 + ate.getMonth() - de.getMonth();
  return meses + (Math.min(de.getDate(), diasNoMes(ate.getFullYear(), ate.getMonth())) <= ate.getDate() ? 1 : 0);
}

/** O texto sem os pedaços do período, que viram " | " (um assunto de cada lado). */
export const semIntervalo = (texto, r) => [...r.trechos].sort((a, b) => b[0] - a[0]).reduce((s, [a, b]) => `${s.slice(0, a)} | ${s.slice(b)}`, texto);
