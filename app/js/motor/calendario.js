// Calendário de trabalho: feriados, dias úteis, 5º dia útil (salário) e dia do vale.
// Portado de js/features/holerite.js. Diferença: Paixão de Cristo e Corpus Christi
// agora são calculados a partir da Páscoa de cada ano (o app atual usa as datas
// fixas de 2026 em todos os anos).

import { dataISO, diasNoMes, lerDataBR } from './datas.js';

export const CIDADE_PADRAO = 'Iperó - SP';

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

const somarDias = (data, n) => new Date(data.getFullYear(), data.getMonth(), data.getDate() + n);

/** Lista de feriados do ano: [{ data: 'AAAA-MM-DD', nome }]. */
export function feriados(ano, cidade = CIDADE_PADRAO) {
  const p = pascoa(ano);
  const lista = [
    { data: `${ano}-01-01`, nome: 'Confraternização Universal' },
    { data: dataISO(somarDias(p, -2)), nome: 'Paixão de Cristo' },
    { data: `${ano}-04-21`, nome: 'Tiradentes' },
    { data: `${ano}-05-01`, nome: 'Dia do Trabalho' },
    { data: dataISO(somarDias(p, 60)), nome: 'Corpus Christi' },
    { data: `${ano}-07-09`, nome: 'Rev. Constitucionalista (SP)' },
    { data: `${ano}-09-07`, nome: 'Independência do Brasil' },
    { data: `${ano}-10-12`, nome: 'Nossa Senhora Aparecida' },
    { data: `${ano}-11-02`, nome: 'Finados' },
    { data: `${ano}-11-15`, nome: 'Proclamação da República' },
    { data: `${ano}-11-20`, nome: 'Consciência Negra' },
    { data: `${ano}-12-25`, nome: 'Natal' },
  ];
  if (cidade === 'Iperó - SP') {
    lista.push({ data: `${ano}-03-21`, nome: 'Aniversário de Iperó' });
    lista.push({ data: `${ano}-06-13`, nome: 'Santo Antônio' });
  } else if (cidade === 'Sorocaba - SP') {
    lista.push({ data: `${ano}-08-15`, nome: 'Aniversário de Sorocaba' });
  }
  return lista;
}

/**
 * Dias úteis e DSR do mês (`mes` 0–11). Sábado conta como útil; domingos e
 * feriados que não caem no sábado entram no DSR.
 */
export function calendarioDoMes(ano, mes, cidade = CIDADE_PADRAO) {
  const total = diasNoMes(ano, mes);
  const lista = feriados(ano, cidade);
  let domingos = 0;
  const feriadosNoMes = [];
  for (let dia = 1; dia <= total; dia++) {
    const d = new Date(ano, mes, dia);
    const f = lista.find((x) => x.data === dataISO(d));
    if (d.getDay() === 0) domingos++;
    else if (f) feriadosNoMes.push({ dia, nome: f.nome, noSabado: d.getDay() === 6 });
  }
  const feriadosUteis = feriadosNoMes.filter((f) => !f.noSabado).length;
  return { uteis: total - (domingos + feriadosUteis), dsr: domingos + feriadosUteis, feriados: feriadosNoMes };
}

/** 5º dia útil do mês (sábado conta, domingo e feriado não): dia do salário. */
export function quintoDiaUtil(ano, mes, cidade = CIDADE_PADRAO) {
  const lista = feriados(ano, cidade).map((f) => f.data);
  let dia = 1, uteis = 0;
  while (uteis < 5) {
    const d = new Date(ano, mes, dia);
    if (d.getDay() !== 0 && !lista.includes(dataISO(d))) uteis++;
    if (uteis < 5) dia++;
  }
  return new Date(ano, mes, dia);
}

/** Dia do vale: dia 20, antecipado se cair em domingo ou feriado. */
export function diaDoVale(ano, mes, cidade = CIDADE_PADRAO) {
  const lista = feriados(ano, cidade).map((f) => f.data);
  for (let dia = 20; dia >= 1; dia--) {
    const d = new Date(ano, mes, dia);
    if (d.getDay() !== 0 && !lista.includes(dataISO(d))) return d;
  }
  return new Date(ano, mes, 20);
}

/**
 * De qual dinheiro sai (ou para qual entra) um lançamento: "Salário" ou "Vale"
 * para CLT com vale; "Caixa"/"Recebimento" para PJ. `override` diferente de
 * "Auto" vence. Mesma regra de determinarOrigem() do app atual.
 */
export function origemDoLancamento(dataStr, perfil = {}, natureza = 'Despesa', override = null) {
  if (override && override !== 'Auto') return override;
  if (perfil.regime === 'PJ') return natureza === 'Receita' ? 'Recebimento' : 'Caixa';
  if (perfil.temVale === 'Não') return 'Salário';
  const d = lerDataBR(dataStr);
  if (!d) return 'Salário';
  const cidade = perfil.cidade || CIDADE_PADRAO;
  const quinto = quintoDiaUtil(d.getFullYear(), d.getMonth(), cidade);
  const vale = diaDoVale(d.getFullYear(), d.getMonth(), cidade).getDate();
  return d.getDate() >= vale || d < quinto ? 'Vale' : 'Salário';
}
