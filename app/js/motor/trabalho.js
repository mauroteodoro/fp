// Dados do trabalho que valem para todos os meses. O que o app antigo conhece
// fica em `perfil` (regime, salário, jornada, dependentes, cidade, tem vale); o
// resto fica no campo `perfilNorte` do documento principal, que chega aqui como
// `perfil.norte`:
//   { pctVale, tipoVale: 'pct'|'valor', valorVale, diaVale, valeFerias: 'quinze'|'proporcional',
//     diaSalario, admissao: 'AAAA-MM-DD', reajustes: [{ desde: 'AAAA-MM', valor }], adicionais,
//     dsr: 'dias'|'sexto' (vazio = o da lei em cada época), regras, descontos,
//     regimeEscolhido (disse se é CLT ou PJ), profissao (PJ, opcional: só o assistente usa),
//     recebePJ: 'variado'|'fixo' (sem ele, fixo: PJ de antes), mediaPJ, guia (viu o passo a passo), foto }
// `regras` é o que muda de empresa para empresa (convenção coletiva):
//   { recebe: 'mes'|'hora', comissao: bool, comissaoMes, pct50, pct100, pct3 }
// Sem DOM e sem alterar o que recebe.

import { paraNumero } from './dinheiro.js';
import { diasNoMes } from './datas.js';
import { salvarPerfil } from './ajustes.js';

export const PCT_VALE_PADRAO = 40;
export const chaveISO = (ano, mes) => `${ano}-${String(mes + 1).padStart(2, '0')}`;
const indice = (chaveBarra) => { const [m, a] = chaveBarra.split('/').map(Number); return a * 12 + m - 1; };

/** Salário bruto que vale no holerite do mês, com os reajustes do Perfil. */
export function salarioVigente(perfil = {}, ano, mes) {
  const lista = [...(perfil.norte?.reajustes || [])].sort((a, b) => a.desde.localeCompare(b.desde));
  const valendo = lista.filter((r) => r.desde <= chaveISO(ano, mes)).pop() || lista[0];
  return paraNumero(valendo ? valendo.valor : perfil.salario);
}

/** PJ que recebe em dias e valores variados: cada recebimento é lançado, nada é calculado. */
export const recebeVariado = (perfil = {}) => perfil.regime === 'PJ' && perfil.norte?.recebePJ === 'variado';
/** Média por mês que ele informou (opcional); só serve para prever os meses seguintes. */
export const mediaDoPJ = (perfil) => (recebeVariado(perfil) ? paraNumero(perfil.norte?.mediaPJ) : 0);

/** Percentual do vale (0 se a pessoa não recebe). */
export function percentualDoVale(perfil = {}) {
  if (perfil.temVale === 'Não' || perfil.regime === 'PJ') return 0;
  return paraNumero(perfil.norte?.pctVale) || PCT_VALE_PADRAO;
}

/** O vale de quem trabalhou `dias` (de 30) no mês: percentual do bruto ou valor fixo. */
export function valorDoVale(perfil, bruto, dias = 30) {
  const pct = percentualDoVale(perfil);
  if (!pct) return 0;
  const n = perfil.norte || {};
  // Regra comum nas empresas: em mês de férias, só recebe vale quem trabalhou 15 dias ou mais.
  if (dias < 15 && n.valeFerias !== 'proporcional') return 0;
  const cheio = n.tipoVale === 'valor' && paraNumero(n.valorVale) > 0 ? paraNumero(n.valorVale) : bruto * (pct / 100);
  return (cheio / 30) * dias;
}

// ---------- Jornada ----------
// A EC 141/2026 baixou o limite semanal de 44 para 42 horas em 16/12/2026 e para 40
// em 16/12/2027; o Decreto 13.173/2026 (art. 5º) fixa o divisor da hora em 210 e 200.
// O mês da troca usa o divisor novo inteiro, como fazem os sistemas de folha.

/** Horas por mês que a lei permite dividir no mês trabalhado. */
export const divisorDaLei = (ano, mes) => { const k = ano * 12 + mes; return k >= 2027 * 12 + 11 ? 200 : k >= 2026 * 12 + 11 ? 210 : 220; };
/** Horas do mês da pessoa: as do contrato, ou as da lei se forem menos. */
export const horasNoMes = (contrato, ano, mes) => Math.min(paraNumero(contrato) || 220, divisorDaLei(ano, mes));
/** Jornadas para escolher no Perfil (horas por mês → nome). */
export const JORNADAS = [['220', 'Tempo integral'], ['200', '40 horas por semana'], ['180', '36 horas por semana'], ['150', '30 horas por semana'], ['130', '26 horas por semana'], ['125', '25 horas por semana'], ['100', '20 horas por semana']];

// ---------- Regras da empresa ----------

/** Quem recebe por hora ganha pelos dias de cada mês (28 a 31); o mensalista, sempre por 30. */
export const ehHorista = (perfil) => perfil?.norte?.regras?.recebe === 'hora';
export const ganhaComissao = (perfil) => perfil?.regime !== 'PJ' && !!perfil?.norte?.regras?.comissao;
/** Comissão que a pessoa costuma ganhar num mês: vale onde ela não disse outra. */
export const comissaoPadrao = (perfil) => (ganhaComissao(perfil) ? paraNumero(perfil.norte.regras.comissaoMes) : 0);

/**
 * Tipos de hora extra da pessoa. O mínimo da lei é 50% (Constituição, art. 7º, XVI) e
 * o dobro em domingo e feriado; a convenção pode dar mais. Os nomes dos campos são os
 * de sempre (`ext50`, `ext100`), mesmo com outro percentual.
 */
export function faixasExtra(perfil = {}) {
  const r = perfil.norte?.regras || {};
  const faixas = [
    { campo: 'ext50', media: 'media50', pct: paraNumero(r.pct50) || 50 },
    { campo: 'ext100', media: 'media100', pct: paraNumero(r.pct100) || 100 },
  ];
  if (paraNumero(r.pct3) > 0) faixas.push({ campo: 'ext3', media: 'media3', pct: paraNumero(r.pct3) });
  return faixas;
}

/**
 * Como o descanso (DSR) sobre o que varia é pago no mês trabalhado. Desde a Portaria
 * MTE 2.041/2026 (art. 11, § 7º) é um sexto; antes, pelos dias úteis e de descanso do
 * mês. O que a pessoa escolheu no Perfil vence. O mês da troca (dez/2026) usa a nova.
 */
export const descansoPorSexto = (perfil, ano, mes) => (perfil?.norte?.dsr ? perfil.norte.dsr === 'sexto' : ano * 12 + mes >= 2026 * 12 + 11);

// ---------- Adicionais ----------

/** Salário mínimo por ano (2027: Decreto 13.219/2026); ano sem valor usa o último. */
const MINIMO = { 2025: 1518, 2026: 1621, 2027: 1743 };
export const ULTIMO_MINIMO = 2027;
const minimoDe = (ano) => MINIMO[Math.min(ULTIMO_MINIMO, Math.max(2025, ano))];
const minutos = (h) => { const [a, b] = String(h || '').split(':').map(Number); return Number.isFinite(a) ? a * 60 + (b || 0) : null; };

/**
 * Horas noturnas de um dia de trabalho: das 22h às 5h, contando 52min30 como uma
 * hora (CLT, art. 73). Quem faz a noite inteira e passa das 5h também recebe pelo
 * que segue (Súmula 60 do TST), menos na escala 12x36, em que o salário já cobre isso
 * (CLT, art. 59-A). `intervalo`: minutos de pausa dentro da noite; `reduzida: false`:
 * convenção que conta a hora da noite com 60 minutos.
 */
export function horasNoturnasPorDia({ entrada, saida, intervalo = 0, escala, reduzida = true } = {}) {
  const ini = minutos(entrada), fimDoDia = minutos(saida);
  if (ini === null || fimDoDia === null) return 0;
  const fim = fimDoDia <= ini ? fimDoDia + 1440 : fimDoDia;
  let total = 0;
  for (const noite of [-120, 1320]) { // 22h da véspera e 22h de hoje
    const a = Math.max(ini, noite), b = Math.min(fim, noite + 420);
    if (b <= a) continue;
    total += (a === noite && fim > noite + 420 && escala !== '12x36' ? fim : b) - a;
  }
  return Math.max(0, total - (parseInt(intervalo, 10) || 0)) / (reduzida ? 52.5 : 60);
}

/** Noites trabalhadas no mês: metade dos dias na escala 12x36; senão, as de segunda a sexta. */
export const noitesNoMes = (perfil, diasDoMes, uteis5x2) => (perfil.norte?.adicionais?.noturno?.escala === '12x36' ? diasDoMes / 2 : uteis5x2);

/**
 * Adicionais do Perfil (`norte.adicionais` = { periculosidade, insalubridade: 10|20|40,
 * baseIns: 'salario', tempo: %, noturno: { pct, entrada, saida, intervalo, escala, reduzida } })
 * num mês inteiro. Periculosidade é 30% do salário; insalubridade, do salário mínimo (ou
 * do salário, se a convenção disser); as duas não se somam (CLT, art. 193).
 */
export function adicionaisCheios(perfil, bruto, horas, { ano, diasNoite = noitesNoMes(perfil, 30, 21) }) {
  const a = (perfil.regime !== 'PJ' && perfil.norte?.adicionais) || {};
  const periculosidade = a.periculosidade ? bruto * 0.3 : 0;
  const pctIns = periculosidade ? 0 : parseInt(a.insalubridade, 10) || 0;
  const baseIns = a.baseIns === 'salario' ? bruto : minimoDe(ano);
  const insalubridade = baseIns * (pctIns / 100);
  const pctTempo = paraNumero(a.tempo);
  const tempo = bruto * (pctTempo / 100);
  const hora = (bruto + tempo + periculosidade + insalubridade) / horas;
  const pctNoite = a.noturno ? paraNumero(a.noturno.pct) || 20 : 0;
  const horasNoite = a.noturno ? horasNoturnasPorDia(a.noturno) * diasNoite : 0;
  const noturno = hora * (pctNoite / 100) * horasNoite;
  return { tempo, pctTempo, periculosidade, insalubridade, pctIns, baseIns, insPeloSalario: a.baseIns === 'salario', reduzida: a.noturno?.reduzida !== false, noturno, pctNoite, horasNoite, hora, total: tempo + periculosidade + insalubridade + noturno };
}

// ---------- Descontos de todo mês ----------
// `norte.descontos` = [{ id, tipo, nome, valores: [{ desde: 'AAAA-MM', valor }] }]. Cada
// valor vale do mês dele até o próximo; encerrar é um valor zero. O que já passou fica.

export const TIPOS_DESCONTO = { convMed: 'Convênio médico', convOdo: 'Convênio odontológico', fretadoPct: 'Fretado', pensao: 'Pensão alimentícia', outro: 'Outro' };
export const FRETADO_MAXIMO = 6;
const FIXOS = ['convMed', 'convOdo', 'fretadoPct', 'pensao'];
const VAZIO = { convMed: 0, convOdo: 0, fretadoPct: 0, pensao: 0, descontos: [] };

/** Valor de um desconto no mês (0 se ainda não começou ou já terminou). */
export function valorDoDesconto(d, ano, mes) {
  return paraNumero(d.valores.filter((v) => v.desde <= chaveISO(ano, mes)).sort((a, b) => a.desde.localeCompare(b.desde)).pop()?.valor);
}

/** Lista de descontos do Perfil; quem ainda não tem começa com os do holerite salvo. */
export function descontosDoPerfil(perfil, configHolerite, ano, mes) {
  if (perfil.norte?.descontos) return perfil.norte.descontos;
  const f = fixosDoPerfil(perfil, configHolerite, ano, mes);
  return FIXOS.filter((t) => f[t] > 0).map((t) => ({ id: t, tipo: t, nome: TIPOS_DESCONTO[t], valores: [{ desde: '0000-01', valor: f[t] }] }));
}

/** Nova lista com o desconto valendo `valor` a partir de `desde` (0 encerra, e o que viria depois sai). */
export function comDesconto(lista, { id, tipo, nome }, valor, desde) {
  const atual = lista.find((d) => d.id === id);
  const novo = { id, tipo, nome, valores: [...(atual?.valores || []).filter((v) => (valor > 0 ? v.desde !== desde : v.desde < desde)), { desde, valor }].sort((a, b) => a.desde.localeCompare(b.desde)) };
  return atual ? lista.map((d) => (d.id === id ? novo : d)) : [...lista, novo];
}

/**
 * Descontos que se repetem no holerite do mês. Enquanto o Perfil não os tem, valem
 * o convênio e o fretado do holerite salvo mais recente até o mês (ou do primeiro depois).
 */
export function fixosDoPerfil(perfil = {}, configHolerite = {}, ano, mes) {
  if (perfil.norte?.descontos) {
    const r = { ...VAZIO, descontos: [] };
    for (const d of perfil.norte.descontos) {
      const valor = valorDoDesconto(d, ano, mes);
      if (!(valor > 0)) continue;
      if (d.tipo === 'outro') r.descontos.push({ nome: d.nome, valor }); else r[d.tipo] += valor;
    }
    return r;
  }
  const alvo = ano * 12 + mes;
  const salvos = Object.keys(configHolerite).filter((k) => configHolerite[k]?.bruto !== undefined).sort((a, b) => indice(a) - indice(b));
  const chave = salvos.filter((k) => indice(k) <= alvo).pop() || salvos[0];
  const c = configHolerite[chave];
  return c ? { ...VAZIO, convMed: paraNumero(c.convMed), convOdo: paraNumero(c.convOdo), fretadoPct: paraNumero(c.fretadoPct), pensao: paraNumero(c.pensao) } : VAZIO;
}

/** Data de admissão do Perfil ({ ano, mes, dia }) ou null; quem é PJ não tem. */
export const admissaoDe = (perfil) => { if (perfil?.regime === 'PJ') return null; const [a, m, d] = String(perfil?.norte?.admissao || '').split('-').map(Number); return a && m && d ? { ano: a, mes: m - 1, dia: d } : null; };

/** Meses que contam para o 13º no ano: o da admissão conta com 15 dias ou mais. */
export function avosPelaAdmissao(perfil, ano) {
  const ad = admissaoDe(perfil);
  if (!ad || ad.ano < ano) return 12;
  if (ad.ano > ano) return 0;
  return 12 - ad.mes - (diasNoMes(ano, ad.mes) - ad.dia + 1 >= 15 ? 0 : 1);
}

/** O holerite do mês paga o mês anterior: só existe se a pessoa já trabalhava nele. */
export function trabalhavaEm(perfil, ano, mes) {
  const ad = admissaoDe(perfil);
  return !ad || ano * 12 + mes > ad.ano * 12 + ad.mes;
}

/** Troca o salário a partir do holerite `desde`; os reajustes de antes ficam como estão. */
export function comReajuste(perfil, desde, valor) {
  const antes = paraNumero(perfil.salario);
  const lista = (perfil.norte?.reajustes || []).filter((r) => r.desde < desde);
  if (!lista.length && antes > 0) lista.push({ desde: '0000-01', valor: antes });
  return [...lista, { desde, valor }];
}

const igual = (a, b) => Math.abs(paraNumero(a) - paraNumero(b)) < 0.005;

/**
 * Vale "deste mês em diante": muda o Perfil e as projeções já salvas do mês
 * escolhido para a frente. `mudancas` = { bruto?, descontos? } (a lista nova). Nos
 * meses salvos, um desconto só muda se ainda era o de sempre (o que foi editado à
 * mão fica). Devolve os campos a gravar.
 */
export function aplicarEmDiante({ perfil, perfilNorte = {}, configHolerite = {} }, mudancas, ano, mes) {
  const norte = { ...perfilNorte };
  const campos = { perfilNorte: norte };
  const cfgs = structuredClone(configHolerite);
  const futuros = Object.keys(cfgs).filter((k) => indice(k) >= ano * 12 + mes && cfgs[k]?.bruto !== undefined);
  if (mudancas.bruto !== undefined) {
    norte.reajustes = comReajuste(perfil, chaveISO(ano, mes), mudancas.bruto);
    for (const k of futuros) cfgs[k].bruto = mudancas.bruto;
  }
  if (mudancas.descontos) {
    norte.descontos = mudancas.descontos;
    const lista = (v) => Array.from({ length: 5 }, (_, i) => ({ nome: v[i]?.nome || '', valor: paraNumero(v[i]?.valor) }));
    const antes = { ...perfil, norte: { ...perfil.norte, descontos: descontosDoPerfil(perfil, configHolerite, ano, mes) } };
    for (const k of futuros) {
      const [m, a] = k.split('/').map(Number);
      const era = fixosDoPerfil(antes, configHolerite, a, m - 1), fica = fixosDoPerfil({ ...perfil, norte }, configHolerite, a, m - 1);
      for (const c of FIXOS) if (igual(cfgs[k][c], era[c]) && !igual(era[c], fica[c])) cfgs[k][c] = fica[c];
      const doMes = lista(Array.from({ length: 5 }, (_, i) => ({ nome: cfgs[k][`descNome${i + 1}`], valor: cfgs[k][`descVal${i + 1}`] })));
      if (JSON.stringify(doMes) === JSON.stringify(lista(era.descontos))) lista(fica.descontos).forEach((d, i) => { cfgs[k][`descNome${i + 1}`] = d.nome; cfgs[k][`descVal${i + 1}`] = d.valor; });
    }
  }
  if (futuros.length) campos.configHolerite = cfgs;
  return campos;
}

/** Campos do formulário que ficam em `perfilNorte`. */
const DO_NORTE = ['pctVale', 'tipoVale', 'valorVale', 'diaVale', 'valeFerias', 'diaSalario', 'admissao', 'adicionais', 'dsr', 'regras', 'regimeEscolhido', 'recebePJ', 'mediaPJ', 'profissao', 'guia'];

/**
 * Salvar os dados do trabalho. `f` traz só o que mudou; o salário novo vale a
 * partir do holerite `desde` ('AAAA-MM'). Devolve os campos a gravar.
 */
export function salvarTrabalho(f, { perfil, perfilNorte = {}, configHolerite = {}, saldoBaseMensal = {}, perfilBruto = perfil }, desde) {
  const [ano, mes] = desde.split('-').map(Number);
  const primeiroSalario = !(salarioVigente(perfil, ano, mes - 1) > 0);
  const salario = f.salario ?? salarioVigente(perfil, ano, mes - 1);
  const mudouSalario = !igual(salario, salarioVigente(perfil, ano, mes - 1));
  // Regras do app antigo para o que ele conhece; o salário é tratado pelos reajustes.
  const r = salvarPerfil({ ...perfilBruto, ...f, salario: perfilBruto.salario }, { perfil: perfilBruto, configHolerite, saldoBaseMensal }, ano, mes - 1);
  const campos = { perfil: { ...perfilBruto, ...r.perfil, salario: String(paraNumero(salario)), email: perfilBruto.email ?? '', foto: perfilBruto.foto ?? '' } };
  let cfgs = configHolerite;
  if (r.mesesVale) { cfgs = r.configHolerite; campos.configHolerite = cfgs; campos.saldoBaseMensal = r.saldoBaseMensal; }
  const em = aplicarEmDiante({ perfil, perfilNorte, configHolerite: cfgs }, mudouSalario && !primeiroSalario ? { bruto: paraNumero(salario) } : {}, ano, mes - 1);
  campos.perfilNorte = { ...em.perfilNorte, ...Object.fromEntries(DO_NORTE.filter((k) => f[k] !== undefined).map((k) => [k, f[k]])) };
  if (em.configHolerite) campos.configHolerite = em.configHolerite;
  return campos;
}
