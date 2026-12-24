// Calendário de trabalho: feriados, dias úteis, 5º dia útil (salário) e dia do vale.
// Portado de js/features/holerite.js. Diferença: Paixão de Cristo e Corpus Christi
// agora são calculados a partir da Páscoa de cada ano (o app atual usa as datas
// fixas de 2026 em todos os anos).

import { dataISO, diasNoMes, lerDataBR } from './datas.js';
import { perfilEm } from './fases.js';

export const CIDADE_PADRAO = 'Iperó - SP';
export const CIDADES = [CIDADE_PADRAO, 'Sorocaba - SP', 'Itu - SP', 'Votorantim - SP', 'Salto de Pirapora - SP', 'Outra cidade de SP', 'Outro estado'];

/** Feriados de cada cidade (aviso do TJSP para 2026; Paixão e Corpus Christi valem em todas). */
const MUNICIPAIS = {
  'Iperó - SP': [['03-21', 'Aniversário de Iperó'], ['06-13', 'Santo Antônio']],
  'Sorocaba - SP': [['08-15', 'Aniversário de Sorocaba']],
  'Itu - SP': [['02-02', 'Aniversário de Itu']],
  'Votorantim - SP': [['12-08', 'Imaculada Conceição']],
  'Salto de Pirapora - SP': [['06-24', 'Aniversário de Salto de Pirapora'], ['12-30', 'Feriado municipal']],
};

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
  if (cidade === 'Outro estado') return lista.filter((f) => !f.nome.endsWith('(SP)'));
  for (const [data, nome] of MUNICIPAIS[cidade] || []) lista.push({ data: `${ano}-${data}`, nome });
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

/** Dias de segunda a sexta que não são feriado: os que se trabalha na escala 5x2. */
export function diasDeSegundaASexta(ano, mes, cidade = CIDADE_PADRAO) {
  const fora = feriados(ano, cidade).map((f) => f.data);
  let n = 0;
  for (let dia = 1; dia <= diasNoMes(ano, mes); dia++) {
    const d = new Date(ano, mes, dia);
    if (d.getDay() % 6 && !fora.includes(dataISO(d))) n++;
  }
  return n;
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

/** Dia do vale (20, se não disser outro), antecipado se cair em domingo ou feriado. */
export function diaDoVale(ano, mes, cidade = CIDADE_PADRAO, diaMarcado = 20) {
  const lista = feriados(ano, cidade).map((f) => f.data);
  const alvo = Math.min(diaMarcado, diasNoMes(ano, mes));
  for (let dia = alvo; dia >= 1; dia--) {
    const d = new Date(ano, mes, dia);
    if (d.getDay() !== 0 && !lista.includes(dataISO(d))) return d;
  }
  return new Date(ano, mes, alvo);
}

/** Último dia de banco até `data` (sábado, domingo e feriado antecipam). */
export function ultimoDiaDeBanco(data, cidade = CIDADE_PADRAO) {
  let d = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  while (d.getDay() === 0 || d.getDay() === 6 || feriados(d.getFullYear(), cidade).some((f) => f.data === dataISO(d))) d = somarDias(d, -1);
  return d;
}

// Dias de pagamento conforme o Perfil (`perfil.norte`): sem nada escolhido,
// salário no 5º dia útil e vale no dia 20.
export function dataDoSalario(perfil, ano, mes) {
  const cidade = perfil?.cidade || CIDADE_PADRAO;
  const dia = parseInt(perfil?.norte?.diaSalario, 10);
  return dia > 0 ? diaDoVale(ano, mes, cidade, dia) : quintoDiaUtil(ano, mes, cidade);
}
export const diaMarcadoDoVale = (perfil) => parseInt(perfil?.norte?.diaVale, 10) || 20;
export const dataDoVale = (perfil, ano, mes) => diaDoVale(ano, mes, perfil?.cidade || CIDADE_PADRAO, diaMarcadoDoVale(perfil));

/**
 * De qual dinheiro sai (ou para qual entra) um lançamento: "Salário" ou "Vale"
 * para CLT com vale; "Caixa"/"Recebimento" para PJ. `override` diferente de
 * "Auto" vence. Mesma regra de determinarOrigem() do app atual.
 */
export function origemDoLancamento(dataStr, perfil = {}, natureza = 'Despesa', override = null) {
  if (override && override !== 'Auto') return override;
  const d = lerDataBR(dataStr);
  if (d) perfil = perfilEm(perfil, d.getFullYear(), d.getMonth());
  if (perfil.regime === 'PJ') return natureza === 'Receita' ? 'Recebimento' : 'Caixa';
  if (perfil.temVale === 'Não') return 'Salário';
  if (!d) return 'Salário';
  const salario = dataDoSalario(perfil, d.getFullYear(), d.getMonth());
  const vale = dataDoVale(perfil, d.getFullYear(), d.getMonth());
  // O vale vai do dia dele até o próximo salário (e o contrário, se o salário vier depois).
  if (salario < vale) return d >= vale || d < salario ? 'Vale' : 'Salário';
  return d >= salario || d < vale ? 'Salário' : 'Vale';
}
