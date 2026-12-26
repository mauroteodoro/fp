// O que todo leitor de arquivo de banco usa: letras, valores e datas do jeito que
// cada banco escreve. Sem DOM.

export const simples = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u00a0\s]+/g, ' ').trim();
const dois = (n) => String(n).padStart(2, '0');

/** Bytes → texto. Muitos bancos dizem uma codificação e usam outra: vale a que funciona. */
export function decodificar(bytes) {
  const [a, b, c] = bytes;
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (a === 0xfe && b === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  if (a === 0xef && b === 0xbb && c === 0xbf) return new TextDecoder('utf-8').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/**
 * "R$ 1.234,56", "-R$ 10,00", "10,00-", "(10,00)", "1.234,56 D", "0.87" → número com sinal.
 * Null se não for um valor. Sem casas decimais, o ponto de três em três é milhar.
 */
export function lerValor(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let t = String(v ?? '').replace(/[\u00a0\s]/g, '').replace(/[−–]/g, '-').replace(/r\$|brl|us\$/gi, '');
  if (!t) return null;
  let sinal = 1;
  const fim = t.match(/^(.*\d)(?:\(?([cd])\)?|([-+]))$/i);
  if (fim) { t = fim[1]; if (/d/i.test(fim[2] || '') || fim[3] === '-') sinal = -1; }
  if (/^\(.*\)$/.test(t)) { t = t.slice(1, -1); sinal = -1; }
  if (/^[-+]/.test(t)) { if (t[0] === '-') sinal = -1; t = t.slice(1); }
  if (!/^\d[\d.,']*$|^[.,]\d+$/.test(t)) return null;
  const ultimo = Math.max(t.lastIndexOf(','), t.lastIndexOf('.'));
  let inteiro = t, casas = '';
  if (ultimo >= 0) {
    const depois = t.slice(ultimo + 1), um = t.indexOf(t[ultimo]) === ultimo && !/[.,]/.test(t.slice(0, ultimo));
    // "1.234" é mil duzentos e trinta e quatro; "10.5" e "10,505" têm casas
    if (depois.length !== 3 || (um && t[ultimo] === ',')) { inteiro = t.slice(0, ultimo); casas = depois; }
  }
  const n = Number(`${inteiro.replace(/\D/g, '') || 0}.${casas.replace(/\D/g, '') || 0}`);
  return Number.isFinite(n) ? sinal * n : null;
}

const MESES = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
export const MES_ESCRITO = '(?:jan(?:eiro)?|fev(?:ereiro)?|mar(?:[çc]o)?|abr(?:il)?|mai(?:o)?|jun(?:ho)?|jul(?:ho)?|ago(?:sto)?|set(?:embro)?|out(?:ubro)?|nov(?:embro)?|dez(?:embro)?)';
const montar = (a, m, d) => {
  a = Number(a); m = Number(m); d = Number(d);
  if (a < 100) a += 2000;
  const x = new Date(a, m - 1, d);
  return a > 1990 && a < 2100 && x.getMonth() === m - 1 && x.getDate() === d ? `${dois(d)}/${dois(m)}/${a}` : null;
};

/**
 * Qualquer data de banco → "DD/MM/AAAA", ou null. `ref` (Date) dá o ano das que vêm sem
 * ele: o mais recente que não passe de `ref` (com folga, para o que vence logo depois).
 */
export function lerData(v, ref = null) {
  const t = simples(v);
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[t ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(z|[+-]\d{2}:?\d{2})?)?/);
  if (m) {
    if (!m[6]) return montar(m[1], m[2], m[3]);
    const x = new Date(new Date(v).getTime() - 3 * 36e5); // com fuso: o dia em Brasília
    return Number.isNaN(+x) ? montar(m[1], m[2], m[3]) : montar(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
  }
  m = t.match(/^(\d{4})(\d{2})(\d{2})(?!\d)|^(\d{4})(\d{2})(\d{2})\d{6}/);
  if (m) return montar(m[1] || m[4], m[2] || m[5], m[3] || m[6]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/);
  if (m) return montar(m[3], m[2], m[1]);
  m = t.match(new RegExp(`^(\\d{1,2})(?: de |[ /-])(${MES_ESCRITO})\\b\\.?(?:(?: de |[ /-])(\\d{4}|\\d{2})(?![\\d:]))?`));
  if (m) return m[3] ? montar(m[3], MESES[m[2].slice(0, 3)], m[1]) : semAno(MESES[m[2].slice(0, 3)], m[1], ref);
  m = t.match(/^(\d{1,2})\/(\d{1,2})(?![\d/])/);
  return m ? semAno(m[2], m[1], ref) : null;
}
function semAno(m, d, ref) {
  if (!ref) return null;
  const limite = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + 45);
  let a = ref.getFullYear() + 1;
  while (a > ref.getFullYear() - 1 && new Date(a, m - 1, d) > limite) a -= 1;
  return montar(a, m, d);
}

/** O texto do banco como fica guardado: sem CPF, CNPJ nem número de conta de ninguém. */
export const semNumeros = (t) => String(t || '').replace(/\d[\d.\-/]{8,}\d/g, '•••').slice(0, 200);
export const centavos = (n) => Math.round((Number(n) || 0) * 100);
export const reais = (c) => c / 100;
