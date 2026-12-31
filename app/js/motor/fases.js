// As fases do trabalho: quem troca de regime (CLT para PJ, ou o contrário) continua
// na mesma conta. `perfil` e `perfilNorte` são sempre a fase atual (ou a que está
// marcada para começar); cada fase que acabou fica inteira em `perfilNorte.fases`,
// da mais antiga para a mais nova:
//   { ate: 'AAAA-MM' (último mês dela), perfil: { regime, salario, horas, dependentes,
//     temVale, cidade }, norte: { o resto do Perfil }, decimo: decimoTerceiro da época,
//     guardados: { configHolerite, saldoBaseMensal, recebimentos } }
// `guardados` são os meses que já estavam ajustados para depois do fim dela: saem da
// conta, mas voltam se a troca for desfeita.
// Todo cálculo de um mês começa por `dadosEm`: ele devolve os dados como eram na fase
// daquele mês, com só os holerites dela. Assim o passado não muda e nenhuma média ou
// férias de um emprego entra no outro. Sem DOM e sem alterar o que recebe.

import { paraNumero } from './dinheiro.js';

const DO_PERFIL = ['regime', 'salario', 'horas', 'dependentes', 'temVale', 'cidade'];
/** O que é da pessoa, e não do trabalho: acompanha todas as fases. */
const DA_PESSOA = ['foto', 'guia', 'potes', 'separaPJ'];
const POR_MES = ['configHolerite', 'saldoBaseMensal'];

const copia = (v) => structuredClone(v);
const separar = (obj, chaves) => Object.fromEntries(chaves.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));
const sem = (obj, chaves) => Object.fromEntries(Object.entries(obj || {}).filter(([k, v]) => !chaves.includes(k) && v !== undefined));

/** Meses contados num número só, para comparar: 'AAAA-MM', 'MM/AAAA' e a volta. */
export const indiceDoMes = (iso) => { const [a, m] = iso.split('-').map(Number); return a * 12 + m - 1; };
const indiceBarra = (chave) => { const [m, a] = chave.split('/').map(Number); return a * 12 + m - 1; };
export const mesISO = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;

export const fasesDe = (perfil) => perfil?.norte?.fases || [];

/** Número da fase do mês (`fases.length` é a atual). */
const qualFase = (fases, alvo) => { const i = fases.findIndex((f) => alvo <= indiceDoMes(f.ate)); return i < 0 ? fases.length : i; };
/** Primeiro e último mês da fase `i`; a primeira não tem começo e a atual não tem fim. */
const limites = (fases, i) => ({ de: i > 0 ? indiceDoMes(fases[i - 1].ate) + 1 : -Infinity, ate: i < fases.length ? indiceDoMes(fases[i].ate) : Infinity });

function perfilDaFase(perfil, i) {
  const fases = fasesDe(perfil);
  const f = fases[i];
  if (!f) return { ...perfil, norte: sem(perfil.norte, ['fases']) };
  return { ...perfil, ...f.perfil, norte: { ...f.norte, ...separar(perfil.norte, DA_PESSOA), congelado: f.ate } };
}

/** O Perfil que valia no mês. */
export function perfilEm(perfil, ano, mes) {
  const fases = fasesDe(perfil);
  return fases.length ? perfilDaFase(perfil, qualFase(fases, ano * 12 + mes)) : perfil;
}

function dadosDaFase(dados, i) {
  const fases = fasesDe(dados.perfil);
  if (!fases.length) return dados;
  const { de, ate } = limites(fases, i);
  const dela = (mapa = {}) => Object.fromEntries(Object.entries(mapa).filter(([k]) => { const n = indiceBarra(k); return n >= de && n <= ate; }));
  return {
    ...dados,
    perfil: perfilDaFase(dados.perfil, i),
    ...Object.fromEntries(POR_MES.map((k) => [k, dela(dados[k])])),
    decimoTerceiro: (fases[i] ? fases[i].decimo : dados.decimoTerceiro) || {},
  };
}

/** Os dados como eram na fase do mês. Chamar de novo com o resultado não muda nada. */
export const dadosEm = (dados, ano, mes) => dadosDaFase(dados, qualFase(fasesDe(dados.perfil), ano * 12 + mes));
/** Os dados da fase atual, mesmo que ela só comece daqui a alguns meses: é a que o Perfil edita. */
export const dadosAtuais = (dados) => dadosDaFase(dados, fasesDe(dados.perfil).length);
/** Primeiro mês da fase atual ('AAAA-MM'), ou null se ela vem desde sempre. */
export const inicioDaAtual = (perfil) => { const f = fasesDe(perfil).at(-1); return f ? mesISO(indiceDoMes(f.ate) + 1) : null; };
/** Uma data em que a fase atual já vale: hoje, ou o primeiro mês dela. */
export function momentoDaAtual(perfil, hoje = new Date()) {
  const inicio = inicioDaAtual(perfil);
  if (!inicio || indiceDoMes(inicio) <= hoje.getFullYear() * 12 + hoje.getMonth()) return hoje;
  const i = indiceDoMes(inicio);
  return new Date(Math.floor(i / 12), i % 12, 1);
}

/**
 * Campos calculados com `dadosEm` ou `dadosAtuais` só têm os meses da fase: aqui os
 * das outras voltam para o lugar antes de gravar. O 13º de uma fase que acabou fica nela.
 */
function juntar(dados, campos, i) {
  const fases = fasesDe(dados.perfil);
  if (!fases.length) return campos;
  const { de, ate } = limites(fases, i);
  const r = { ...campos };
  for (const k of POR_MES) {
    if (!r[k]) continue;
    const outras = Object.entries(dados[k] || {}).filter(([c]) => { const n = indiceBarra(c); return n < de || n > ate; });
    r[k] = { ...Object.fromEntries(outras), ...r[k] };
  }
  if (r.decimoTerceiro && fases[i]) {
    r.perfilNorte = { ...(r.perfilNorte || dados.perfilNorte), fases: fases.map((f, n) => (n === i ? { ...f, decimo: r.decimoTerceiro } : f)) };
    delete r.decimoTerceiro;
  }
  return r;
}
export const juntarNoMes = (dados, campos, ano, mes) => juntar(dados, campos, qualFase(fasesDe(dados.perfil), ano * 12 + mes));
export const juntarNaAtual = (dados, campos) => juntar(dados, campos, fasesDe(dados.perfil).length);

/** Primeiro mês em que uma nova troca pode valer: a fase atual precisa durar ao menos um. */
export const primeiraTroca = (perfil) => { const i = inicioDaAtual(perfil); return i ? mesISO(indiceDoMes(i) + 1) : null; };

/**
 * Troca o regime a partir do mês `desde` ('AAAA-MM'). A fase de agora é guardada
 * como está e a nova começa vazia: é outro emprego, com outro salário. Quem volta a
 * ser PJ encontra como recebia da última vez. Devolve os campos a gravar.
 */
export function trocarRegime(dados, regime, desde) {
  const inicio = indiceDoMes(desde);
  const { perfil } = dados;
  const { norte: _n, ...bruto } = perfil;
  const norte = dados.perfilNorte || {};
  const fases = fasesDe(perfil);
  const fica = {}, guardados = {};
  for (const k of [...POR_MES, 'recebimentos']) {
    const meses = Object.entries(dados[k] || {});
    guardados[k] = copia(Object.fromEntries(meses.filter(([c]) => indiceBarra(c) >= inicio)));
    fica[k] = Object.fromEntries(meses.filter(([c]) => indiceBarra(c) < inicio));
  }
  const fase = {
    ate: mesISO(inicio - 1),
    perfil: separar(bruto, DO_PERFIL),
    norte: copia(sem(norte, [...DA_PESSOA, 'fases'])),
    decimo: copia(dados.decimoTerceiro || {}),
    guardados,
  };
  const antes = regime === 'PJ' ? fases.filter((f) => f.perfil.regime === 'PJ').at(-1) : null;
  const doPJ = antes ? { recebePJ: 'fixo', ...separar(antes.norte, ['recebePJ', 'mediaPJ', 'profissao', 'diaSalario']) } : { recebePJ: 'variado' };
  const salario = antes ? [...(antes.norte.reajustes || [])].sort((a, b) => a.desde.localeCompare(b.desde)).at(-1)?.valor ?? antes.perfil.salario : 0;
  return {
    perfil: { ...bruto, regime, salario: String(paraNumero(salario)), horas: '220', temVale: 'Sim' },
    perfilNorte: {
      ...separar(norte, DA_PESSOA), guia: true, regimeEscolhido: true, descontos: [],
      // o salário que cai em `desde` paga o mês anterior: é nele que a pessoa entrou
      ...(regime === 'PJ' ? doPJ : { admissao: `${mesISO(inicio - 1)}-01` }),
      fases: [...copia(fases), fase],
    },
    configHolerite: fica.configHolerite,
    saldoBaseMensal: fica.saldoBaseMensal,
    recebimentos: fica.recebimentos,
    // os ajustes do 13º eram do emprego que acabou; os anos de antes continuam na fase dele
    decimoTerceiro: Object.fromEntries(Object.entries(dados.decimoTerceiro || {}).filter(([ano]) => Number(ano) < Math.floor(inicio / 12))),
  };
}

/** Desfaz a última troca: a fase anterior volta a ser a atual, com os meses que tinha. */
export function desfazerTroca(dados) {
  const fases = fasesDe(dados.perfil);
  const f = fases.at(-1);
  if (!f) return null;
  const { norte: _n, ...bruto } = dados.perfil;
  const fim = indiceDoMes(f.ate);
  const deAntes = (mapa) => Object.fromEntries(Object.entries(mapa || {}).filter(([k]) => indiceBarra(k) <= fim));
  const perfilNorte = { ...copia(f.norte), ...separar(dados.perfilNorte, DA_PESSOA) };
  if (fases.length > 1) perfilNorte.fases = copia(fases.slice(0, -1));
  return {
    perfil: { ...bruto, ...f.perfil },
    perfilNorte,
    ...Object.fromEntries(POR_MES.map((k) => [k, { ...deAntes(dados[k]), ...copia(f.guardados?.[k] || {}) }])),
    recebimentos: { ...deAntes(dados.recebimentos), ...copia(f.guardados?.recebimentos || {}) },
    decimoTerceiro: copia(f.decimo || {}),
  };
}
