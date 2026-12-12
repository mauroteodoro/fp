// Datas no formato que o Firebase guarda hoje ("DD/MM/AAAA", meses "MM/AAAA" e "AAAAMM").
// O Norte converte só na leitura; nada é regravado em outro formato.

/** "15/12/2026" → Date (meia-noite local). Texto inválido → null. */
export function lerDataBR(str) {
  if (!str || typeof str !== 'string') return null;
  const p = str.trim().split(' ')[0].split('/');
  if (p.length !== 3) return null;
  const [d, m, a] = p.map((x) => parseInt(x, 10));
  if (!d || !m || !a) return null;
  const data = new Date(a, m - 1, d);
  if (data.getFullYear() !== a || data.getMonth() !== m - 1 || data.getDate() !== d) return null;
  return data;
}

const dois = (n) => String(n).padStart(2, '0');

/** Date → "15/12/2026". */
export const dataBR = (data) => `${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()}`;

/** Date → "2026-12-15" (chave usada na lista de feriados). */
export const dataISO = (data) => `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;

/** "15/12/2026" → 20261215, para ordenar e comparar. */
export function dataParaNumero(str) {
  if (!str || typeof str !== 'string' || str.length !== 10) return 0;
  const p = str.split('/');
  if (p.length !== 3) return 0;
  return parseInt(p[2] + p[1] + p[0], 10) || 0;
}

/** Chave de mês do holerite e do saldo base: "12/2026". `mes` é 0–11. */
export const chaveMesBarra = (ano, mes) => `${dois(mes + 1)}/${ano}`;

/** Chave de mês dos pagamentos de recorrentes: "202612". `mes` é 0–11. */
export const chaveMesCompacta = (ano, mes) => `${ano}${dois(mes + 1)}`;

/** Quantos dias tem o mês (`mes` 0–11). */
export const diasNoMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeMes = (mes) => NOMES_MES[mes];
export const nomeMesCurto = (mes) => NOMES_MES[mes].slice(0, 3);
