// As contas da calculadora dos campos de valor. Os números são os de uma
// calculadora comum (16 é dezesseis; centavos só com a vírgula); o resultado
// vira dinheiro na hora de confirmar.
// `partes` é uma lista alternando operandos { d: dígitos, pct } e sinais.

export const SINAIS = ['+', '−', '×', '÷'];
const vazio = () => ({ d: '', pct: false });
export const nova = (valor = 0) => [{ ...vazio(), d: valor > 0 ? String(Math.round(valor * 100) / 100).replace('.', ',') : '' }];
export const numeroDe = (o) => Number((o.d || '0').replace(',', '.'));
const ultimo = (p) => p[p.length - 1];
const trocar = (p, x) => [...p.slice(0, -1), x];

/** Aplica uma tecla ('0'–'9', ',', sinais, '%', 'apagar', 'limpar'). */
export function tecla(partes, t) {
  const u = ultimo(partes);
  if (t === 'limpar') return nova();
  if (t === 'apagar') {
    if (typeof u === 'string') return partes.slice(0, -1);
    if (u.pct) return trocar(partes, { ...u, pct: false });
    if (u.d) return trocar(partes, { ...u, d: u.d.slice(0, -1) });
    return partes.length > 1 ? partes.slice(0, -1) : partes;
  }
  if (SINAIS.includes(t)) {
    if (typeof u === 'string') return trocar(partes, t);
    if (!u.d) return partes.length > 1 ? trocar(partes.slice(0, -1), t) : partes;
    return [...partes, t];
  }
  // número novo depois de um sinal
  if (typeof u === 'string') return tecla([...partes, vazio()], t);
  if (t === '%') return u.d && partes.length > 1 ? trocar(partes, { ...u, pct: true }) : partes;
  if (u.pct) return partes;
  if (t === ',') return u.d.includes(',') ? partes : trocar(partes, { ...u, d: `${u.d || '0'},` });
  const d = u.d === '0' ? t : u.d + t;
  const [inteiro, casas = ''] = d.split(',');
  return inteiro.length > 10 || casas.length > 4 ? partes : trocar(partes, { ...u, d });
}

/** O resultado, com × e ÷ antes de + e −. Percentual em soma é sobre o que veio antes. */
export function resultado(partes) {
  const p = typeof ultimo(partes) === 'string' ? partes.slice(0, -1) : partes;
  let total = 0, sinal = '+', termo = numeroDe(p[0]);
  const fechar = (pct) => { total = sinal === '+' ? total + (pct ? total * termo : termo) : total - (pct ? total * termo : termo); };
  let termoPct = false;
  for (let i = 1; i < p.length; i += 2) {
    const s = p[i], o = p[i + 1];
    if (!o.d) continue;
    const n = o.pct ? numeroDe(o) / 100 : numeroDe(o);
    if (s === '×') { termo *= n; termoPct = false; } else if (s === '÷') { if (n === 0) return null; termo /= n; termoPct = false; } else {
      fechar(termoPct);
      sinal = s; termo = n; termoPct = o.pct;
    }
  }
  fechar(termoPct);
  return Math.round(total * 100) / 100;
}
